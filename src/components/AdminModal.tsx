import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  Ban,
  Briefcase,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Edit3,
  Eye,
  FileText,
  Filter,
  Gift,
  History,
  Lock,
  Mail,
  MapPin,
  Pause,
  Phone,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { CATEGORIES, DEFAULT_SITE_SETTINGS } from '../data/initialData';
import {
  fetchAdminStatus,
  loginAdminOnServer,
  setupAdminPasswordOnServer,
} from '../utils/api';
import {
  AccountType,
  AdStatus,
  AuditLogEntry,
  formatRelativeSerbianTime,
  formatRsd,
  getAdRemainingDays,
  JobBoardType,
  JobPost,
  PromoApplication,
  ReferralCode,
  SiteSettings,
  UserProfile,
  UserRestrictionStatus,
} from '../types/poslomat';

interface AdminModalProps {
  isAuthenticated: boolean;
  jobs: JobPost[];
  promoApplications: PromoApplication[];
  referralCodes: ReferralCode[];
  registeredUsers: UserProfile[];
  settings: SiteSettings;
  auditLogs?: AuditLogEntry[];
  currentAdminEmail?: string;
  onAuthenticate: () => void;
  onClose: () => void;
  onDeleteJob: (jobId: string) => Promise<void> | void;
  onClearDemoJobs: () => void;
  onToggleFeaturedJob: (jobId: string) => void;
  onTriggerExpiryReminder?: (jobId: string) => void;
  onRenewJob?: (jobId: string) => void;
  onEditJob?: (job: JobPost) => void;
  onToggleJobStatus?: (jobId: string, nextStatus: AdStatus, reason?: string) => Promise<void> | void;
  onUpdateUserRestriction?: (
    userId: string,
    restriction: {
      status: UserRestrictionStatus;
      blockedUntil?: string;
      restrictionReason?: string;
    }
  ) => Promise<void> | void;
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

const RESTRICTION_STATUS_LABELS: Record<UserRestrictionStatus, { label: string; badgeClass: string }> = {
  active: {
    label: 'Aktivan nalog',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  posting_blocked: {
    label: 'Zabrana objavljivanja',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  temp_blocked: {
    label: 'Privremeno blokiran',
    badgeClass: 'bg-orange-100 text-orange-950 border-orange-300',
  },
  permanently_blocked: {
    label: 'Trajno blokiran',
    badgeClass: 'bg-red-100 text-red-900 border-red-300 font-bold',
  },
};

type AdminNavTab = 'jobs' | 'users' | 'audit' | 'promos' | 'settings';

export const AdminModal: React.FC<AdminModalProps> = ({
  isAuthenticated,
  jobs,
  promoApplications,
  referralCodes,
  registeredUsers,
  settings,
  auditLogs = [],
  currentAdminEmail = 'vignjevic333@gmail.com',
  onAuthenticate,
  onClose,
  onDeleteJob,
  onClearDemoJobs,
  onToggleFeaturedJob,
  onTriggerExpiryReminder,
  onRenewJob,
  onEditJob,
  onToggleJobStatus,
  onUpdateUserRestriction,
  onDeleteOffer,
  onDeletePromoApplication,
  onGenerateReferralCode,
  onDeleteReferralCode,
  onApproveReferralDiscount,
  onActivateProUser,
  onDeleteRegisteredUser,
  onSaveSettings,
}) => {
  const [activeTab, setActiveTab] = useState<AdminNavTab>('jobs');

  // Auth state
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(!isAuthenticated);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Settings tab state
  const [heroTitle, setHeroTitle] = useState(settings.heroTitle);
  const [heroSubtitle, setHeroSubtitle] = useState(settings.heroSubtitle);
  const [savedNotice, setSavedNotice] = useState(false);

  // Referral tab state
  const [refOwnerName, setRefOwnerName] = useState('');
  const [refOwnerContact, setRefOwnerContact] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [copiedAllEmails, setCopiedAllEmails] = useState(false);
  const [copiedUserCredId, setCopiedUserCredId] = useState<string | null>(null);

  // Search & Filter state for JOBS
  const [jobSearchQuery, setJobSearchQuery] = useState('');
  const [jobCityFilter, setJobCityFilter] = useState('');
  const [jobCategoryFilter, setJobCategoryFilter] = useState<string>('all');
  const [jobStatusFilter, setJobStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [jobBoardFilter, setJobBoardFilter] = useState<'all' | 'potraznja' | 'ponuda'>('all');
  const [selectedUserFilterId, setSelectedUserFilterId] = useState<string | null>(null);

  // Modals inside admin
  const [viewingJobDetails, setViewingJobDetails] = useState<JobPost | null>(null);
  const [jobPendingDeletion, setJobPendingDeletion] = useState<JobPost | null>(null);
  const [isDeletingJob, setIsDeletingJob] = useState(false);

  // Search & Filter state for USERS
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userAccountTypeFilter, setUserAccountTypeFilter] = useState<'all' | AccountType>('all');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | UserRestrictionStatus>('all');
  const [userProFilter, setUserProFilter] = useState<'all' | 'pro' | 'regular'>('all');

  // User restriction modal state
  const [userForRestriction, setUserForRestriction] = useState<UserProfile | null>(null);
  const [restrictionChoice, setRestrictionChoice] = useState<UserRestrictionStatus>('active');
  const [tempBlockedDate, setTempBlockedDate] = useState('');
  const [tempBlockedTime, setTempBlockedTime] = useState('23:59');
  const [restrictionReasonInput, setRestrictionReasonInput] = useState('');
  const [restrictionError, setRestrictionError] = useState<string | null>(null);
  const [isSavingRestriction, setIsSavingRestriction] = useState(false);

  // Search & Filter state for AUDIT LOGS
  const [auditSearchQuery, setAuditSearchQuery] = useState('');
  const [auditTypeFilter, setAuditTypeFilter] = useState<'all' | 'job' | 'user' | 'system'>('all');

  useEffect(() => {
    if (isAuthenticated) return;
    let active = true;
    setIsCheckingStatus(true);
    fetchAdminStatus()
      .then((res) => {
        if (active) setNeedsAdminSetup(res.needsSetup);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const stats = useMemo(() => {
    const totalJobs = jobs.length;
    const activeJobsCount = jobs.filter((j) => j.status === 'active' || (!j.status && !j.isDemo)).length;
    const inactiveJobsCount = totalJobs - activeJobsCount;
    const totalUsers = registeredUsers.length;
    const restrictedUsersCount = registeredUsers.filter(
      (u) => u.status && u.status !== 'active'
    ).length;
    const featuredJobs = jobs.filter((j) => Boolean(j.isFeatured)).length;
    const promoCount = promoApplications.length;
    const totalOffers = jobs.reduce((sum, job) => sum + (job.offers?.length || 0), 0);
    const demoJobsCount = jobs.filter((j) => Boolean(j.isDemo)).length;
    const approvedReferrals = promoApplications.filter(
      (a) => Boolean(a.referralApproved)
    ).length;
    return {
      totalJobs,
      activeJobsCount,
      inactiveJobsCount,
      totalUsers,
      restrictedUsersCount,
      featuredJobs,
      promoCount,
      totalOffers,
      demoJobsCount,
      approvedReferrals,
    };
  }, [jobs, promoApplications, registeredUsers]);

  // Unique list of cities from existing jobs
  const availableCities = useMemo(() => {
    const set = new Set<string>();
    for (const j of jobs) {
      if (j.city) set.add(j.city.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'sr'));
  }, [jobs]);

  // Filtered Jobs
  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const q = jobSearchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        job.title.toLowerCase().includes(q) ||
        job.description.toLowerCase().includes(q) ||
        job.city.toLowerCase().includes(q) ||
        job.contact.toLowerCase().includes(q) ||
        (job.ownerName && job.ownerName.toLowerCase().includes(q)) ||
        (job.ownerEmail && job.ownerEmail.toLowerCase().includes(q)) ||
        (job.subcategory && job.subcategory.toLowerCase().includes(q));

      const matchesCity = !jobCityFilter || job.city.toLowerCase() === jobCityFilter.toLowerCase();
      const matchesCat = jobCategoryFilter === 'all' || job.category === jobCategoryFilter;
      const matchesBoard = jobBoardFilter === 'all' || job.boardType === jobBoardFilter;

      const isActive = job.status === 'active' || (!job.status && !job.isDemo);
      const matchesStatus =
        jobStatusFilter === 'all'
          ? true
          : jobStatusFilter === 'active'
            ? isActive
            : !isActive;

      const matchesUser =
        !selectedUserFilterId ||
        job.authorUid === selectedUserFilterId ||
        job.ownerId === selectedUserFilterId;

      return matchesQuery && matchesCity && matchesCat && matchesBoard && matchesStatus && matchesUser;
    });
  }, [
    jobs,
    jobSearchQuery,
    jobCityFilter,
    jobCategoryFilter,
    jobBoardFilter,
    jobStatusFilter,
    selectedUserFilterId,
  ]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    return registeredUsers.filter((u) => {
      const q = userSearchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        (u.companyName && u.companyName.toLowerCase().includes(q));

      const matchesType =
        userAccountTypeFilter === 'all' || u.accountType === userAccountTypeFilter;

      const currentStatus: UserRestrictionStatus = u.status || 'active';
      const matchesStatus =
        userStatusFilter === 'all' || currentStatus === userStatusFilter;

      const matchesPro =
        userProFilter === 'all' ||
        (userProFilter === 'pro' ? Boolean(u.isPro) : !u.isPro);

      return matchesQuery && matchesType && matchesStatus && matchesPro;
    });
  }, [registeredUsers, userSearchQuery, userAccountTypeFilter, userStatusFilter, userProFilter]);

  // Filtered Audit Logs
  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      const q = auditSearchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        log.adminEmail.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.targetTitle.toLowerCase().includes(q) ||
        log.targetId.toLowerCase().includes(q) ||
        (log.reason && log.reason.toLowerCase().includes(q));

      const matchesType =
        auditTypeFilter === 'all' || log.targetType === auditTypeFilter;

      return matchesQuery && matchesType;
    });
  }, [auditLogs, auditSearchQuery, auditTypeFilter]);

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
        ? `Vaš kod za preporuku: ${user.referralCode} (donosi 20% popusta vama i prijateljima)`
        : '',
      ``,
      `Dobrodošli u PRO krug majstora Majstorteke!`,
    ]
      .filter(Boolean)
      .join('\n');

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(message).catch(() => {});
    }
    setCopiedUserCredId(user.id);
    window.setTimeout(() => setCopiedUserCredId(null), 2500);
  };

  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthenticating(true);

    try {
      if (needsAdminSetup) {
        if (!passwordInput || passwordInput.length < 6) {
          setAuthError('Lozinka mora imati najmanje 6 karaktera.');
          setIsAuthenticating(false);
          return;
        }
        if (passwordInput !== confirmPasswordInput) {
          setAuthError('Lozinke se ne podudaraju.');
          setIsAuthenticating(false);
          return;
        }
        await setupAdminPasswordOnServer(passwordInput);
        onAuthenticate();
      } else {
        await loginAdminOnServer(passwordInput);
        onAuthenticate();
      }
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Prijava na administratorski panel nije uspela.'
      );
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSettingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      heroTitle: heroTitle.trim(),
      heroSubtitle: heroSubtitle.trim(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleResetSettings = () => {
    setHeroTitle(DEFAULT_SITE_SETTINGS.heroTitle);
    setHeroSubtitle(DEFAULT_SITE_SETTINGS.heroSubtitle);
  };

  const handleOpenRestrictionModal = (user: UserProfile) => {
    setUserForRestriction(user);
    setRestrictionChoice(user.status || 'active');
    setRestrictionReasonInput(user.restrictionReason || '');
    if (user.blockedUntil) {
      const dt = new Date(user.blockedUntil);
      if (!Number.isNaN(dt.getTime())) {
        const yyyy = dt.getFullYear();
        const mm = String(dt.getMonth() + 1).padStart(2, '0');
        const dd = String(dt.getDate()).padStart(2, '0');
        const hh = String(dt.getHours()).padStart(2, '0');
        const min = String(dt.getMinutes()).padStart(2, '0');
        setTempBlockedDate(`${yyyy}-${mm}-${dd}`);
        setTempBlockedTime(`${hh}:${min}`);
      }
    } else {
      // Default to 7 days from now
      const in7Days = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const yyyy = in7Days.getFullYear();
      const mm = String(in7Days.getMonth() + 1).padStart(2, '0');
      const dd = String(in7Days.getDate()).padStart(2, '0');
      setTempBlockedDate(`${yyyy}-${mm}-${dd}`);
      setTempBlockedTime('23:59');
    }
    setRestrictionError(null);
  };

  const handleSaveRestriction = async () => {
    if (!userForRestriction || !onUpdateUserRestriction) return;

    // Safety check: Cannot block self or main admin
    const isSelfAdmin =
      userForRestriction.email.toLowerCase() === currentAdminEmail.toLowerCase() ||
      userForRestriction.email.toLowerCase() === 'vignjevic333@gmail.com' ||
      userForRestriction.role === 'admin';

    if (isSelfAdmin && restrictionChoice !== 'active') {
      setRestrictionError('Administrator ne može blokirati sopstveni administratorski nalog.');
      return;
    }

    if (restrictionChoice !== 'active' && !restrictionReasonInput.trim()) {
      setRestrictionError('Unos razloga za ograničenje ili blokadu je obavezan.');
      return;
    }

    let blockedUntilIso: string | undefined = undefined;
    if (restrictionChoice === 'temp_blocked') {
      if (!tempBlockedDate) {
        setRestrictionError('Izaberite datum isteka privremene blokade.');
        return;
      }
      const combined = new Date(`${tempBlockedDate}T${tempBlockedTime || '23:59'}:00`);
      if (Number.isNaN(combined.getTime()) || combined.getTime() <= Date.now()) {
        setRestrictionError('Datum i vreme isteka moraju biti u budućnosti.');
        return;
      }
      blockedUntilIso = combined.toISOString();
    }

    setIsSavingRestriction(true);
    setRestrictionError(null);

    try {
      await onUpdateUserRestriction(userForRestriction.id, {
        status: restrictionChoice,
        blockedUntil: blockedUntilIso,
        restrictionReason: restrictionReasonInput.trim() || undefined,
      });
      setUserForRestriction(null);
    } catch (err) {
      setRestrictionError(
        err instanceof Error ? err.message : 'Čuvanje ograničenja nije uspelo.'
      );
    } finally {
      setIsSavingRestriction(false);
    }
  };

  const handleExecuteDeleteJob = async () => {
    if (!jobPendingDeletion) return;
    setIsDeletingJob(true);
    try {
      await onDeleteJob(jobPendingDeletion.id);
      setJobPendingDeletion(null);
      if (viewingJobDetails?.id === jobPendingDeletion.id) {
        setViewingJobDetails(null);
      }
    } finally {
      setIsDeletingJob(false);
    }
  };

  const getCategoryName = (catId: string) => {
    const found = CATEGORIES.find((c) => c.id === catId);
    return found ? found.name : catId;
  };

  // Login view if unauthenticated
  if (!isAuthenticated) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-title"
      >
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-5 my-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 flex items-center justify-center text-[#F97316]">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3 id="admin-login-title" className="font-display text-lg font-bold text-slate-900">
                  Majstorteka Admin
                </h3>
                <p className="text-xs text-slate-500">Bezbedan pristup kontrolnoj tabli</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Zatvori prozor"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {isCheckingStatus ? (
            <div className="py-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#F97316]" />
              <span>Provera statusa bezbednosti...</span>
            </div>
          ) : (
            <form onSubmit={handleAdminAuthSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {needsAdminSetup ? 'Postavite novu administratorsku lozinku' : 'Administratorska lozinka'}
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-password"
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              {needsAdminSetup && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Potvrdite lozinku
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-confirm-password"
                      type="password"
                      required
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                </div>
              )}

              {authError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg p-3"
                >
                  {authError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                >
                  Otkaži
                </button>
                <button
                  type="submit"
                  disabled={isAuthenticating}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 rounded-xl cursor-pointer shadow-xs"
                >
                  {isAuthenticating
                    ? 'Provera...'
                    : needsAdminSetup
                      ? 'Postavi lozinku'
                      : 'Prijavi se na panel'}
                </button>
              </div>
            </form>
          )}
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
      <div className="bg-[#F8FAFC] rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#14366E] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/20 border border-orange-400/30 flex items-center justify-center text-orange-400">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="admin-panel-title" className="font-display text-lg sm:text-xl font-bold">
                  Majstorteka — Administratorski panel
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-400 text-[#14366E]">
                  ADMIN
                </span>
              </div>
              <p className="text-xs text-slate-200 mt-0.5">
                Upravljanje oglasima, kontrola korisnika sa 3 nivoa ograničenja i evidencija aktivnosti
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zatvori kontrolnu tablu"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Navigation Tabs */}
        <div className="bg-white border-b border-slate-200 px-6 flex flex-wrap items-center gap-1 sm:gap-2 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('jobs')}
            className={`px-3.5 py-3 text-xs sm:text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'jobs'
                ? 'border-[#F97316] text-[#14366E] font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Briefcase className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
            <span>Upravljanje oglasima</span>
            <span className="px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
              {jobs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-3.5 py-3 text-xs sm:text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'users'
                ? 'border-[#F97316] text-[#14366E] font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4 text-blue-600" aria-hidden="true" />
            <span>Korisnici</span>
            <span className="px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
              {registeredUsers.length}
            </span>
            {stats.restrictedUsersCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-red-100 text-red-800 text-[10px] font-extrabold">
                {stats.restrictedUsersCount} blokiran
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`px-3.5 py-3 text-xs sm:text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'audit'
                ? 'border-[#F97316] text-[#14366E] font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>Evidencija aktivnosti</span>
            {auditLogs.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                {auditLogs.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('promos')}
            className={`px-3.5 py-3 text-xs sm:text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'promos'
                ? 'border-[#F97316] text-[#14366E] font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Gift className="w-4 h-4 text-purple-600" aria-hidden="true" />
            <span>Promo & Preporuke</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`px-3.5 py-3 text-xs sm:text-sm font-semibold border-b-2 flex items-center gap-2 transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'border-[#F97316] text-[#14366E] font-bold'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Tekst početne</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* TAB 1: UPRAVLJANJE OGLASIMA */}
          {activeTab === 'jobs' && (
            <div className="space-y-4">
              {/* Stats overview bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
                  <div className="text-xs text-slate-500">Ukupno oglasa</div>
                  <div className="text-xl font-bold text-slate-900 mt-0.5">{stats.totalJobs}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
                  <div className="text-xs text-emerald-600 font-medium">Aktivni oglasi</div>
                  <div className="text-xl font-bold text-emerald-700 mt-0.5">{stats.activeJobsCount}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
                  <div className="text-xs text-slate-500">Neaktivni / Pauzirani</div>
                  <div className="text-xl font-bold text-slate-700 mt-0.5">{stats.inactiveJobsCount}</div>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
                  <div className="text-xs text-amber-600 font-medium">Istaknuti oglasi</div>
                  <div className="text-xl font-bold text-amber-600 mt-0.5">{stats.featuredJobs}</div>
                </div>
              </div>

              {/* Advanced Search & Filtering Toolbar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#14366E] uppercase tracking-wider flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Napredna pretraga i filteri</span>
                  </span>

                  {selectedUserFilterId && (
                    <div className="flex items-center gap-2 bg-orange-50 border border-orange-200 px-2.5 py-1 rounded-lg text-xs text-orange-950 font-medium">
                      <span>Filtrirano po korisniku</span>
                      <button
                        type="button"
                        onClick={() => setSelectedUserFilterId(null)}
                        className="text-orange-700 hover:text-orange-900 font-bold ml-1 cursor-pointer"
                      >
                        ✕ Poništi
                      </button>
                    </div>
                  )}

                  {stats.demoJobsCount > 0 && (
                    <button
                      type="button"
                      onClick={onClearDemoJobs}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Ukloni demo primere ({stats.demoJobsCount})</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  {/* Search query */}
                  <div className="lg:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pretraga (naslov, opis, korisnik, email)
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                      <input
                        type="text"
                        value={jobSearchQuery}
                        onChange={(e) => setJobSearchQuery(e.target.value)}
                        placeholder="Kucajte za pretragu..."
                        className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                      />
                    </div>
                  </div>

                  {/* City filter */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Grad
                    </label>
                    <select
                      value={jobCityFilter}
                      onChange={(e) => setJobCityFilter(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    >
                      <option value="">Svi gradovi</option>
                      {availableCities.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Category filter */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Kategorija
                    </label>
                    <select
                      value={jobCategoryFilter}
                      onChange={(e) => setJobCategoryFilter(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    >
                      <option value="all">Sve kategorije</option>
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Status filter */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Status
                    </label>
                    <select
                      value={jobStatusFilter}
                      onChange={(e) => setJobStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    >
                      <option value="all">Svi statusi</option>
                      <option value="active">Samo aktivni</option>
                      <option value="inactive">Neaktivni / Pauzirani</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Table & Cards of Jobs */}
              {filteredJobs.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 p-6">
                  <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-2" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-800">
                    Nema oglasa koji odgovaraju izabranim filterima.
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Pokušajte sa promenom pojma za pretragu ili poništite filtere.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredJobs.map((job) => {
                    const daysLeft = getAdRemainingDays(job);
                    const isExpired = daysLeft !== null && daysLeft <= 0;
                    const isActive = job.status === 'active' || (!job.status && !job.isDemo);
                    const firstPhoto = job.images && job.images.length > 0 ? job.images[0] : null;

                    return (
                      <div
                        key={job.id}
                        className={`bg-white border rounded-2xl p-4 shadow-xs transition-all space-y-3 ${
                          job.isFeatured
                            ? 'border-amber-300 bg-amber-50/20'
                            : 'border-slate-200'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          {/* Left: Thumbnail & Details */}
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            {/* Photo Thumbnail */}
                            <div className="w-16 h-16 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                              {firstPhoto ? (
                                <img
                                  src={firstPhoto}
                                  alt={job.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Tag className="w-6 h-6 text-slate-300" aria-hidden="true" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                    job.boardType === 'ponuda'
                                      ? 'bg-blue-50 text-[#14366E] border-blue-200'
                                      : 'bg-orange-50 text-orange-800 border-orange-200'
                                  }`}
                                >
                                  {job.boardType === 'ponuda' ? 'PONUDA' : 'POTRAŽNJA'}
                                </span>

                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                    isExpired
                                      ? 'bg-red-50 text-red-800 border-red-200'
                                      : !isActive
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  }`}
                                >
                                  {isExpired ? 'ISTEKAO' : !isActive ? 'PAUZIRAN' : 'AKTIVAN'}
                                </span>

                                {job.isFeatured && (
                                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                                    ⭐ ISTAKNUTO
                                  </span>
                                )}

                                {job.isDemo && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                                    <Lock className="w-2.5 h-2.5" /> DEMO
                                  </span>
                                )}

                                <span className="text-slate-500 font-medium">
                                  {job.city}{job.municipality ? `, ${job.municipality}` : ''} · {getCategoryName(job.category)}
                                </span>
                              </div>

                              <h4 className="font-display text-base font-bold text-slate-900 leading-snug">
                                {job.title}
                              </h4>

                              <p className="text-xs text-slate-600 line-clamp-2">
                                {job.description}
                              </p>

                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                                <span>
                                  Kontakt: <strong className="text-slate-800">{job.contact}</strong>
                                  {job.phone ? ` (${job.phone})` : ''}
                                </span>
                                {job.budgetRsd !== null && job.budgetRsd !== undefined && (
                                  <span>
                                    Budžet: <strong className="text-[#EA580C]">{formatRsd(job.budgetRsd)}</strong>
                                  </span>
                                )}
                                <span>
                                  Objavljen: {formatRelativeSerbianTime(job.createdAt)}
                                </span>
                                {(job.offers?.length || job.offersCount || 0) > 0 && (
                                  <span className="text-blue-700 font-semibold">
                                    Ponude: {job.offers?.length || job.offersCount}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Right: Actions */}
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-start">
                            {/* View details */}
                            <button
                              type="button"
                              onClick={() => setViewingJobDetails(job)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                              title="Prikaži sve detalje oglasa"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              <span>Detalji</span>
                            </button>

                            {/* Edit */}
                            {onEditJob && (
                              <button
                                type="button"
                                onClick={() => onEditJob(job)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                                <span>Izmeni</span>
                              </button>
                            )}

                            {/* Activate / Deactivate */}
                            {onToggleJobStatus && (
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleJobStatus(
                                    job.id,
                                    isActive ? 'paused' : 'active',
                                    isActive ? 'Deaktivacija od strane administratora' : 'Ponovna aktivacija'
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                  isActive
                                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                {isActive ? (
                                  <>
                                    <Pause className="w-3 h-3 text-amber-600" />
                                    <span>Deaktiviraj</span>
                                  </>
                                ) : (
                                  <>
                                    <Play className="w-3 h-3 text-emerald-600" />
                                    <span>Aktiviraj</span>
                                  </>
                                )}
                              </button>
                            )}

                            {/* Feature toggle */}
                            <button
                              type="button"
                              onClick={() => onToggleFeaturedJob(job.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                                job.isFeatured
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              <span>{job.isFeatured ? 'Ukloni isticanje' : '⭐ Istakni'}</span>
                            </button>

                            {/* Delete ad */}
                            <button
                              type="button"
                              onClick={() => setJobPendingDeletion(job)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-600" />
                              <span>Obriši</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: KORISNICI */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              {/* Header bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Upravljanje korisnicima ({registeredUsers.length})
                  </h3>
                  <p className="text-xs text-slate-600">
                    Pretraga, pregled objavljenih oglasa i sprovođenje 3 nivoa ograničenja (zabrana objave, privremena i trajna blokada).
                  </p>
                </div>

                {registeredUsers.some((u) => u.email.trim() !== '') && (
                  <button
                    type="button"
                    onClick={handleCopyAllEmails}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#14366E] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-xl transition-colors cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copiedAllEmails ? 'Kopirano!' : 'Kopiraj sve e-mailove'}</span>
                  </button>
                )}
              </div>

              {/* User Search & Filter Toolbar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pretraga korisnika (ime, prezime, email, telefon, grad)
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="text"
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      placeholder="Pretraži korisnike..."
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tip naloga
                  </label>
                  <select
                    value={userAccountTypeFilter}
                    onChange={(e) => setUserAccountTypeFilter(e.target.value as 'all' | AccountType)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  >
                    <option value="all">Svi tipovi naloga</option>
                    <option value="trazim-pomoc">Tražim pomoć</option>
                    <option value="samostalni-majstor">Majstor i vršilac usluga</option>
                    <option value="firma">Firma / Agencija</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Status naloga
                  </label>
                  <select
                    value={userStatusFilter}
                    onChange={(e) => setUserStatusFilter(e.target.value as 'all' | UserRestrictionStatus)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  >
                    <option value="all">Svi statusi</option>
                    <option value="active">Aktivni nalozi</option>
                    <option value="posting_blocked">Zabrana objavljivanja</option>
                    <option value="temp_blocked">Privremeno blokirani</option>
                    <option value="permanently_blocked">Trajno blokirani</option>
                  </select>
                </div>
              </div>

              {/* Users List */}
              {filteredUsers.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 p-6">
                  <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-800">
                    Nema korisnika koji odgovaraju kriterijumima pretrage.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredUsers.map((user) => {
                    const userStatus: UserRestrictionStatus = user.status || 'active';
                    const statusConfig = RESTRICTION_STATUS_LABELS[userStatus] || RESTRICTION_STATUS_LABELS.active;
                    const isSelfAdmin =
                      user.email.toLowerCase() === currentAdminEmail.toLowerCase() ||
                      user.email.toLowerCase() === 'vignjevic333@gmail.com' ||
                      user.role === 'admin';

                    // Count ads published by this user
                    const userJobsCount = jobs.filter(
                      (j) =>
                        !j.isDemo &&
                        (j.authorUid === user.id ||
                          j.ownerId === user.id ||
                          (user.email && j.ownerEmail?.toLowerCase() === user.email.toLowerCase()))
                    ).length;

                    return (
                      <div
                        key={user.id}
                        className={`bg-white border rounded-2xl p-4 shadow-xs space-y-3 ${
                          userStatus === 'permanently_blocked'
                            ? 'border-red-300 bg-red-50/20'
                            : userStatus === 'temp_blocked'
                              ? 'border-orange-300 bg-orange-50/20'
                              : userStatus === 'posting_blocked'
                                ? 'border-amber-300 bg-amber-50/20'
                                : user.isPro
                                  ? 'border-emerald-300 bg-emerald-50/10'
                                  : 'border-slate-200'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-base font-bold text-slate-900">
                                {user.name}
                              </span>

                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold text-xs border border-slate-200">
                                {ACCOUNT_TYPE_LABELS[user.accountType]}
                              </span>

                              {/* Status Badge */}
                              <span className={`px-2 py-0.5 rounded text-xs font-bold border ${statusConfig.badgeClass}`}>
                                {statusConfig.label}
                              </span>

                              {user.isPro && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold text-xs">
                                  <Crown className="w-3 h-3 text-amber-600" />
                                  <span>PRO NALOG</span>
                                </span>
                              )}

                              {isSelfAdmin && (
                                <span className="px-2 py-0.5 rounded bg-[#14366E] text-white text-[10px] font-bold">
                                  ADMINISTRATOR
                                </span>
                              )}
                            </div>

                            {user.companyName && (
                              <p className="text-xs text-slate-700 font-medium">
                                Firma: <strong>{user.companyName}</strong>
                                {user.pib ? ` · PIB: ${user.pib}` : ''}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                              <span>
                                E-mail: <strong className="text-slate-800">{user.email || '—'}</strong>
                              </span>
                              <span>
                                Telefon: <strong className="text-slate-800">{user.phone || '—'}</strong>
                              </span>
                              <span>
                                Grad: <strong className="text-slate-800">{user.city || '—'}</strong>
                              </span>
                              <span>
                                Registrovan: {formatRelativeSerbianTime(user.createdAt)}
                              </span>
                            </div>

                            {/* Restriction notes if present */}
                            {user.status && user.status !== 'active' && (
                              <div className="bg-red-50 border border-red-200 rounded-xl p-2.5 text-xs text-red-950 space-y-0.5 mt-2">
                                <div className="font-semibold flex items-center gap-1.5">
                                  <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                                  <span>Razlog ograničenja: {user.restrictionReason || 'Nije naveden'}</span>
                                </div>
                                {user.status === 'temp_blocked' && user.blockedUntil && (
                                  <p className="text-slate-600 pl-5">
                                    Važi do: <strong>{new Date(user.blockedUntil).toLocaleString('sr-RS')}</strong> (nakon toga automatski vraćeno)
                                  </p>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Action Buttons */}
                          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                            {/* View Ads of this user */}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUserFilterId(user.id);
                                setActiveTab('jobs');
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#14366E] border border-blue-200 rounded-xl text-xs font-semibold cursor-pointer"
                              title="Prikaži sve oglase ovog korisnika"
                            >
                              <Briefcase className="w-3.5 h-3.5" />
                              <span>Oglasi ({userJobsCount})</span>
                            </button>

                            {/* Manage Restrictions (3 levels) */}
                            {onUpdateUserRestriction && (
                              <button
                                type="button"
                                disabled={isSelfAdmin}
                                onClick={() => handleOpenRestrictionModal(user)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                                  isSelfAdmin
                                    ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                    : user.status && user.status !== 'active'
                                      ? 'bg-orange-600 hover:bg-orange-700 text-white shadow-xs'
                                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                                }`}
                              >
                                <Ban className="w-3.5 h-3.5" />
                                <span>{user.status && user.status !== 'active' ? 'Promeni zabranu' : 'Ograničenja'}</span>
                              </button>
                            )}

                            {/* PRO Activation */}
                            {!user.isPro ? (
                              <button
                                type="button"
                                onClick={() => onActivateProUser(user.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold cursor-pointer"
                              >
                                <Crown className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Aktiviraj PRO</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleCopyUserProCredentials(user)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-950 border border-emerald-300 rounded-xl text-xs font-semibold cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                <span>{copiedUserCredId === user.id ? 'Kopirano!' : 'PRO PIN'}</span>
                              </button>
                            )}

                            {/* Delete User */}
                            {!isSelfAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Da li ste sigurni da želite da obrišete korisnika "${user.name}"?`)) {
                                    onDeleteRegisteredUser(user.id);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-red-600" />
                                <span>Ukloni</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: EVIDENCIJA AKTIVNOSTI (AUDIT LOGS) */}
          {activeTab === 'audit' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                    <History className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                    <span>Evidencija administratorskih akcija</span>
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Hronološki zapis svih intervencija: ko je izvršio akciju, nad kojim oglasom ili korisnikom, sa unetim razlogom i tačnim vremenom.
                  </p>
                </div>
              </div>

              {/* Audit Search & Filter Toolbar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pretraga evidencije (akcija, cilj, administrator, razlog)
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="text"
                      value={auditSearchQuery}
                      onChange={(e) => setAuditSearchQuery(e.target.value)}
                      placeholder="Pretraži zapise u evidenciji..."
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tip akcije / cilja
                  </label>
                  <select
                    value={auditTypeFilter}
                    onChange={(e) => setAuditTypeFilter(e.target.value as 'all' | 'job' | 'user' | 'system')}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  >
                    <option value="all">Svi tipovi</option>
                    <option value="job">Oglasi</option>
                    <option value="user">Korisnici</option>
                    <option value="system">Sistem</option>
                  </select>
                </div>
              </div>

              {filteredAuditLogs.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 p-6">
                  <History className="w-10 h-10 text-slate-300 mx-auto mb-2" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-800">
                    Evidencija aktivnosti je prazna ili nema zapisa koji odgovaraju pretrazi.
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Sve buduće akcije izmene, brisanja, deaktivacije oglasa i postavljanja zabrana korisnicima automatski se beleže ovde.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredAuditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-[#14366E] px-2 py-0.5 rounded bg-blue-50 border border-blue-200">
                            {log.action}
                          </span>
                          <span className="font-semibold text-slate-900 truncate">
                            {log.targetTitle}
                          </span>
                          <span className="text-slate-400 font-mono text-[11px]">
                            ({log.targetType.toUpperCase()}: {log.targetId.slice(0, 16)})
                          </span>
                        </div>

                        {log.reason && (
                          <p className="text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 mt-1 italic">
                            Razlog: {log.reason}
                          </p>
                        )}

                        <div className="text-slate-500 flex flex-wrap items-center gap-3 pt-0.5">
                          <span>
                            Izvršio administrator: <strong>{log.adminEmail}</strong>
                          </span>
                          <span>·</span>
                          <span>
                            {new Date(log.createdAt).toLocaleString('sr-RS')} ({formatRelativeSerbianTime(log.createdAt)})
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PROMO PAKETI & PREPORUKE */}
          {activeTab === 'promos' && (
            <div className="space-y-5">
              {/* Kodovi za preporuku (Referral sistem) */}
              <div className="bg-white border border-orange-200 rounded-2xl p-5 space-y-4 shadow-xs">
                <div className="flex items-center gap-2">
                  <Gift className="w-5 h-5 text-[#F97316]" aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      Kodovi za preporuku ({referralCodes.length})
                    </h3>
                    <p className="text-xs text-slate-600">
                      Generišite jedinstveni kod za platišu i potvrdite ostvaren popust od 20% za oba korisnika.
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleGenerateCodeSubmit}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="sm:col-span-5">
                    <label htmlFor="admin-ref-owner" className="block text-xs font-semibold text-slate-700 mb-1">
                      Ime platiše / firme
                    </label>
                    <input
                      id="admin-ref-owner"
                      type="text"
                      value={refOwnerName}
                      onChange={(e) => setRefOwnerName(e.target.value)}
                      placeholder="Npr. Marko"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label htmlFor="admin-ref-contact" className="block text-xs font-semibold text-slate-700 mb-1">
                      Telefon / e-mail
                    </label>
                    <input
                      id="admin-ref-contact"
                      type="text"
                      value={refOwnerContact}
                      onChange={(e) => setRefOwnerContact(e.target.value)}
                      placeholder="Npr. 064 123 4567"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={!refOwnerName.trim()}
                      className="w-full px-3 py-2 text-xs sm:text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      Generiši kod
                    </button>
                  </div>
                </form>

                {referralCodes.length > 0 && (
                  <div className="space-y-2">
                    {referralCodes.map((rc) => (
                      <div
                        key={rc.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#14366E] bg-white border border-slate-200 px-2 py-0.5 rounded">
                            {rc.code}
                          </span>
                          <span className="font-semibold text-slate-800">{rc.ownerName}</span>
                          {rc.ownerContact && <span className="text-slate-500">({rc.ownerContact})</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyCode(rc)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{copiedCodeId === rc.id ? 'Kopirano!' : 'Kopiraj'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteReferralCode(rc.id)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Promo Package Applications */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Prijave poslodavaca za promo pakete ({promoApplications.length})
                </h3>
                {promoApplications.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center">
                    Još uvek nema prijava za promo pakete.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {promoApplications.map((app) => (
                      <div
                        key={app.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900 flex items-center gap-2">
                            <span>{app.employerName}</span>
                            <span className="text-[#EA580C]">({app.packageName})</span>
                            {app.referralCode && (
                              <span className="font-mono bg-amber-100 text-amber-900 px-2 py-0.5 rounded text-[11px]">
                                Kod: {app.referralCode}
                              </span>
                            )}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            {app.city} · Kontakt: {app.contact} · {formatRelativeSerbianTime(app.createdAt)}
                          </div>
                          {app.note && <div className="text-slate-600 mt-0.5">Napomena: {app.note}</div>}
                        </div>
                        <div className="flex items-center gap-2">
                          {app.referralCode && !app.referralApproved && (
                            <button
                              type="button"
                              onClick={() => onApproveReferralDiscount(app.id)}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded cursor-pointer"
                            >
                              ✅ Odobri 20%
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeletePromoApplication(app.id)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: PODEŠAVANJA SAJTA */}
          {activeTab === 'settings' && (
            <form
              onSubmit={handleSettingsSubmit}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs"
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
                <label htmlFor="admin-hero-title" className="block text-xs font-semibold text-slate-700 mb-1">
                  Glavni naslov (Hero H1)
                </label>
                <input
                  id="admin-hero-title"
                  type="text"
                  value={heroTitle}
                  onChange={(e) => setHeroTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>

              <div>
                <label htmlFor="admin-hero-subtitle" className="block text-xs font-semibold text-slate-700 mb-1">
                  Podnaslov na početnoj stranici
                </label>
                <textarea
                  id="admin-hero-subtitle"
                  rows={3}
                  value={heroSubtitle}
                  onChange={(e) => setHeroSubtitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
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
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-xl transition-colors cursor-pointer shadow-xs"
                >
                  Sačuvaj tekst početne
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* VIEW JOB FULL DETAILS MODAL */}
      {viewingJobDetails && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-job-details-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-auto flex flex-col max-h-[85vh]">
            <div className="px-6 py-4 bg-[#14366E] text-white flex items-center justify-between gap-3 shrink-0">
              <h3 id="view-job-details-title" className="font-display text-base font-bold truncate">
                Detalji oglasa: {viewingJobDetails.title}
              </h3>
              <button
                type="button"
                onClick={() => setViewingJobDetails(null)}
                className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs sm:text-sm text-slate-700 flex-1">
              <div className="flex flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-orange-50 text-orange-900 border border-orange-200 font-bold">
                  {viewingJobDetails.boardType === 'ponuda' ? 'Ponuda majstora' : 'Potražnja'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold border border-slate-200">
                  {getCategoryName(viewingJobDetails.category)}
                  {viewingJobDetails.subcategory ? ` · ${viewingJobDetails.subcategory}` : ''}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                  Status: {viewingJobDetails.status || 'Aktivan'}
                </span>
              </div>

              <div>
                <span className="font-bold text-slate-900 block mb-1">Opis posla / usluge:</span>
                <p className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 whitespace-pre-wrap leading-relaxed">
                  {viewingJobDetails.description}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
                <div>
                  <span className="text-slate-500">Grad / Mesto:</span>
                  <p className="font-semibold text-slate-900">
                    {viewingJobDetails.city}{viewingJobDetails.municipality ? `, ${viewingJobDetails.municipality}` : ''}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Budžet / Cena:</span>
                  <p className="font-bold text-[#EA580C]">
                    {viewingJobDetails.budgetRsd !== null && viewingJobDetails.budgetRsd !== undefined
                      ? formatRsd(viewingJobDetails.budgetRsd)
                      : 'Po dogovoru'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Kontakt lice:</span>
                  <p className="font-semibold text-slate-900">{viewingJobDetails.contact}</p>
                </div>
                <div>
                  <span className="text-slate-500">Telefon:</span>
                  <p className="font-semibold text-slate-900">{viewingJobDetails.phone || '—'}</p>
                </div>
                <div>
                  <span className="text-slate-500">ID autora (Firebase UID):</span>
                  <p className="font-mono text-[11px] text-slate-700 truncate">{viewingJobDetails.authorUid || viewingJobDetails.ownerId || '—'}</p>
                </div>
                <div>
                  <span className="text-slate-500">Kreiran:</span>
                  <p className="text-slate-700">{new Date(viewingJobDetails.createdAt).toLocaleString('sr-RS')}</p>
                </div>
              </div>

              {viewingJobDetails.images && viewingJobDetails.images.length > 0 && (
                <div>
                  <span className="font-bold text-slate-900 block mb-1.5">Fotografije oglasa:</span>
                  <div className="grid grid-cols-3 gap-2">
                    {viewingJobDetails.images.map((img, i) => (
                      <div key={i} className="rounded-xl overflow-hidden border border-slate-200 aspect-video bg-slate-100">
                        <img src={img} alt={`Slika ${i + 1}`} className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Offers list inside ad */}
              {viewingJobDetails.offers && viewingJobDetails.offers.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-900 block">
                    Pristigle ponude ({viewingJobDetails.offers.length}):
                  </span>
                  <div className="space-y-2">
                    {viewingJobDetails.offers.map((offer) => (
                      <div
                        key={offer.id}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-start justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900">
                            {offer.bidderName} — <span className="text-[#EA580C]">{formatRsd(offer.priceRsd)}</span>
                          </p>
                          <p className="text-slate-600 mt-0.5">{offer.message}</p>
                          <p className="text-slate-400 mt-0.5">Tel: {offer.phone}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteOffer(viewingJobDetails.id, offer.id)}
                          className="text-red-600 hover:text-red-800 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
              {onEditJob && (
                <button
                  type="button"
                  onClick={() => {
                    const j = viewingJobDetails;
                    setViewingJobDetails(null);
                    onEditJob(j);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl cursor-pointer"
                >
                  Izmeni ovaj oglas
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewingJobDetails(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#14366E] hover:bg-[#0F2A57] rounded-xl cursor-pointer"
              >
                Zatvori
              </button>
            </div>
          </div>
        </div>
      )}

      {/* USER RESTRICTION MANAGEMENT MODAL (3 Levels of restrictions) */}
      {userForRestriction && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-restriction-modal-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 space-y-4 my-auto">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h3 id="user-restriction-modal-title" className="font-display text-base font-bold text-slate-900">
                  Ograničenja korisničkog naloga
                </h3>
                <p className="text-xs text-slate-500">
                  Korisnik: <strong>{userForRestriction.name}</strong> ({userForRestriction.email || userForRestriction.phone})
                </p>
              </div>
            </div>

            {/* 3 Levels Selection */}
            <div className="space-y-2 pt-1">
              <span className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                Izaberite nivo ograničenja
              </span>

              {/* Option 1: Active / No restrictions */}
              <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                restrictionChoice === 'active'
                  ? 'border-emerald-500 bg-emerald-50/60'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}>
                <input
                  type="radio"
                  name="restrictionLevel"
                  checked={restrictionChoice === 'active'}
                  onChange={() => setRestrictionChoice('active')}
                  className="mt-1 w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <span className="text-xs font-bold text-emerald-950 block">
                    Bez ograničenja (Aktivan nalog / Ukloni zabrane)
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Korisnik ima pun pristup objavljivanju oglasa i slanju ponuda.
                  </span>
                </div>
              </label>

              {/* Option 2: Posting Block */}
              <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                restrictionChoice === 'posting_blocked'
                  ? 'border-amber-500 bg-amber-50/60'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}>
                <input
                  type="radio"
                  name="restrictionLevel"
                  checked={restrictionChoice === 'posting_blocked'}
                  onChange={() => setRestrictionChoice('posting_blocked')}
                  className="mt-1 w-4 h-4 text-amber-600 focus:ring-amber-500"
                />
                <div>
                  <span className="text-xs font-bold text-amber-950 block">
                    A. Zabrana objavljivanja novih oglasa i ponuda
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Može normalno da se prijavi i pregleda oglase, ali ne može da objavljuje poslove niti šalje ponude.
                  </span>
                </div>
              </label>

              {/* Option 3: Temp Block */}
              <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                restrictionChoice === 'temp_blocked'
                  ? 'border-orange-500 bg-orange-50/60'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}>
                <input
                  type="radio"
                  name="restrictionLevel"
                  checked={restrictionChoice === 'temp_blocked'}
                  onChange={() => setRestrictionChoice('temp_blocked')}
                  className="mt-1 w-4 h-4 text-orange-600 focus:ring-orange-500"
                />
                <div className="flex-1">
                  <span className="text-xs font-bold text-orange-950 block">
                    B. Privremena blokada (sa datumom i vremenom isteka)
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Onemogućeno korišćenje funkcija naloga do izabranog datuma. Nakon isteka pristup se automatski vraća.
                  </span>
                </div>
              </label>

              {/* Datetime picker for Option 3 */}
              {restrictionChoice === 'temp_blocked' && (
                <div className="ml-7 p-3 bg-orange-50/80 border border-orange-200 rounded-xl grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Datum isteka blokade <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="date"
                      value={tempBlockedDate}
                      onChange={(e) => setTempBlockedDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Vreme isteka
                    </label>
                    <input
                      type="time"
                      value={tempBlockedTime}
                      onChange={(e) => setTempBlockedTime(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                </div>
              )}

              {/* Option 4: Permanent Block */}
              <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                restrictionChoice === 'permanently_blocked'
                  ? 'border-red-500 bg-red-50/60'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}>
                <input
                  type="radio"
                  name="restrictionLevel"
                  checked={restrictionChoice === 'permanently_blocked'}
                  onChange={() => setRestrictionChoice('permanently_blocked')}
                  className="mt-1 w-4 h-4 text-red-600 focus:ring-red-500"
                />
                <div>
                  <span className="text-xs font-bold text-red-950 block">
                    C. Trajna blokada naloga
                  </span>
                  <span className="text-[11px] text-slate-600">
                    Korisniku se trajno onemogućava pristup platformi dok administrator naknadno ne ukine blokadu.
                  </span>
                </div>
              </label>
            </div>

            {/* Reason input */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Razlog ograničenja ili blokade {restrictionChoice !== 'active' && <span className="text-red-600">*</span>}
              </label>
              <textarea
                rows={2}
                value={restrictionReasonInput}
                onChange={(e) => setRestrictionReasonInput(e.target.value)}
                placeholder={
                  restrictionChoice === 'active'
                    ? 'Opciona beleška o vraćanju naloga u aktivan status...'
                    : 'Unesite konkretan razlog (npr. kršenje pravila oglašavanja, lažno predstavljanje)...'
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            {restrictionError && (
              <p
                role="alert"
                className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5"
              >
                {restrictionError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setUserForRestriction(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                Otkaži
              </button>
              <button
                type="button"
                disabled={isSavingRestriction}
                onClick={handleSaveRestriction}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 rounded-xl cursor-pointer shadow-xs"
              >
                {isSavingRestriction ? 'Čuvanje...' : 'Sačuvaj status naloga'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE JOB MODAL (Mandatory for Admin) */}
      {jobPendingDeletion && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-confirm-delete-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4 my-auto">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h3 id="admin-confirm-delete-title" className="font-display text-base font-bold text-slate-900">
                  Potvrda brisanja oglasa
                </h3>
                <p className="text-xs text-slate-500">Administratorska akcija</p>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-normal">
              Da li ste sigurni da želite da obrišete ovaj oglas?
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800">
              <p className="font-bold truncate">{jobPendingDeletion.title}</p>
              <p className="text-slate-500 mt-0.5">
                {jobPendingDeletion.city} · Kontakt: {jobPendingDeletion.contact}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeletingJob}
                onClick={() => setJobPendingDeletion(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Odustani
              </button>
              <button
                type="button"
                disabled={isDeletingJob}
                onClick={handleExecuteDeleteJob}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                {isDeletingJob ? 'Brisanje...' : 'Obriši'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
