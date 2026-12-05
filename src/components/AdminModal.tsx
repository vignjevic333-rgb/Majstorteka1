import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Copy,
  Crown,
  Gift,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { DEFAULT_SITE_SETTINGS } from '../data/initialData';
import {
  fetchAdminStatus,
  loginAdminOnServer,
  setupAdminPasswordOnServer,
} from '../utils/api';
import {
  AccountType,
  formatRelativeSerbianTime,
  formatRsd,
  getAdRemainingDays,
  JobPost,
  PromoApplication,
  ReferralCode,
  SiteSettings,
  UserProfile,
} from '../types/poslomat';

interface AdminModalProps {
  isAuthenticated: boolean;
  jobs: JobPost[];
  promoApplications: PromoApplication[];
  referralCodes: ReferralCode[];
  registeredUsers: UserProfile[];
  settings: SiteSettings;
  onAuthenticate: () => void;
  onClose: () => void;
  onDeleteJob: (jobId: string) => void;
  onClearDemoJobs: () => void;
  onToggleFeaturedJob: (jobId: string) => void;
  onTriggerExpiryReminder?: (jobId: string) => void;
  onRenewJob?: (jobId: string) => void;
  onDeleteOffer: (jobId: string, offerId: string) => void;
  onDeletePromoApplication: (appId: string) => void;
  onGenerateReferralCode: (
    ownerName: string,
    ownerContact?: string
  ) => ReferralCode | Promise<ReferralCode | void> | void;
  onDeleteReferralCode: (codeId: string) => void;
  onApproveReferralDiscount: (appId: string) => void;
  onActivateProUser: (userId: string) => void;
  onDeleteRegisteredUser: (userId: string) => void;
  onSaveSettings: (newSettings: SiteSettings) => void;
}

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  'trazim-pomoc': 'Tražim pomoć',
  'samostalni-majstor': 'Majstor i vršilac usluga',
  firma: 'Firma / Agencija',
};

