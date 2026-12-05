import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { signOut as firebaseSignOut } from 'firebase/auth';
import { firebaseAuth } from './firebase';
import { ActiveJobsPage } from './components/ActiveJobsPage';
import { AdminModal } from './components/AdminModal';
import { AuthModal } from './components/AuthModal';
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
  AuthMethod,
  CategoryId,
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
} from './types/poslomat';
import {
  acceptOfferOnServer,
  activateProUserAsAdmin,
  approveReferralDiscountAsAdmin,
  clearDemoJobsAsAdmin,
  createJobOnServer,
  deleteJobAsAdmin,
  deleteOfferAsAdmin,
  deletePromoApplicationAsAdmin,
  deleteReferralCodeAsAdmin,
  deleteUserAsAdmin,
  fetchAdminDashboardData,
  fetchBootstrap,
  fetchServerJobs,
  generateReferralCodeAsAdmin,
  getUserAuthToken,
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
} from './utils/api';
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
  } else if (raw.role === 'nudim-usluge') {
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
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'sve'>(
    initialRoute.category
  );

  // Modals
  const [sendOfferJobId, setSendOfferJobId] = useState<string | null>(null);
  const [viewOffersJobId, setViewOffersJobId] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalNotice, setAuthModalNotice] = useState<string | null>(null);
  const [selectedPromoPackageId, setSelectedPromoPackageId] =
    useState<PackageId | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    images: string[];
    index: number;
    title?: string;
  } | null>(null);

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

  // Synchronize jobs & settings from central server JSON store + live SSE updates across devices
  useEffect(() => {
    let active = true;

    const loadFromServer = async (bumpRefresh = false) => {
      try {
        const data = await fetchBootstrap();
        if (!active) return;
        if (Array.isArray(data.jobs)) {
          jobsRef.current = data.jobs;
          setJobs(data.jobs);
        }
        if (
          data.settings &&
          typeof data.settings.heroTitle === 'string' &&
          typeof data.settings.heroSubtitle === 'string'
        ) {
          setSiteSettings(data.settings);
        }
        if (bumpRefresh) {
          setJobsRefreshVersion((v) => v + 1);
        }
      } catch {
        // Keep current view on transient network error
      }
    };

    const initializeSessionAndData = async () => {
      const existingUser = currentUserRef.current;
      if (existingUser && !getUserAuthToken()) {
        try {
          const synced = await syncSessionOnServer(existingUser);
          if (active) {
            setCurrentUser(synced.user);
          }
        } catch {
          // Ignore sync failure
        }
      }
      await loadFromServer(false);
    };

    void initializeSessionAndData();

    let eventSource: EventSource | null = null;
    if (typeof window.EventSource !== 'undefined') {
      eventSource = new EventSource('/api/events');
      eventSource.addEventListener('jobs-updated', () => {
        void loadFromServer(true);
      });
    }

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void fetchServerJobs()
          .then((res) => {
            if (!active || !Array.isArray(res.jobs)) return;
            jobsRef.current = res.jobs;
            setJobs(res.jobs);
          })
          .catch(() => {});
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    const pollIntervalId = window.setInterval(() => {
      void fetchServerJobs()
        .then((res) => {
          if (!active || !Array.isArray(res.jobs)) return;
          jobsRef.current = res.jobs;
          setJobs(res.jobs);
        })
        .catch(() => {});
    }, 20000);

    return () => {
      active = false;
      eventSource?.close();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.clearInterval(pollIntervalId);
    };
  }, []);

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
      try {
        const res = await renewJobOnServer(jobId);
        dispatchedReminderIdsRef.current.delete(jobId);
        jobsRef.current = res.jobs;
        setJobs(res.jobs);
        setJobsRefreshVersion((v) => v + 1);

        const targetJob = res.job;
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
      } catch {
        if (fromDeepLink) {
          window.history.replaceState(null, '', buildUrlWithHash('#potraznja'));
          showToast('Oglas za obnovu nije pronađen ili je već uklonjen.');
        } else {
          showToast('Obnova oglasa trenutno nije uspela. Pokušajte ponovo.');
        }
      }
    },
    [showToast]
  );

  // Automatic 3-day expiry reminder check via Web3Forms
  useEffect(() => {
    const checkExpiringAds = () => {
      const nowIso = new Date().toISOString();
      const candidates = jobsRef.current.filter((job) => {
        if (job.isDemo || job.expiryReminderSentAt) return false;
        if (dispatchedReminderIdsRef.current.has(job.id)) return false;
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
        void markExpiryReminderSentOnServer(job.id).catch(() => {});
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

  const handlePublishJob = useCallback(
    async (
      jobData: Omit<JobPost, 'id' | 'createdAt' | 'offers'>
    ): Promise<JobPost | null> => {
      if (!currentUser) {
        const msg =
          'Prijava je neophodna za kreiranje i objavljivanje oglasa. Prijavite se ili se registrujte.';
        showToast(msg);
        openAuthWithNotice(msg);
        return null;
      }

      if (!getUserAuthToken()) {
        try {
          const synced = await syncSessionOnServer(currentUser);
          setCurrentUser(synced.user);
        } catch {
          const msg =
            'Sesija je istekla. Prijavite se ponovo da biste objavili oglas.';
          showToast(msg);
          openAuthWithNotice(msg);
          return null;
        }
      }

      const targetBoard: JobBoardType = jobData.boardType || 'potraznja';
      const res = await createJobOnServer({
        ...jobData,
        boardType: targetBoard,
        status: 'active',
      });

      jobsRef.current = res.jobs;
      setJobs(res.jobs);
      setSelectedCity('');
      setSelectedCategory('sve');
      setJobsRefreshVersion((v) => v + 1);
      showToast(
        targetBoard === 'ponuda'
          ? 'Usluga je odmah objavljena i vidljiva na svim uređajima!'
          : 'Oglas je odmah sačuvan na serveru i postavljen na vrh liste!'
      );
      return res.job;
    },
    [currentUser, openAuthWithNotice, showToast]
  );

  const handleViewPublishedAd = useCallback(
    (job: JobPost, mode: 'board' | 'category') => {
      const targetBoard = job.boardType || 'potraznja';
      setSelectedCity('');
      setJobsRefreshVersion((v) => v + 1);

      if (mode === 'category' || targetBoard === 'ponuda') {
        const prefix = targetBoard === 'ponuda' ? '#ponuda-majstora' : '#potraznja';
        const targetHash =
          mode === 'category' ? `${prefix}/${job.category}` : prefix;
        setActivePage(targetBoard === 'ponuda' ? 'providers' : 'jobs');
        setSelectedCategory(mode === 'category' ? job.category : 'sve');
        lastSectionIdRef.current = null;
        if (window.location.hash !== targetHash) {
          window.history.pushState(null, '', buildUrlWithHash(targetHash));
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      setActivePage('home');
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

      await markExpiryReminderSentOnServer(jobId).catch(() => {});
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
      const res = await submitOfferOnServer(jobId, offerData);
      jobsRef.current = res.jobs;
      setJobs(res.jobs);
      setJobsRefreshVersion((v) => v + 1);
      showToast('Tvoja ponuda u dinarima je uspešno sačuvana.');
    },
    [showToast]
  );

  const handleAcceptOffer = useCallback(
    async (jobId: string, offerId: string) => {
      try {
        const res = await acceptOfferOnServer(jobId, offerId);
        jobsRef.current = res.jobs;
        setJobs(res.jobs);
        showToast('Ponuda je prihvaćena! Broj telefona ponuđača je otključan.');
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Nije moguće prihvatiti ponudu.'
        );
      }
    },
    [showToast]
  );

  const handleDeleteJob = useCallback(
    async (jobId: string) => {
      try {
        const res = await deleteJobAsAdmin(jobId);
        jobsRef.current = res.jobs;
        setJobs(res.jobs);
        setJobsRefreshVersion((v) => v + 1);
        showToast('Oglas je uklonjen sa servera.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Brisanje nije uspelo.');
      }
    },
    [showToast]
  );

  const handleClearDemoJobs = useCallback(async () => {
    try {
      const res = await clearDemoJobsAsAdmin();
      jobsRef.current = res.jobs;
      setJobs(res.jobs);
      setJobsRefreshVersion((v) => v + 1);
      showToast('Svi zaključani demo primeri oglasa su uklonjeni.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Uklanjanje nije uspelo.');
    }
  }, [showToast]);

  const handleDeleteOffer = useCallback(
    async (jobId: string, offerId: string) => {
      try {
        const res = await deleteOfferAsAdmin(jobId, offerId);
        jobsRef.current = res.jobs;
        setJobs(res.jobs);
        showToast('Ponuda je uklonjena.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Brisanje nije uspelo.');
      }
    },
    [showToast]
  );

  const handleToggleFeaturedJob = useCallback(
    async (jobId: string) => {
      try {
        const res = await toggleFeaturedJobAsAdmin(jobId);
        jobsRef.current = res.jobs;
        setJobs(res.jobs);
        showToast('Status isticanja oglasa je ažuriran.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Izmena nije uspela.');
      }
    },
    [showToast]
  );

  const handleSubmitPromoApplication = useCallback(
    async (
      appData: Omit<PromoApplication, 'id' | 'createdAt'>,
      optionalJob?: Omit<JobPost, 'id' | 'createdAt' | 'offers'>
    ): Promise<JobPost | null> => {
      if (optionalJob && !currentUser) {
        const msg =
          'Prijava je neophodna za kreiranje i objavljivanje oglasa. Prijavite se ili se registrujte.';
        showToast(msg);
        openAuthWithNotice(msg);
        return null;
      }

      if (optionalJob && currentUser && !getUserAuthToken()) {
        const synced = await syncSessionOnServer(currentUser);
        setCurrentUser(synced.user);
      }

      const res = await submitPromoApplicationOnServer(appData, optionalJob);
      setPromoApplications((prev) => [res.application, ...prev]);
      jobsRef.current = res.jobs;
      setJobs(res.jobs);

      if (res.job) {
        setSelectedCity('');
        setSelectedCategory('sve');
        setJobsRefreshVersion((v) => v + 1);
      }

      showToast(
        res.job
          ? `Paket ${appData.packageName} je aktiviran i vaš oglas je objavljen!`
          : `Prijava za ${appData.packageName} je uspešno zabeležena!`
      );
      return res.job;
    },
    [currentUser, openAuthWithNotice, showToast]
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
        jobsRef.current = data.jobs;
        setJobs(data.jobs);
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
  }, []);

  const safeJobs = Array.isArray(jobs) ? jobs : [];
  const activeSendOfferJob =
    safeJobs.find((j) => j.id === sendOfferJobId) || null;
  const activeViewOffersJob =
    safeJobs.find((j) => j.id === viewOffersJobId) || null;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col bg-[#F7F9FC] text-slate-900">
      <Navbar
        activePage={activePage}
        onSecretLogoClick={handleSecretLogoClick}
        onOpenAuth={() => openAuthWithNotice()}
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
            onOpenViewOffers={(job) => setViewOffersJobId(job.id)}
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
              descriptionInputRef={descriptionInputRef}
              preselectedCategory={preselectedHeroCategory}
              preselectedBoard={preselectedHeroBoard}
              onOpenAuth={(notice) => {
                if (notice) showToast(notice);
                openAuthWithNotice(notice);
              }}
              onPublishJob={handlePublishJob}
              onViewPublishedAd={handleViewPublishedAd}
            />

            <JobBoardSection
              jobs={safeJobs}
              refreshNonce={jobsRefreshVersion}
              currentUser={currentUser}
              selectedCity={selectedCity}
              selectedCategory={selectedCategory}
              previewLimit={4}
              onCityChange={setSelectedCity}
              onCategoryChange={setSelectedCategory}
              onOpenSendOffer={(job) => {
                if (!job.isDemo) setSendOfferJobId(job.id);
              }}
              onOpenViewOffers={(job) => setViewOffersJobId(job.id)}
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
          onClose={() => setViewOffersJobId(null)}
          onAcceptOffer={handleAcceptOffer}
          onSwitchToSendOffer={(job) => {
            if (job.isDemo) return;
            setViewOffersJobId(null);
            setSendOfferJobId(job.id);
          }}
        />
      )}

      {authModalOpen && (
        <AuthModal
          currentUser={currentUser}
          userJobs={
            currentUser
              ? safeJobs.filter(
                  (j) =>
                    !j.isDemo &&
                    (j.ownerId === currentUser.id ||
                      (currentUser.email &&
                        j.ownerEmail?.toLowerCase() ===
                          currentUser.email.toLowerCase()))
                )
              : []
          }
          noticeMessage={authModalNotice}
          onClose={() => {
            setAuthModalOpen(false);
            setAuthModalNotice(null);
          }}
          onRenewJob={(jobId) => handleRenewJob(jobId)}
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
          onClose={() => setSelectedPromoPackageId(null)}
          onOpenAuth={(notice) => {
            if (notice) showToast(notice);
            openAuthWithNotice(notice);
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
          onAuthenticate={() => {
            void handleAdminAuthenticated();
          }}
          onClose={() => setAdminModalOpen(false)}
          onDeleteJob={handleDeleteJob}
          onClearDemoJobs={handleClearDemoJobs}
          onToggleFeaturedJob={handleToggleFeaturedJob}
          onTriggerExpiryReminder={handleTriggerExpiryReminder}
          onRenewJob={(jobId) => handleRenewJob(jobId)}
          onDeleteOffer={handleDeleteOffer}
          onDeletePromoApplication={handleDeletePromoApplication}
          onGenerateReferralCode={handleGenerateReferralCode}
          onDeleteReferralCode={handleDeleteReferralCode}
          onApproveReferralDiscount={handleApproveReferralDiscount}
          onActivateProUser={handleActivateProUser}
          onDeleteRegisteredUser={handleDeleteRegisteredUser}
          onSaveSettings={(newSettings) => {
            void saveSettingsAsAdmin(newSettings)
              .then((res) => {
                setSiteSettings(res.settings);
                showToast('Naslov i podnaslov su uspešno ažurirani na serveru.');
              })
              .catch(() => {
                showToast('Ažuriranje podešavanja nije uspelo.');
              });
          }}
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
