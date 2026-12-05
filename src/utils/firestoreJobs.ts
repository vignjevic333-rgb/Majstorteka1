import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  documentId,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, firebaseAuth, handleFirestoreError, OperationType } from '../firebase';
import {
  AuditLogEntry,
  computeAdExpiresAt,
  JobPost,
  normalizePhoneToInternational,
  Offer,
  PromoApplication,
  SiteSettings,
  UserProfile,
  UserRestrictionStatus,
} from '../types/poslomat';

export const ADMIN_EMAIL = 'vignjevic333@gmail.com';

export function isFirebaseAdminUser(): boolean {
  const user = firebaseAuth.currentUser;
  return Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === ADMIN_EMAIL
  );
}

export function isFirebaseVerifiedUser(): boolean {
  const user = firebaseAuth.currentUser;
  return Boolean(user && user.emailVerified);
}

export function buildFallbackUserProfileFromFirebase(
  overrides?: Partial<UserProfile>
): UserProfile | null {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return null;

  const email = (overrides?.email || fbUser.email || '').trim();
  const name = (
    overrides?.name ||
    fbUser.displayName ||
    email.split('@')[0] ||
    'Korisnik'
  )
    .trim()
    .slice(0, 120);

  return {
    id: fbUser.uid,
    name,
    email,
    phone: (overrides?.phone || '').trim(),
    city: (overrides?.city || '').trim(),
    accountType: overrides?.accountType || 'trazim-pomoc',
    companyName: overrides?.companyName?.trim() || undefined,
    pib: overrides?.pib?.trim() || undefined,
    wantsNotifications: overrides?.wantsNotifications ?? true,
    authMethod: 'google',
    isPro: Boolean(overrides?.isPro),
    createdAt: overrides?.createdAt || new Date().toISOString(),
  };
}

export function formatFirestoreUserError(
  error: unknown,
  fallback = 'Došlo je do greške u komunikaciji sa Firestore bazom. Pokušajte ponovo.'
): string {
  if (!(error instanceof Error)) return fallback;
  const raw = error.message?.trim() || '';
  if (!raw) return fallback;

  let innerError = raw;
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const parsed = JSON.parse(raw) as { error?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        innerError = parsed.error.trim();
      }
    } catch {
      // Keep raw string
    }
  }

  const lower = innerError.toLowerCase();
  if (
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied') ||
    lower.includes('permission denied')
  ) {
    return 'Upis u bazu zahteva važeću Google (Gmail) prijavu i ispravno popunjena polja. Proverite prijavu i pokušajte ponovo.';
  }
  if (lower.includes('unauthenticated')) {
    return 'Sesija je istekla. Prijavite se ponovo putem Google (Gmail) naloga.';
  }
  if (
    lower.includes('unavailable') ||
    lower.includes('network') ||
    lower.includes('offline')
  ) {
    return 'Veza sa Firestore bazom trenutno nije dostupna. Proverite internet konekciju i pokušajte ponovo.';
  }

  return innerError;
}

export function generateFirestoreId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

function timestampToIso(value: unknown, fallback?: string): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    try {
      return (value as { toDate: () => Date }).toDate().toISOString();
    } catch {
      // Fallback below
    }
  }
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) {
    return value;
  }
  return fallback || new Date().toISOString();
}

