import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  onAuthStateChanged,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { firebaseAuth } from './firebase';
import { ActiveJobsPage } from './components/ActiveJobsPage';
import { AdminModal } from './components/AdminModal';
import { AuthModal } from './components/AuthModal';
import { EditJobModal } from './components/EditJobModal';
import { MyAdsModal } from './components/MyAdsModal';
import { ContactPage } from './components/ContactPage';
import { CoveragePage } from './components/CoveragePage';
import { FAQPage } from './components/FAQPage';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { ImageLightboxModal } from './components/ImageLightboxModal';
import { JobBoardSection } from './components/JobBoardSection';
import { Navbar } from './components/Navbar';
import { PricingPage } from './components/PricingPage';
import { PromoPackageModal } from './components/PromoPackageModal';
import { SendOfferModal } from './components/SendOfferModal';
import { ViewOffersModal } from './components/ViewOffersModal';
import {
  CATEGORIES,
  DEFAULT_SITE_SETTINGS,
  INITIAL_JOBS,
} from './data/initialData';
import {
  AccountType,
  AdStatus,
  AuditLogEntry,
  AuthMethod,
  CategoryId,
  computeAdExpiresAt,
  EXPIRY_REMINDER_DAYS,
  getAdRemainingDays,
  JobBoardType,
  JobPost,
  Offer,
  PackageId,
  PromoApplication,
  ReferralCode,
  SiteSettings,
  UserProfile,
  UserRestrictionStatus,
} from './types/poslomat';
import {
  acceptOfferOnServer,
  activateProUserAsAdmin,
  approveReferralDiscountAsAdmin,
  clearDemoJobsAsAdmin,
  deleteJobAsAdmin,
  deleteOfferAsAdmin,
  deletePromoApplicationAsAdmin,
  deleteReferralCodeAsAdmin,
  deleteUserAsAdmin,
  fetchAdminDashboardData,
  fetchBootstrap,
  generateReferralCodeAsAdmin,
  loginUserOnServer,
  logoutUserOnServer,
  markExpiryReminderSentOnServer,
  registerUserOnServer,
  renewJobOnServer,
  saveSettingsAsAdmin,
  submitOfferOnServer,
  submitPromoApplicationOnServer,
  syncSessionOnServer,
  toggleFeaturedJobAsAdmin,
  updateJobAsAdmin,
  updateJobOnServer,
} from './utils/api';
import {
  acceptOfferInFirestore,
  buildFallbackUserProfileFromFirebase,
  checkUserPostingEligibility,
  createAuditLogInFirestore,
  createJobInFirestore,
  createPromoApplicationInFirestore,
  deleteJobInFirestore,
  deleteJobWithStorageCleanup,
  deleteOfferInFirestore,
  fetchActiveJobsFromFirestore,
  fetchOffersForJobFromFirestore,
  fetchUserProfileFromFirestore,
  formatFirestoreUserError,
  generateFirestoreId,
  isFirebaseAdminUser,
  markExpiryReminderSentInFirestore,
  renewJobInFirestore,
  saveSiteSettingsInFirestore,
  submitOfferInFirestore,
  subscribeToActiveJobs,
  subscribeToAuditLogs,
  subscribeToOwnerJobs,
  subscribeToSiteSettings,
  toggleFeaturedJobInFirestore,
  updateJobInFirestore,
  updateUserRestrictionInFirestore,
} from './utils/firestoreJobs';
import { sendAdExpiryReminderEmail } from './utils/web3forms';

const USER_SESSION_STORAGE_KEY = 'poslomat_user_v1';

function readStoredUserProfile(): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(USER_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LegacyStoredUser | null;
    return normalizeUserRecord(parsed);
  } catch {
    return null;
  }
}

type LegacyStoredUser = Partial<UserProfile> & { role?: string };

function normalizeEmailValue(email: string): string {
  return email.trim().toLowerCase();
}

