import React, { useEffect, useState } from 'react';
import { CheckCircle2, Tag, X } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { CATEGORIES, EMPLOYER_PACKAGES } from '../data/initialData';
import { firebaseAuth, googleAuthProvider } from '../firebase';
import { CityAutocompleteInput } from './CityAutocompleteInput';
import {
  CategoryId,
  CityName,
  computeAdExpiresAt,
  JobBoardType,
  JobPost,
  normalizePhoneToInternational,
  PackageId,
  PromoApplication,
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
  sendAdPublishedNotificationEmail,
  submitToWeb3Forms,
  SUCCESS_FORM_MESSAGE,
} from '../utils/web3forms';

interface PromoPackageModalProps {
  initialPackageId: PackageId;
  currentUser: UserProfile | null;
  isFirebaseVerified?: boolean;
  onClose: () => void;
  onOpenAuth: (notice?: string) => void;
  onGoogleVerifiedProfile?: (
    user: UserProfile,
    isNewRegistration?: boolean
  ) => void;
  onSubmitApplication: (
    application: Omit<PromoApplication, 'id' | 'createdAt'>,
    optionalJob?: Omit<JobPost, 'id' | 'createdAt' | 'offers'> & {
      id?: string;
    },
    authorOverride?: UserProfile
  ) => Promise<JobPost | null>;
}