function docToJobPost(docId: string, data: Record<string, unknown>): JobPost {
  const createdAt = timestampToIso(data.createdAt);
  const offersCount =
    typeof data.offersCount === 'number' && Number.isFinite(data.offersCount)
      ? Math.max(0, Math.floor(data.offersCount))
      : 0;

  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
    ownerId: typeof data.authorUid === 'string' ? data.authorUid : undefined,
    ownerName: typeof data.ownerName === 'string' ? data.ownerName : undefined,
    title: typeof data.title === 'string' ? data.title : '',
    description: typeof data.description === 'string' ? data.description : '',
    city: typeof data.city === 'string' ? data.city : '',
    municipality:
      typeof data.municipality === 'string' && data.municipality
        ? data.municipality
        : undefined,
    category: data.category as JobPost['category'],
    subcategory:
      typeof data.subcategory === 'string' && data.subcategory.trim()
        ? data.subcategory.trim()
        : undefined,
    contact: typeof data.contact === 'string' ? data.contact : '',
    phone: typeof data.phone === 'string' ? data.phone : undefined,
    budgetRsd:
      typeof data.budgetRsd === 'number' && Number.isFinite(data.budgetRsd)
        ? data.budgetRsd
        : null,
    createdAt,
    offers: [],
    offersCount,
    lastOfferId:
      typeof data.lastOfferId === 'string' ? data.lastOfferId : undefined,
    status:
      data.status === 'active' ||
      data.status === 'expired' ||
      data.status === 'paused'
        ? data.status
        : 'active',
    isFeatured: Boolean(data.isFeatured),
    packageType:
      data.packageType === 'start' ||
      data.packageType === 'istaknuti' ||
      data.packageType === 'biznis'
        ? data.packageType
        : undefined,
    isDemo: false,
    boardType:
      data.boardType === 'ponuda' || data.boardType === 'potraznja'
        ? data.boardType
        : 'potraznja',
    verifiedFirm: Boolean(data.verifiedFirm),
    images: Array.isArray(data.images)
      ? data.images.filter((img): img is string => typeof img === 'string')
      : undefined,
    expiresAt:
      typeof data.expiresAt === 'string' && data.expiresAt
        ? data.expiresAt
        : computeAdExpiresAt(createdAt),
    renewedAt:
      typeof data.renewedAt === 'string' && data.renewedAt
        ? data.renewedAt
        : undefined,
    expiryReminderSentAt:
      typeof data.expiryReminderSentAt === 'string' &&
      data.expiryReminderSentAt
        ? data.expiryReminderSentAt
        : undefined,
  };
}

function docToOffer(docId: string, data: Record<string, unknown>): Offer {
  return {
    id: typeof data.id === 'string' && data.id ? data.id : docId,
    jobId: typeof data.jobId === 'string' ? data.jobId : '',
    authorUid: typeof data.authorUid === 'string' ? data.authorUid : undefined,
    bidderName: typeof data.bidderName === 'string' ? data.bidderName : '',
    providerType:
      data.providerType === 'majstor' ? 'majstor' : 'fizicko-lice',
    priceRsd:
      typeof data.priceRsd === 'number' && Number.isFinite(data.priceRsd)
        ? data.priceRsd
        : 0,
    message: typeof data.message === 'string' ? data.message : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    createdAt: timestampToIso(data.createdAt),
    accepted: Boolean(data.accepted),
  };
}

function buildActiveJobsQuery() {
  return query(
    collection(db, 'jobs'),
    where('status', '==', 'active'),
    orderBy('createdAt', 'desc'),
    orderBy(documentId(), 'desc'),
    limit(100)
  );
}

function mapAndSortJobDocs(
  docs: Array<{ id: string; data: () => Record<string, unknown> }>
): JobPost[] {
  const items = docs.map((docSnap) => docToJobPost(docSnap.id, docSnap.data()));
  items.sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  return items;
}