function normalizeUserRecord(raw: LegacyStoredUser | null): UserProfile | null {
  if (!raw || !raw.name) return null;
  let mappedAccountType: AccountType = 'trazim-pomoc';
  if (
    raw.accountType === 'trazim-pomoc' ||
    raw.accountType === 'samostalni-majstor' ||
    raw.accountType === 'firma'
  ) {
    mappedAccountType = raw.accountType;
  } else if (String(raw.role) === 'nudim-usluge') {
    mappedAccountType = 'samostalni-majstor';
  }

  return {
    id: raw.id || `usr-legacy-${Date.now()}`,
    name: raw.name,
    email: raw.email || '',
    phone: raw.phone || '',
    city: raw.city || '',
    accountType: mappedAccountType,
    companyName: raw.companyName,
    pib: raw.pib,
    wantsNotifications:
      typeof raw.wantsNotifications === 'boolean' ? raw.wantsNotifications : true,
    authMethod: raw.authMethod || 'standard',
    isPro: false,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

type ActivePage =
  | 'home'
  | 'coverage'
  | 'jobs'
  | 'providers'
  | 'pricing'
  | 'contact'
  | 'faq';

interface ParsedRoute {
  page: ActivePage;
  category: CategoryId | 'sve';
  sectionId: string | null;
  hasLightbox: boolean;
  renewJobId?: string;
}

const VALID_CATEGORY_IDS = new Set<string>(CATEGORIES.map((c) => c.id));
const HOME_SECTION_IDS = new Set<string>([
  'kako-funkcionise',
  'objavi-posao',
  'aktivni-oglasi',
]);

function stripLightboxFromHash(rawHash: string): string {
  if (!rawHash || rawHash === '#slika' || rawHash === '#?slika') return '';
  return rawHash.replace(/\?slika(?:=\d+)?$/i, '');
}

function buildUrlWithHash(hash: string): string {
  const base = window.location.pathname + window.location.search;
  return hash ? `${base}${hash}` : base;
}

function parseRouteFromHash(rawHash: string): ParsedRoute {
  const clean = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  const [pathRaw, queryRaw] = clean.split('?');
  const path = (pathRaw || '').trim();
  const hasLightbox =
    path === 'slika' || Boolean(queryRaw && /(^|&)slika(=|$)/i.test(queryRaw));

  if (path === 'o-nama-i-uslugama' || path === 'sta-sve-pokrivamo') {
    return { page: 'coverage', category: 'sve', sectionId: null, hasLightbox };
  }

  if (path === 'cenovnik') {
    return { page: 'pricing', category: 'sve', sectionId: null, hasLightbox };
  }

  if (path === 'kontakt' || path === 'kontakt-forma') {
    return { page: 'contact', category: 'sve', sectionId: null, hasLightbox };
  }

  if (path === 'faq' || path === 'cesta-pitanja') {
    return { page: 'faq', category: 'sve', sectionId: null, hasLightbox };
  }

  if (path === 'potraznja' || path === 'aktivni-oglasi') {
    return { page: 'jobs', category: 'sve', sectionId: null, hasLightbox };
  }

  if (path.startsWith('potraznja/')) {
    const cat = path.slice('potraznja/'.length);
    return {
      page: 'jobs',
      category: VALID_CATEGORY_IDS.has(cat) ? (cat as CategoryId) : 'sve',
      sectionId: null,
      hasLightbox,
    };
  }

  if (path === 'ponuda-majstora') {
    return { page: 'providers', category: 'sve', sectionId: null, hasLightbox };
  }

  if (path.startsWith('ponuda-majstora/')) {
    const cat = path.slice('ponuda-majstora/'.length);
    return {
      page: 'providers',
      category: VALID_CATEGORY_IDS.has(cat) ? (cat as CategoryId) : 'sve',
      sectionId: null,
      hasLightbox,
    };
  }

  if (path.startsWith('obnovi/')) {
    const renewId = path.slice('obnovi/'.length).trim();
    return {
      page: 'jobs',
      category: 'sve',
      sectionId: null,
      hasLightbox,
      renewJobId: renewId || undefined,
    };
  }

  if (HOME_SECTION_IDS.has(path)) {
    return { page: 'home', category: 'sve', sectionId: path, hasLightbox };
  }

  return { page: 'home', category: 'sve', sectionId: null, hasLightbox };
}

export default function App() {
  const [initialRoute] = useState<ParsedRoute>(() =>
    parseRouteFromHash(window.location.hash)
  );
  const [jobs, setJobs] = useState<JobPost[]>(() =>
    Array.isArray(INITIAL_JOBS) ? INITIAL_JOBS : []
  );
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() =>
    DEFAULT_SITE_SETTINGS && typeof DEFAULT_SITE_SETTINGS.heroTitle === 'string'
      ? DEFAULT_SITE_SETTINGS
      : {
          heroTitle:
            'Treba ti pomoć ili tražiš posao? Objavi oglas na Majstorteci i poveži se sa pravim ljudima.',
          heroSubtitle:
            'Opiši zadatak i poveži se sa majstorima ili ljudima iz komšiluka.',
        }
  );
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(
    readStoredUserProfile
  );
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);
  const [promoApplications, setPromoApplications] = useState<
    PromoApplication[]
  >([]);
  const [referralCodes, setReferralCodes] = useState<ReferralCode[]>([]);

  // Page navigation
  const [activePage, setActivePage] = useState<ActivePage>(initialRoute.page);
  const [preselectedHeroCategory, setPreselectedHeroCategory] = useState<{
    id: CategoryId;
    nonce: number;
  } | null>(null);
  const [preselectedHeroBoard, setPreselectedHeroBoard] = useState<{
    type: JobBoardType;
    nonce: number;
  } | null>(null);

  // Filters
  const [homeBoardType, setHomeBoardType] = useState<JobBoardType | 'sve'>('sve');
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'sve'>(
    initialRoute.category
  );

  // Modals
  const [sendOfferJobId, setSendOfferJobId] = useState<string | null>(null);
  const [viewOffersJobId, setViewOffersJobId] = useState<string | null>(null);
  const [loadingOffersJobId, setLoadingOffersJobId] = useState<string | null>(null);
  const [offersAccessNotice, setOffersAccessNotice] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalNotice, setAuthModalNotice] = useState<string | null>(null);
  const [myAdsModalOpen, setMyAdsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobPost | null>(null);
  const [selectedPromoPackageId, setSelectedPromoPackageId] =
    useState<PackageId | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    images: string[];
    index: number;
    title?: string;
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  // Firebase Auth tracking
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(null);
  const [firestoreSyncEpoch, setFirestoreSyncEpoch] = useState(0);
  const firestoreRetryCountRef = useRef(0);

  const activePageRef = useRef(activePage);
  activePageRef.current = activePage;
  const selectedCategoryRef = useRef(selectedCategory);
  selectedCategoryRef.current = selectedCategory;
  const lastSectionIdRef = useRef<string | null>(initialRoute.sectionId);
  const lightboxStateRef = useRef(lightboxState);
  lightboxStateRef.current = lightboxState;
  const lightboxHasHistoryRef = useRef(false);
  const dispatchedReminderIdsRef = useRef<Set<string>>(new Set());
  const jobsRef = useRef(jobs);
  jobsRef.current = jobs;
  const firestoreActiveJobsRef = useRef<JobPost[]>([]);
  const firestoreOwnerJobsRef = useRef<JobPost[]>([]);
  const legacyJobsRef = useRef<JobPost[]>(
    Array.isArray(INITIAL_JOBS) ? INITIAL_JOBS : []
  );
  const offersCacheRef = useRef<Map<string, Offer[]>>(new Map());
  const registeredUsersRef = useRef(registeredUsers);
  registeredUsersRef.current = registeredUsers;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;

  // Secret Admin State
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const logoClicksRef = useRef<number[]>([]);

  // Toast feedback
  const [jobsRefreshVersion, setJobsRefreshVersion] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const descriptionInputRef = useRef<HTMLTextAreaElement | null>(null);
  const contactNameInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }, []);

  const openAuthWithNotice = useCallback((notice?: string) => {
    setAuthModalNotice(notice || null);
    setAuthModalOpen(true);
  }, []);

  const mergeAllJobs = useCallback(() => {
    const byId = new Map<string, JobPost>();

    for (const legacyJob of legacyJobsRef.current) {
      byId.set(legacyJob.id, legacyJob);
    }

    const applyFirestoreJob = (fsJob: JobPost) => {
      const existing = byId.get(fsJob.id);
      const cachedOffers = offersCacheRef.current.get(fsJob.id);
      const mergedOffers =
        cachedOffers && cachedOffers.length > 0
          ? cachedOffers
          : existing?.offers && existing.offers.length > 0
            ? existing.offers
            : fsJob.offers;

      byId.set(fsJob.id, {
        ...fsJob,
        ownerEmail: existing?.ownerEmail || fsJob.ownerEmail,
        offers: mergedOffers,
        offersCount: Math.max(fsJob.offersCount ?? 0, mergedOffers.length),
      });
    };

    for (const fsJob of firestoreActiveJobsRef.current) {
      applyFirestoreJob(fsJob);
    }
    for (const ownerJob of firestoreOwnerJobsRef.current) {
      applyFirestoreJob(ownerJob);
    }

    const merged = Array.from(byId.values()).sort((a, b) => {
      const aDemo = a.isDemo ? 1 : 0;
      const bDemo = b.isDemo ? 1 : 0;
      if (aDemo !== bDemo) return aDemo - bDemo;
      if (!aDemo && !bDemo) {
        const timeDiff =
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        if (timeDiff !== 0) return timeDiff;
      }
      const aFeat = a.isFeatured ? 1 : 0;
      const bFeat = b.isFeatured ? 1 : 0;
      if (aFeat !== bFeat) return bFeat - aFeat;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    jobsRef.current = merged;
    setJobs(merged);
  }, []);

  // Keep user display profile (without PIN/tokens) across page reloads
  useEffect(() => {
    try {
      if (currentUser) {
        const safeProfile: UserProfile = {
          ...currentUser,
          pinCode: undefined,
          referralCode: undefined,
        };
        window.localStorage.setItem(
          USER_SESSION_STORAGE_KEY,
          JSON.stringify(safeProfile)
        );
      } else {
        window.localStorage.removeItem(USER_SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [currentUser]);

  // Track Firebase Auth readiness and hydrate Firestore user profile on reload
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (fbUser) => {
      setFirebaseAuthReady(true);
      const verifiedUid = fbUser && fbUser.emailVerified ? fbUser.uid : null;
      setFirebaseUid(verifiedUid);

      if (verifiedUid) {
        void fetchUserProfileFromFirestore(verifiedUid)
          .then((profile) => {
            if (profile) {
              setCurrentUser((prev) =>
                prev && prev.id === verifiedUid
                  ? { ...prev, ...profile }
                  : profile
              );
            } else if (!currentUserRef.current) {
              const fallback = buildFallbackUserProfileFromFirebase();
              if (fallback) {
                setCurrentUser(fallback);
              }
            }
          })
          .catch(() => {
            if (!currentUserRef.current) {
              const fallback = buildFallbackUserProfileFromFirebase();
              if (fallback) {
                setCurrentUser(fallback);
              }
            }
          });
      } else if (currentUserRef.current?.authMethod === 'google') {
        setCurrentUser(null);
      }
    });
    return unsubscribe;
  }, []);

  // Real-time Firestore synchronization for all public active ads + site settings across devices
  useEffect(() => {
    let disposed = false;
    let retryTimer: number | null = null;

    const unsubscribeActiveJobs = subscribeToActiveJobs(
      (activeJobs) => {
        firestoreRetryCountRef.current = 0;
        firestoreActiveJobsRef.current = activeJobs;
        mergeAllJobs();
      },
      (err) => {
        if (disposed) return;
        const attempt = firestoreRetryCountRef.current + 1;
        firestoreRetryCountRef.current = attempt;
        if (attempt <= 3) {
          const delayMs = Math.min(12000, 2000 * 2 ** (attempt - 1));
          retryTimer = window.setTimeout(() => {
            if (!disposed) {
              setFirestoreSyncEpoch((prev) => prev + 1);
            }
          }, delayMs);
        }
        if (attempt >= 3) {
          showToast(
            formatFirestoreUserError(
              err,
              'Trenutno nije moguće učitati oglase uživo iz baze.'
            )
          );
        }
      }
    );
    const unsubscribeSettings = subscribeToSiteSettings(
      (fsSettings) => {
        setSiteSettings(fsSettings);
      },
      () => {}
    );

    return () => {
      disposed = true;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      unsubscribeActiveJobs();
      unsubscribeSettings();
    };
  }, [firestoreSyncEpoch, mergeAllJobs, showToast]);

  // Refresh active Firestore ads and re-arm listeners when device comes online or returns from background
  useEffect(() => {
    let lastHiddenAt = document.visibilityState === 'hidden' ? Date.now() : 0;
    let refreshInFlight = false;

    const refreshFromFirestore = async (resubscribe: boolean) => {
      if (refreshInFlight) return;
      refreshInFlight = true;
      try {
        const freshJobs = await fetchActiveJobsFromFirestore();
        firestoreRetryCountRef.current = 0;
        firestoreActiveJobsRef.current = freshJobs;
        mergeAllJobs();
      } catch {
        // Real-time listener retry handles transient network issues
      } finally {
        refreshInFlight = false;
        if (resubscribe) {
          setFirestoreSyncEpoch((prev) => prev + 1);
        }
      }
    };

    const handleOnline = () => {
      firestoreRetryCountRef.current = 0;
      void refreshFromFirestore(true);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        lastHiddenAt = Date.now();
        return;
      }
      if (document.visibilityState === 'visible') {
        const hiddenDuration = lastHiddenAt ? Date.now() - lastHiddenAt : 0;
        lastHiddenAt = 0;
        if (hiddenDuration >= 10_000) {
          void refreshFromFirestore(true);
        }
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [mergeAllJobs]);

  // Real-time Firestore synchronization for signed-in owner's ads (including non-active/expired)
  useEffect(() => {
    if (!firebaseAuthReady || !firebaseUid) {
      firestoreOwnerJobsRef.current = [];
      mergeAllJobs();
      return;
    }

    const unsubscribeOwner = subscribeToOwnerJobs(
      firebaseUid,
      (ownerJobs) => {
        firestoreOwnerJobsRef.current = ownerJobs;
        mergeAllJobs();
      },
      () => {}
    );

    return unsubscribeOwner;
  }, [firebaseAuthReady, firebaseUid, firestoreSyncEpoch, mergeAllJobs]);

  // Bootstrap demo/legacy ads & settings from server as secondary baseline
  useEffect(() => {
    let active = true;
    const loadBaseline = async () => {
      const existingUser = currentUserRef.current;
      if (existingUser && existingUser.authMethod !== 'google') {
        try {
          const synced = await syncSessionOnServer(existingUser);
          if (active) {
            setCurrentUser(synced.user);
          }
        } catch {
          // Ignore legacy sync failure
        }
      }
      try {
        const data = await fetchBootstrap();
        if (!active) return;
        if (Array.isArray(data.jobs)) {
          legacyJobsRef.current = data.jobs;
          mergeAllJobs();
        }
        if (
          data.settings &&
          typeof data.settings.heroTitle === 'string' &&
          typeof data.settings.heroSubtitle === 'string'
        ) {
          setSiteSettings((prev) =>
            prev.heroTitle === DEFAULT_SITE_SETTINGS.heroTitle
              ? data.settings
              : prev
          );
        }
      } catch {
        // Keep current view on transient network error
      }
    };

    void loadBaseline();
    return () => {
      active = false;
    };
  }, [mergeAllJobs]);

  // Secret Admin Trigger #2 (?admin=1 in URL) and #3 (Ctrl + Shift + A)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1') {
      setAdminModalOpen(true);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAdminModalOpen(true);
      } else if (e.key === 'Escape') {
        setSendOfferJobId(null);
        setViewOffersJobId(null);
        setAuthModalOpen(false);
        setSelectedPromoPackageId(null);
        setAdminModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Real-time Firestore audit log synchronization for administrator panel
  useEffect(() => {
    if (!adminAuthenticated && !isFirebaseAdminUser()) return;
    const unsubscribe = subscribeToAuditLogs((logs) => {
      setAuditLogs(logs);
    });
    return unsubscribe;
  }, [adminAuthenticated]);

  const resolveJobOwnerEmail = useCallback((job: JobPost): string | undefined => {
    if (job.ownerEmail) return job.ownerEmail;
    if (job.ownerId) {
      const matched = registeredUsersRef.current.find(
        (u) => u.id === job.ownerId
      );
      if (matched?.email) return matched.email;
      if (
        currentUserRef.current &&
        currentUserRef.current.id === job.ownerId &&
        currentUserRef.current.email
      ) {
        return currentUserRef.current.email;
      }
    }
    return undefined;
  }, []);

  const handleRenewJob = useCallback(
    async (jobId: string, fromDeepLink = false) => {
      const existingJob = jobsRef.current.find((j) => j.id === jobId);
      const isFirestoreJob = Boolean(existingJob?.authorUid);

      try {
        let targetJob: JobPost | undefined = existingJob;

        if (isFirestoreJob || (!existingJob && firebaseAuth.currentUser?.emailVerified)) {
          if (!firebaseAuth.currentUser || !firebaseAuth.currentUser.emailVerified) {
            const msg =
              'Za obnovu oglasa prijavite se putem Google (Gmail) naloga.';
            showToast(msg);
            openAuthWithNotice(msg);
            return;
          }
          const newExpiresAt = await renewJobInFirestore(jobId);
          const nowIso = new Date().toISOString();
          firestoreActiveJobsRef.current = firestoreActiveJobsRef.current.map(
            (j) =>
              j.id === jobId
                ? {
                    ...j,
                    status: 'active',
                    expiresAt: newExpiresAt,
                    renewedAt: nowIso,
                    expiryReminderSentAt: undefined,
                  }
                : j
          );
          firestoreOwnerJobsRef.current = firestoreOwnerJobsRef.current.map(
            (j) =>
              j.id === jobId
                ? {
                    ...j,
                    status: 'active',
                    expiresAt: newExpiresAt,
                    renewedAt: nowIso,
                    expiryReminderSentAt: undefined,
                  }
                : j
          );
          mergeAllJobs();
          targetJob =
            jobsRef.current.find((j) => j.id === jobId) || existingJob;
        } else {
          const res = await renewJobOnServer(jobId);
          legacyJobsRef.current = res.jobs;
          mergeAllJobs();
          targetJob = res.job;
        }

        dispatchedReminderIdsRef.current.delete(jobId);
        setJobsRefreshVersion((v) => v + 1);

        if (targetJob) {
          const boardSlug =
            targetJob.boardType === 'ponuda' ? 'ponuda-majstora' : 'potraznja';
          const targetPage: ActivePage =
            targetJob.boardType === 'ponuda' ? 'providers' : 'jobs';
          const targetHash = `#${boardSlug}/${targetJob.category}`;

          setActivePage(targetPage);
          setSelectedCategory(targetJob.category);
          lastSectionIdRef.current = null;

          if (fromDeepLink) {
            window.history.replaceState(null, '', buildUrlWithHash(targetHash));
          } else if (window.location.hash !== targetHash) {
            window.history.pushState(null, '', buildUrlWithHash(targetHash));
          }

          window.scrollTo({ top: 0, behavior: 'smooth' });
          showToast(
            `Vaš oglas „${targetJob.title}“ je besplatno obnovljen za narednih 30 dana!`
          );
        }
      } catch {
        if (fromDeepLink) {
          window.history.replaceState(null, '', buildUrlWithHash('#potraznja'));
          showToast('Oglas za obnovu nije pronađen ili je već uklonjen.');
        } else {
          showToast('Obnova oglasa trenutno nije uspela. Pokušajte ponovo.');
        }
      }
    },
    [mergeAllJobs, openAuthWithNotice, showToast]
  );

  // Automatic 3-day expiry reminder check via Web3Forms (only for own or admin-authorized ads)
  useEffect(() => {
    const checkExpiringAds = () => {
      const fbUser = firebaseAuth.currentUser;
      const nowIso = new Date().toISOString();
      const candidates = jobsRef.current.filter((job) => {
        if (job.isDemo || job.expiryReminderSentAt) return false;
        if (dispatchedReminderIdsRef.current.has(job.id)) return false;
        if (job.authorUid) {
          const canUpdate =
            Boolean(fbUser?.emailVerified) &&
            (job.authorUid === fbUser?.uid || isFirebaseAdminUser());
          if (!canUpdate) return false;
        }
        const rem = getAdRemainingDays(job);
        return rem !== null && rem <= EXPIRY_REMINDER_DAYS && rem > -7;
      });

      if (candidates.length === 0) return;

      const candidateIds = new Set(candidates.map((c) => c.id));
      candidates.forEach((c) => dispatchedReminderIdsRef.current.add(c.id));

      setJobs((prev) =>
        prev.map((j) =>
          candidateIds.has(j.id) ? { ...j, expiryReminderSentAt: nowIso } : j
        )
      );

      candidates.forEach((job) => {
        const daysRemaining = Math.max(0, getAdRemainingDays(job) ?? 0);
        const categoryName =
          CATEGORIES.find((c) => c.id === job.category)?.name || job.category;
        const ownerEmail = resolveJobOwnerEmail(job);
        if (job.authorUid) {
          void markExpiryReminderSentInFirestore(job.id).catch(() => {});
        } else {
          void markExpiryReminderSentOnServer(job.id).catch(() => {});
        }
        void sendAdExpiryReminderEmail({
          job,
          ownerEmail,
          daysRemaining,
          categoryName,
        });
      });
    };

    checkExpiringAds();
    const intervalId = window.setInterval(checkExpiringAds, 60000);
    return () => window.clearInterval(intervalId);
  }, [resolveJobOwnerEmail]);

  // Enforce manual scroll restoration and always reset scroll to top on load/refresh (especially mobile)
  useEffect(() => {
    const forceScrollTop = () => {
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };

    forceScrollTop();
    const rafId = window.requestAnimationFrame(forceScrollTop);

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted || window.scrollY > 0) {
        forceScrollTop();
      }
    };

    const handleBeforeUnload = () => {
      forceScrollTop();
    };

    window.addEventListener('load', forceScrollTop);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('beforeunload', handleBeforeUnload);

    if (initialRoute.renewJobId) {
      handleRenewJob(initialRoute.renewJobId, true);
    } else if (initialRoute.hasLightbox) {
      const cleanHash = stripLightboxFromHash(window.location.hash);
      window.history.replaceState(null, '', buildUrlWithHash(cleanHash));
    } else if (initialRoute.page === 'home' && initialRoute.sectionId) {
      // Clear stale home section anchor on refresh so users always start at the top of the home page
      window.history.replaceState(null, '', buildUrlWithHash(''));
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('load', forceScrollTop);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [handleRenewJob, initialRoute]);

  // Sync browser Back / Forward (popstate + hashchange)
  useEffect(() => {
    const syncFromLocation = () => {
      const parsed = parseRouteFromHash(window.location.hash);
      if (parsed.renewJobId) {
        handleRenewJob(parsed.renewJobId, true);
        return;
      }
      const prevPage = activePageRef.current;
      const prevCategory = selectedCategoryRef.current;
      const prevSectionId = lastSectionIdRef.current;
      const hadLightbox = Boolean(lightboxStateRef.current);

      if (!parsed.hasLightbox) {
        lightboxHasHistoryRef.current = false;
        if (hadLightbox) {
          setLightboxState(null);
        }
      } else if (!hadLightbox) {
        const cleanHash = stripLightboxFromHash(window.location.hash);
        window.history.replaceState(null, '', buildUrlWithHash(cleanHash));
      }

      setActivePage(parsed.page);
      setSelectedCategory(parsed.category);
      lastSectionIdRef.current = parsed.sectionId;

      const onlyClosedLightbox =
        hadLightbox &&
        !parsed.hasLightbox &&
        prevPage === parsed.page &&
        prevCategory === parsed.category &&
        prevSectionId === parsed.sectionId;

      if (onlyClosedLightbox) {
        return;
      }

      if (parsed.page === 'home' && parsed.sectionId) {
        window.setTimeout(() => {
          const el = document.getElementById(parsed.sectionId!);
          el?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      } else if (
        prevPage !== parsed.page ||
        prevCategory !== parsed.category ||
        prevSectionId !== parsed.sectionId
      ) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, [handleRenewJob]);

  const handleBackHome = useCallback(() => {
    setActivePage('home');
    setSelectedCategory('sve');
    lastSectionIdRef.current = null;
    if (window.location.hash !== '') {
      window.history.pushState(null, '', buildUrlWithHash(''));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenCoverage = useCallback(() => {
    setActivePage('coverage');
    setSelectedCategory('sve');
    lastSectionIdRef.current = null;
    if (window.location.hash !== '#o-nama-i-uslugama') {
      window.history.pushState(null, '', buildUrlWithHash('#o-nama-i-uslugama'));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenJobs = useCallback(() => {
    setActivePage('jobs');
    setSelectedCategory('sve');
    lastSectionIdRef.current = null;
    if (window.location.hash !== '#potraznja') {
      window.history.pushState(null, '', buildUrlWithHash('#potraznja'));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenProviders = useCallback(() => {
    setActivePage('providers');
    setSelectedCategory('sve');
    lastSectionIdRef.current = null;
    if (window.location.hash !== '#ponuda-majstora') {
      window.history.pushState(null, '', buildUrlWithHash('#ponuda-majstora'));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBoardCategoryChange = useCallback((cat: CategoryId | 'sve') => {
    const prefix =
      activePageRef.current === 'providers' ? '#ponuda-majstora' : '#potraznja';
    const targetHash = cat === 'sve' ? prefix : `${prefix}/${cat}`;
    setSelectedCategory(cat);
    lastSectionIdRef.current = null;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', buildUrlWithHash(targetHash));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleNavigateSection = useCallback((sectionId: string) => {
    if (sectionId === 'kategorije') {
      handleOpenJobs();
      return;
    }
    const targetHash = `#${sectionId}`;
    setActivePage('home');
    setSelectedCategory('sve');
    lastSectionIdRef.current = sectionId;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', buildUrlWithHash(targetHash));
    }
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      el?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, [handleOpenJobs]);

  const handleOpenPricing = useCallback(() => {
    setActivePage('pricing');
    setSelectedCategory('sve');
    lastSectionIdRef.current = null;
    if (window.location.hash !== '#cenovnik') {
      window.history.pushState(null, '', buildUrlWithHash('#cenovnik'));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenFaq = useCallback(() => {
    setActivePage('faq');
    setSelectedCategory('sve');
    lastSectionIdRef.current = null;
    if (window.location.hash !== '#faq') {
      window.history.pushState(null, '', buildUrlWithHash('#faq'));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleContactFocus = useCallback(() => {
    setActivePage('contact');
    setSelectedCategory('sve');
    lastSectionIdRef.current = null;
    if (window.location.hash !== '#kontakt') {
      window.history.pushState(null, '', buildUrlWithHash('#kontakt'));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.setTimeout(() => {
      contactNameInputRef.current?.focus();
    }, 180);
  }, []);

  // Secret Admin Trigger #1: 5 consecutive clicks on the Poslomat logo
  const handleSecretLogoClick = useCallback(() => {
    const now = Date.now();
    const recent = logoClicksRef.current.filter((ts) => now - ts < 2500);
    recent.push(now);
    logoClicksRef.current = recent;

    if (recent.length >= 5) {
      logoClicksRef.current = [];
      setAdminModalOpen(true);
      return;
    }

    if (recent.length === 1) {
      handleBackHome();
    }
  }, [handleBackHome]);

  const handlePublishFocus = useCallback(
    (preselectCat?: CategoryId, preselectBoard?: JobBoardType) => {
      setActivePage('home');
      setSelectedCategory('sve');
      lastSectionIdRef.current = 'objavi-posao';
      if (window.location.hash !== '#objavi-posao') {
        window.history.pushState(null, '', buildUrlWithHash('#objavi-posao'));
      }
      if (preselectCat) {
        setPreselectedHeroCategory({ id: preselectCat, nonce: Date.now() });
      }
      if (preselectBoard) {
        setPreselectedHeroBoard({ type: preselectBoard, nonce: Date.now() });
      }
      window.setTimeout(() => {
        const el = document.getElementById('objavi-posao');
        el?.scrollIntoView({ behavior: 'smooth' });
        window.setTimeout(() => {
          descriptionInputRef.current?.focus();
        }, 300);
      }, 60);
    },
    []
  );

  const handleCategoryFilterSelect = useCallback((categoryId: CategoryId) => {
    const targetHash = `#potraznja/${categoryId}`;
    setActivePage('jobs');
    setSelectedCategory(categoryId);
    setSelectedCity('');
    lastSectionIdRef.current = null;
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', buildUrlWithHash(targetHash));
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenLightbox = useCallback(
    (images: string[], index: number, title?: string) => {
      setLightboxState({ images, index, title });
      const baseHash = stripLightboxFromHash(window.location.hash);
      const lightboxHash = baseHash ? `${baseHash}?slika` : '#slika';
      if (
        !lightboxHasHistoryRef.current &&
        window.location.hash !== lightboxHash
      ) {
        window.history.pushState(
          { poslomatLightbox: true },
          '',
          buildUrlWithHash(lightboxHash)
        );
        lightboxHasHistoryRef.current = true;
      }
    },
    []
  );

  const handleCloseLightbox = useCallback(() => {
    if (lightboxHasHistoryRef.current) {
      lightboxHasHistoryRef.current = false;
      setLightboxState(null);
      window.history.back();
    } else {
      setLightboxState(null);
    }
  }, []);

  const handleOpenViewOffers = useCallback(async (job: JobPost) => {
    setViewOffersJobId(job.id);
    setOffersAccessNotice(null);

    if (job.isDemo) return;

    const fbUser = firebaseAuth.currentUser;
    if (job.authorUid) {
      if (!fbUser || !fbUser.emailVerified) {
        if ((job.offersCount ?? 0) > 0 || job.offers.length > 0) {
          setOffersAccessNotice(
            'Za uvid u detalje pristiglih ponuda prijavite se putem Google (Gmail) naloga kao autor oglasa ili ponuđač.'
          );
        }
        return;
      }

      const isOwnerOrAdmin =
        isFirebaseAdminUser() || job.authorUid === fbUser.uid;
      setLoadingOffersJobId(job.id);
      try {
        const fetched = await fetchOffersForJobFromFirestore(
          job.id,
          job.authorUid
        );
        offersCacheRef.current.set(job.id, fetched);
        mergeAllJobs();
        if (!isOwnerOrAdmin) {
          setOffersAccessNotice(
            fetched.length > 0
              ? 'Prikazane su vaše poslate ponude za ovaj oglas. Sve ostale ponude vidi isključivo autor oglasa.'
              : 'Detalje tuđih ponuda može pregledati isključivo autor oglasa. Možete poslati svoju ponudu ispod.'
          );
        }
      } catch {
        setOffersAccessNotice(
          'Nije moguće učitati listu ponuda za ovaj oglas.'
        );
      } finally {
        setLoadingOffersJobId(null);
      }
    }
  }, [mergeAllJobs]);

  const handlePublishJob = useCallback(
    async (
      jobData: Omit<JobPost, 'id' | 'createdAt' | 'offers'> & { id?: string },
      authorOverride?: UserProfile
    ): Promise<JobPost | null> => {
      const fbUser = firebaseAuth.currentUser;
      const effectiveAuthor =
        authorOverride ||
        currentUserRef.current ||
        buildFallbackUserProfileFromFirebase();

      if (!fbUser || !fbUser.emailVerified || !effectiveAuthor) {
        const msg =
          'Za objavu oglasa i automatsku sinhronizaciju na svim uređajima prijavite se putem Google (Gmail) naloga.';
        showToast(msg);
        openAuthWithNotice(msg);
        return null;
      }

      const eligibility = checkUserPostingEligibility(effectiveAuthor);
      if (!eligibility.allowed) {
        showToast(
          eligibility.reason ||
            'Objavljivanje oglasa je onemogućeno za vaš nalog odlukom administratora.'
        );
        return null;
      }

      const targetBoard: JobBoardType = jobData.boardType || 'potraznja';
      const createdJob = await createJobInFirestore(
        {
          ...jobData,
          boardType: targetBoard,
          status: 'active',
        },
        effectiveAuthor
      );

      if (
        !firestoreActiveJobsRef.current.some((j) => j.id === createdJob.id)
      ) {
        firestoreActiveJobsRef.current = [
          createdJob,
          ...firestoreActiveJobsRef.current,
        ];
      }
      mergeAllJobs();
      setHomeBoardType('sve');
      setSelectedCity('');
      setSelectedCategory('sve');
      setJobsRefreshVersion((v) => v + 1);
      showToast(
        targetBoard === 'ponuda'
          ? 'Usluga je odmah sačuvana u bazi i vidljiva na svim uređajima!'
          : 'Oglas je odmah sačuvan u Firestore bazi i vidljiv na svim uređajima!'
      );
      return createdJob;
    },
    [mergeAllJobs, openAuthWithNotice, showToast]
  );

  const handleViewPublishedAd = useCallback(
    (job: JobPost, mode: 'board' | 'category') => {
      const targetBoard = job.boardType || 'potraznja';
      setSelectedCity('');
      setJobsRefreshVersion((v) => v + 1);

      if (mode === 'category') {
        const prefix = targetBoard === 'ponuda' ? '#ponuda-majstora' : '#potraznja';
        const targetHash = `${prefix}/${job.category}`;
        setActivePage(targetBoard === 'ponuda' ? 'providers' : 'jobs');
        setSelectedCategory(job.category);
        lastSectionIdRef.current = null;
        if (window.location.hash !== targetHash) {
          window.history.pushState(null, '', buildUrlWithHash(targetHash));
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      setActivePage('home');
      setHomeBoardType('sve');
      setSelectedCategory('sve');
      lastSectionIdRef.current = 'aktivni-oglasi';
      window.setTimeout(() => {
        const el = document.getElementById('aktivni-oglasi');
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    },
    []
  );

  const handleTriggerExpiryReminder = useCallback(
    async (jobId: string) => {
      const targetJob = jobsRef.current.find((j) => j.id === jobId);
      if (!targetJob || targetJob.isDemo) return;

      const nowIso = new Date().toISOString();
      dispatchedReminderIdsRef.current.add(jobId);
      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId ? { ...j, expiryReminderSentAt: nowIso } : j
        )
      );

      const daysRemaining = Math.max(
        0,
        getAdRemainingDays(targetJob) ?? EXPIRY_REMINDER_DAYS
      );
      const categoryName =
        CATEGORIES.find((c) => c.id === targetJob.category)?.name ||
        targetJob.category;
      const ownerEmail = resolveJobOwnerEmail(targetJob);

      if (targetJob.authorUid) {
        await markExpiryReminderSentInFirestore(jobId).catch(() => {});
      } else {
        await markExpiryReminderSentOnServer(jobId).catch(() => {});
      }
      await sendAdExpiryReminderEmail({
        job: targetJob,
        ownerEmail,
        daysRemaining,
        categoryName,
      });

      showToast(
        `Podsetnik pred istek za „${targetJob.title}“ je poslat putem Web3Forms API-ja.`
      );
    },
    [resolveJobOwnerEmail, showToast]
  );

  const handleSubmitOffer = useCallback(
    async (
      jobId: string,
      offerData: Omit<Offer, 'id' | 'jobId' | 'createdAt'>
    ) => {
      const targetJob = jobsRef.current.find((j) => j.id === jobId);
      if (targetJob?.authorUid) {
        if (!firebaseAuth.currentUser || !firebaseAuth.currentUser.emailVerified) {
          const msg =
            'Za slanje ponude na oglas prijavite se putem Google (Gmail) naloga.';
          showToast(msg);
          openAuthWithNotice(msg);
          throw new Error(msg);
        }

        if (currentUserRef.current) {
          const eligibility = checkUserPostingEligibility(currentUserRef.current);
          if (!eligibility.allowed) {
            showToast(
              eligibility.reason ||
                'Slanje ponuda je onemogućeno za vaš nalog odlukom administratora.'
            );
            throw new Error(
              eligibility.reason || 'Slanje ponuda je privremeno onemogućeno.'
            );
          }
        }

        const newOffer = await submitOfferInFirestore(jobId, offerData);
        const existingOffers = offersCacheRef.current.get(jobId) || [];
        offersCacheRef.current.set(jobId, [newOffer, ...existingOffers]);
        firestoreActiveJobsRef.current = firestoreActiveJobsRef.current.map(
          (j) =>
            j.id === jobId
              ? {
                  ...j,
                  offersCount: (j.offersCount ?? 0) + 1,
                  lastOfferId: newOffer.id,
                }
              : j
        );
        mergeAllJobs();
        setJobsRefreshVersion((v) => v + 1);
        showToast('Tvoja ponuda u dinarima je uspešno sačuvana.');
        return;
      }

      const res = await submitOfferOnServer(jobId, offerData);
      legacyJobsRef.current = res.jobs;
      mergeAllJobs();
      setJobsRefreshVersion((v) => v + 1);
      showToast('Tvoja ponuda u dinarima je uspešno sačuvana.');
    },
    [mergeAllJobs, openAuthWithNotice, showToast]
  );

  const handleAcceptOffer = useCallback(
    async (jobId: string, offerId: string) => {
      try {
        const targetJob = jobsRef.current.find((j) => j.id === jobId);
        if (targetJob?.authorUid) {
          await acceptOfferInFirestore(jobId, offerId);
          const existingOffers = offersCacheRef.current.get(jobId) || [];
          offersCacheRef.current.set(
            jobId,
            existingOffers.map((o) =>
              o.id === offerId ? { ...o, accepted: true } : o
            )
          );
          mergeAllJobs();
        } else {
          const res = await acceptOfferOnServer(jobId, offerId);
          legacyJobsRef.current = res.jobs;
          mergeAllJobs();
        }
        showToast('Ponuda je prihvaćena! Broj telefona ponuđača je otključan.');
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Nije moguće prihvatiti ponudu.'
        );
      }
    },
    [mergeAllJobs, showToast]
  );

  const handleDeleteJob = useCallback(
    async (jobId: string) => {
      try {
        const targetJob = jobsRef.current.find((j) => j.id === jobId);
        if (targetJob?.authorUid) {
          await deleteJobWithStorageCleanup(jobId, targetJob.images);
          firestoreActiveJobsRef.current = firestoreActiveJobsRef.current.filter(
            (j) => j.id !== jobId
          );
          firestoreOwnerJobsRef.current = firestoreOwnerJobsRef.current.filter(
            (j) => j.id !== jobId
          );
          mergeAllJobs();
        } else {
          const res = await deleteJobAsAdmin(jobId);
          legacyJobsRef.current = res.jobs;
          mergeAllJobs();
        }

        // If performed by administrator, log to immutable audit log
        if (adminAuthenticated || isFirebaseAdminUser()) {
          const adminEmail =
            firebaseAuth.currentUser?.email || 'vignjevic333@gmail.com';
          const adminUid = firebaseAuth.currentUser?.uid || 'admin-system';
          void createAuditLogInFirestore({
            adminEmail,
            adminUid,
            action: 'delete_job',
            targetType: 'job',
            targetId: jobId,
            targetTitle: targetJob?.title || 'Oglas',
            reason: targetJob?.ownerEmail
              ? `Uklanjanje oglasa korisnika ${targetJob.ownerEmail}`
              : 'Uklanjanje oglasa iz baze',
          }).catch(() => {});
        }

        setJobsRefreshVersion((v) => v + 1);
        showToast('Oglas je uklonjen iz baze podataka.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Brisanje nije uspelo.');
      }
    },
    [adminAuthenticated, mergeAllJobs, showToast]
  );

  const handleToggleJobStatus = useCallback(
    async (jobId: string, nextStatus: AdStatus, reason?: string) => {
      try {
        const targetJob = jobsRef.current.find((j) => j.id === jobId);
        if (targetJob?.authorUid) {
          await updateJobInFirestore(jobId, { status: nextStatus });
          firestoreActiveJobsRef.current = firestoreActiveJobsRef.current.map(
            (j) => (j.id === jobId ? { ...j, status: nextStatus } : j)
          );
          firestoreOwnerJobsRef.current = firestoreOwnerJobsRef.current.map(
            (j) => (j.id === jobId ? { ...j, status: nextStatus } : j)
          );
          mergeAllJobs();
        } else {
          const res = await updateJobAsAdmin(jobId, { status: nextStatus });
          legacyJobsRef.current = res.jobs;
          mergeAllJobs();
        }

        const adminEmail =
          firebaseAuth.currentUser?.email || 'vignjevic333@gmail.com';
        const adminUid = firebaseAuth.currentUser?.uid || 'admin-system';
        void createAuditLogInFirestore({
          adminEmail,
          adminUid,
          action: nextStatus === 'active' ? 'activate_job' : 'deactivate_job',
          targetType: 'job',
          targetId: jobId,
          targetTitle: targetJob?.title || 'Oglas',
          reason:
            reason ||
            (nextStatus === 'active'
              ? 'Ponovna aktivacija oglasa'
              : 'Deaktivacija oglasa od strane administratora'),
        }).catch(() => {});

        setJobsRefreshVersion((v) => v + 1);
        showToast(
          nextStatus === 'active'
            ? 'Oglas je ponovo aktiviran.'
            : 'Oglas je deaktiviran i sakriven sa javne liste.'
        );
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Izmena statusa oglasa nije uspela.'
        );
      }
    },
    [mergeAllJobs, showToast]
  );

  const handleUpdateUserRestriction = useCallback(
    async (
      userId: string,
      restriction: {
        status: UserRestrictionStatus;
        blockedUntil?: string;
        restrictionReason?: string;
      }
    ) => {
      try {
        const targetUser = registeredUsersRef.current.find(
          (u) => u.id === userId
        );
        await updateUserRestrictionInFirestore(userId, restriction);

        setRegisteredUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, ...restriction } : u))
        );
        if (currentUserRef.current?.id === userId) {
          setCurrentUser((prev) => (prev ? { ...prev, ...restriction } : null));
        }

        const adminEmail =
          firebaseAuth.currentUser?.email || 'vignjevic333@gmail.com';
        const adminUid = firebaseAuth.currentUser?.uid || 'admin-system';
        const actionMap: Record<UserRestrictionStatus, string> = {
          active: 'restore_user',
          posting_blocked: 'block_posting',
          temp_blocked: 'temp_block_user',
          permanently_blocked: 'permanent_block_user',
        };

        const detailSuffix = restriction.blockedUntil
          ? ` (do ${restriction.blockedUntil})`
          : '';
        const combinedReason =
          (restriction.restrictionReason ||
            'Ažuriranje bezbednosnih restrikcija korisnika') + detailSuffix;

        void createAuditLogInFirestore({
          adminEmail,
          adminUid,
          action: actionMap[restriction.status] || 'block_posting',
          targetType: 'user',
          targetId: userId,
          targetTitle: targetUser?.name || 'Korisnik',
          reason: combinedReason,
        }).catch(() => {});

        showToast('Status i nivo ograničenja korisnika su uspešno ažurirani.');
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Ažuriranje ograničenja korisnika nije uspelo.'
        );
        throw err;
      }
    },
    [showToast]
  );

  const handleEditJob = useCallback((job: JobPost) => {
    setEditingJob(job);
  }, []);

  const handleSaveEditedJob = useCallback(
    async (updatedFields: Partial<JobPost>) => {
      if (!editingJob) return;
      try {
        if (editingJob.authorUid || firebaseAuth.currentUser) {
          await updateJobInFirestore(editingJob.id, updatedFields);
        } else {
          await updateJobOnServer(editingJob.id, updatedFields);
        }
        jobsRef.current = jobsRef.current.map((j) =>
          j.id === editingJob.id ? { ...j, ...updatedFields } : j
        );
        firestoreActiveJobsRef.current = firestoreActiveJobsRef.current.map((j) =>
          j.id === editingJob.id ? { ...j, ...updatedFields } : j
        );
        firestoreOwnerJobsRef.current = firestoreOwnerJobsRef.current.map((j) =>
          j.id === editingJob.id ? { ...j, ...updatedFields } : j
        );
        mergeAllJobs();
        setJobsRefreshVersion((v) => v + 1);
        showToast('Oglas je uspešno izmenjen i sačuvan u bazi.');
        setEditingJob(null);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Izmena oglasa nije uspela.'
        );
        throw err;
      }
    },
    [editingJob, mergeAllJobs, showToast]
  );

  const handleClearDemoJobs = useCallback(async () => {
    try {
      const res = await clearDemoJobsAsAdmin();
      legacyJobsRef.current = res.jobs;
      mergeAllJobs();
      setJobsRefreshVersion((v) => v + 1);
      showToast('Svi zaključani demo primeri oglasa su uklonjeni.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Uklanjanje nije uspelo.');
    }
  }, [mergeAllJobs, showToast]);

  const handleDeleteOffer = useCallback(
    async (jobId: string, offerId: string) => {
      try {
        const targetJob = jobsRef.current.find((j) => j.id === jobId);
        if (targetJob?.authorUid) {
          await deleteOfferInFirestore(jobId, offerId);
          const existingOffers = offersCacheRef.current.get(jobId) || [];
          offersCacheRef.current.set(
            jobId,
            existingOffers.filter((o) => o.id !== offerId)
          );
          mergeAllJobs();
        } else {
          const res = await deleteOfferAsAdmin(jobId, offerId);
          legacyJobsRef.current = res.jobs;
          mergeAllJobs();
        }
        showToast('Ponuda je uklonjena.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Brisanje nije uspelo.');
      }
    },
    [mergeAllJobs, showToast]
  );

  const handleToggleFeaturedJob = useCallback(
    async (jobId: string) => {
      try {
        const targetJob = jobsRef.current.find((j) => j.id === jobId);
        if (targetJob?.authorUid) {
          const nextFeatured = !targetJob.isFeatured;
          await toggleFeaturedJobInFirestore(jobId, nextFeatured);
          firestoreActiveJobsRef.current = firestoreActiveJobsRef.current.map(
            (j) => (j.id === jobId ? { ...j, isFeatured: nextFeatured } : j)
          );
          mergeAllJobs();
        } else {
          const res = await toggleFeaturedJobAsAdmin(jobId);
          legacyJobsRef.current = res.jobs;
          mergeAllJobs();
        }
        showToast('Status isticanja oglasa je ažuriran.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Izmena nije uspela.');
      }
    },
    [mergeAllJobs, showToast]
  );

  const handleSubmitPromoApplication = useCallback(
    async (
      appData: Omit<PromoApplication, 'id' | 'createdAt'>,
      optionalJob?: Omit<JobPost, 'id' | 'createdAt' | 'offers'> & {
        id?: string;
      },
      authorOverride?: UserProfile
    ): Promise<JobPost | null> => {
      const fbUser = firebaseAuth.currentUser;
      const effectiveAuthor =
        authorOverride ||
        currentUserRef.current ||
        buildFallbackUserProfileFromFirebase();

      if (
        optionalJob &&
        (!fbUser || !fbUser.emailVerified || !effectiveAuthor)
      ) {
        const msg =
          'Za objavu oglasa i sinhronizaciju na svim uređajima prijavite se putem Google (Gmail) naloga.';
        showToast(msg);
        openAuthWithNotice(msg);
        return null;
      }

      if (fbUser?.emailVerified) {
        await createPromoApplicationInFirestore(appData).catch(() => {});
      }

      let createdJob: JobPost | null = null;
      if (optionalJob && effectiveAuthor) {
        const eligibility = checkUserPostingEligibility(effectiveAuthor);
        if (!eligibility.allowed) {
          showToast(
            eligibility.reason ||
              'Objavljivanje oglasa je onemogućeno za vaš nalog odlukom administratora.'
          );
          return null;
        }

        createdJob = await createJobInFirestore(
          {
            ...optionalJob,
            status: 'active',
            expiresAt: computeAdExpiresAt(),
          },
          effectiveAuthor
        );
        if (
          !firestoreActiveJobsRef.current.some((j) => j.id === createdJob!.id)
        ) {
          firestoreActiveJobsRef.current = [
            createdJob,
            ...firestoreActiveJobsRef.current,
          ];
        }
        mergeAllJobs();
        setHomeBoardType('sve');
        setSelectedCity('');
        setSelectedCategory('sve');
        setJobsRefreshVersion((v) => v + 1);
      }

      // Best-effort mirror of promo application metadata for legacy admin listing
      const fallbackApp: PromoApplication = {
        id: generateFirestoreId('promo'),
        ...appData,
        createdAt: new Date().toISOString(),
      };
      void submitPromoApplicationOnServer(appData)
        .then((res) => {
          setPromoApplications((prev) => [
            res.application,
            ...prev.filter((p) => p.id !== fallbackApp.id),
          ]);
        })
        .catch(() => {
          setPromoApplications((prev) => [fallbackApp, ...prev]);
        });

      showToast(
        createdJob
          ? `Paket ${appData.packageName} je aktiviran i vaš oglas je objavljen na svim uređajima!`
          : `Prijava za ${appData.packageName} je uspešno zabeležena!`
      );
      return createdJob;
    },
    [mergeAllJobs, openAuthWithNotice, showToast]
  );

  const handleDeletePromoApplication = useCallback(
    async (appId: string) => {
      try {
        const res = await deletePromoApplicationAsAdmin(appId);
        setPromoApplications(res.promoApplications);
        showToast('Prijava poslodavca je uklonjena.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Brisanje nije uspelo.');
      }
    },
    [showToast]
  );

  const handleGenerateReferralCode = useCallback(
    async (ownerName: string, ownerContact?: string) => {
      try {
        const res = await generateReferralCodeAsAdmin(ownerName, ownerContact);
        setReferralCodes(res.referralCodes);
        showToast(`Generisan kod za preporuku: ${res.referralCode.code}`);
        return res.referralCode;
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Generisanje koda nije uspelo.'
        );
      }
    },
    [showToast]
  );

  const handleDeleteReferralCode = useCallback(
    async (codeId: string) => {
      try {
        const res = await deleteReferralCodeAsAdmin(codeId);
        setReferralCodes(res.referralCodes);
        showToast('Kod za preporuku je uklonjen.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Brisanje nije uspelo.');
      }
    },
    [showToast]
  );

  const handleApproveReferralDiscount = useCallback(
    async (appId: string) => {
      try {
        const res = await approveReferralDiscountAsAdmin(appId);
        setPromoApplications(res.promoApplications);
        showToast(
          'Kupljen paket je potvrđen! Oba korisnika sada imaju odobren popust od 20%.'
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Potvrda nije uspela.');
      }
    },
    [showToast]
  );

  const handleRegisterUser = useCallback(
    async (data: {
      name: string;
      email: string;
      phone: string;
      city: string;
      accountType: AccountType;
      companyName?: string;
      pib?: string;
      wantsNotifications: boolean;
      authMethod?: AuthMethod;
    }): Promise<UserProfile> => {
      const res = await registerUserOnServer(data);
      setCurrentUser(res.user);
      showToast(`Profil je sačuvan za ${res.user.name}.`);
      return res.user;
    },
    [showToast]
  );

  const handleExistingLogin = useCallback(
    async (
      identifier: string,
      pin: string
    ): Promise<{
      success: boolean;
      user?: UserProfile;
      error?: string;
      notFound?: boolean;
    }> => {
      try {
        const res = await loginUserOnServer(identifier, pin);
        setCurrentUser(res.user);
        showToast(
          res.user.isPro
            ? `Dobrodošli nazad! PRO nalog za ${res.user.name} je otključan.`
            : `Prijavljeni ste kao ${res.user.name}. Vaši podaci su spremni za objavu oglasa.`
        );
        return { success: true, user: res.user };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Prijava nije uspela.';
        const notFound =
          typeof err === 'object' &&
          err !== null &&
          'notFound' in err &&
          Boolean((err as { notFound?: boolean }).notFound);
        return { success: false, error: message, notFound };
      }
    },
    [showToast]
  );

  const handleActivateProUser = useCallback(
    async (userId: string) => {
      try {
        const res = await activateProUserAsAdmin(userId);
        setRegisteredUsers(res.registeredUsers);
        setReferralCodes(res.referralCodes);

        if (
          currentUser &&
          (currentUser.id === userId ||
            (currentUser.email &&
              normalizeEmailValue(currentUser.email) ===
                normalizeEmailValue(res.user.email)))
        ) {
          setCurrentUser(res.user);
        }

        showToast(
          `PRO paket aktiviran za ${res.user.name}. PIN: ${res.user.pinCode}`
        );
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Aktivacija PRO paketa nije uspela.'
        );
      }
    },
    [currentUser, showToast]
  );

  const handleDeleteRegisteredUser = useCallback(
    async (userId: string) => {
      try {
        const res = await deleteUserAsAdmin(userId);
        setRegisteredUsers(res.registeredUsers);
        if (currentUser?.id === userId) {
          setCurrentUser(null);
          void logoutUserOnServer();
        }
        showToast('Registrovani korisnik je uklonjen.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Brisanje nije uspelo.');
      }
    },
    [currentUser, showToast]
  );

  const handleAdminAuthenticated = useCallback(async () => {
    setAdminAuthenticated(true);
    try {
      const data = await fetchAdminDashboardData();
      if (Array.isArray(data.jobs)) {
        legacyJobsRef.current = data.jobs;
        mergeAllJobs();
      }
      if (Array.isArray(data.promoApplications)) {
        setPromoApplications(data.promoApplications);
      }
      if (Array.isArray(data.referralCodes)) {
        setReferralCodes(data.referralCodes);
      }
      if (Array.isArray(data.registeredUsers)) {
        setRegisteredUsers(data.registeredUsers);
      }
      if (
        data.settings &&
        typeof data.settings.heroTitle === 'string' &&
        typeof data.settings.heroSubtitle === 'string'
      ) {
        setSiteSettings(data.settings);
      }
    } catch {
      // Keep loaded view
    }
  }, [mergeAllJobs]);

  const safeJobs = Array.isArray(jobs) ? jobs : [];
  const activeSendOfferJob =
    safeJobs.find((j) => j.id === sendOfferJobId) || null;
  const activeViewOffersJob =
    safeJobs.find((j) => j.id === viewOffersJobId) || null;

  const myAds = currentUser
    ? safeJobs.filter(
        (j) =>
          !j.isDemo &&
          (j.authorUid === currentUser.id ||
            j.ownerId === currentUser.id ||
            (firebaseUid && j.authorUid === firebaseUid) ||
            (currentUser.email &&
              j.ownerEmail?.toLowerCase() === currentUser.email.toLowerCase()))
      )
    : [];
  const userAdsCount = myAds.length;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col bg-[#F7F9FC] text-slate-900">
      <Navbar
        activePage={activePage}
        onSecretLogoClick={handleSecretLogoClick}
        onOpenAuth={() => openAuthWithNotice()}
        onOpenMyAds={() => setMyAdsModalOpen(true)}
        userAdCount={userAdsCount}
        onPublishFocus={() => handlePublishFocus()}
        onNavigateSection={handleNavigateSection}
        onOpenCoverage={handleOpenCoverage}
        onOpenJobs={handleOpenJobs}
        onOpenProviders={handleOpenProviders}
        onOpenPricing={handleOpenPricing}
        onOpenContact={handleContactFocus}
        onOpenFaq={handleOpenFaq}
        currentUser={currentUser}
      />

      <main className="flex-1 w-full max-w-full overflow-x-hidden">
        {activePage === 'coverage' ? (
          <CoveragePage
            onBackHome={handleBackHome}
            onPublishFocus={(cat) => handlePublishFocus(cat)}
            onViewActiveJobs={handleOpenJobs}
          />
        ) : activePage === 'pricing' ? (
          <PricingPage
            onBackHome={handleBackHome}
            onSelectPackage={(pkgId) => setSelectedPromoPackageId(pkgId)}
            onContactFocus={handleContactFocus}
          />
        ) : activePage === 'contact' ? (
          <ContactPage
            onBackHome={handleBackHome}
            nameInputRef={contactNameInputRef}
          />
        ) : activePage === 'faq' ? (
          <FAQPage
            onBackHome={handleBackHome}
            onOpenContact={handleContactFocus}
            onPublishFocus={() => handlePublishFocus()}
          />
        ) : activePage === 'jobs' || activePage === 'providers' ? (
          <ActiveJobsPage
            boardType={activePage === 'providers' ? 'ponuda' : 'potraznja'}
            jobs={safeJobs}
            refreshNonce={jobsRefreshVersion}
            currentUser={currentUser}
            selectedCity={selectedCity}
            selectedCategory={selectedCategory}
            onCityChange={setSelectedCity}
            onCategoryChange={handleBoardCategoryChange}
            onOpenSendOffer={(job) => {
              if (!job.isDemo) setSendOfferJobId(job.id);
            }}
            onOpenViewOffers={(job) => {
              void handleOpenViewOffers(job);
            }}
            onOpenLightbox={handleOpenLightbox}
            onRenewJob={(jobId) => handleRenewJob(jobId)}
            onBackHome={handleBackHome}
            onPublishFocus={handlePublishFocus}
          />
        ) : (
          <>
            <HeroSection
              settings={siteSettings}
              currentUser={currentUser}
              isFirebaseVerified={Boolean(firebaseUid)}
              descriptionInputRef={descriptionInputRef}
              preselectedCategory={preselectedHeroCategory}
              preselectedBoard={preselectedHeroBoard}
              onOpenAuth={(notice) => {
                if (notice) showToast(notice);
                openAuthWithNotice(notice);
              }}
              onGoogleVerifiedProfile={(user) => {
                setCurrentUser(user);
                setFirebaseUid(firebaseAuth.currentUser?.uid || user.id);
                setAuthModalNotice(null);
              }}
              onPublishJob={handlePublishJob}
              onViewPublishedAd={handleViewPublishedAd}
            />

            <JobBoardSection
              jobs={safeJobs}
              refreshNonce={jobsRefreshVersion}
              currentUser={currentUser}
              activeBoardType={homeBoardType}
              selectedCity={selectedCity}
              selectedCategory={selectedCategory}
              previewLimit={4}
              onBoardTypeChange={setHomeBoardType}
              onCityChange={setSelectedCity}
              onCategoryChange={setSelectedCategory}
              onOpenSendOffer={(job) => {
                if (!job.isDemo) setSendOfferJobId(job.id);
              }}
              onOpenViewOffers={(job) => {
                void handleOpenViewOffers(job);
              }}
              onOpenLightbox={handleOpenLightbox}
              onRenewJob={(jobId) => handleRenewJob(jobId)}
              onScrollToPublish={() => handlePublishFocus()}
              onOpenAllJobsPage={handleOpenJobs}
              onOpenProvidersPage={handleOpenProviders}
            />

            <HowItWorksSection onPublishFocus={() => handlePublishFocus()} />
          </>
        )}
      </main>

      <Footer
        onSelectCategory={handleCategoryFilterSelect}
        onPublishFocus={() => handlePublishFocus()}
        onNavigateSection={handleNavigateSection}
        onOpenCoverage={handleOpenCoverage}
        onOpenJobs={handleOpenJobs}
        onOpenProviders={handleOpenProviders}
        onOpenPricing={handleOpenPricing}
        onOpenFaq={handleOpenFaq}
        onContactFocus={handleContactFocus}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[70] max-w-sm bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium"
        >
          <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Modals */}
      {activeSendOfferJob && (
        <SendOfferModal
          job={activeSendOfferJob}
          currentUser={currentUser}
          resolvedOwnerEmail={resolveJobOwnerEmail(activeSendOfferJob)}
          onClose={() => setSendOfferJobId(null)}
          onSubmitOffer={handleSubmitOffer}
        />
      )}

      {activeViewOffersJob && (
        <ViewOffersModal
          job={activeViewOffersJob}
          isLoadingOffers={loadingOffersJobId === activeViewOffersJob.id}
          offersAccessNotice={offersAccessNotice}
          onClose={() => {
            setViewOffersJobId(null);
            setOffersAccessNotice(null);
          }}
          onAcceptOffer={handleAcceptOffer}
          onSwitchToSendOffer={(job) => {
            if (job.isDemo) return;
            setViewOffersJobId(null);
            setOffersAccessNotice(null);
            setSendOfferJobId(job.id);
          }}
        />
      )}

      {authModalOpen && (
        <AuthModal
          currentUser={currentUser}
          isFirebaseVerified={Boolean(firebaseUid)}
          userJobs={myAds}
          noticeMessage={authModalNotice}
          onClose={() => {
            setAuthModalOpen(false);
            setAuthModalNotice(null);
          }}
          onOpenMyAds={() => setMyAdsModalOpen(true)}
          onRenewJob={(jobId) => handleRenewJob(jobId)}
          onEditJob={(job) => handleEditJob(job)}
          onDeleteJob={(jobId) => handleDeleteJob(jobId)}
          onRegisterUser={(data) => {
            setAuthModalNotice(null);
            return handleRegisterUser(data);
          }}
          onExistingLogin={async (identifier, pin) => {
            const res = await handleExistingLogin(identifier, pin);
            if (res.success) {
              setAuthModalNotice(null);
            }
            return res;
          }}
          onGoogleAuthSuccess={(user, isNewRegistration) => {
            setCurrentUser(user);
            setFirebaseUid(firebaseAuth.currentUser?.uid || user.id);
            setAuthModalNotice(null);
            setAuthModalOpen(false);
            showToast(
              isNewRegistration
                ? `Profil je kreiran! Dobrodošli na Majstorteku, ${user.name}.`
                : `Dobrodošli nazad, ${user.name}!`
            );
          }}
          onLogout={() => {
            setCurrentUser(null);
            setFirebaseUid(null);
            void logoutUserOnServer();
            void firebaseSignOut(firebaseAuth).catch(() => {});
            showToast('Odjavili ste se sa profila.');
          }}
        />
      )}

      {selectedPromoPackageId && (
        <PromoPackageModal
          initialPackageId={selectedPromoPackageId}
          currentUser={currentUser}
          isFirebaseVerified={Boolean(firebaseUid)}
          onClose={() => setSelectedPromoPackageId(null)}
          onOpenAuth={(notice) => {
            if (notice) showToast(notice);
            openAuthWithNotice(notice);
          }}
          onGoogleVerifiedProfile={(user) => {
            setCurrentUser(user);
            setFirebaseUid(firebaseAuth.currentUser?.uid || user.id);
            setAuthModalNotice(null);
          }}
          onSubmitApplication={handleSubmitPromoApplication}
        />
      )}

      {adminModalOpen && (
        <AdminModal
          isAuthenticated={adminAuthenticated}
          jobs={safeJobs}
          promoApplications={promoApplications}
          referralCodes={referralCodes}
          registeredUsers={registeredUsers}
          settings={siteSettings}
          auditLogs={auditLogs}
          currentAdminEmail={
            firebaseAuth.currentUser?.email || 'vignjevic333@gmail.com'
          }
          onAuthenticate={() => {
            void handleAdminAuthenticated();
          }}
          onClose={() => setAdminModalOpen(false)}
          onDeleteJob={handleDeleteJob}
          onClearDemoJobs={handleClearDemoJobs}
          onToggleFeaturedJob={handleToggleFeaturedJob}
          onTriggerExpiryReminder={handleTriggerExpiryReminder}
          onRenewJob={(jobId) => handleRenewJob(jobId)}
          onEditJob={(job) => handleEditJob(job)}
          onToggleJobStatus={handleToggleJobStatus}
          onUpdateUserRestriction={handleUpdateUserRestriction}
          onDeleteOffer={handleDeleteOffer}
          onDeletePromoApplication={handleDeletePromoApplication}
          onGenerateReferralCode={handleGenerateReferralCode}
          onDeleteReferralCode={handleDeleteReferralCode}
          onApproveReferralDiscount={handleApproveReferralDiscount}
          onActivateProUser={handleActivateProUser}
          onDeleteRegisteredUser={handleDeleteRegisteredUser}
          onSaveSettings={(newSettings) => {
            void saveSiteSettingsInFirestore(newSettings).catch(() => {});
            void saveSettingsAsAdmin(newSettings)
              .then((res) => {
                setSiteSettings(res.settings);
                showToast('Naslov i podnaslov su uspešno ažurirani.');
              })
              .catch(() => {
                if (isFirebaseAdminUser()) {
                  setSiteSettings(newSettings);
                  showToast('Naslov i podnaslov su uspešno ažurirani u bazi.');
                } else {
                  showToast('Ažuriranje podešavanja nije uspelo.');
                }
              });
          }}
        />
      )}

      {myAdsModalOpen && currentUser && (
        <MyAdsModal
          user={currentUser}
          ads={myAds}
          onClose={() => setMyAdsModalOpen(false)}
          onEditJob={(job) => {
            setMyAdsModalOpen(false);
            handleEditJob(job);
          }}
          onDeleteJob={handleDeleteJob}
          onRenewJob={(jobId) => handleRenewJob(jobId)}
          onPublishNew={() => {
            setMyAdsModalOpen(false);
            handlePublishFocus();
          }}
        />
      )}

      {editingJob && (
        <EditJobModal
          job={editingJob}
          onClose={() => setEditingJob(null)}
          onSave={handleSaveEditedJob}
        />
      )}

      {lightboxState && (
        <ImageLightboxModal
          images={lightboxState.images}
          currentIndex={lightboxState.index}
          title={lightboxState.title}
          onChangeIndex={(nextIdx) =>
            setLightboxState((prev) =>
              prev ? { ...prev, index: nextIdx } : null
            )
          }
          onClose={handleCloseLightbox}
        />
      )}
    </div>
  );
}