export const PromoPackageModal: React.FC<PromoPackageModalProps> = ({
  initialPackageId,
  currentUser,
  isFirebaseVerified,
  onClose,
  onOpenAuth,
  onGoogleVerifiedProfile,
  onSubmitApplication,
}) => {
  const hasVerifiedFirebaseAuth = Boolean(
    isFirebaseVerified || firebaseAuth.currentUser?.emailVerified
  );
  const [packageId, setPackageId] = useState<PackageId>(initialPackageId);
  const [employerName, setEmployerName] = useState(
    currentUser?.companyName || currentUser?.name || ''
  );
  const [contact, setContact] = useState(
    currentUser
      ? [currentUser.phone, currentUser.email].filter(Boolean).join(' / ')
      : ''
  );
  const [city, setCity] = useState<CityName>(currentUser?.city || '');
  const [note, setNote] = useState('');
  const [referralCode, setReferralCode] = useState('');

  // Opcija za odmah postavljanje oglasa uz izabrani paket
  const [publishNow, setPublishNow] = useState(
    Boolean(currentUser) && initialPackageId !== 'biznis'
  );
  const [publishBoardType, setPublishBoardType] = useState<JobBoardType | null>(
    null
  );
  const [jobDescription, setJobDescription] = useState('');
  const [jobPhone, setJobPhone] = useState(currentUser?.phone || '');
  const [jobEmail, setJobEmail] = useState(
    currentUser?.email || firebaseAuth.currentUser?.email || ''
  );
  const [category, setCategory] = useState<CategoryId | ''>('');
  const [subcategory, setSubcategory] = useState('');
  const [budgetInput, setBudgetInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedPromoCat = CATEGORIES.find((c) => c.id === category) || null;
  const availablePromoSubcategories = selectedPromoCat?.subcategories || [];

  useEffect(() => {
    if (!currentUser) return;
    setEmployerName((prev) => prev || currentUser.companyName || currentUser.name || '');
    setContact(
      (prev) =>
        prev ||
        [currentUser.phone, currentUser.email].filter(Boolean).join(' / ')
    );
    setCity((prev) => prev || currentUser.city || '');
    setJobPhone((prev) => prev || currentUser.phone || '');
    setJobEmail(
      (prev) =>
        prev || currentUser.email || firebaseAuth.currentUser?.email || ''
    );
  }, [currentUser]);

  const isPaidPromoPackage =
    packageId === 'istaknuti' || packageId === 'biznis';

  const selectedPackage =
    EMPLOYER_PACKAGES.find((p) => p.id === packageId) || EMPLOYER_PACKAGES[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (employerName.trim().length < 2) {
      setErrorMsg('Unesite vaše ime, prezime ili naziv firme (najmanje 2 karaktera).');
      return;
    }
    if (contact.trim().length < 4) {
      setErrorMsg('Unesite kontakt telefon ili mejl adresu.');
      return;
    }
    if (city.trim().length < 2) {
      setErrorMsg('Unesite grad ili mesto (najmanje 2 slova).');
      return;
    }

    let validatedDesc = '';
    let validatedPhone = '';
    let validatedEmail = '';
    let validatedBudget: number | null = null;

    if (publishNow) {
      if (!publishBoardType) {
        setErrorMsg(
          'Obavezno izaberite da li tražite majstora/pomoć ili nudite usluge kao majstor ili firma.'
        );
        return;
      }
      if (!category) {
        setErrorMsg('Obavezno izaberite kategoriju posla ili usluge.');
        return;
      }
      if (!subcategory.trim()) {
        setErrorMsg('Obavezno izaberite potkategoriju za izabranu kategoriju.');
        return;
      }

      validatedDesc = jobDescription.trim();
      if (validatedDesc.length < 10 || validatedDesc.length > 3000) {
        setErrorMsg(
          'Ako želite odmah da objavite oglas, opišite posao između 10 i 3000 karaktera (ili odčekirajte opciju).'
        );
        return;
      }

      const candidatePhone = jobPhone.trim() || contact.trim();
      const normalizedJobPhone = normalizePhoneToInternational(candidatePhone);
      if (!normalizedJobPhone) {
        setErrorMsg(
          'Unesite ispravan broj telefona za oglas (npr. 064 123 4567) kako bi klijenti mogli da vas pozovu ili kontaktiraju na Viber/WhatsApp.'
        );
        return;
      }
      validatedPhone = normalizedJobPhone;

      validatedEmail = (
        jobEmail.trim() ||
        currentUser?.email ||
        firebaseAuth.currentUser?.email ||
        ''
      ).trim();
      if (!validatedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(validatedEmail)) {
        setErrorMsg('Unesite ispravnu e-mail adresu za slanje potvrde objave oglasa.');
        return;
      }

      if (budgetInput.trim() !== '') {
        const numeric = Number(budgetInput.replace(/\D/g, ''));
        if (Number.isNaN(numeric) || numeric <= 0 || numeric > 100000000) {
          setErrorMsg('Okvirni budžet mora biti pozitivan iznos u dinarima (RSD).');
          return;
        }
        validatedBudget = numeric;
      }
    }

    setIsSubmitting(true);

    let optionalJob:
      | (Omit<JobPost, 'id' | 'createdAt' | 'offers'> & { id?: string })
      | undefined;
    let draftJobForEmail: JobPost | null = null;
    let trimmedJobEmail = validatedEmail;
    let activeUser: UserProfile | undefined = currentUser || undefined;

    try {
      if (publishNow) {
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
          const resolved =
            existingFsProfile ||
            buildFallbackUserProfileFromFirebase({
              ...currentUser,
              name: employerName.trim() || credential.user.displayName || 'Korisnik',
              email: credential.user.email || validatedEmail,
              phone: validatedPhone,
              city: city.trim(),
              accountType:
                currentUser?.accountType ||
                (publishBoardType === 'ponuda'
                  ? 'samostalni-majstor'
                  : 'trazim-pomoc'),
            });
          if (resolved) {
            await syncUserProfileToFirestore(resolved).catch(() => {});
            onGoogleVerifiedProfile?.(resolved, !existingFsProfile);
            activeUser = resolved;
          }
        }

        const verifiedFbUser = firebaseAuth.currentUser;
        if (!verifiedFbUser || !verifiedFbUser.emailVerified) {
          throw new Error(
            'Kreiranje i objavljivanje oglasa zahteva prijavu putem Google (Gmail) naloga.'
          );
        }

        if (!activeUser) {
          activeUser =
            buildFallbackUserProfileFromFirebase({
              name: employerName.trim(),
              email: validatedEmail || verifiedFbUser.email || '',
              phone: validatedPhone,
              city: city.trim(),
              accountType:
                publishBoardType === 'ponuda'
                  ? 'samostalni-majstor'
                  : 'trazim-pomoc',
            }) || undefined;
        }

        trimmedJobEmail = (
          validatedEmail ||
          verifiedFbUser.email ||
          activeUser?.email ||
          ''
        ).trim();

        const firstSentence =
          validatedDesc.split(/[.!?\n]/)[0]?.trim() || validatedDesc;
        const derivedTitle =
          firstSentence.length <= 68
            ? firstSentence
            : `${firstSentence.slice(0, 65).trim()}...`;

        const preGeneratedJobId = generateFirestoreId('job');
        const nowIso = new Date().toISOString();
        const chosenCategory = category as CategoryId;
        const chosenSubcategory = subcategory.trim();
        const chosenBoard: JobBoardType = publishBoardType || 'potraznja';

        optionalJob = {
          id: preGeneratedJobId,
          title: derivedTitle,
          description: validatedDesc,
          city: city.trim(),
          category: chosenCategory,
          subcategory: chosenSubcategory,
          contact: employerName.trim(),
          phone: validatedPhone,
          budgetRsd: validatedBudget,
          isFeatured: packageId === 'istaknuti' || packageId === 'biznis',
          packageType: packageId,
          boardType: chosenBoard,
          verifiedFirm: packageId === 'biznis' ? true : undefined,
        };

        draftJobForEmail = {
          id: preGeneratedJobId,
          authorUid: verifiedFbUser.uid,
          ownerId: verifiedFbUser.uid,
          ownerName: employerName.trim(),
          ownerEmail: trimmedJobEmail,
          title: derivedTitle,
          description: validatedDesc,
          city: city.trim(),
          category: chosenCategory,
          subcategory: chosenSubcategory,
          contact: employerName.trim(),
          phone: validatedPhone,
          budgetRsd: validatedBudget,
          createdAt: nowIso,
          expiresAt: computeAdExpiresAt(nowIso),
          offers: [],
          offersCount: 0,
          status: 'active',
          isFeatured: packageId === 'istaknuti' || packageId === 'biznis',
          packageType: packageId,
          boardType: chosenBoard,
          verifiedFirm: packageId === 'biznis' ? true : undefined,
        };
      }

      const normalizedReferralCode =
        isPaidPromoPackage && referralCode.trim() !== ''
          ? referralCode.trim().toUpperCase()
          : undefined;

      const promoPayload: Omit<PromoApplication, 'id' | 'createdAt'> = {
        employerName: employerName.trim(),
        contact: contact.trim(),
        city: city.trim(),
        packageId,
        packageName: selectedPackage.name,
        note: note.trim() || undefined,
        referralCode: normalizedReferralCode,
        referralApproved: false,
      };

      const promoEmailPromise = submitToWeb3Forms({
        tip_forme: 'Prijava poslodavca za promo paket',
        from_name: employerName.trim(),
        poslodavac: employerName.trim(),
        kontakt: contact.trim(),
        grad: city.trim(),
        paket: selectedPackage.name,
        kod_za_preporuku: normalizedReferralCode || 'Nije unet',
        napomena: note.trim() || undefined,
        objavljen_oglas: optionalJob ? optionalJob.description : 'Ne',
        budzet_rsd:
          optionalJob && optionalJob.budgetRsd
            ? `${optionalJob.budgetRsd} RSD`
            : undefined,
      });

      const adEmailPromise =
        draftJobForEmail && trimmedJobEmail
          ? sendAdPublishedNotificationEmail({
              job: draftJobForEmail,
              ownerEmail: trimmedJobEmail,
              ownerName: employerName.trim(),
              categoryName:
                CATEGORIES.find((c) => c.id === draftJobForEmail!.category)
                  ?.name || draftJobForEmail.category,
            })
          : Promise.resolve(null);

      // Istovremeni upis u Firestore bazu + slanje potvrde na email administratoru i korisniku
      const [submitSettled] = await Promise.allSettled([
        onSubmitApplication(promoPayload, optionalJob, activeUser),
        promoEmailPromise,
        adEmailPromise,
      ]);

      if (submitSettled.status === 'rejected') {
        throw submitSettled.reason;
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
          'Google prijava je prekinuta. Prijavite se putem Google naloga da biste objavili oglas.'
        );
        return;
      }
      if (firebaseCode === 'auth/popup-blocked') {
        const blockedMsg =
          'Pretraživač je blokirao prozor za Google prijavu. Prijavite se kroz prozor za prijavu.';
        setErrorMsg(blockedMsg);
        onOpenAuth(blockedMsg);
        return;
      }
      setErrorMsg(
        formatFirestoreUserError(
          err,
          'Došlo je do greške prilikom slanja prijave u Firestore bazu.'
        )
      );
      return;
    }

    setIsSubmitting(false);
    setEmployerName('');
    setContact('');
    setCity('');
    setNote('');
    setReferralCode('');
    setJobDescription('');
    setJobPhone('');
    setJobEmail(currentUser?.email || firebaseAuth.currentUser?.email || '');
    setBudgetInput('');
    setSuccessMsg(
      draftJobForEmail && trimmedJobEmail
        ? `Oglas je odmah sačuvan u Firestore bazi i prikazan na sajtu, a potvrda je poslata na email administratora i korisnika (${trimmedJobEmail}).`
        : SUCCESS_FORM_MESSAGE
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-[#14366E] text-white flex items-center justify-between gap-4">
          <div>
            <h2 id="promo-modal-title" className="font-display text-lg font-bold">
              Aktivacija paketa: {selectedPackage.name}
            </h2>
            <p className="text-xs text-slate-200 mt-0.5">
              {selectedPackage.promoPriceLabel} · {selectedPackage.regularPriceLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zatvori prozor"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 max-h-[82vh] overflow-y-auto space-y-4">
          <div className="bg-orange-50/80 border border-orange-200 rounded-lg px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-orange-950">
            <CheckCircle2 className="w-4 h-4 text-orange-600 mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Prvi mesec je <strong>0 RSD</strong>, a narednih <strong>6 meseci imate 50% popusta</strong> bez skrivenih troškova. Izaberi paket i po želji odmah postavi svoj prvi oglas.
            </span>
          </div>

          <div>
            <label
              htmlFor="promo-package-select"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Izabrani paket
            </label>
            <select
              id="promo-package-select"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value as PackageId)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            >
              {EMPLOYER_PACKAGES.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.name} — {pkg.promoPriceLabel} ({pkg.regularPriceLabel})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="promo-employer-name"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Ime ili naziv firme
              </label>
              <input
                id="promo-employer-name"
                type="text"
                value={employerName}
                onChange={(e) => setEmployerName(e.target.value)}
                placeholder="Npr. Milan / Servis Plus d.o.o."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="promo-contact"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Telefon ili email
              </label>
              <input
                id="promo-contact"
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="064 123 4567 ili firma@mail.rs"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="promo-city"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Grad ili mesto
              </label>
              <CityAutocompleteInput
                id="promo-city"
                value={city}
                onChange={setCity}
                placeholder="Počni da kucaš grad..."
                variant="form"
              />
            </div>

            <div>
              <label
                htmlFor="promo-note"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Kratka napomena (opciono)
              </label>
              <input
                id="promo-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Npr. Planiramo više oglasa mesečno"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
          </div>

          {isPaidPromoPackage && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
              <label
                htmlFor="promo-referral-code"
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-800"
              >
                <Tag className="w-4 h-4 text-[#F97316] shrink-0" aria-hidden="true" />
                <span>
                  Imaš kod za preporuku od kolege? (Unesi kod za 20% popusta)
                </span>
              </label>
              <input
                id="promo-referral-code"
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="Npr. MAJSTORTEKA-MARKO20"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold tracking-wide text-slate-900 placeholder:font-normal placeholder:tracking-normal focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
              <p className="text-xs text-slate-500">
                Opciono — popust se odobrava nakon potvrde zakupa plaćenog paketa.
              </p>
            </div>
          )}

          <div className="pt-2 border-t border-slate-200">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={publishNow}
                onChange={(e) => setPublishNow(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-[#F97316] focus:ring-[#F97316]"
              />
              <span className="text-sm font-semibold text-slate-800">
                Odmah objavi i moj oglas za posao uz ovaj paket
                {packageId !== 'start' ? ' (biće istaknut na vrhu liste)' : ''}
              </span>
            </label>

            {!hasVerifiedFirebaseAuth && publishNow && (
              <div className="mt-2.5 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Objava oglasa u bazu zahteva Google (Gmail) prijavu — možete se prijaviti odmah ili kliknuti na dugme ispod.
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onOpenAuth(
                      'Prijava putem Google (Gmail) naloga je neophodna za upis oglasa u Firestore bazu.'
                    )
                  }
                  className="font-semibold text-[#14366E] underline hover:text-[#F97316] cursor-pointer"
                >
                  Prijavi se
                </button>
              </div>
            )}

            {publishNow && (
              <div className="mt-3.5 space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Gde se oglas objavljuje?
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPublishBoardType('potraznja')}
                      className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-colors cursor-pointer ${
                        publishBoardType === 'potraznja'
                          ? 'bg-orange-50 border-[#F97316] text-orange-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Tražim majstora/pomoć (Potražnja)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPublishBoardType('ponuda')}
                      className={`px-3 py-2 text-xs font-semibold rounded-lg border text-left transition-colors cursor-pointer ${
                        publishBoardType === 'ponuda'
                          ? 'bg-blue-50 border-[#14366E] text-[#14366E]'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      Nudim usluge kao majstor ili firma
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="promo-job-desc"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {publishBoardType === 'ponuda'
                      ? 'Opis usluga i iskustva'
                      : 'Opis posla'}
                  </label>
                  <textarea
                    id="promo-job-desc"
                    rows={3}
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Opiši šta ti treba (npr. Montaža kuhinjskih elemenata, čišćenje poslovnog prostora...)"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="promo-job-cat"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Kategorija <span className="text-orange-600">*</span>
                    </label>
                    <select
                      id="promo-job-cat"
                      required={publishNow}
                      value={category}
                      onChange={(e) => {
                        setCategory(e.target.value as CategoryId | '');
                        setSubcategory('');
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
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
                      htmlFor="promo-job-subcat"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Potkategorija <span className="text-orange-600">*</span>
                    </label>
                    <select
                      id="promo-job-subcat"
                      required={publishNow}
                      disabled={!category}
                      value={subcategory}
                      onChange={(e) => setSubcategory(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 disabled:text-slate-400 px-3 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    >
                      <option value="">
                        {category
                          ? 'Izaberi potkategoriju...'
                          : 'Prvo izaberi kategoriju'}
                      </option>
                      {availablePromoSubcategories.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="promo-job-budget"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Okvirni budžet u RSD (opciono)
                  </label>
                  <input
                    id="promo-job-budget"
                    type="number"
                    min={100}
                    step={100}
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    placeholder="Npr. 3000"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="promo-job-phone"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Broj telefona za oglas <span className="text-orange-600">*</span>
                    </label>
                    <input
                      id="promo-job-phone"
                      type="tel"
                      required={publishNow}
                      value={jobPhone}
                      onChange={(e) => setJobPhone(e.target.value)}
                      placeholder="Npr. 064 123 4567"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                    {normalizePhoneToInternational(jobPhone) && (
                      <p className="text-[11px] text-emerald-700 mt-1 tabular-nums">
                        Međunarodni format (Viber/WhatsApp):{' '}
                        <strong>{normalizePhoneToInternational(jobPhone)}</strong>
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="promo-job-email"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      E-mail za potvrdu objave <span className="text-orange-600">*</span>
                    </label>
                    <input
                      id="promo-job-email"
                      type="email"
                      required={publishNow}
                      value={jobEmail}
                      onChange={(e) => setJobEmail(e.target.value)}
                      placeholder="vas.email@gmail.com"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Potvrda se šalje korisniku i administratoru.
                    </p>
                  </div>
                </div>
              </div>
            )}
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
              className="flex items-start gap-2.5 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              {successMsg ? 'Zatvori' : 'Odustani'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 rounded-lg cursor-pointer"
            >
              {isSubmitting
                ? 'Slanje...'
                : publishNow
                ? 'Aktiviraj paket i objavi'
                : 'Aktiviraj promo paket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