export const AdminModal: React.FC<AdminModalProps> = ({
  isAuthenticated,
  jobs,
  promoApplications,
  referralCodes,
  registeredUsers,
  settings,
  onAuthenticate,
  onClose,
  onDeleteJob,
  onClearDemoJobs,
  onToggleFeaturedJob,
  onTriggerExpiryReminder,
  onRenewJob,
  onDeleteOffer,
  onDeletePromoApplication,
  onGenerateReferralCode,
  onDeleteReferralCode,
  onApproveReferralDiscount,
  onActivateProUser,
  onDeleteRegisteredUser,
  onSaveSettings,
}) => {
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(!isAuthenticated);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthenticated) return;
    let active = true;
    setIsCheckingStatus(true);
    fetchAdminStatus()
      .then((res) => {
        if (active) setNeedsAdminSetup(res.needsSetup);
      })
      .catch(() => {
        // Keep default login UI
      })
      .finally(() => {
        if (active) setIsCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const [heroTitle, setHeroTitle] = useState(settings.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(settings.heroSubtitle);
  const [savedNotice, setSavedNotice] = useState(false);

  const [refOwnerName, setRefOwnerName] = useState('');
  const [refOwnerContact, setRefOwnerContact] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [copiedAllEmails, setCopiedAllEmails] = useState(false);
  const [copiedUserCredId, setCopiedUserCredId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const totalJobs = jobs.length;
    const featuredJobs = jobs.filter((j) => Boolean(j.isFeatured)).length;
    const promoCount = promoApplications.length;
    const totalOffers = jobs.reduce((sum, job) => sum + job.offers.length, 0);
    const demoJobsCount = jobs.filter((j) => Boolean(j.isDemo)).length;
    const approvedReferrals = promoApplications.filter(
      (a) => Boolean(a.referralApproved)
    ).length;
    return {
      totalJobs,
      featuredJobs,
      promoCount,
      totalOffers,
      demoJobsCount,
      approvedReferrals,
    };
  }, [jobs, promoApplications]);

  const referralApplications = useMemo(
    () => promoApplications.filter((a) => Boolean(a.referralCode)),
    [promoApplications]
  );

  const codeOwnerLookup = useMemo(() => {
    const map = new Map<string, ReferralCode>();
    for (const rc of referralCodes) {
      map.set(rc.code.toUpperCase(), rc);
    }
    return map;
  }, [referralCodes]);

  const handleGenerateCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refOwnerName.trim()) return;
    onGenerateReferralCode(refOwnerName, refOwnerContact);
    setRefOwnerName('');
    setRefOwnerContact('');
  };

  const handleCopyCode = (codeObj: ReferralCode) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(codeObj.code).catch(() => {});
    }
    setCopiedCodeId(codeObj.id);
    window.setTimeout(() => {
      setCopiedCodeId((prev) => (prev === codeObj.id ? null : prev));
    }, 2000);
  };

  const handleCopyAllEmails = () => {
    const emails = Array.from(
      new Set(
        registeredUsers
          .map((u) => u.email.trim())
          .filter((email) => email.length > 0)
      )
    );
    if (emails.length === 0) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(emails.join(', ')).catch(() => {});
    }
    setCopiedAllEmails(true);
    window.setTimeout(() => setCopiedAllEmails(false), 2500);
  };

  const handleCopyUserProCredentials = (user: UserProfile) => {
    const message = [
      `Poštovani/a ${user.companyName || user.name},`,
      `Vaš PRO paket na platformi Majstorteka je aktivan!`,
      ``,
      `Prijava na sajtu (Prijavi se -> Prijava na postojeći nalog):`,
      `E-mail / Telefon: ${user.email || user.phone}`,
      `Sigurnosni 6-cifreni PIN kod: ${user.pinCode}`,
      user.referralCode
        ? `Vaš kod za preporuku kolega (20% popusta): ${user.referralCode}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(message).catch(() => {});
    }
    setCopiedUserCredId(user.id);
    window.setTimeout(() => {
      setCopiedUserCredId((prev) => (prev === user.id ? null : prev));
    }, 2500);
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmed = passwordInput.trim();
    if (!trimmed) {
      setAuthError('Unesite administratorsku lozinku.');
      return;
    }

    setIsAuthenticating(true);
    try {
      if (needsAdminSetup) {
        if (trimmed.length < 6) {
          setAuthError('Lozinka mora imati najmanje 6 karaktera.');
          setIsAuthenticating(false);
          return;
        }
        if (trimmed !== confirmPasswordInput.trim()) {
          setAuthError('Unete lozinke se ne podudaraju.');
          setIsAuthenticating(false);
          return;
        }
        await setupAdminPasswordOnServer(trimmed);
        setNeedsAdminSetup(false);
      } else {
        await loginAdminOnServer(trimmed);
      }
      setPasswordInput('');
      setConfirmPasswordInput('');
      onAuthenticate();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Prijava nije uspela.'
      );
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSettingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!heroTitle.trim() || !heroSubtitle.trim()) return;
    onSaveSettings({
      heroTitle: heroTitle.trim(),
      heroSubtitle: heroSubtitle.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleResetSettings = () => {
    setHeroTitle(DEFAULT_SITE_SETTINGS.heroTitle);
    setHeroSubtitle(DEFAULT_SITE_SETTINGS.heroSubtitle);
    onSaveSettings(DEFAULT_SITE_SETTINGS);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  if (!isAuthenticated) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-title"
      >
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-sm overflow-hidden">
          <div className="px-6 py-4 bg-[#14366E] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-orange-400" aria-hidden="true" />
              <h2 id="admin-login-title" className="font-display text-base font-bold">
                {needsAdminSetup
                  ? 'Prvo podešavanje admin pristupa'
                  : 'Administratorski pristup'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Zatvori"
              className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handlePasswordSubmit} className="p-6 space-y-4">
            {isCheckingStatus ? (
              <p className="text-xs text-slate-600">Provera statusa pristupa...</p>
            ) : (
              <>
                {needsAdminSetup && (
                  <p className="text-xs text-slate-600 bg-blue-50 border border-blue-200 rounded-lg p-3 leading-relaxed">
                    Prvi put otvarate administratorski panel. Postavite svoju lozinku vlasnika sajta (čuva se bezbedno na serveru).
                  </p>
                )}

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    {needsAdminSetup
                      ? 'Nova lozinka vlasnika (min. 6 karaktera)'
                      : 'Unesi lozinku vlasnika sajta'}
                  </label>
                  <input
                    id="admin-password"
                    type="password"
                    autoFocus
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder="••••••••••••"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                {needsAdminSetup && (
                  <div>
                    <label
                      htmlFor="admin-password-confirm"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      Potvrdi administratorsku lozinku
                    </label>
                    <input
                      id="admin-password-confirm"
                      type="password"
                      value={confirmPasswordInput}
                      onChange={(e) => {
                        setConfirmPasswordInput(e.target.value);
                        if (authError) setAuthError(null);
                      }}
                      placeholder="••••••••••••"
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                )}
              </>
            )}

            {authError && (
              <p
                role="alert"
                className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
              >
                {authError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Otkaži
              </button>
              <button
                type="submit"
                disabled={isCheckingStatus || isAuthenticating}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {isAuthenticating
                  ? 'Provera...'
                  : needsAdminSetup
                    ? 'Sačuvaj i otključaj'
                    : 'Otključaj panel'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-panel-title"
    >
      <div className="bg-[#F8FAFC] rounded-xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-[#14366E] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-orange-400" aria-hidden="true" />
            <div>
              <h2 id="admin-panel-title" className="font-display text-lg font-bold">
                Majstorteka — Kontrolna tabla vlasnika
              </h2>
              <p className="text-xs text-slate-200">
                Upravljanje oglasima, ponudama i tekstom početne stranice
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zatvori kontrolnu tablu"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[80vh] overflow-y-auto space-y-6">
          {/* Statistika */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Ukupno oglasa</div>
              <div className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
                {stats.totalJobs}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Istaknutih oglasa</div>
              <div className="font-display text-2xl font-bold text-amber-600 tabular-nums mt-1">
                {stats.featuredJobs}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Prijave za pakete</div>
              <div className="font-display text-2xl font-bold text-[#14366E] tabular-nums mt-1">
                {stats.promoCount}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Ukupno ponuda</div>
              <div className="font-display text-2xl font-bold text-[#EA580C] tabular-nums mt-1">
                {stats.totalOffers}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 col-span-2 sm:col-span-1">
              <div className="text-xs text-slate-500">Odobrene preporuke</div>
              <div className="font-display text-2xl font-bold text-emerald-600 tabular-nums mt-1">
                {stats.approvedReferrals}
              </div>
            </div>
          </div>

          {/* Izmena glavnog naslova i podnaslova */}
          <form
            onSubmit={handleSettingsSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900">
                Izmena naslova i podnaslova na početnoj stranici
              </h3>
              <button
                type="button"
                onClick={handleResetSettings}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Vrati podrazumevani tekst</span>
              </button>
            </div>

            <div>
              <label
                htmlFor="admin-hero-title"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Glavni naslov (Hero H1)
              </label>
              <input
                id="admin-hero-title"
                type="text"
                value={heroTitle}
                onChange={(e) => setHeroTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="admin-hero-subtitle"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Podnaslov na početnoj stranici
              </label>
              <textarea
                id="admin-hero-subtitle"
                rows={3}
                value={heroSubtitle}
                onChange={(e) => setHeroSubtitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              {savedNotice ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Izmene su sačuvane i odmah vidljive na sajtu.</span>
                </span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg transition-colors cursor-pointer"
              >
                Sačuvaj tekst početne
              </button>
            </div>
          </form>

          {/* Upravljanje oglasima i ponudama */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900">
                Svi oglasi i pristigle ponude ({jobs.length})
              </h3>
              {stats.demoJobsCount > 0 && (
                <button
                  type="button"
                  onClick={onClearDemoJobs}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ukloni sve demo primere ({stats.demoJobsCount})</span>
                </button>
              )}
            </div>

            {jobs.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">
                Trenutno nema objavljenih oglasa.
              </p>
            ) : (
              <div className="space-y-4">
                {jobs.map((job) => (
                  <div
                    key={job.id}
                    className={`border rounded-xl p-4 space-y-3 ${
                      job.isFeatured
                        ? 'border-amber-400 bg-amber-50/40'
                        : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span>
                            {job.city} · Kontakt: {job.contact} ·{' '}
                            {job.budgetRsd
                              ? `Budžet: ${formatRsd(job.budgetRsd)}`
                              : 'Ponude po dogovoru'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              job.boardType === 'ponuda'
                                ? 'bg-blue-50 text-[#14366E] border-blue-200'
                                : 'bg-orange-50 text-orange-800 border-orange-200'
                            }`}
                          >
                            {job.boardType === 'ponuda'
                              ? 'PONUDA MAJSTORA'
                              : 'POTRAŽNJA'}
                          </span>
                          {job.isDemo && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 border border-slate-300 text-[10px] font-bold">
                              <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                              DEMO PRIMER · ZAKLJUČAN
                            </span>
                          )}
                          {job.isFeatured && (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                              ISTAKNUTO
                            </span>
                          )}
                          {!job.isDemo && (() => {
                            const rem = getAdRemainingDays(job);
                            if (rem === null) return null;
                            return (
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                  rem <= 3
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {rem <= 0 ? 'ISTEKAO' : `VAŽI ${rem} DANA`}
                              </span>
                            );
                          })()}
                          {job.expiryReminderSentAt && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                              PODSETNIK POSLAT
                            </span>
                          )}
                        </div>
                        <h4 className="font-display text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                          {job.title}
                        </h4>
                        <p className="text-xs text-slate-600 mt-1">
                          {job.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                        {!job.isDemo && onTriggerExpiryReminder && (
                          <button
                            type="button"
                            onClick={() => onTriggerExpiryReminder(job.id)}
                            title="Pošalji podsetnik pred istek oglasa preko Web3Forms API-ja"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[#14366E] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer"
                          >
                            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Pošalji podsetnik isteka</span>
                          </button>
                        )}
                        {!job.isDemo && onRenewJob && (
                          <button
                            type="button"
                            onClick={() => onRenewJob(job.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Obnovi (+30d)</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleFeaturedJob(job.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                            job.isFeatured
                              ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                              : 'bg-white text-slate-800 border-slate-300 hover:border-amber-400 hover:bg-amber-50'
                          }`}
                        >
                          <span>
                            {job.isFeatured ? 'Ukloni isticanje' : '⭐ Istakni oglas'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteJob(job.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Obriši oglas</span>
                        </button>
                      </div>
                    </div>

                    {job.offers.length > 0 && (
                      <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
                        <p className="text-xs font-semibold text-slate-600">
                          Pristigle ponude ({job.offers.length}):
                        </p>
                        {job.offers.map((offer) => (
                          <div
                            key={offer.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs"
                          >
                            <div className="space-y-0.5">
                              <div className="font-semibold text-slate-900">
                                {offer.bidderName}{' '}
                                <span className="font-normal text-slate-500">
                                  ({offer.providerType === 'majstor' ? 'Majstor' : 'Fizičko lice'})
                                </span>{' '}
                                —{' '}
                                <span className="text-[#EA580C] tabular-nums">
                                  {formatRsd(offer.priceRsd)}
                                </span>
                              </div>
                              <div className="text-slate-600">{offer.message}</div>
                              <div className="text-slate-400">Tel: {offer.phone}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteOffer(job.id, offer.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md shrink-0 self-start sm:self-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Obriši ponudu</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Kodovi za preporuku (Referral sistem) */}
          <div className="bg-white border border-orange-200 rounded-xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#F97316]" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Kodovi za preporuku ({referralCodes.length})
                  </h3>
                  <p className="text-xs text-slate-600">
                    Generiši jedinstveni kod za platišu i potvrdi ostvaren popust od 20% za oba korisnika tek kada je paket kupljen.
                  </p>
                </div>
              </div>
            </div>

            {/* Brzo generisanje koda jednim klikom */}
            <form
              onSubmit={handleGenerateCodeSubmit}
              className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
            >
              <div className="sm:col-span-5">
                <label
                  htmlFor="admin-ref-owner"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Ime platiše / firme
                </label>
                <input
                  id="admin-ref-owner"
                  type="text"
                  value={refOwnerName}
                  onChange={(e) => setRefOwnerName(e.target.value)}
                  placeholder="Npr. Marko (generiše MAJSTORTEKA-MARKO20)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
              <div className="sm:col-span-4">
                <label
                  htmlFor="admin-ref-contact"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Kontakt platiše (opciono)
                </label>
                <input
                  id="admin-ref-contact"
                  type="text"
                  value={refOwnerContact}
                  onChange={(e) => setRefOwnerContact(e.target.value)}
                  placeholder="Telefon ili mejl"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={!refOwnerName.trim()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Generiši kod</span>
                </button>
              </div>
            </form>

            {/* Spisak generisanih kodova */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Aktivni kodovi platiša ({referralCodes.length})
              </h4>
              {referralCodes.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  Još uvek nema generisanih kodova za preporuku. Unesite ime platiše iznad i kliknite „Generiši kod“.
                </p>
              ) : (
                <div className="space-y-2">
                  {referralCodes.map((rc) => {
                    const uses = promoApplications.filter(
                      (a) => a.referralCode?.toUpperCase() === rc.code.toUpperCase()
                    );
                    const approvedUses = uses.filter((a) => a.referralApproved).length;
                    return (
                      <div
                        key={rc.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-slate-900 bg-orange-100 border border-orange-200 px-2 py-0.5 rounded">
                              {rc.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(rc)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14366E] hover:text-[#F97316] cursor-pointer"
                            >
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>
                                {copiedCodeId === rc.id ? 'Kopirano!' : 'Kopiraj'}
                              </span>
                            </button>
                          </div>
                          <div className="text-slate-600">
                            Vlasnik: <strong className="text-slate-900">{rc.ownerName}</strong>
                            {rc.ownerContact ? ` · ${rc.ownerContact}` : ''} ·{' '}
                            <span className="tabular-nums">
                              Iskorišćeno: {uses.length} (Odobreno: {approvedUses})
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteReferralCode(rc.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md shrink-0 self-start sm:self-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Obriši</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Spisak ko je čiji kod iskoristio + dugme Potvrdi kupljen paket */}
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Ko je čiji kod iskoristio ({referralApplications.length})
              </h4>
              {referralApplications.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  Još uvek nema prijava koje su uneše kod za preporuku.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {referralApplications.map((app) => {
                    const matchedOwner = app.referralCode
                      ? codeOwnerLookup.get(app.referralCode.toUpperCase())
                      : undefined;
                    return (
                      <div
                        key={`ref-use-${app.id}`}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border px-3.5 py-3 text-xs ${
                          app.referralApproved
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : 'bg-amber-50/50 border-amber-200'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900">
                              {app.employerName}
                            </span>
                            <span className="text-slate-500">iskoristio kod</span>
                            <span className="font-mono font-bold text-[#14366E] bg-white border border-slate-200 px-2 py-0.5 rounded">
                              {app.referralCode}
                            </span>
                            {matchedOwner && (
                              <span className="text-slate-700">
                                (Vlasnik: <strong>{matchedOwner.ownerName}</strong>)
                              </span>
                            )}
                          </div>
                          <div className="text-slate-600">
                            Paket: <strong>{app.packageName}</strong> · {app.city} · Kontakt:{' '}
                            {app.contact} · {formatRelativeSerbianTime(app.createdAt)}
                          </div>
                        </div>

                        {app.referralApproved ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold shrink-0 self-start sm:self-center">
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Popust 20% odobren za oba korisnika</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onApproveReferralDiscount(app.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shrink-0 self-start sm:self-center cursor-pointer"
                          >
                            <span>✅ Potvrdi kupljen paket (Odobri popust)</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Prijave poslodavaca za promo pakete */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
            <h3 className="font-display text-base font-bold text-slate-900">
              Prijave poslodavaca za promo pakete ({promoApplications.length})
            </h3>
            {promoApplications.length === 0 ? (
              <p className="text-sm text-slate-500 py-3 text-center">
                Još uvek nema prijava za promo pakete iz cenovnika.
              </p>
            ) : (
              <div className="space-y-2.5">
                {promoApplications.map((app) => {
                  const isPaidPkg =
                    app.packageId === 'istaknuti' || app.packageId === 'biznis';
                  return (
                    <div
                      key={app.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-2">
                          <span>
                            {app.employerName} ·{' '}
                            <span className="text-[#EA580C]">{app.packageName}</span>
                          </span>
                          {app.referralCode && (
                            <span
                              className={`font-mono px-2 py-0.5 rounded border text-[11px] ${
                                app.referralApproved
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : 'bg-amber-100 text-amber-900 border-amber-300'
                              }`}
                            >
                              Kod: {app.referralCode}
                              {app.referralApproved ? ' (Odobren 20%)' : ' (Čeka potvrdu)'}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-600">
                          {app.city} · Kontakt: {app.contact} ·{' '}
                          {formatRelativeSerbianTime(app.createdAt)}
                        </div>
                        {app.note && (
                          <div className="text-slate-500">Napomena: {app.note}</div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-center">
                        {app.referralCode && !app.referralApproved && (
                          <button
                            type="button"
                            onClick={() => onApproveReferralDiscount(app.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md cursor-pointer"
                          >
                            <span>✅ Potvrdi kupljen paket</span>
                          </button>
                        )}
                        {isPaidPkg && (
                          <button
                            type="button"
                            onClick={() =>
                              onGenerateReferralCode(app.employerName, app.contact)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#14366E] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            <span>Generiši kod</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeletePromoApplication(app.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ukloni</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Registrovani korisnici i firme */}
          <div className="bg-white border border-blue-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#14366E]" aria-hidden="true" />
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Registrovani korisnici i firme ({registeredUsers.length})
                  </h3>
                  <p className="text-xs text-slate-600">
                    Pregled svih registrovanih naloga, mejlova, brojeva telefona i aktivacija plaćenih PRO paketa sa PIN kodom.
                  </p>
                </div>
              </div>

              {registeredUsers.some((u) => u.email.trim() !== '') && (
                <button
                  type="button"
                  onClick={handleCopyAllEmails}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#14366E] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {copiedAllEmails
                      ? 'Svi e-mailovi su kopirani!'
                      : 'Kopiraj sve e-mailove'}
                  </span>
                </button>
              )}
            </div>

            {registeredUsers.length === 0 ? (
              <p className="text-sm text-slate-500 py-3 text-center">
                Još uvek nema registrovanih korisnika ili firmi u ovom pregledaču.
              </p>
            ) : (
              <div className="space-y-3">
                {registeredUsers.map((user) => (
                  <div
                    key={user.id}
                    className={`rounded-xl border p-4 space-y-2.5 text-xs ${
                      user.isPro
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-slate-900">
                            {user.name}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-200/80 text-slate-800 font-semibold text-[11px]">
                            {ACCOUNT_TYPE_LABELS[user.accountType]}
                          </span>
                          {user.isPro && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[11px]">
                              <Crown className="w-3 h-3 text-amber-600" aria-hidden="true" />
                              <span>PRO NALOG</span>
                            </span>
                          )}
                          {user.isPro && user.accountType === 'firma' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px]">
                              <BadgeCheck className="w-3 h-3" aria-hidden="true" />
                              <span>Proverena firma</span>
                            </span>
                          )}
                        </div>

                        {user.accountType === 'firma' && user.companyName && (
                          <div className="text-slate-700 font-medium">
                            Firma: <strong>{user.companyName}</strong>
                            {user.pib ? ` · PIB: ${user.pib}` : ''}
                          </div>
                        )}

                        <div className="text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                          <span>
                            E-mail: <strong className="text-slate-900">{user.email || '—'}</strong>
                          </span>
                          <span>
                            Telefon: <strong className="text-slate-900">{user.phone || '—'}</strong>
                          </span>
                          <span>
                            Grad: <strong className="text-slate-900">{user.city}</strong>
                          </span>
                        </div>

                        <div className="text-slate-500">
                          Obaveštenja o poslovima:{' '}
                          <strong>{user.wantsNotifications ? 'Da' : 'Ne'}</strong> ·
                          Registrovan: {formatRelativeSerbianTime(user.createdAt)}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                        {!user.isPro ? (
                          <button
                            type="button"
                            onClick={() => onActivateProUser(user.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <span>🔐 Aktiviraj PRO paket i generiši PIN</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleCopyUserProCredentials(user)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {copiedUserCredId === user.id
                                ? 'Podaci kopirani!'
                                : 'Kopiraj podatke za slanje na mejl / Viber'}
                            </span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onDeleteRegisteredUser(user.id)}
                          aria-label={`Ukloni korisnika ${user.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ukloni</span>
                        </button>
                      </div>
                    </div>

                    {user.isPro && user.pinCode && (
                      <div className="pt-2 border-t border-emerald-200/80 flex flex-wrap items-center gap-3 text-xs">
                        <span className="text-emerald-900">
                          PIN kod za prijavu:{' '}
                          <strong className="font-mono text-sm bg-white border border-emerald-300 px-2 py-0.5 rounded tracking-widest">
                            {user.pinCode}
                          </strong>
                        </span>
                        {user.referralCode && (
                          <span className="text-[#14366E]">
                            Kod za preporuku:{' '}
                            <strong className="font-mono bg-white border border-orange-200 px-2 py-0.5 rounded">
                              {user.referralCode}
                            </strong>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
