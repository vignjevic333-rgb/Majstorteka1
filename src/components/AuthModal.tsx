import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Copy,
  Crown,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { firebaseAuth, googleAuthProvider } from '../firebase';
import { CityAutocompleteInput } from './CityAutocompleteInput';
import {
  AccountType,
  AuthMethod,
  CityName,
  EXPIRY_REMINDER_DAYS,
  getAdRemainingDays,
  JobPost,
  normalizePhoneToInternational,
  UserProfile,
} from '../types/poslomat';
import {
  authenticateWithGoogleOnServer,
  completeGoogleRegistrationOnServer,
} from '../utils/api';
import {
  buildFallbackUserProfileFromFirebase,
  fetchUserProfileFromFirestore,
  formatFirestoreUserError,
  syncUserProfileToFirestore,
} from '../utils/firestoreJobs';
import {
  submitToWeb3Forms,
  SUCCESS_FORM_MESSAGE,
} from '../utils/web3forms';

interface AuthModalProps {
  currentUser: UserProfile | null;
  isFirebaseVerified?: boolean;
  userJobs?: JobPost[];
  noticeMessage?: string | null;
  onClose: () => void;
  onOpenMyAds?: () => void;
  onRenewJob?: (jobId: string) => void;
  onEditJob?: (job: JobPost) => void;
  onDeleteJob?: (jobId: string) => void;
  onRegisterUser: (data: {
    name: string;
    email: string;
    phone: string;
    city: string;
    accountType: AccountType;
    companyName?: string;
    pib?: string;
    wantsNotifications: boolean;
    authMethod?: AuthMethod;
  }) => Promise<UserProfile>;
  onExistingLogin: (
    identifier: string,
    pin: string
  ) => Promise<{
    success: boolean;
    user?: UserProfile;
    error?: string;
    notFound?: boolean;
  }>;
  onGoogleAuthSuccess: (
    user: UserProfile,
    isNewRegistration?: boolean
  ) => void;
  onLogout: () => void;
}

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  'trazim-pomoc': 'Tražim pomoć',
  'samostalni-majstor': 'Majstor i vršilac usluga',
  firma: 'Firma / Agencija',
};

const AUTH_METHOD_LABELS: Record<AuthMethod, string> = {
  google: 'Google (Gmail)',
  apple: 'Apple nalog',
  telefon: 'Broj telefona (Viber / SMS)',
  standard: 'Standardna registracija',
};