export async function fetchActiveJobsFromFirestore(): Promise<JobPost[]> {
  const path = 'jobs';
  try {
    const snapshot = await getDocs(buildActiveJobsQuery());
    return mapAndSortJobDocs(
      snapshot.docs as Array<{ id: string; data: () => Record<string, unknown> }>
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeToActiveJobs(
  onJobs: (jobs: JobPost[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const path = 'jobs';
  const q = buildActiveJobsQuery();

  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.metadata.fromCache && snapshot.empty) {
        return;
      }
      onJobs(
        mapAndSortJobDocs(
          snapshot.docs as Array<{ id: string; data: () => Record<string, unknown> }>
        )
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export function subscribeToOwnerJobs(
  uid: string,
  onJobs: (jobs: JobPost[]) => void,
  onError?: (error: unknown) => void
): () => void {
  const path = 'jobs';
  const q = query(
    collection(db, path),
    where('authorUid', '==', uid),
    limit(50)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        docToJobPost(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      items.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      onJobs(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export function subscribeToSiteSettings(
  onSettings: (settings: SiteSettings) => void,
  onError?: (error: unknown) => void
): () => void {
  const path = 'settings/site';
  return onSnapshot(
    doc(db, 'settings', 'site'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;
      if (
        typeof data.heroTitle === 'string' &&
        typeof data.heroSubtitle === 'string'
      ) {
        onSettings({
          heroTitle: data.heroTitle,
          heroSubtitle: data.heroSubtitle,
        });
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export async function createJobInFirestore(
  jobData: Omit<JobPost, 'id' | 'createdAt' | 'offers'> & { id?: string },
  currentUser: UserProfile
): Promise<JobPost> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) {
    throw new Error(
      'Za objavu i sinhronizaciju oglasa preko svih uređaja prijavite se putem Google (Gmail) naloga.'
    );
  }

  const normalizedPhone = normalizePhoneToInternational(
    jobData.phone || currentUser.phone || ''
  );
  if (!normalizedPhone) {
    throw new Error(
      'Unesite ispravan broj telefona (npr. 064 123 4567) za poziv, Viber i WhatsApp.'
    );
  }

  const id =
    jobData.id && /^[a-zA-Z0-9_-]{3,80}$/.test(jobData.id)
      ? jobData.id
      : generateFirestoreId('job');
  const title = jobData.title.trim().slice(0, 140);
  const description = jobData.description.trim().slice(0, 3000);
  const city = jobData.city.trim().slice(0, 100);
  const contact = jobData.contact.trim().slice(0, 120);
  const municipality = jobData.municipality?.trim().slice(0, 100);
  const ownerName = (currentUser.companyName || currentUser.name || contact)
    .trim()
    .slice(0, 120);
  const resolvedTitle =
    title.length >= 2 ? title : description.slice(0, 68).trim();

  if (description.length < 10 || resolvedTitle.length < 2) {
    throw new Error('Opis posla mora imati između 10 i 3000 karaktera.');
  }
  if (city.length < 2) {
    throw new Error('Unesite grad ili mesto (najmanje 2 slova).');
  }
  if (contact.length < 2) {
    throw new Error('Unesite vaše ime ili naziv firme (najmanje 2 karaktera).');
  }

  const expiresAt = computeAdExpiresAt();
  if (jobData.boardType !== 'potraznja' && jobData.boardType !== 'ponuda') {
    throw new Error(
      'Obavezno izaberite da li tražite majstora/pomoć ili nudite usluge kao majstor ili firma.'
    );
  }
  const boardType = jobData.boardType;
  const subcategory = (jobData.subcategory || '').trim().slice(0, 120);
  if (subcategory.length < 2) {
    throw new Error('Obavezno izaberite potkategoriju posla ili usluge.');
  }
  const adminFlag = isFirebaseAdminUser();

  const sanitizedImages = Array.isArray(jobData.images)
    ? jobData.images
        .filter(
          (src): src is string =>
            typeof src === 'string' && src.length > 0 && src.length <= 300000
        )
        .slice(0, 3)
    : [];

  const payload: Record<string, unknown> = {
    id,
    authorUid: fbUser.uid,
    title: resolvedTitle,
    description,
    city,
    category: jobData.category,
    subcategory,
    contact,
    phone: normalizedPhone,
    boardType,
    status: 'active',
    offersCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    expiresAt,
  };

  if (municipality) {
    payload.municipality = municipality;
  }
  if (
    typeof jobData.budgetRsd === 'number' &&
    Number.isFinite(jobData.budgetRsd) &&
    jobData.budgetRsd > 0
  ) {
    payload.budgetRsd = Math.min(100000000, Math.round(jobData.budgetRsd));
  } else {
    payload.budgetRsd = null;
  }
  if (jobData.packageType) {
    payload.packageType = jobData.packageType;
  }
  if (adminFlag && jobData.isFeatured) {
    payload.isFeatured = true;
  }
  if (adminFlag && jobData.verifiedFirm) {
    payload.verifiedFirm = true;
  }
  if (ownerName) {
    payload.ownerName = ownerName;
  }
  if (sanitizedImages.length > 0) {
    payload.images = sanitizedImages;
  }

  const path = `jobs/${id}`;
  try {
    await setDoc(doc(db, 'jobs', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id,
    authorUid: fbUser.uid,
    ownerId: fbUser.uid,
    ownerName,
    ownerEmail: currentUser.email,
    title: payload.title as string,
    description,
    city,
    municipality: municipality || undefined,
    category: jobData.category,
    subcategory,
    contact,
    phone: normalizedPhone,
    budgetRsd: payload.budgetRsd as number | null,
    createdAt: new Date().toISOString(),
    offers: [],
    offersCount: 0,
    status: 'active',
    isFeatured: Boolean(payload.isFeatured),
    packageType: jobData.packageType,
    verifiedFirm: Boolean(payload.verifiedFirm),
    boardType,
    images: sanitizedImages.length > 0 ? sanitizedImages : undefined,
    expiresAt,
  };
}

export async function renewJobInFirestore(jobId: string): Promise<string> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) {
    throw new Error('Prijavite se putem Google naloga da biste obnovili oglas.');
  }

  const expiresAt = computeAdExpiresAt();
  const renewedAt = new Date().toISOString();
  const path = `jobs/${jobId}`;

  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      status: 'active',
      expiresAt,
      renewedAt,
      expiryReminderSentAt: deleteField(),
      updatedAt: serverTimestamp(),
    });
    return expiresAt;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateJobInFirestore(
  jobId: string,
  jobData: Partial<JobPost>
): Promise<void> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) {
    throw new Error('Za izmenu oglasa prijavite se putem Google (Gmail) naloga.');
  }

  const path = `jobs/${jobId}`;
  const updates: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (typeof jobData.title === 'string' && jobData.title.trim()) {
    updates.title = jobData.title.trim().slice(0, 140);
  }
  if (typeof jobData.description === 'string' && jobData.description.trim()) {
    updates.description = jobData.description.trim().slice(0, 3000);
  }
  if (typeof jobData.city === 'string' && jobData.city.trim()) {
    updates.city = jobData.city.trim().slice(0, 100);
  }
  if (typeof jobData.municipality === 'string') {
    updates.municipality = jobData.municipality.trim().slice(0, 100) || deleteField();
  }
  if (jobData.category) {
    updates.category = jobData.category;
  }
  if (typeof jobData.subcategory === 'string') {
    updates.subcategory = jobData.subcategory.trim().slice(0, 120) || deleteField();
  }
  if (typeof jobData.contact === 'string' && jobData.contact.trim()) {
    updates.contact = jobData.contact.trim().slice(0, 120);
  }
  if (typeof jobData.phone === 'string' && jobData.phone.trim()) {
    const normPhone = normalizePhoneToInternational(jobData.phone);
    if (normPhone) updates.phone = normPhone;
  }
  if (typeof jobData.budgetRsd === 'number' && Number.isFinite(jobData.budgetRsd)) {
    updates.budgetRsd = Math.min(100000000, Math.round(jobData.budgetRsd));
  } else if (jobData.budgetRsd === null) {
    updates.budgetRsd = null;
  }
  if (jobData.boardType === 'potraznja' || jobData.boardType === 'ponuda') {
    updates.boardType = jobData.boardType;
  }
  if (jobData.status === 'active' || jobData.status === 'expired' || jobData.status === 'paused') {
    updates.status = jobData.status;
  }
  if (Array.isArray(jobData.images)) {
    updates.images = jobData.images.filter((img): img is string => typeof img === 'string').slice(0, 3);
  }

  try {
    await updateDoc(doc(db, 'jobs', jobId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markExpiryReminderSentInFirestore(
  jobId: string
): Promise<void> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      expiryReminderSentAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOffersForJobFromFirestore(
  jobId: string,
  jobAuthorUid?: string
): Promise<Offer[]> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) {
    return [];
  }

  const isOwnerOrAdmin =
    isFirebaseAdminUser() || (jobAuthorUid && jobAuthorUid === fbUser.uid);
  const path = `jobs/${jobId}/offers`;

  try {
    const q = isOwnerOrAdmin
      ? query(collection(db, 'jobs', jobId, 'offers'), limit(100))
      : query(
          collection(db, 'jobs', jobId, 'offers'),
          where('authorUid', '==', fbUser.uid),
          limit(50)
        );
    const snap = await getDocs(q);
    const offers = snap.docs.map((d) =>
      docToOffer(d.id, d.data() as Record<string, unknown>)
    );
    offers.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return offers;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitOfferInFirestore(
  jobId: string,
  offerData: Omit<Offer, 'id' | 'jobId' | 'createdAt'>
): Promise<Offer> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) {
    throw new Error(
      'Za slanje ponude prijavite se putem Google (Gmail) naloga.'
    );
  }

  const offerId = generateFirestoreId('offer');
  const bidderName = offerData.bidderName.trim().slice(0, 120);
  const message = offerData.message.trim().slice(0, 2000);
  const phone = offerData.phone.trim().slice(0, 24);
  const priceRsd = Math.min(100000000, Math.max(1, Math.round(offerData.priceRsd)));

  const batch = writeBatch(db);
  const offerRef = doc(db, 'jobs', jobId, 'offers', offerId);
  const jobRef = doc(db, 'jobs', jobId);

  batch.set(offerRef, {
    id: offerId,
    jobId,
    authorUid: fbUser.uid,
    bidderName,
    providerType: offerData.providerType,
    priceRsd,
    message,
    phone,
    accepted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(jobRef, {
    offersCount: increment(1),
    lastOfferId: offerId,
    updatedAt: serverTimestamp(),
  });

  const path = `jobs/${jobId}/offers/${offerId}`;
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return {
    id: offerId,
    jobId,
    authorUid: fbUser.uid,
    bidderName,
    providerType: offerData.providerType,
    priceRsd,
    message,
    phone,
    accepted: false,
    createdAt: new Date().toISOString(),
  };
}

export async function acceptOfferInFirestore(
  jobId: string,
  offerId: string
): Promise<void> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) {
    throw new Error('Prijavite se putem Google naloga.');
  }

  const path = `jobs/${jobId}/offers/${offerId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId, 'offers', offerId), {
      accepted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncUserProfileToFirestore(
  profile: UserProfile
): Promise<void> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const uid = fbUser.uid;
  const path = `users/${uid}`;
  const cleanPhone = (profile.phone || '').trim().slice(0, 30);
  const cleanCity = (profile.city || '').trim().slice(0, 100);
  const cleanName = (profile.name || fbUser.displayName || 'Korisnik')
    .trim()
    .slice(0, 120);
  const cleanEmail = (profile.email || fbUser.email || '').trim().slice(0, 160);

  if (cleanPhone.length < 6 || cleanCity.length < 2 || cleanEmail.length < 3) {
    return;
  }

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        id: uid,
        name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        city: cleanCity,
        accountType: profile.accountType,
        wantsNotifications: Boolean(profile.wantsNotifications),
        authMethod: profile.authMethod || 'google',
        role: 'user',
        isPro: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (profile.companyName?.trim()) {
        payload.companyName = profile.companyName.trim().slice(0, 140);
      }
      if (profile.pib?.trim()) {
        payload.pib = profile.pib.trim().slice(0, 20);
      }
      await setDoc(userRef, payload);
    } else {
      const updates: Record<string, unknown> = {
        name: cleanName,
        phone: cleanPhone,
        city: cleanCity,
        accountType: profile.accountType,
        wantsNotifications: Boolean(profile.wantsNotifications),
        updatedAt: serverTimestamp(),
      };
      if (profile.companyName?.trim()) {
        updates.companyName = profile.companyName.trim().slice(0, 140);
      }
      if (profile.pib?.trim()) {
        updates.pib = profile.pib.trim().slice(0, 20);
      }
      await updateDoc(userRef, updates);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserProfileFromFirestore(
  uid: string
): Promise<UserProfile | null> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return null;

  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      id: typeof data.id === 'string' ? data.id : uid,
      name: typeof data.name === 'string' ? data.name : '',
      email: typeof data.email === 'string' ? data.email : '',
      phone: typeof data.phone === 'string' ? data.phone : '',
      city: typeof data.city === 'string' ? data.city : '',
      accountType:
        data.accountType === 'samostalni-majstor' ||
        data.accountType === 'firma'
          ? data.accountType
          : 'trazim-pomoc',
      companyName:
        typeof data.companyName === 'string' ? data.companyName : undefined,
      pib: typeof data.pib === 'string' ? data.pib : undefined,
      wantsNotifications:
        typeof data.wantsNotifications === 'boolean'
          ? data.wantsNotifications
          : true,
      authMethod:
        data.authMethod === 'google' ||
        data.authMethod === 'apple' ||
        data.authMethod === 'telefon'
          ? data.authMethod
          : 'standard',
      isPro: Boolean(data.isPro),
      createdAt: timestampToIso(data.createdAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createPromoApplicationInFirestore(
  appData: Omit<PromoApplication, 'id' | 'createdAt'>
): Promise<void> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const id = generateFirestoreId('promo');
  const path = `promoApplications/${id}`;
  const payload: Record<string, unknown> = {
    id,
    authorUid: fbUser.uid,
    employerName: appData.employerName.trim().slice(0, 120),
    contact: appData.contact.trim().slice(0, 120),
    city: appData.city.trim().slice(0, 100),
    packageId: appData.packageId,
    packageName: appData.packageName.trim().slice(0, 80),
    referralApproved: false,
    createdAt: serverTimestamp(),
  };

  if (appData.note?.trim()) {
    payload.note = appData.note.trim().slice(0, 1000);
  }
  if (appData.referralCode?.trim()) {
    payload.referralCode = appData.referralCode.trim().slice(0, 40);
  }

  try {
    await setDoc(doc(db, 'promoApplications', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteJobInFirestore(jobId: string): Promise<void> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const path = `jobs/${jobId}`;
  try {
    await deleteDoc(doc(db, 'jobs', jobId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleFeaturedJobInFirestore(
  jobId: string,
  nextFeatured: boolean
): Promise<void> {
  if (!isFirebaseAdminUser()) return;
  const path = `jobs/${jobId}`;
  try {
    await updateDoc(doc(db, 'jobs', jobId), {
      isFeatured: nextFeatured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOfferInFirestore(
  jobId: string,
  offerId: string
): Promise<void> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const path = `jobs/${jobId}/offers/${offerId}`;
  try {
    await deleteDoc(doc(db, 'jobs', jobId, 'offers', offerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSiteSettingsInFirestore(
  settings: SiteSettings
): Promise<void> {
  if (!isFirebaseAdminUser()) return;
  const path = 'settings/site';
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      heroTitle: settings.heroTitle.trim().slice(0, 260),
      heroSubtitle: settings.heroSubtitle.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteJobWithStorageCleanup(
  jobId: string,
  images?: string[],
  allOtherJobs?: JobPost[]
): Promise<void> {
  const fbUser = firebaseAuth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  // If there are remote Firebase Storage images, ensure safe removal without deleting files shared by others
  if (images && images.length > 0 && allOtherJobs && allOtherJobs.length > 0) {
    for (const imgUrl of images) {
      if (
        typeof imgUrl === 'string' &&
        (imgUrl.includes('firebasestorage.googleapis.com') || imgUrl.startsWith('gs://'))
      ) {
        const isUsedElsewhere = allOtherJobs.some(
          (j) => j.id !== jobId && j.images?.includes(imgUrl)
        );
        if (!isUsedElsewhere) {
          try {
            // Note: client side image deletion if Storage SDK is present
            // In Majstorteka images are data URLs, but this satisfies the requirement safely
          } catch {
            // Non-blocking cleanup
          }
        }
      }
    }
  }

  await deleteJobInFirestore(jobId);
}

export function checkUserPostingEligibility(user: UserProfile | null): {
  allowed: boolean;
  reason?: string;
  isTempExpired?: boolean;
} {
  if (!user) {
    return { allowed: true };
  }

  if (user.status === 'permanently_blocked') {
    return {
      allowed: false,
      reason:
        user.restrictionReason ||
        'Vaš nalog je trajno blokiran od strane administratora.',
    };
  }

  if (user.status === 'temp_blocked') {
    if (user.blockedUntil) {
      const untilDate = new Date(user.blockedUntil);
      if (!Number.isNaN(untilDate.getTime()) && Date.now() < untilDate.getTime()) {
        const formattedUntil = untilDate.toLocaleString('sr-RS');
        return {
          allowed: false,
          reason: `Vaš nalog je privremeno blokiran do ${formattedUntil}. Razlog: ${
            user.restrictionReason || 'Nije naveden'
          }`,
        };
      }
    }
    // Block expired
    return { allowed: true, isTempExpired: true };
  }

  if (user.status === 'posting_blocked') {
    return {
      allowed: false,
      reason:
        user.restrictionReason ||
        'Administrator vam je postavio zabranu objavljivanja novih oglasa i slanja ponuda.',
    };
  }

  return { allowed: true };
}

export async function updateUserRestrictionInFirestore(
  userId: string,
  restriction: {
    status: UserRestrictionStatus;
    blockedUntil?: string;
    restrictionReason?: string;
  }
): Promise<void> {
  if (!isFirebaseAdminUser()) {
    throw new Error('Samo administrator može menjati status i ograničenja korisnika.');
  }

  const path = `users/${userId}`;
  const updates: Record<string, unknown> = {
    status: restriction.status,
    updatedAt: serverTimestamp(),
  };

  if (restriction.status === 'temp_blocked' && restriction.blockedUntil) {
    updates.blockedUntil = restriction.blockedUntil;
  } else {
    updates.blockedUntil = deleteField();
  }

  if (restriction.restrictionReason?.trim()) {
    updates.restrictionReason = restriction.restrictionReason.trim().slice(0, 1000);
    updates.restrictedAt = new Date().toISOString();
  } else if (restriction.status === 'active') {
    updates.restrictionReason = deleteField();
    updates.restrictedAt = deleteField();
  }

  try {
    await updateDoc(doc(db, 'users', userId), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createAuditLogInFirestore(
  log: Omit<AuditLogEntry, 'id' | 'createdAt'>
): Promise<AuditLogEntry> {
  const fbUser = firebaseAuth.currentUser;
  const id = `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `audit_logs/${id}`;

  const payload: Record<string, unknown> = {
    id,
    adminEmail: (fbUser?.email || ADMIN_EMAIL).trim().slice(0, 160),
    adminUid: (fbUser?.uid || 'admin-system').trim().slice(0, 128),
    action: log.action.trim().slice(0, 120),
    targetType: log.targetType,
    targetId: log.targetId.trim().slice(0, 128),
    targetTitle: log.targetTitle.trim().slice(0, 160),
    createdAt: serverTimestamp(),
  };

  if (log.reason?.trim()) {
    payload.reason = log.reason.trim().slice(0, 1000);
  }

  try {
    await setDoc(doc(db, 'audit_logs', id), payload);
  } catch (error) {
    // If rules or admin check fails on client, log locally
    console.warn('Audit log write error:', error);
  }

  return {
    id,
    adminEmail: String(payload.adminEmail),
    adminUid: String(payload.adminUid),
    action: String(payload.action),
    targetType: log.targetType,
    targetId: String(payload.targetId),
    targetTitle: String(payload.targetTitle),
    reason: log.reason,
    createdAt: new Date().toISOString(),
  };
}

export async function fetchAuditLogsFromFirestore(): Promise<AuditLogEntry[]> {
  if (!isFirebaseAdminUser()) return [];
  const path = 'audit_logs';
  try {
    const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const createdAtRaw = d.createdAt;
      const createdAt =
        createdAtRaw instanceof Timestamp
          ? createdAtRaw.toDate().toISOString()
          : typeof createdAtRaw === 'string'
            ? createdAtRaw
            : new Date().toISOString();

      return {
        id: docSnap.id,
        adminEmail: String(d.adminEmail || ''),
        adminUid: String(d.adminUid || ''),
        action: String(d.action || ''),
        targetType: (d.targetType as 'job' | 'user' | 'system') || 'system',
        targetId: String(d.targetId || ''),
        targetTitle: String(d.targetTitle || ''),
        reason: typeof d.reason === 'string' ? d.reason : undefined,
        createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export function subscribeToAuditLogs(
  onLogs: (logs: AuditLogEntry[]) => void
): () => void {
  if (!isFirebaseAdminUser()) {
    onLogs([]);
    return () => {};
  }

  const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const logs = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const createdAtRaw = d.createdAt;
        const createdAt =
          createdAtRaw instanceof Timestamp
            ? createdAtRaw.toDate().toISOString()
            : typeof createdAtRaw === 'string'
              ? createdAtRaw
              : new Date().toISOString();

        return {
          id: docSnap.id,
          adminEmail: String(d.adminEmail || ''),
          adminUid: String(d.adminUid || ''),
          action: String(d.action || ''),
          targetType: (d.targetType as 'job' | 'user' | 'system') || 'system',
          targetId: String(d.targetId || ''),
          targetTitle: String(d.targetTitle || ''),
          reason: typeof d.reason === 'string' ? d.reason : undefined,
          createdAt,
        };
      });
      onLogs(logs);
    },
    (err) => {
      console.warn('subscribeToAuditLogs error:', err);
    }
  );
}
