import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ImagePlus,
  Lock,
  Mail,
  MapPin,
  Phone,
  PlusCircle,
  Search,
  Wrench,
  X,
} from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { CATEGORIES, QUICK_TAGS } from '../data/initialData';
import { firebaseAuth, googleAuthProvider } from '../firebase';
import { CityAutocompleteInput } from './CityAutocompleteInput';
import {
  CategoryId,
  CityName,
  computeAdExpiresAt,
  JobBoardType,
  JobPost,
  normalizePhoneToInternational,
  SiteSettings,
  UserProfile,
} from '../types/poslomat';
import {
  buildFallbackUserProfileFromFirebase,
  fetchUserProfileFromFirestore,
  formatFirestoreUserError,
  generateFirestoreId,
  syncUserProfileToFirestore,
} from '../utils/firestoreJobs';
import {
  compressImageToDataUrl,
  MAX_JOB_IMAGES,
} from '../utils/imageCompression';
import { sendAdPublishedNotificationEmail } from '../utils/web3forms';

interface HeroSectionProps {
  settings: SiteSettings;
  currentUser: UserProfile | null;
  isFirebaseVerified?: boolean;
  descriptionInputRef: React.RefObject<HTMLTextAreaElement | null>;
  preselectedCategory?: { id: CategoryId; nonce: number } | null;
  preselectedBoard?: { type: JobBoardType; nonce: number } | null;
  onOpenAuth: (notice?: string) => void;
  onGoogleVerifiedProfile?: (
    user: UserProfile,
    isNewRegistration?: boolean
  ) => void;
  onPublishJob: (
    jobData: Omit<JobPost, 'id' | 'createdAt' | 'offers'> & { id?: string },
    authorOverride?: UserProfile
  ) => Promise<JobPost | null>;
  onViewPublishedAd?: (job: JobPost, mode: 'board' | 'category') => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  settings,
  currentUser,
  isFirebaseVerified,
  descriptionInputRef,
  preselectedCategory,
  preselectedBoard,
  onOpenAuth,
  onGoogleVerifiedProfile,
  onPublishJob,
  onViewPublishedAd,
}) => {
  const [boardType, setBoardType] = useState<JobBoardType | null>(null);
  const [boardValidationError, setBoardValidationError] = useState(false);
  const [description, setDescription] = useState('');
  const [city, setCity] = useState<CityName>(currentUser?.city || '');
  const [municipality, setMunicipality] = useState('');
  const [category, setCategory] = useState<CategoryId | ''>('');
  const [subcategory, setSubcategory] = useState('');
  const [contact, setContact] = useState(
    currentUser ? currentUser.companyName || currentUser.name : ''
  );
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [email, setEmail] = useState(
    currentUser?.email || firebaseAuth.currentUser?.email || ''
  );
  const [budgetInput, setBudgetInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [isCompressingImages, setIsCompressingImages] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [lastPublishedJob, setLastPublishedJob] = useState<JobPost | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInlineGoogleLoading, setIsInlineGoogleLoading] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const boardSelectorRef = useRef<HTMLDivElement | null>(null);

  const selectedCategoryObj =
    CATEGORIES.find((c) => c.id === category) || null;
  const availableSubcategories = selectedCategoryObj?.subcategories || [];

  const hasVerifiedFirebaseAuth = Boolean(
    isFirebaseVerified || firebaseAuth.currentUser?.emailVerified
  );

  useEffect(() => {
    if (preselectedCategory) {
      setCategory(preselectedCategory.id);
      setSubcategory('');
    }
  }, [preselectedCategory]);

  useEffect(() => {
    if (preselectedBoard) {
      setBoardType(preselectedBoard.type);
      setBoardValidationError(false);
    }
  }, [preselectedBoard]);

  useEffect(() => {
    if (currentUser) {
      setErrorMsg(null);
      setContact((prev) => prev || currentUser.companyName || currentUser.name);
      if (currentUser.phone) {
        setPhone((prev) => prev || currentUser.phone);
      }
      if (currentUser.city) {
        setCity((prev) => prev || currentUser.city);
      }
      const resolvedEmail =
        currentUser.email || firebaseAuth.currentUser?.email || '';
      if (resolvedEmail) {
        setEmail((prev) => prev || resolvedEmail);
      }
    } else if (firebaseAuth.currentUser?.email) {
      setEmail((prev) => prev || firebaseAuth.currentUser?.email || '');
      if (firebaseAuth.currentUser.displayName) {
        setContact((prev) => prev || firebaseAuth.currentUser?.displayName || '');
      }
    }
  }, [currentUser, hasVerifiedFirebaseAuth]);

  const handleQuickTagClick = (label: string) => {
    const tag = QUICK_TAGS.find((t) => t.label === label);
    if (!tag) return;
    setActiveTag(label);
    setDescription(tag.templateDescription);
    setCategory(tag.category);
    setSubcategory(tag.subcategory);
    setErrorMsg(null);
    setSuccessMsg(null);
    descriptionInputRef.current?.focus();
  };

  const deriveJobTitle = (text: string): string => {
    const cleaned = text.trim().replace(/\s+/g, ' ');
    const matchedTag = QUICK_TAGS.find(
      (t) =>
        t.label === activeTag &&
        cleaned.toLowerCase().includes(t.templateDescription.slice(0, 18).toLowerCase())
    );
    if (matchedTag) return matchedTag.templateTitle;

    const firstSentence = cleaned.split(/[.!?\n]/)[0]?.trim() || cleaned;
    if (firstSentence.length <= 68) return firstSentence;
    return `${firstSentence.slice(0, 65).trim()}...`;
  };

  const handleInlineGoogleSignIn = async () => {
    setErrorMsg(null);
    setIsInlineGoogleLoading(true);
    try {
      const credential = await signInWithPopup(firebaseAuth, googleAuthProvider);
      const fsProfile = await fetchUserProfileFromFirestore(
        credential.user.uid
      ).catch(() => null);

      const resolved =
        fsProfile ||
        buildFallbackUserProfileFromFirebase({
          ...currentUser,
          name:
            contact.trim() ||
            currentUser?.name ||
            credential.user.displayName ||
            'Korisnik',
          email:
            credential.user.email ||
            email.trim() ||
            currentUser?.email ||
            '',
          phone: phone.trim() || currentUser?.phone || '',
          city: city.trim() || currentUser?.city || '',
          accountType:
            currentUser?.accountType ||
            (boardType === 'ponuda' ? 'samostalni-majstor' : 'trazim-pomoc'),
        });

      if (resolved) {
        if (
          resolved.city.trim().length >= 2 &&
          resolved.phone.trim().length >= 6
        ) {
          await syncUserProfileToFirestore(resolved).catch(() => {});
        }
        onGoogleVerifiedProfile?.(resolved, !fsProfile);
      }
      setIsInlineGoogleLoading(false);
    } catch (err: unknown) {
      setIsInlineGoogleLoading(false);
      const firebaseCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (firebaseCode === 'auth/popup-blocked') {
        const msg =
          'Pretraživač je blokirao Google prozor. Prijavite se putem dugmeta ispod.';
        setErrorMsg(msg);
        onOpenAuth(msg);
      } else if (
        firebaseCode === 'auth/popup-closed-by-user' ||
        firebaseCode === 'auth/cancelled-popup-request'
      ) {
        setErrorMsg('Google prijava je prekinuta. Pokušajte ponovo.');
      } else {
        setErrorMsg(
          formatFirestoreUserError(
            err,
            'Google prijava nije uspela. Pokušajte ponovo.'
          )
        );
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLastPublishedJob(null);
    setBoardValidationError(false);

    if (!boardType) {
      setBoardValidationError(true);
      setErrorMsg(
        'Obavezno izaberite da li tražite majstora/pomoć ili nudite usluge kao majstor ili firma.'
      );
      boardSelectorRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }

    const trimmedDesc = description.trim();
    const trimmedCity = city.trim();
    const trimmedSubcategory = subcategory.trim();
    const trimmedContact = contact.trim();
    const normalizedPhone = normalizePhoneToInternational(phone);
    const trimmedEmail = (
      email.trim() ||
      currentUser?.email ||
      firebaseAuth.currentUser?.email ||
      ''
    ).trim();

    if (trimmedDesc.length < 10 || trimmedDesc.length > 3000) {
      setErrorMsg('Opis posla mora imati između 10 i 3000 karaktera.');
      return;
    }
    if (trimmedCity.length < 2 || trimmedCity.length > 100) {
      setErrorMsg('Unesite grad ili mesto gde je potrebna pomoć (najmanje 2 slova).');
      return;
    }
    if (!category) {
      setErrorMsg('Obavezno izaberite kategoriju posla ili usluge.');
      return;
    }
    if (!trimmedSubcategory || !availableSubcategories.includes(trimmedSubcategory)) {
      setErrorMsg('Obavezno izaberite potkategoriju za izabranu kategoriju.');
      return;
    }
    if (trimmedContact.length < 2 || trimmedContact.length > 120) {
      setErrorMsg('Unesite vaše ime ili naziv firme (najmanje 2 karaktera) kako bi ponuđači znali kome se javljaju.');
      return;
    }
    if (!normalizedPhone) {
      setErrorMsg('Unesite ispravan broj telefona (npr. 064 123 4567) za poziv, Viber i WhatsApp.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMsg('Unesite ispravnu e-mail adresu za slanje potvrde o objavi oglasa.');
      return;
    }

    let parsedBudget: number | null = null;
    if (budgetInput.trim() !== '') {
      const numeric = Number(budgetInput.replace(/\D/g, ''));
      if (Number.isNaN(numeric) || numeric <= 0 || numeric > 100000000) {
        setErrorMsg('Okvirni budžet mora biti pozitivan iznos u dinarima (RSD).');
        return;
      }
      parsedBudget = numeric;
    }

    setIsSubmitting(true);

    try {
      // Ako korisnik još nije povezan sa Google Firebase sesijom, pokreni prijavu direktno iz klika forme i odmah nastavi upis u Firestore
      let activeUser: UserProfile | null = currentUser;
      if (
        !firebaseAuth.currentUser ||
        !firebaseAuth.currentUser.emailVerified
      ) {
        const credential = await signInWithPopup(firebaseAuth, googleAuthProvider);
        if (!credential.user.emailVerified) {
          throw new Error(
            'Vaš Google nalog nema potvrđenu e-mail adresu. Koristite potvrđeni Gmail nalog.'
          );
        }

        const existingFsProfile = await fetchUserProfileFromFirestore(
          credential.user.uid
        ).catch(() => null);

        activeUser =
          existingFsProfile ||
          buildFallbackUserProfileFromFirebase({
            ...currentUser,
            name:
              trimmedContact ||
              currentUser?.name ||
              credential.user.displayName ||
              'Korisnik',
            email: credential.user.email || trimmedEmail,
            phone: normalizedPhone,
            city: trimmedCity,
            accountType:
              currentUser?.accountType ||
              (boardType === 'ponuda' ? 'samostalni-majstor' : 'trazim-pomoc'),
          });

        if (activeUser) {
          await syncUserProfileToFirestore(activeUser).catch(() => {});
          onGoogleVerifiedProfile?.(activeUser, !existingFsProfile);
        }
      }

      const verifiedFbUser = firebaseAuth.currentUser;
      if (!verifiedFbUser || !verifiedFbUser.emailVerified) {
        throw new Error(
          'Za upis oglasa u Firestore bazu potrebna je Google (Gmail) prijava.'
        );
      }

      if (!activeUser) {
        activeUser = buildFallbackUserProfileFromFirebase({
          name: trimmedContact,
          email: trimmedEmail,
          phone: normalizedPhone,
          city: trimmedCity,
          accountType:
            boardType === 'ponuda' ? 'samostalni-majstor' : 'trazim-pomoc',
        });
      }

      if (!activeUser) {
        throw new Error('Nije moguće kreirati profil oglašivača.');
      }

      const jobTitle = deriveJobTitle(trimmedDesc);
      const categoryName =
        CATEGORIES.find((c) => c.id === category)?.name || category;

      const isVerifiedFirm = Boolean(
        activeUser.isPro && activeUser.accountType === 'firma'
      );

      const preGeneratedJobId = generateFirestoreId('job');
      const nowIso = new Date().toISOString();
      const expiresAt = computeAdExpiresAt(nowIso);
      const trimmedMunicipality = municipality.trim() || undefined;
      const ownerDisplayName =
        trimmedContact || activeUser.companyName || activeUser.name;
      const finalNotificationEmail = (
        trimmedEmail ||
        verifiedFbUser.email ||
        activeUser.email
      ).trim();

      const jobDraftForEmail: JobPost = {
        id: preGeneratedJobId,
        authorUid: verifiedFbUser.uid,
        ownerId: verifiedFbUser.uid,
        ownerName: ownerDisplayName,
        ownerEmail: finalNotificationEmail,
        title: jobTitle,
        description: trimmedDesc,
        city: trimmedCity,
        municipality: trimmedMunicipality,
        category,
        subcategory: trimmedSubcategory,
        contact: trimmedContact,
        phone: normalizedPhone,
        budgetRsd: parsedBudget,
        createdAt: nowIso,
        expiresAt,
        offers: [],
        offersCount: 0,
        status: 'active',
        boardType,
        verifiedFirm: isVerifiedFirm || undefined,
        packageType: isVerifiedFirm ? 'biznis' : undefined,
        images: images.length > 0 ? images : undefined,
      };

      // Istovremeni upis u Firestore bazu za trenutni prikaz na sajtu + pokretanje potvrde na email administratoru i korisniku
      const [publishSettled, emailSettled] = await Promise.allSettled([
        onPublishJob(
          {
            id: preGeneratedJobId,
            title: jobTitle,
            description: trimmedDesc,
            city: trimmedCity,
            municipality: trimmedMunicipality,
            category,
            subcategory: trimmedSubcategory,
            contact: trimmedContact,
            phone: normalizedPhone,
            budgetRsd: parsedBudget,
            status: 'active',
            boardType,
            verifiedFirm: isVerifiedFirm || undefined,
            packageType: isVerifiedFirm ? 'biznis' : undefined,
            images: images.length > 0 ? images : undefined,
          },
          activeUser
        ),
        sendAdPublishedNotificationEmail({
          job: jobDraftForEmail,
          ownerEmail: finalNotificationEmail,
          ownerName: ownerDisplayName,
          categoryName,
        }),
      ]);

      if (publishSettled.status === 'rejected') {
        throw publishSettled.reason;
      }

      const createdJob = publishSettled.value;
      if (!createdJob) {
        setIsSubmitting(false);
        return;
      }

      const emailResult =
        emailSettled.status === 'fulfilled' ? emailSettled.value : null;

      setIsSubmitting(false);
      setLastPublishedJob(createdJob);
      setBoardType(null);
      setBoardValidationError(false);
      setCategory('');
      setSubcategory('');
      setDescription('');
      setMunicipality('');
      setBudgetInput('');
      setImages([]);
      setImageUploadError(null);
      setActiveTag(null);
      setCity(activeUser.city || trimmedCity);
      setContact(activeUser.companyName || activeUser.name || trimmedContact);
      setPhone(activeUser.phone || normalizedPhone);
      setEmail(activeUser.email || verifiedFbUser.email || trimmedEmail);

      if (emailResult?.success) {
        setSuccessMsg(
          `Oglas je odmah sačuvan u Firestore bazi i prikazan na sajtu, a potvrda je poslata na email administratora i korisnika (${finalNotificationEmail}).`
        );
      } else {
        setSuccessMsg(
          `Oglas je odmah sačuvan u Firestore bazi i prikazan na sajtu (slanje email potvrde nije uspelo u ovom trenutku).`
        );
      }
    } catch (err: unknown) {
      setIsSubmitting(false);
      const firebaseCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (
        firebaseCode === 'auth/popup-closed-by-user' ||
        firebaseCode === 'auth/cancelled-popup-request'
      ) {
        setErrorMsg(
          'Google prijava je prekinuta pre završetka. Prijavite se da bi oglas bio upisan u bazu.'
        );
        return;
      }
      if (firebaseCode === 'auth/popup-blocked') {
        const blockedMsg =
          'Pretraživač je blokirao iskačući prozor za Google prijavu. Kliknite na dugme za prijavu ispod.';
        setErrorMsg(blockedMsg);
        onOpenAuth(blockedMsg);
        return;
      }
      setErrorMsg(
        formatFirestoreUserError(
          err,
          'Došlo je do greške prilikom upisa oglasa u Firestore bazu. Pokušajte ponovo.'
        )
      );
    }
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setImageUploadError(null);
    const remainingSlots = MAX_JOB_IMAGES - images.length;
    if (remainingSlots <= 0) {
      setImageUploadError(
        `Možete dodati maksimalno ${MAX_JOB_IMAGES} fotografije po oglasu.`
      );
      e.target.value = '';
      return;
    }

    const selectedFiles = Array.from(fileList).slice(0, remainingSlots);
    if (fileList.length > remainingSlots) {
      setImageUploadError(
        `Dodate su prve ${remainingSlots} slike (maksimalno ${MAX_JOB_IMAGES} fotografije po oglasu).`
      );
    }

    setIsCompressingImages(true);
    const compressedResults: string[] = [];

    for (const file of selectedFiles) {
      try {
        const dataUrl = await compressImageToDataUrl(file);
        compressedResults.push(dataUrl);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Nije moguće obraditi jednu od odabranih slika.';
        setImageUploadError(message);
      }
    }

    if (compressedResults.length > 0) {
      setImages((prev) =>
        [...prev, ...compressedResults].slice(0, MAX_JOB_IMAGES)
      );
    }

    setIsCompressingImages(false);
    e.target.value = '';
  };

  const handleRemoveImage = (indexToRemove: number) => {
    setImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setImageUploadError(null);
  };

  return (
    <section
      id="objavi-posao"
      className="bg-white border-b border-slate-200/80 py-10 sm:py-14 lg:py-16"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Editorial Headline + Context + Visual */}
          <div className="lg:col-span-6 min-w-0 space-y-6">
            <div className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">
                Pomoć u komšiluku i pouzdani majstori · Srbija
              </p>
              <h1
                className="font-display font-extrabold tracking-tight text-slate-900 leading-[1.12] break-words [text-wrap:balance]"
                style={{ fontSize: 'clamp(1.85rem, 3.6vw, 3.1rem)' }}
              >
                {settings.heroTitle}
              </h1>
              <p className="text-base sm:text-[17px] leading-relaxed text-slate-600 max-w-xl">
                {settings.heroSubtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600 pt-1">
              <span className="font-medium text-slate-800">Besplatna objava oglasa</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>Ponude majstora i komšija</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>Cene isključivo u RSD</span>
            </div>

            {/* Editorial Photography Card */}
            <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9]">
              {!imageFailed ? (
                <img
                  src="/src/assets/images/hero_home_help_1796295446354.jpg"
                  alt="Majstor postavlja okruglo ogledalo na zid u svetlom stanu"
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-orange-50 p-6 text-center">
                  <Wrench className="w-10 h-10 text-orange-500 mb-3" aria-hidden="true" />
                  <p className="font-display font-semibold text-slate-800">
                    Brza pomoć za sve kućne i svakodnevne poslove
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent p-4 sm:p-5">
                <p className="text-xs sm:text-sm font-medium text-white">
                  Bez fiksnih satnica — svako šalje svoju ukupnu ponudu u dinarima za vaš zadatak.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Box "Objavi šta ti treba" */}
          <div className="lg:col-span-6 min-w-0">
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-5 sm:p-7 shadow-xs">
              <div className="flex items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-200/80">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    Objavi šta ti treba
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Opiši zadatak za 30 sekundi i sačekaj ponude u RSD.
                  </p>
                </div>
                <PlusCircle
                  className="w-6 h-6 text-[#F97316] shrink-0"
                  aria-hidden="true"
                />
              </div>

              {!hasVerifiedFirebaseAuth && (
                <div className="mb-5 bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs sm:text-[13px] text-amber-950">
                    <Lock
                      className="w-4 h-4 text-amber-600 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-bold">
                        {currentUser
                          ? 'Potrebna je Google potvrda za upis u bazu'
                          : 'Za objavu oglasa neophodna je Google prijava'}
                      </p>
                      <p className="text-amber-900/90 mt-0.5 leading-relaxed">
                        Prijavite se jednim klikom putem Google (Gmail) naloga (ili kliknite Objavi ispod pa potvrdite u prozoru) radi direktnog upisa u bazu.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
                    <button
                      type="button"
                      disabled={isInlineGoogleLoading}
                      onClick={handleInlineGoogleSignIn}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[#14366E] hover:bg-[#0F2A57] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isInlineGoogleLoading
                        ? 'Povezivanje...'
                        : 'Prijavi se putem Google-a'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenAuth(
                          'Prijava putem Google (Gmail) naloga je neophodna za upis oglasa u Firestore bazu.'
                        )
                      }
                      className="px-2.5 py-2 text-xs font-medium text-[#14366E] hover:bg-amber-100/70 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Ostale opcije
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {/* Obavezan izbor tipa objave: Tražim majstora/pomoć vs Nudim usluge kao majstor ili firma */}
                <div
                  ref={boardSelectorRef}
                  role="radiogroup"
                  aria-label="Izaberi tip objave"
                  aria-required="true"
                  className={`space-y-2 rounded-xl transition-colors ${
                    boardValidationError
                      ? 'p-2.5 bg-red-50/70 border border-red-300'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                      Izaberi tip objave <span className="text-orange-600">*</span>
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {boardType
                        ? boardType === 'ponuda'
                          ? 'Izabrano: Ponuda usluga'
                          : 'Izabrano: Potražnja pomoći'
                        : 'Obavezan izbor'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={boardType === 'potraznja'}
                      onClick={() => {
                        setBoardType('potraznja');
                        setBoardValidationError(false);
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        boardType === 'potraznja'
                          ? 'bg-orange-50 border-[#F97316] ring-2 ring-[#F97316]/30 shadow-2xs'
                          : 'bg-white border-slate-200 hover:border-orange-300'
                      }`}
                    >
                      <Search
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          boardType === 'potraznja' ? 'text-[#EA580C]' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <div
                          className={`text-xs sm:text-[13px] font-bold leading-snug ${
                            boardType === 'potraznja' ? 'text-slate-900' : 'text-slate-700'
                          }`}
                        >
                          Tražim majstora/pomoć
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Objavi u Potražnju i glavnu listu
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={boardType === 'ponuda'}
                      onClick={() => {
                        setBoardType('ponuda');
                        setBoardValidationError(false);
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className={`flex items-start gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        boardType === 'ponuda'
                          ? 'bg-blue-50 border-[#14366E] ring-2 ring-[#14366E]/25 shadow-2xs'
                          : 'bg-white border-slate-200 hover:border-[#14366E]/50'
                      }`}
                    >
                      <Briefcase
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          boardType === 'ponuda' ? 'text-[#14366E]' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <div
                          className={`text-xs sm:text-[13px] font-bold leading-snug ${
                            boardType === 'ponuda' ? 'text-[#14366E]' : 'text-slate-700'
                          }`}
                        >
                          Nudim usluge kao majstor ili firma
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Objavi u Ponudu majstora i glavnu listu
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="job-description"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    {boardType === 'ponuda'
                      ? 'Opis vaših usluga i iskustva'
                      : 'Opis posla'}
                  </label>
                  <textarea
                    ref={descriptionInputRef}
                    id="job-description"
                    rows={3}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={
                      boardType === 'ponuda'
                        ? 'Opišite koje radove izvodite, koliko iskustva imate, koju opremu koristite i u kom delu grada radite...'
                        : 'Potrebno kačenje ogledala u hodniku, šetanje psa od 17h ili pomoć oko pakovanja kutija za selidbu...'
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                {/* Otpremanje do 3 fotografije sa thumbnail pregledom */}
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="space-y-0.5">
                      <label
                        htmlFor="job-images-upload"
                        className="block text-xs sm:text-sm font-semibold text-slate-800"
                      >
                        Fotografije ({images.length}/{MAX_JOB_IMAGES})
                      </label>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {boardType === 'ponuda'
                          ? 'Dodaj slike svojih radova ili opreme (opciono, do 3 slike) — npr. završeni radovi, čelične konstrukcije, kupatilo ili vozilo.'
                          : 'Dodaj slike problema ili prostora (opciono, do 3 slike) — npr. slika zida za krečenje, dvorišta za behaton ili kvara, da majstori lakše procene posao.'}
                      </p>
                    </div>

                    <input
                      ref={fileInputRef}
                      id="job-images-upload"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      multiple
                      disabled={
                        isCompressingImages || images.length >= MAX_JOB_IMAGES
                      }
                      onChange={handleImageSelect}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      disabled={
                        isCompressingImages || images.length >= MAX_JOB_IMAGES
                      }
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#14366E] bg-slate-100 hover:bg-orange-50 hover:text-[#EA580C] border border-slate-300 hover:border-orange-300 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {isCompressingImages
                          ? 'Obrada slika...'
                          : images.length >= MAX_JOB_IMAGES
                            ? 'Maksimum 3 slike'
                            : 'Dodaj fotografije'}
                      </span>
                    </button>
                  </div>

                  {imageUploadError && (
                    <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
                      {imageUploadError}
                    </p>
                  )}

                  {images.length > 0 && (
                    <div className="grid grid-cols-3 gap-2.5 pt-1">
                      {images.map((src, idx) => (
                        <div
                          key={`upload-thumb-${idx}`}
                          className="relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                        >
                          <img
                            src={src}
                            alt={`Odabrana fotografija ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(idx)}
                            aria-label={`Ukloni fotografiju ${idx + 1}`}
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/80 hover:bg-red-600 text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="job-city"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      Grad ili mesto
                    </label>
                    <CityAutocompleteInput
                      id="job-city"
                      value={city}
                      onChange={(nextCity) => {
                        setCity(nextCity);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Počni da kucaš grad..."
                      variant="form"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="job-municipality"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      Opština ili deo grada (opciono)
                    </label>
                    <div className="relative">
                      <MapPin
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="job-municipality"
                        type="text"
                        value={municipality}
                        onChange={(e) => setMunicipality(e.target.value)}
                        placeholder="Npr. Vračar, Liman, Medijana..."
                        className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="job-category"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      Kategorija posla / usluge <span className="text-orange-600">*</span>
                    </label>
                    <select
                      id="job-category"
                      required
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value as CategoryId | '');
                        setSubcategory('');
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    >
                      <option value="">Izaberi kategoriju...</option>
                      {CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="job-subcategory"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      Potkategorija <span className="text-orange-600">*</span>
                    </label>
                    <select
                      id="job-subcategory"
                      required
                      disabled={!category}
                      value={subcategory}
                      onChange={(e) => {
                        setSubcategory(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    >
                      <option value="">
                        {category
                          ? 'Izaberi potkategoriju...'
                          : 'Prvo izaberi kategoriju'}
                      </option>
                      {availableSubcategories.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="job-contact"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {boardType === 'ponuda'
                        ? 'Ime majstora ili naziv firme *'
                        : 'Vaše ime ili nadimak *'}
                    </label>
                    <input
                      id="job-contact"
                      type="text"
                      value={contact}
                      onChange={(e) => {
                        setContact(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder={
                        boardType === 'ponuda'
                          ? 'Npr. Bravarija Milan'
                          : 'Npr. Marko P.'
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="job-phone"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      Broj telefona <span className="text-orange-600">*</span>
                    </label>
                    <div className="relative">
                      <Phone
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="job-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="Npr. 064 123 4567"
                        className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                      />
                    </div>
                    {normalizePhoneToInternational(phone) && (
                      <p className="text-[11px] text-emerald-700 mt-1 tabular-nums">
                        Međunarodni format (Viber/WhatsApp):{' '}
                        <strong>{normalizePhoneToInternational(phone)}</strong>
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="job-budget"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {boardType === 'ponuda'
                        ? 'Okvirna cena u RSD (opciono)'
                        : 'Okvirni budžet u RSD (opciono)'}
                    </label>
                    <div className="relative">
                      <input
                        id="job-budget"
                        type="number"
                        min={100}
                        step={100}
                        value={budgetInput}
                        onChange={(e) => setBudgetInput(e.target.value)}
                        placeholder="Npr. 2000 (prazno = dogovor)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 pr-14 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 tabular-nums focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 pointer-events-none">
                        RSD
                      </span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="job-email"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      E-mail za potvrdu objave <span className="text-orange-600">*</span>
                    </label>
                    <div className="relative">
                      <Mail
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="job-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="vas.email@gmail.com"
                        className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Potvrda objave stiže korisniku i administratoru.
                    </p>
                  </div>
                </div>

                {errorMsg && (
                  <p
                    role="alert"
                    className="text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                  >
                    {errorMsg}
                  </p>
                )}

                {successMsg && (
                  <div
                    role="status"
                    className="space-y-2.5 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                      <div>
                        <p>{successMsg}</p>
                        {lastPublishedJob && (
                          <p className="text-xs text-emerald-700 mt-1">
                            Vaš oglas je odmah sačuvan kao <strong>Aktivan</strong> i vidljiv i na glavnoj listi i u izabranoj sekciji.
                          </p>
                        )}
                      </div>
                    </div>
                    {lastPublishedJob && onViewPublishedAd && (
                      <div className="flex flex-wrap gap-2 pl-6">
                        <button
                          type="button"
                          onClick={() => onViewPublishedAd(lastPublishedJob, 'board')}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors cursor-pointer"
                        >
                          Pogledaj na glavnoj listi aktivnih oglasa
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewPublishedAd(lastPublishedJob, 'category')}
                          className="px-3 py-1.5 text-xs font-semibold text-emerald-900 bg-white hover:bg-emerald-100 border border-emerald-300 rounded-md transition-colors cursor-pointer"
                        >
                          {lastPublishedJob.boardType === 'ponuda'
                            ? 'Otvori u Ponudi majstora (sekcija)'
                            : 'Otvori u Potražnji (sekcija)'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-5 rounded-lg bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white font-semibold text-base shadow-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
                >
                  {isSubmitting
                    ? 'Slanje oglasa...'
                    : boardType === 'ponuda'
                      ? 'Objavi uslugu u Ponudu majstora'
                      : boardType === 'potraznja'
                        ? 'Objavi oglas u Potražnju'
                        : 'Objavi oglas'}
                </button>
              </form>

              {/* Brzi tagovi */}
              <div className="mt-5 pt-4 border-t border-slate-200/80">
                <p className="text-xs font-medium text-slate-500 mb-2.5">
                  Brzi izbor — klikni da automatski popuniš opis posla:
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_TAGS.map((tag) => {
                    const isSelected = activeTag === tag.label;
                    return (
                      <button
                        key={tag.label}
                        type="button"
                        onClick={() => handleQuickTagClick(tag.label)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isSelected
                            ? 'bg-orange-500 text-white border-orange-500'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300 hover:text-orange-700 hover:bg-orange-50/60'
                        }`}
                      >
                        {tag.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