export const AuthModal: React.FC<AuthModalProps> = ({
  currentUser,
  isFirebaseVerified,
  userJobs = [],
  noticeMessage,
  onClose,
  onOpenMyAds,
  onRenewJob,
  onEditJob,
  onDeleteJob,
  onRegisterUser,
  onExistingLogin,
  onGoogleAuthSuccess,
  onLogout,
}) => {
  const hasVerifiedFirebaseAuth =
    isFirebaseVerified ?? Boolean(firebaseAuth.currentUser?.emailVerified);
  const [activeTab, setActiveTab] = useState<'register' | 'pin'>(
    currentUser?.isPro && !noticeMessage ? 'pin' : 'register'
  );

  // Tab 1: Brza registracija
  const [authMethod, setAuthMethod] = useState<AuthMethod>(
    currentUser?.authMethod || 'standard'
  );
  const [accountType, setAccountType] = useState<AccountType>(
    currentUser?.accountType || 'trazim-pomoc'
  );
  const [companyName, setCompanyName] = useState(
    currentUser?.companyName || ''
  );
  const [pib, setPib] = useState(currentUser?.pib || '');
  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [city, setCity] = useState<CityName>(currentUser?.city || '');
  const [wantsNotifications, setWantsNotifications] = useState<boolean>(
    currentUser?.wantsNotifications ?? true
  );
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Streamlined Google Sign-In / 2-field Onboarding State
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [googlePendingProfile, setGooglePendingProfile] = useState<{
    email: string;
    name: string;
    idToken: string;
  } | null>(null);

  // Tab 2: Prijava na postojeći nalog
  const [pinIdentifier, setPinIdentifier] = useState(
    currentUser?.email || currentUser?.phone || ''
  );
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinNotFound, setPinNotFound] = useState(false);
  const [loginSuccessUser, setLoginSuccessUser] = useState<UserProfile | null>(
    currentUser?.isPro ? currentUser : null
  );
  const [copiedRefCode, setCopiedRefCode] = useState(false);

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);

  const handleGoogleAuthClick = async () => {
    setRegError(null);
    setPinError(null);
    setRegSuccess(null);
    setIsGoogleLoading(true);

    try {
      const credential = await signInWithPopup(firebaseAuth, googleAuthProvider);
      const idToken = await credential.user.getIdToken();

      const [fsProfile, serverResult] = await Promise.all([
        fetchUserProfileFromFirestore(credential.user.uid).catch(() => null),
        authenticateWithGoogleOnServer(idToken).catch(() => null),
      ]);

      const resolvedExistingProfile =
        fsProfile &&
        fsProfile.city.trim().length >= 2 &&
        fsProfile.phone.trim().length >= 6
          ? fsProfile
          : serverResult && serverResult.exists
            ? {
                ...serverResult.user,
                id: credential.user.uid,
                authMethod: 'google' as const,
              }
            : null;

      if (resolvedExistingProfile) {
        await syncUserProfileToFirestore(resolvedExistingProfile).catch(
          () => {}
        );
        setIsGoogleLoading(false);
        onGoogleAuthSuccess(resolvedExistingProfile, false);
        return;
      }

      // Ako korisnik već ima lokalno popunjen grad i telefon u trenutnoj sesiji, automatski dovrši profil
      if (
        currentUser &&
        currentUser.city.trim().length >= 2 &&
        normalizePhoneToInternational(currentUser.phone)
      ) {
        const autoCompleted = buildFallbackUserProfileFromFirebase({
          ...currentUser,
          name:
            credential.user.displayName ||
            currentUser.name ||
            'Korisnik',
          email: credential.user.email || currentUser.email,
        });
        if (autoCompleted) {
          await syncUserProfileToFirestore(autoCompleted).catch(() => {});
          void completeGoogleRegistrationOnServer({
            idToken,
            city: autoCompleted.city,
            phone: autoCompleted.phone,
            accountType: autoCompleted.accountType,
            companyName: autoCompleted.companyName,
            pib: autoCompleted.pib,
            wantsNotifications: autoCompleted.wantsNotifications,
          }).catch(() => {});
          setIsGoogleLoading(false);
          onGoogleAuthSuccess(autoCompleted, false);
          return;
        }
      }

      const googleProfile =
        serverResult && 'googleProfile' in serverResult
          ? serverResult.googleProfile
          : {
              email: credential.user.email || '',
              name: credential.user.displayName || 'Korisnik',
            };

      // Novi korisnik: prikaži samo kratak korak za grad i broj telefona (ime i e-mail su već sa Google-a)
      setGooglePendingProfile({
        email: googleProfile.email,
        name: googleProfile.name,
        idToken,
      });
      setAuthMethod('google');
      setActiveTab('register');
      setCity(currentUser?.city || '');
      setPhone(currentUser?.phone || '');
      setIsGoogleLoading(false);
      window.setTimeout(() => phoneInputRef.current?.focus(), 60);
    } catch (err: unknown) {
      setIsGoogleLoading(false);
      const firebaseCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      let message =
        err instanceof Error
          ? err.message
          : 'Prijava putem Google naloga nije uspela. Pokušajte ponovo.';
      if (
        firebaseCode === 'auth/popup-closed-by-user' ||
        firebaseCode === 'auth/cancelled-popup-request'
      ) {
        message = 'Prijava putem Google naloga je prekinuta. Pokušajte ponovo.';
      } else if (firebaseCode === 'auth/popup-blocked') {
        message =
          'Pretraživač je blokirao iskačući prozor za Google prijavu. Dozvolite pop-up prozore i pokušajte ponovo.';
      }
      if (activeTab === 'pin') {
        setPinError(message);
      } else {
        setRegError(message);
      }
    }
  };

  const handleCompleteGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googlePendingProfile) return;

    setRegError(null);
    setRegSuccess(null);

    const trimmedCity = city.trim();
    const trimmedPhone = phone.trim();
    const trimmedCompany = companyName.trim();
    const trimmedPib = pib.trim();

    if (accountType === 'firma' && !trimmedCompany) {
      setRegError('Unesite naziv vaše firme ili agencije.');
      return;
    }
    if (trimmedCity.length < 2) {
      setRegError('Unesite grad ili mesto (najmanje 2 slova).');
      return;
    }
    if (!normalizePhoneToInternational(trimmedPhone)) {
      setRegError(
        'Unesite ispravan broj mobilnog telefona (npr. 064 123 4567) za Viber / WhatsApp.'
      );
      phoneInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const fbUser = firebaseAuth.currentUser;
      const freshToken =
        (await fbUser?.getIdToken().catch(() => null)) ||
        googlePendingProfile.idToken;

      const directProfile: UserProfile = {
        id: fbUser?.uid || `usr-${Date.now()}`,
        name: fbUser?.displayName || googlePendingProfile.name || 'Korisnik',
        email: fbUser?.email || googlePendingProfile.email,
        phone: trimmedPhone,
        city: trimmedCity,
        accountType,
        companyName: accountType === 'firma' ? trimmedCompany : undefined,
        pib: accountType === 'firma' && trimmedPib ? trimmedPib : undefined,
        wantsNotifications,
        authMethod: 'google',
        isPro: false,
        createdAt: new Date().toISOString(),
      };

      await syncUserProfileToFirestore(directProfile);

      const serverRes = await completeGoogleRegistrationOnServer({
        idToken: freshToken,
        city: trimmedCity,
        phone: trimmedPhone,
        accountType,
        companyName: accountType === 'firma' ? trimmedCompany : undefined,
        pib: accountType === 'firma' ? trimmedPib || undefined : undefined,
        wantsNotifications,
      }).catch(() => null);

      const finalUser: UserProfile = serverRes?.user
        ? {
            ...serverRes.user,
            id: directProfile.id,
            authMethod: 'google',
          }
        : directProfile;

      void submitToWeb3Forms({
        tip_forme: 'Registracija korisnika putem Google naloga na Majstorteci',
        from_name: trimmedCompany
          ? `${googlePendingProfile.name} (${trimmedCompany})`
          : googlePendingProfile.name,
        ime_i_prezime: googlePendingProfile.name,
        email: googlePendingProfile.email,
        telefon: trimmedPhone,
        grad: trimmedCity,
        tip_naloga: ACCOUNT_TYPE_LABELS[accountType],
        naziv_firme: accountType === 'firma' ? trimmedCompany : undefined,
        pib: accountType === 'firma' && trimmedPib ? trimmedPib : undefined,
        zelim_obavestenja: wantsNotifications ? 'Da' : 'Ne',
        brzi_izbor_prijave: AUTH_METHOD_LABELS.google,
      });

      setIsSubmitting(false);
      onGoogleAuthSuccess(finalUser, true);
    } catch (err) {
      setIsSubmitting(false);
      setRegError(
        formatFirestoreUserError(
          err,
          'Kreiranje profila nije uspelo. Pokušajte ponovo.'
        )
      );
    }
  };

  const handleQuickAuthClick = (method: 'apple' | 'telefon') => {
    setAuthMethod(method);
    setRegError(null);
    window.setTimeout(() => {
      if (method === 'telefon') {
        phoneInputRef.current?.focus();
      } else {
        emailInputRef.current?.focus();
      }
    }, 30);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();
    const trimmedCity = city.trim();
    const trimmedCompany = companyName.trim();
    const trimmedPib = pib.trim();

    if (accountType === 'firma' && !trimmedCompany) {
      setRegError('Unesite naziv vaše firme ili agencije.');
      return;
    }
    if (!trimmedName) {
      setRegError('Unesite vaše ime i prezime.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setRegError('Unesite ispravnu e-mail adresu.');
      emailInputRef.current?.focus();
      return;
    }
    if (!trimmedPhone || trimmedPhone.replace(/\D/g, '').length < 6) {
      setRegError('Unesite ispravan broj mobilnog telefona (Viber / WhatsApp).');
      phoneInputRef.current?.focus();
      return;
    }
    if (!trimmedCity) {
      setRegError('Unesite grad ili mesto.');
      return;
    }

    setIsSubmitting(true);

    let saved: UserProfile;
    try {
      saved = await onRegisterUser({
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone,
        city: trimmedCity,
        accountType,
        companyName: accountType === 'firma' ? trimmedCompany : undefined,
        pib: accountType === 'firma' ? trimmedPib || undefined : undefined,
        wantsNotifications,
        authMethod,
      });
    } catch (err) {
      setIsSubmitting(false);
      setRegError(
        err instanceof Error
          ? err.message
          : 'Registracija nije uspela. Pokušajte ponovo.'
      );
      return;
    }

    void submitToWeb3Forms({
      tip_forme: 'Registracija korisnika na Majstorteci',
      from_name: trimmedCompany ? `${trimmedName} (${trimmedCompany})` : trimmedName,
      ime_i_prezime: trimmedName,
      email: trimmedEmail,
      telefon: trimmedPhone,
      grad: trimmedCity,
      tip_naloga: ACCOUNT_TYPE_LABELS[accountType],
      naziv_firme: accountType === 'firma' ? trimmedCompany : undefined,
      pib: accountType === 'firma' && trimmedPib ? trimmedPib : undefined,
      zelim_obavestenja: wantsNotifications ? 'Da' : 'Ne',
      brzi_izbor_prijave: AUTH_METHOD_LABELS[authMethod],
    });

    setIsSubmitting(false);
    setPinIdentifier(saved.email);
    setName('');
    setEmail('');
    setPhone('');
    setCity('');
    setCompanyName('');
    setPib('');
    setRegSuccess(SUCCESS_FORM_MESSAGE);
  };

  const handleExistingLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinNotFound(false);
    const result = await onExistingLogin(pinIdentifier, pinInput);
    if (!result.success || !result.user) {
      setPinError(result.error || 'Prijava nije uspela.');
      setPinNotFound(Boolean(result.notFound));
      return;
    }
    setLoginSuccessUser(result.user);
    setName(result.user.name);
    setEmail(result.user.email);
    setPhone(result.user.phone);
    setCity(result.user.city || '');
    setAccountType(result.user.accountType);
    setCompanyName(result.user.companyName || '');
    setPib(result.user.pib || '');
    setPinInput('');
  };

  const handleCopyRefCode = (code: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedRefCode(true);
    window.setTimeout(() => setCopiedRefCode(false), 2000);
  };

  const activeProUser = currentUser?.isPro
    ? currentUser
    : loginSuccessUser?.isPro
      ? loginSuccessUser
      : null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-4 bg-[#14366E] text-white flex items-center justify-between gap-4">
          <div>
            <h2 id="auth-modal-title" className="font-display text-lg font-bold">
              {currentUser ? 'Moj Majstorteka profil' : 'Prijavi se na Majstorteku'}
            </h2>
            <p className="text-xs text-slate-200 mt-0.5">
              Jedinstveni nalog sa e-mailom i brojem telefona za brzu komunikaciju i PRO pristup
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

        {/* Auth required notice banner */}
        {noticeMessage && (
          <div
            role="alert"
            className="px-6 py-3 bg-amber-50 border-b border-amber-200 flex items-start gap-2.5 text-xs sm:text-sm font-medium text-amber-950"
          >
            <AlertCircle
              className="w-4 h-4 text-amber-600 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <span>{noticeMessage}</span>
          </div>
        )}

        {/* Active session status bar */}
        {currentUser && (
          <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span className="font-semibold text-slate-900">
                  {currentUser.companyName || currentUser.name}
                </span>
                <span className="text-slate-500">
                  ({ACCOUNT_TYPE_LABELS[currentUser.accountType]})
                </span>
                {hasVerifiedFirebaseAuth && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold text-[11px]">
                    Google verifikovan
                  </span>
                )}
                {currentUser.isPro && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[11px]">
                    <Crown className="w-3 h-3 text-amber-600" aria-hidden="true" />
                    <span>PRO nalog</span>
                  </span>
                )}
                {currentUser.isPro && currentUser.accountType === 'firma' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px]">
                    <BadgeCheck className="w-3 h-3" aria-hidden="true" />
                    <span>Proverena firma</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  setLoginSuccessUser(null);
                  setRegSuccess(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 font-medium text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Odjavi se</span>
              </button>
            </div>

            {!hasVerifiedFirebaseAuth && !googlePendingProfile && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-[12px] text-amber-950 leading-snug">
                  Ovaj profil još nije povezan sa Google sesijom. Za direktan upis oglasa i ponuda u bazu povežite Google nalog:
                </p>
                <button
                  type="button"
                  disabled={isGoogleLoading}
                  onClick={handleGoogleAuthClick}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#14366E] hover:bg-[#0F2A57] disabled:opacity-60 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isGoogleLoading ? 'Povezivanje...' : 'Poveži Google nalog'}
                </button>
              </div>
            )}
          </div>
        )}

        {currentUser && (
          <div className="px-6 py-2.5 bg-blue-50/70 border-b border-slate-200 flex items-center justify-between gap-3 text-xs">
            <div>
              <span className="font-bold text-[#14366E]">
                Moji objavljeni oglasi ({userJobs.length})
              </span>
              <p className="text-[11px] text-slate-500">
                Pregled, izmena i brisanje sopstvenih oglasa
              </p>
            </div>
            {onOpenMyAds && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMyAds();
                }}
                className="px-3 py-1.5 bg-[#14366E] hover:bg-[#0f2a56] text-white font-semibold text-xs rounded-lg shadow-sm transition-colors cursor-pointer shrink-0"
              >
                Otvori sekciju &rarr;
              </button>
            )}
          </div>
        )}

        {currentUser && userJobs.length > 0 && (
          <div className="px-6 py-3 bg-white border-b border-slate-200 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                Brzi pregled
              </span>
              <span className="text-[11px] text-slate-500">
                Mejl obaveštenja aktivna
              </span>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {userJobs.map((job) => {
                const daysLeft = getAdRemainingDays(job);
                const isSoon =
                  daysLeft !== null && daysLeft <= EXPIRY_REMINDER_DAYS;
                return (
                  <div
                    key={job.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 truncate">
                        {job.title}
                      </p>
                      <p className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2">
                        <span>
                          {daysLeft !== null
                            ? daysLeft <= 0
                              ? 'Istekao'
                              : `Važi još ${daysLeft} d.`
                            : 'Aktivan'}
                        </span>
                        {job.expiryReminderSentAt && (
                          <span className="text-amber-700 font-medium">
                            · Podsetnik poslat
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onEditJob && (
                        <button
                          type="button"
                          onClick={() => onEditJob(job)}
                          className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-semibold text-[11px] transition-colors cursor-pointer"
                        >
                          Izmeni
                        </button>
                      )}
                      {onDeleteJob && (
                        <button
                          type="button"
                          onClick={() => onDeleteJob(job.id)}
                          className="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-700 rounded-md font-semibold text-[11px] transition-colors cursor-pointer"
                        >
                          Obriši
                        </button>
                      )}
                      {onRenewJob && (
                        <button
                          type="button"
                          onClick={() => onRenewJob(job.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                            isSoon
                              ? 'bg-[#F97316] hover:bg-[#EA580C] text-white'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          <RefreshCw className="w-3 h-3" aria-hidden="true" />
                          <span>Obnovi</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Two Tabs */}
        <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50/60">
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`px-3 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'register'
                ? 'border-[#F97316] text-[#14366E] bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Brza registracija
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pin')}
            className={`px-3 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'pin'
                ? 'border-[#F97316] text-[#14366E] bg-white'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 text-[#F97316] shrink-0" aria-hidden="true" />
            <span>Prijava na postojeći nalog</span>
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto">
          {activeTab === 'register' && googlePendingProfile ? (
            <form onSubmit={handleCompleteGoogleSubmit} className="space-y-4">
              {/* Povezan Google nalog — bez ponovnog unosa imena i e-maila */}
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-white border border-emerald-200 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-emerald-800">
                      Google nalog povezan — još samo grad i telefon
                    </p>
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {googlePendingProfile.name}
                    </p>
                    <p className="text-xs text-slate-600 truncate">
                      {googlePendingProfile.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setGooglePendingProfile(null);
                    setAuthMethod('standard');
                    setRegError(null);
                    void firebaseSignOut(firebaseAuth).catch(() => {});
                  }}
                  className="text-xs font-semibold text-[#14366E] hover:text-[#F97316] underline cursor-pointer shrink-0"
                >
                  Promeni nalog
                </button>
              </div>

              {/* Tip naloga */}
              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Tip naloga
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountType('trazim-pomoc')}
                    className={`px-3 py-2.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                      accountType === 'trazim-pomoc'
                        ? 'border-[#F97316] bg-orange-50 text-orange-900 font-semibold'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Tražim pomoć
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountType('samostalni-majstor')}
                    className={`px-3 py-2.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      accountType === 'samostalni-majstor'
                        ? 'border-[#F97316] bg-orange-50 text-orange-900 font-semibold'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Majstor i vršilac usluga</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountType('firma')}
                    className={`px-3 py-2.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      accountType === 'firma'
                        ? 'border-[#F97316] bg-orange-50 text-orange-900 font-semibold'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Firma / Agencija</span>
                  </button>
                </div>
              </div>

              {accountType === 'firma' && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="google-company-name"
                      className="block text-xs font-semibold text-slate-800 mb-1"
                    >
                      Naziv firme <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="google-company-name"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Npr. Majstor Plus d.o.o."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="google-pib"
                      className="block text-xs font-semibold text-slate-800 mb-1"
                    >
                      PIB (opciono)
                    </label>
                    <input
                      id="google-pib"
                      type="text"
                      value={pib}
                      onChange={(e) => setPib(e.target.value)}
                      placeholder="Za fakturu i bedž Proverena firma"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                </div>
              )}

              {/* Samo grad i telefon */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="google-auth-city"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    Grad ili mesto <span className="text-red-600">*</span>
                  </label>
                  <CityAutocompleteInput
                    id="google-auth-city"
                    value={city}
                    onChange={setCity}
                    placeholder="Počni da kucaš grad..."
                    variant="form"
                  />
                </div>

                <div>
                  <label
                    htmlFor="google-auth-phone"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    Broj telefona (Viber / WhatsApp){' '}
                    <span className="text-red-600">*</span>
                  </label>
                  <div className="relative">
                    <Phone
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      ref={phoneInputRef}
                      id="google-auth-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="064 123 4567"
                      className="w-full rounded-lg border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={wantsNotifications}
                  onChange={(e) => setWantsNotifications(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#F97316] focus:ring-[#F97316]"
                />
                <span className="text-xs sm:text-sm text-slate-700">
                  Želim da dobijam obaveštenja o novim poslovima i promo akcijama.
                </span>
              </label>

              {regError && (
                <p
                  role="alert"
                  className="text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                >
                  {regError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Otkaži
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {isSubmitting ? 'Kreiranje profila...' : 'Kreiraj profil i nastavi'}
                </button>
              </div>
            </form>
          ) : activeTab === 'register' ? (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              {/* 3 Quick Buttons */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Brzi izbor prijave
                </p>
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={isGoogleLoading}
                    onClick={handleGoogleAuthClick}
                    className={`w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg border text-sm font-semibold bg-white text-slate-900 hover:bg-slate-50 disabled:opacity-60 transition-all cursor-pointer ${
                      authMethod === 'google'
                        ? 'border-[#14366E] ring-2 ring-[#14366E]/20'
                        : 'border-slate-300'
                    }`}
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>
                      {isGoogleLoading
                        ? 'Povezivanje sa Google nalogom...'
                        : 'Nastavi putem Google (Gmail) naloga'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickAuthClick('apple')}
                    className={`w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-semibold bg-slate-950 text-white hover:bg-slate-800 transition-all cursor-pointer ${
                      authMethod === 'apple' ? 'ring-2 ring-[#F97316]' : ''
                    }`}
                  >
                    <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
                    </svg>
                    <span>Nastavi putem Apple naloga</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickAuthClick('telefon')}
                    className={`w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-all cursor-pointer ${
                      authMethod === 'telefon' ? 'ring-2 ring-[#F97316]' : ''
                    }`}
                  >
                    <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Brza prijava brojem telefona (Viber / SMS)</span>
                  </button>
                </div>

                {(authMethod === 'apple' || authMethod === 'telefon') && (
                  <p className="text-xs text-[#14366E] bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                    Izabran brzi način: <strong>{AUTH_METHOD_LABELS[authMethod]}</strong>. Popunite podatke ispod za kreiranje profila.
                  </p>
                )}
              </div>

              {/* 3 Account Type Buttons */}
              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Tip naloga
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountType('trazim-pomoc')}
                    className={`px-3 py-2.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
                      accountType === 'trazim-pomoc'
                        ? 'border-[#F97316] bg-orange-50 text-orange-900 font-semibold'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Tražim pomoć
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountType('samostalni-majstor')}
                    className={`px-3 py-2.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      accountType === 'samostalni-majstor'
                        ? 'border-[#F97316] bg-orange-50 text-orange-900 font-semibold'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Majstor i vršilac usluga</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountType('firma')}
                    className={`px-3 py-2.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                      accountType === 'firma'
                        ? 'border-[#F97316] bg-orange-50 text-orange-900 font-semibold'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Firma / Agencija</span>
                  </button>
                </div>
              </div>

              {/* Extra fields when Firma / Agencija */}
              {accountType === 'firma' && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="auth-company-name"
                      className="block text-xs font-semibold text-slate-800 mb-1"
                    >
                      Naziv firme <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="auth-company-name"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Npr. Majstor Plus d.o.o."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-pib"
                      className="block text-xs font-semibold text-slate-800 mb-1"
                    >
                      PIB (opciono)
                    </label>
                    <input
                      id="auth-pib"
                      type="text"
                      value={pib}
                      onChange={(e) => setPib(e.target.value)}
                      placeholder="Za fakturu i bedž Proverena firma"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                </div>
              )}

              {/* Mandatory Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    Ime i prezime <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Npr. Jovana Marković"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-city"
                    className="block text-sm font-semibold text-slate-800 mb-1"
                  >
                    Grad ili mesto <span className="text-red-600">*</span>
                  </label>
                  <CityAutocompleteInput
                    id="auth-city"
                    value={city}
                    onChange={setCity}
                    placeholder="Počni da kucaš grad..."
                    variant="form"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-sm font-semibold text-slate-800 mb-1"
                >
                  E-mail adresa <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={emailInputRef}
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ime@primer.rs"
                    className="w-full rounded-lg border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Na ovu adresu šaljemo obaveštenja i sigurnosni PIN kod za plaćene pakete
                </p>
              </div>

              <div>
                <label
                  htmlFor="auth-phone"
                  className="block text-sm font-semibold text-slate-800 mb-1"
                >
                  Broj mobilnog telefona (Viber / WhatsApp){' '}
                  <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <Phone
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={phoneInputRef}
                    id="auth-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="064 123 4567"
                    className="w-full rounded-lg border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Za brzi kontakt klijenata i potvrdu paketa
                </p>
              </div>

              <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={wantsNotifications}
                  onChange={(e) => setWantsNotifications(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#F97316] focus:ring-[#F97316]"
                />
                <span className="text-xs sm:text-sm text-slate-700">
                  Želim da dobijam obaveštenja o novim poslovima i promo akcijama.
                </span>
              </label>

              {regError && (
                <p
                  role="alert"
                  className="text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
                >
                  {regError}
                </p>
              )}

              {regSuccess && (
                <div
                  role="status"
                  className="flex items-start gap-2.5 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  <span>{regSuccess}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  {regSuccess ? 'Zatvori' : 'Otkaži'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {isSubmitting ? 'Čuvanje...' : 'Sačuvaj'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              {activeProUser ? (
                <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold">
                        <Crown className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                        <span>PRO nalog aktivan</span>
                      </span>
                      {activeProUser.accountType === 'firma' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold">
                          <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Proverena firma</span>
                        </span>
                      )}
                    </div>
                    <ShieldCheck className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                  </div>

                  <div className="space-y-1 text-sm text-slate-800">
                    <div className="font-bold text-base text-slate-900">
                      {activeProUser.companyName || activeProUser.name}
                    </div>
                    <div className="text-xs text-slate-600">
                      {activeProUser.name} · {activeProUser.city}
                      {activeProUser.pib ? ` · PIB: ${activeProUser.pib}` : ''}
                    </div>
                    <div className="text-xs text-slate-600">
                      {activeProUser.email} · {activeProUser.phone}
                    </div>
                  </div>

                  {activeProUser.referralCode && (
                    <div className="bg-white border border-emerald-200 rounded-lg p-3.5 space-y-1.5">
                      <p className="text-xs font-semibold text-slate-700">
                        Tvoj lični kod za preporuku kolega (20% popusta):
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-bold text-[#14366E] bg-orange-50 border border-orange-200 px-2.5 py-1 rounded">
                          {activeProUser.referralCode}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyRefCode(activeProUser.referralCode!)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#14366E] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{copiedRefCode ? 'Kopirano!' : 'Kopiraj kod'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-5 py-2 text-sm font-semibold text-white bg-[#14366E] hover:bg-[#102C5A] rounded-lg cursor-pointer"
                    >
                      Nastavi na Majstorteku
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleExistingLoginSubmit} className="space-y-4">
                  <button
                    type="button"
                    disabled={isGoogleLoading}
                    onClick={handleGoogleAuthClick}
                    className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold bg-white text-slate-900 hover:bg-slate-50 disabled:opacity-60 transition-all cursor-pointer"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>
                      {isGoogleLoading
                        ? 'Povezivanje sa Google nalogom...'
                        : 'Nastavi putem Google (Gmail) naloga'}
                    </span>
                  </button>

                  <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 text-xs sm:text-sm text-slate-700 space-y-1">
                    <p className="font-semibold text-[#14366E]">
                      Brza prijava na postojeći Majstorteka nalog
                    </p>
                    <p>
                      Kliknite na Google dugme iznad ili unesite vaš registrovani e-mail / broj telefona. Ako imate plaćeni PRO paket, unesite i svoj 6-cifreni PIN kod za otključavanje PRO statusa.
                    </p>
                  </div>

                  {loginSuccessUser && !loginSuccessUser.isPro && (
                    <div
                      role="status"
                      className="flex items-start gap-2.5 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                      <span>
                        Uspešno ste prijavljeni kao <strong>{loginSuccessUser.name}</strong> ({loginSuccessUser.city}). Vaši podaci su spremni za objavu oglasa!
                      </span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="pin-identifier"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      Unesite vaš registrovani E-mail ili broj telefona{' '}
                      <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="pin-identifier"
                      type="text"
                      value={pinIdentifier}
                      onChange={(e) => {
                        setPinIdentifier(e.target.value);
                        if (pinError) {
                          setPinError(null);
                          setPinNotFound(false);
                        }
                      }}
                      placeholder="ime@primer.rs ili 064 123 4567"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="pin-code"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      Sigurnosni PIN kod (samo za korisnike plaćenih PRO paketa)
                    </label>
                    <input
                      id="pin-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (pinError) {
                          setPinError(null);
                          setPinNotFound(false);
                        }
                      }}
                      placeholder="Opciono — 6 cifara (npr. 482910)"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base font-mono font-bold tracking-[0.25em] text-slate-900 placeholder:text-sm placeholder:font-sans placeholder:font-normal placeholder:tracking-normal focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  {pinError && (
                    <div
                      role="alert"
                      className="text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 space-y-2"
                    >
                      <p>{pinError}</p>
                      {pinNotFound && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('register');
                            setPinError(null);
                            setPinNotFound(false);
                          }}
                          className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-[#14366E] bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
                        >
                          Prebaci se na Brzu registraciju →
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      {loginSuccessUser ? 'Zatvori' : 'Otkaži'}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg cursor-pointer"
                    >
                      Prijavi se
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
