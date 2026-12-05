import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getFirebaseAdminAuth } from 'firebase-admin/auth';
import {
  CATEGORIES,
  DEFAULT_SITE_SETTINGS,
  INITIAL_DEMO_JOB_IDS,
  INITIAL_JOBS,
} from './src/data/initialData.ts';
import {
  computeAdExpiresAt,
  EXPIRY_REMINDER_DAYS,
  getAdRemainingDays,
  normalizePhoneToInternational,
} from './src/types/poslomat.ts';
import type {
  AccountType,
  AuthMethod,
  CategoryId,
  JobBoardType,
  JobPost,
  Offer,
  PackageId,
  PromoApplication,
  ProviderType,
  ReferralCode,
  SiteSettings,
  UserProfile,
  UserRestrictionStatus,
} from './src/types/poslomat.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DB_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DB_DIR, 'majstorteka-db.json');
const FIREBASE_CONFIG_FILE = path.resolve(__dirname, 'firebase-applet-config.json');

function getFirebaseProjectId(): string | null {
  try {
    if (!fs.existsSync(FIREBASE_CONFIG_FILE)) return null;
    const raw = fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: unknown };
    if (
      typeof parsed.projectId === 'string' &&
      parsed.projectId.trim() &&
      parsed.projectId !== 'remixed-project-id'
    ) {
      return parsed.projectId.trim();
    }
    return null;
  } catch {
    return null;
  }
}

async function verifyGoogleIdToken(idToken: string): Promise<{
  uid: string;
  email: string;
  name: string;
}> {
  const projectId = getFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase konfiguracija nije podešena na serveru.');
  }
  const firebaseAdminApp = getApps().length
    ? getApp()
    : initializeApp({ projectId });
  let decoded;
  try {
    decoded = await getFirebaseAdminAuth(firebaseAdminApp).verifyIdToken(idToken);
  } catch {
    throw new Error('Verifikacija Google naloga nije uspela ili je sesija istekla. Pokušajte ponovo.');
  }
  const email = typeof decoded.email === 'string' ? decoded.email.trim() : '';
  if (!email) {
    throw new Error('Google nalog nema dostupnu e-mail adresu.');
  }
  if (decoded.email_verified === false) {
    throw new Error('Google e-mail adresa nije potvrđena.');
  }
  const fallbackName = email.split('@')[0] || 'Korisnik';
  const name =
    typeof decoded.name === 'string' && decoded.name.trim()
      ? decoded.name.trim().slice(0, 120)
      : fallbackName;
  return {
    uid: decoded.uid,
    email,
    name,
  };
}

interface ServerSession {
  tokenHash: string;
  role: 'user' | 'admin';
  userId?: string;
  isProUnlocked?: boolean;
  createdAt: string;
  expiresAt: string;
}

interface ServerDatabase {
  jobs: JobPost[];
  settings: SiteSettings;
  users: UserProfile[];
  promoApplications: PromoApplication[];
  referralCodes: ReferralCode[];
  sessions: ServerSession[];
  adminPasswordHash?: string;
  updatedAt: string;
}

const VALID_CATEGORY_IDS = new Set<string>(CATEGORIES.map((c) => c.id));
const VALID_ACCOUNT_TYPES = new Set<string>([
  'trazim-pomoc',
  'samostalni-majstor',
  'firma',
]);
const VALID_AUTH_METHODS = new Set<string>([
  'google',
  'apple',
  'telefon',
  'standard',
]);
const VALID_PACKAGES = new Set<string>(['start', 'istaknuti', 'biznis']);
const VALID_BOARD_TYPES = new Set<string>(['potraznja', 'ponuda']);
const IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function safeTimingEqualStrings(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function normalizeEmailValue(email: string): string {
  return email.trim().toLowerCase();
}

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, '');
}

function normalizeJobsList(rawJobs: JobPost[]): JobPost[] {
  return rawJobs.map((job) => {
    const isSeedDemo = INITIAL_DEMO_JOB_IDS.has(job.id);
    return {
      ...job,
      boardType: job.boardType || 'potraznja',
      status: job.status || 'active',
      isDemo: isSeedDemo ? true : Boolean(job.isDemo),
      expiresAt: isSeedDemo
        ? job.expiresAt
        : job.expiresAt || computeAdExpiresAt(job.createdAt),
      offers: Array.isArray(job.offers) ? job.offers : [],
    };
  });
}

function createInitialDatabase(): ServerDatabase {
  return {
    jobs: normalizeJobsList(INITIAL_JOBS),
    settings: { ...DEFAULT_SITE_SETTINGS },
    users: [],
    promoApplications: [],
    referralCodes: [],
    sessions: [],
    updatedAt: new Date().toISOString(),
  };
}

function loadDatabase(): ServerDatabase {
  fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDatabase>;
    const nowMs = Date.now();
    const validSessions = Array.isArray(parsed.sessions)
      ? parsed.sessions.filter((s) => new Date(s.expiresAt).getTime() > nowMs)
      : [];

    const db: ServerDatabase = {
      jobs: Array.isArray(parsed.jobs)
        ? normalizeJobsList(parsed.jobs)
        : normalizeJobsList(INITIAL_JOBS),
      settings:
        parsed.settings &&
        typeof parsed.settings.heroTitle === 'string' &&
        typeof parsed.settings.heroSubtitle === 'string'
          ? parsed.settings
          : { ...DEFAULT_SITE_SETTINGS },
      users: Array.isArray(parsed.users) ? parsed.users : [],
      promoApplications: Array.isArray(parsed.promoApplications)
        ? parsed.promoApplications
        : [],
      referralCodes: Array.isArray(parsed.referralCodes)
        ? parsed.referralCodes
        : [],
      sessions: validSessions,
      adminPasswordHash:
        typeof parsed.adminPasswordHash === 'string'
          ? parsed.adminPasswordHash
          : undefined,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
    return db;
  } catch {
    const fallback = createInitialDatabase();
    fs.writeFileSync(DB_FILE, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

let db: ServerDatabase = loadDatabase();
let writeQueue: Promise<void> = Promise.resolve();
const sseClients = new Set<Response>();

function persistDatabase(): Promise<void> {
  db.updatedAt = new Date().toISOString();
  const snapshot = JSON.stringify(db, null, 2);
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;

  const nextWrite = writeQueue.then(async () => {
    await fs.promises.mkdir(DB_DIR, { recursive: true });
    await fs.promises.writeFile(tmpFile, snapshot, 'utf8');
    await fs.promises.rename(tmpFile, DB_FILE);
  });

  writeQueue = nextWrite.catch((err) => {
    console.error('Greška pri upisu baze podataka:', err);
  });

  return nextWrite;
}

function broadcastJobsUpdated(): void {
  const payload = `event: jobs-updated\ndata: ${JSON.stringify({
    updatedAt: db.updatedAt,
  })}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

function sanitizeJobForPublic(job: JobPost, viewerUserId?: string): JobPost {
  const isOwner = Boolean(viewerUserId && job.ownerId === viewerUserId);
  return {
    ...job,
    ownerEmail: isOwner ? job.ownerEmail : undefined,
  };
}

function sanitizeUserForSession(
  user: UserProfile,
  isProUnlocked: boolean
): UserProfile {
  if (isProUnlocked && user.isPro) {
    return { ...user };
  }
  return {
    ...user,
    isPro: false,
    pinCode: undefined,
    referralCode: undefined,
  };
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  return token || null;
}

function getSessionFromRequest(
  req: Request
): { session: ServerSession; user?: UserProfile } | null {
  const rawToken = extractBearerToken(req);
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const nowMs = Date.now();
  const session = db.sessions.find(
    (s) => s.tokenHash === tokenHash && new Date(s.expiresAt).getTime() > nowMs
  );
  if (!session) return null;
  if (session.role === 'user' && session.userId) {
    const user = db.users.find((u) => u.id === session.userId);
    if (!user) return null;
    return { session, user };
  }
  return { session };
}

function createSessionRecord(
  role: 'user' | 'admin',
  userId?: string,
  isProUnlocked = false
): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  // Keep session store bounded
  const nowMs = Date.now();
  db.sessions = db.sessions
    .filter((s) => new Date(s.expiresAt).getTime() > nowMs)
    .slice(-500);

  db.sessions.push({
    tokenHash: hashToken(rawToken),
    role,
    userId,
    isProUnlocked,
    createdAt: nowIso,
    expiresAt,
  });

  return rawToken;
}

function sanitizeImagesArray(rawImages: unknown): string[] | undefined {
  if (!Array.isArray(rawImages)) return undefined;
  const valid = rawImages
    .filter(
      (item): item is string =>
        typeof item === 'string' &&
        item.length <= 1_500_000 &&
        IMAGE_DATA_URL_RE.test(item)
    )
    .slice(0, 3);
  return valid.length > 0 ? valid : undefined;
}

function validateAndCreateJob(
  body: Record<string, unknown>,
  owner: UserProfile,
  isProUnlocked: boolean
): { error?: string; job?: JobPost } {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description =
    typeof body.description === 'string' ? body.description.trim() : '';
  const city = typeof body.city === 'string' ? body.city.trim() : '';
  const municipality =
    typeof body.municipality === 'string' ? body.municipality.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const subcategory =
    typeof body.subcategory === 'string' ? body.subcategory.trim().slice(0, 120) : '';
  const contact = typeof body.contact === 'string' ? body.contact.trim() : '';
  const phoneRaw = typeof body.phone === 'string' ? body.phone.trim() : '';
  const boardTypeRaw =
    typeof body.boardType === 'string' ? body.boardType.trim() : 'potraznja';
  const packageTypeRaw =
    typeof body.packageType === 'string' ? body.packageType.trim() : undefined;

  if (!title || title.length > 160) {
    return { error: 'Naslov oglasa je obavezan (maksimalno 160 karaktera).' };
  }
  if (description.length < 10 || description.length > 4000) {
    return {
      error: 'Opis oglasa mora imati između 10 i 4000 karaktera.',
    };
  }
  if (!city || city.length > 100) {
    return { error: 'Grad ili mesto su obavezni.' };
  }
  if (!VALID_CATEGORY_IDS.has(category)) {
    return { error: 'Izabrana kategorija usluga nije validna.' };
  }
  if (!contact || contact.length > 160) {
    return { error: 'Kontakt podaci su obavezni.' };
  }
  const normalizedPhone = normalizePhoneToInternational(phoneRaw);
  if (!normalizedPhone) {
    return {
      error:
        'Unesite ispravan broj telefona za kontakt (npr. 064 123 4567 ili +381641234567).',
    };
  }
  if (!VALID_BOARD_TYPES.has(boardTypeRaw)) {
    return { error: 'Tip table oglasa nije validan.' };
  }

  let budgetRsd: number | null = null;
  if (body.budgetRsd !== undefined && body.budgetRsd !== null) {
    const parsed = Number(body.budgetRsd);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 100_000_000) {
      return { error: 'Okvirni budžet mora biti pozitivan iznos u dinarima.' };
    }
    budgetRsd = Math.round(parsed);
  }

  const images = sanitizeImagesArray(body.images);
  const nowIso = new Date().toISOString();
  const isVerifiedProFirm = Boolean(
    isProUnlocked && owner.isPro && owner.accountType === 'firma'
  );
  const validPackage =
    packageTypeRaw && VALID_PACKAGES.has(packageTypeRaw)
      ? (packageTypeRaw as PackageId)
      : undefined;

  const newJob: JobPost = {
    id: `job-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    title,
    description,
    city,
    municipality: municipality ? municipality.slice(0, 100) : undefined,
    category: category as CategoryId,
    subcategory: subcategory || undefined,
    contact,
    phone: normalizedPhone,
    budgetRsd,
    createdAt: nowIso,
    expiresAt: computeAdExpiresAt(nowIso),
    status: 'active',
    isDemo: false,
    boardType: boardTypeRaw as JobBoardType,
    isFeatured: Boolean(body.isFeatured),
    packageType: validPackage || (isVerifiedProFirm ? 'biznis' : undefined),
    verifiedFirm: Boolean(body.verifiedFirm) || isVerifiedProFirm || undefined,
    images,
    ownerId: owner.id,
    ownerName: owner.companyName || owner.name,
    ownerEmail: owner.email,
    offers: [],
  };

  return { job: newJob };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  // Disable caching on all API routes
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, proxy-revalidate'
    );
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, updatedAt: db.updatedAt });
  });

  // Live SSE feed so other devices get new ads immediately
  app.get('/api/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.flushHeaders?.();

    res.write(
      `event: connected\ndata: ${JSON.stringify({ updatedAt: db.updatedAt })}\n\n`
    );
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // Bootstrap public jobs + settings (sanitized)
  app.get('/api/bootstrap', (req: Request, res: Response) => {
    const authCtx = getSessionFromRequest(req);
    const viewerUserId = authCtx?.user?.id;
    res.json({
      jobs: db.jobs.map((j) => sanitizeJobForPublic(j, viewerUserId)),
      settings: db.settings,
      updatedAt: db.updatedAt,
    });
  });

  app.get('/api/jobs', (req: Request, res: Response) => {
    const authCtx = getSessionFromRequest(req);
    const viewerUserId = authCtx?.user?.id;
    res.json({
      jobs: db.jobs.map((j) => sanitizeJobForPublic(j, viewerUserId)),
      updatedAt: db.updatedAt,
    });
  });

  // Auth: Register or update profile
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const accountTypeRaw =
      typeof body.accountType === 'string' ? body.accountType.trim() : '';
    const companyName =
      typeof body.companyName === 'string' ? body.companyName.trim() : '';
    const pib = typeof body.pib === 'string' ? body.pib.trim() : '';
    const wantsNotifications = Boolean(body.wantsNotifications);
    const authMethodRaw =
      typeof body.authMethod === 'string' ? body.authMethod.trim() : 'standard';

    if (!name || name.length > 120) {
      res.status(400).json({ error: 'Unesite ispravno ime i prezime.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Unesite ispravnu e-mail adresu.' });
      return;
    }
    if (!phone || normalizePhoneDigits(phone).length < 6) {
      res.status(400).json({ error: 'Unesite ispravan broj telefona.' });
      return;
    }
    if (!city || city.length > 100) {
      res.status(400).json({ error: 'Unesite grad ili mesto.' });
      return;
    }
    if (!VALID_ACCOUNT_TYPES.has(accountTypeRaw)) {
      res.status(400).json({ error: 'Izabrani tip naloga nije validan.' });
      return;
    }
    if (accountTypeRaw === 'firma' && !companyName) {
      res.status(400).json({ error: 'Unesite naziv vaše firme ili agencije.' });
      return;
    }

    const authCtx = getSessionFromRequest(req);
    const normEmail = normalizeEmailValue(email);
    const normPhone = normalizePhoneDigits(phone);

    const existing = db.users.find(
      (u) =>
        (normEmail && normalizeEmailValue(u.email) === normEmail) ||
        (normPhone.length >= 6 && normalizePhoneDigits(u.phone) === normPhone) ||
        (authCtx?.user && u.id === authCtx.user.id)
    );

    const savedUser: UserProfile = {
      id:
        existing?.id ||
        `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      name,
      email,
      phone,
      city,
      accountType: accountTypeRaw as AccountType,
      companyName: accountTypeRaw === 'firma' ? companyName : undefined,
      pib: accountTypeRaw === 'firma' && pib ? pib : undefined,
      wantsNotifications,
      authMethod: VALID_AUTH_METHODS.has(authMethodRaw)
        ? (authMethodRaw as AuthMethod)
        : existing?.authMethod || 'standard',
      isPro: existing?.isPro || false,
      pinCode: existing?.pinCode,
      referralCode: existing?.referralCode,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };

    if (existing) {
      db.users = db.users.map((u) => (u.id === existing.id ? savedUser : u));
    } else {
      db.users = [savedUser, ...db.users];
    }

    const isProUnlocked = Boolean(
      authCtx?.session?.isProUnlocked && savedUser.isPro
    );
    const token = createSessionRecord('user', savedUser.id, isProUnlocked);
    await persistDatabase();

    res.status(201).json({
      user: sanitizeUserForSession(savedUser, isProUnlocked),
      token,
    });
  });

  // Auth: Login with email/phone (+ optional 6-digit PRO PIN)
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const identifier =
      typeof body.identifier === 'string' ? body.identifier.trim() : '';
    const pin = typeof body.pin === 'string' ? body.pin : '';

    if (!identifier) {
      res.status(400).json({
        error: 'Unesite vaš registrovani E-mail ili broj telefona.',
      });
      return;
    }

    const normIdEmail = normalizeEmailValue(identifier);
    const normIdPhone = normalizePhoneDigits(identifier);

    const matched = db.users.find((u) => {
      const emailMatch =
        normIdEmail.includes('@') &&
        u.email &&
        normalizeEmailValue(u.email) === normIdEmail;
      const phoneMatch =
        normIdPhone.length >= 6 &&
        u.phone &&
        normalizePhoneDigits(u.phone) === normIdPhone;
      return Boolean(emailMatch || phoneMatch);
    });

    if (!matched) {
      res.status(404).json({
        notFound: true,
        error:
          'Nalog sa ovim podacima nije pronađen — prebacite se na karticu Brza registracija.',
      });
      return;
    }

    const cleanPin = pin.replace(/\D/g, '').trim();
    if (pin.trim() === '') {
      const token = createSessionRecord('user', matched.id, false);
      await persistDatabase();
      res.json({
        user: sanitizeUserForSession(matched, false),
        token,
      });
      return;
    }

    if (cleanPin.length !== 6) {
      res.status(400).json({
        error:
          'Sigurnosni PIN kod mora imati tačno 6 cifara (ili ostavite polje prazno za standardnu prijavu).',
      });
      return;
    }

    if (
      !matched.isPro ||
      !matched.pinCode ||
      !safeTimingEqualStrings(matched.pinCode, cleanPin)
    ) {
      res.status(401).json({
        error:
          'Uneti PIN kod nije ispravan ili PRO paket još nije aktiviran za ovaj nalog. Ostavite PIN prazan za standardnu prijavu.',
      });
      return;
    }

    const token = createSessionRecord('user', matched.id, true);
    await persistDatabase();
    res.json({
      user: sanitizeUserForSession(matched, true),
      token,
    });
  });

  // Sync an existing local profile cleanly onto the server on first visit after upgrade
  app.post('/api/auth/sync-session', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const accountTypeRaw =
      typeof body.accountType === 'string'
        ? body.accountType.trim()
        : 'trazim-pomoc';

    if (!name || (!email && !phone)) {
      res.status(400).json({ error: 'Neispravni podaci profila.' });
      return;
    }

    const normEmail = normalizeEmailValue(email);
    const normPhone = normalizePhoneDigits(phone);
    let user = db.users.find(
      (u) =>
        (normEmail && normalizeEmailValue(u.email) === normEmail) ||
        (normPhone.length >= 6 && normalizePhoneDigits(u.phone) === normPhone)
    );

    if (!user) {
      user = {
        id:
          typeof body.id === 'string' && body.id.trim()
            ? body.id.trim().slice(0, 80)
            : `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        name,
        email,
        phone,
        city,
        accountType: VALID_ACCOUNT_TYPES.has(accountTypeRaw)
          ? (accountTypeRaw as AccountType)
          : 'trazim-pomoc',
        companyName:
          accountTypeRaw === 'firma' && typeof body.companyName === 'string'
            ? body.companyName.trim()
            : undefined,
        pib:
          accountTypeRaw === 'firma' && typeof body.pib === 'string'
            ? body.pib.trim()
            : undefined,
        wantsNotifications:
          typeof body.wantsNotifications === 'boolean'
            ? body.wantsNotifications
            : true,
        authMethod:
          typeof body.authMethod === 'string' &&
          VALID_AUTH_METHODS.has(body.authMethod)
            ? (body.authMethod as AuthMethod)
            : 'standard',
        isPro: false,
        createdAt: new Date().toISOString(),
      };
      db.users = [user, ...db.users];
    }

    const token = createSessionRecord('user', user.id, false);
    await persistDatabase();
    res.json({
      user: sanitizeUserForSession(user, false),
      token,
    });
  });

  app.post('/api/auth/logout', async (req: Request, res: Response) => {
    const rawToken = extractBearerToken(req);
    if (rawToken) {
      const tokenHash = hashToken(rawToken);
      db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
      await persistDatabase();
    }
    res.json({ ok: true });
  });

  // Google Sign-In check: log in immediately if email exists, else return verified name/email for 2-field step
  app.post('/api/auth/google', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Nedostaje Google autentifikacioni token.' });
      return;
    }

    let verified: { uid: string; email: string; name: string };
    try {
      verified = await verifyGoogleIdToken(idToken);
    } catch (err) {
      res.status(401).json({
        error:
          err instanceof Error
            ? err.message
            : 'Verifikacija Google naloga nije uspela. Pokušajte ponovo.',
      });
      return;
    }

    const normEmail = normalizeEmailValue(verified.email);
    const existing = db.users.find(
      (u) => u.email && normalizeEmailValue(u.email) === normEmail
    );

    if (existing) {
      const token = createSessionRecord('user', existing.id, false);
      await persistDatabase();
      res.json({
        exists: true,
        user: sanitizeUserForSession(existing, false),
        token,
      });
      return;
    }

    res.json({
      exists: false,
      googleProfile: {
        email: verified.email,
        name: verified.name,
      },
    });
  });

  // Complete Google Sign-Up with only remaining required fields (city + phone, optional company)
  app.post('/api/auth/google/complete', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const accountTypeRaw =
      typeof body.accountType === 'string'
        ? body.accountType.trim()
        : 'trazim-pomoc';
    const companyName =
      typeof body.companyName === 'string' ? body.companyName.trim() : '';
    const pib = typeof body.pib === 'string' ? body.pib.trim() : '';
    const wantsNotifications =
      typeof body.wantsNotifications === 'boolean'
        ? body.wantsNotifications
        : true;

    if (!idToken) {
      res.status(400).json({ error: 'Nedostaje Google autentifikacioni token.' });
      return;
    }

    let verified: { uid: string; email: string; name: string };
    try {
      verified = await verifyGoogleIdToken(idToken);
    } catch (err) {
      res.status(401).json({
        error:
          err instanceof Error
            ? err.message
            : 'Verifikacija Google naloga nije uspela. Pokušajte ponovo.',
      });
      return;
    }

    const normEmail = normalizeEmailValue(verified.email);
    const existingByEmail = db.users.find(
      (u) => u.email && normalizeEmailValue(u.email) === normEmail
    );
    if (existingByEmail) {
      const token = createSessionRecord('user', existingByEmail.id, false);
      await persistDatabase();
      res.json({
        user: sanitizeUserForSession(existingByEmail, false),
        token,
      });
      return;
    }

    if (!city || city.length > 100) {
      res.status(400).json({ error: 'Unesite grad ili mesto.' });
      return;
    }
    const normalizedPhone = normalizePhoneToInternational(phone);
    if (!normalizedPhone) {
      res.status(400).json({
        error: 'Unesite ispravan broj telefona (npr. 064 123 4567).',
      });
      return;
    }
    if (!VALID_ACCOUNT_TYPES.has(accountTypeRaw)) {
      res.status(400).json({ error: 'Izabrani tip naloga nije validan.' });
      return;
    }
    if (accountTypeRaw === 'firma' && !companyName) {
      res.status(400).json({ error: 'Unesite naziv vaše firme ili agencije.' });
      return;
    }

    const savedUser: UserProfile = {
      id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      name: verified.name,
      email: verified.email,
      phone: phone,
      city,
      accountType: accountTypeRaw as AccountType,
      companyName: accountTypeRaw === 'firma' ? companyName : undefined,
      pib: accountTypeRaw === 'firma' && pib ? pib : undefined,
      wantsNotifications,
      authMethod: 'google',
      isPro: false,
      createdAt: new Date().toISOString(),
    };

    db.users = [savedUser, ...db.users];
    const token = createSessionRecord('user', savedUser.id, false);
    await persistDatabase();

    res.status(201).json({
      user: sanitizeUserForSession(savedUser, false),
      token,
    });
  });

  // Publish new ad immediately with active status into central JSON store
  app.post('/api/jobs', async (req: Request, res: Response) => {
    const authCtx = getSessionFromRequest(req);
    if (!authCtx || authCtx.session.role !== 'user' || !authCtx.user) {
      res.status(401).json({
        error:
          'Objavljivanje oglasa je dozvoljeno isključivo registrovanim i prijavljenim korisnicima.',
      });
      return;
    }

    const result = validateAndCreateJob(
      req.body as Record<string, unknown>,
      authCtx.user,
      Boolean(authCtx.session.isProUnlocked)
    );
    if (result.error || !result.job) {
      res.status(400).json({ error: result.error || 'Neispravni podaci oglasa.' });
      return;
    }

    db.jobs = [result.job, ...db.jobs];
    await persistDatabase();
    broadcastJobsUpdated();

    res.status(201).json({
      job: sanitizeJobForPublic(result.job, authCtx.user.id),
      jobs: db.jobs.map((j) => sanitizeJobForPublic(j, authCtx.user!.id)),
      updatedAt: db.updatedAt,
    });
  });

  // Update existing ad (owner or admin)
  app.put('/api/jobs/:id', async (req: Request, res: Response) => {
    const jobId = req.params.id;
    const targetJob = db.jobs.find((j) => j.id === jobId);
    if (!targetJob) {
      res.status(404).json({ error: 'Oglas nije pronađen.' });
      return;
    }
    if (targetJob.isDemo) {
      res.status(403).json({ error: 'Demo oglas se ne može menjati.' });
      return;
    }

    const authCtx = getSessionFromRequest(req);
    const isAdmin = authCtx?.session.role === 'admin';
    const isOwner = Boolean(
      authCtx?.user &&
        (!targetJob.ownerId ||
          targetJob.ownerId === authCtx.user.id ||
          targetJob.authorUid === authCtx.user.id)
    );
    if (!isAdmin && !isOwner) {
      res.status(403).json({ error: 'Samo vlasnik oglasa može da izmeni oglas.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const title = typeof body.title === 'string' ? body.title.trim() : targetJob.title;
    const description = typeof body.description === 'string' ? body.description.trim() : targetJob.description;
    const city = typeof body.city === 'string' ? body.city.trim() : targetJob.city;
    const municipality = typeof body.municipality === 'string' ? body.municipality.trim() : targetJob.municipality;
    const category = body.category || targetJob.category;
    const subcategory = typeof body.subcategory === 'string' ? body.subcategory.trim() : targetJob.subcategory;
    const contact = typeof body.contact === 'string' ? body.contact.trim() : targetJob.contact;
    const phone = typeof body.phone === 'string' ? body.phone.trim() : targetJob.phone;
    const budgetRsd = body.budgetRsd !== undefined ? Number(body.budgetRsd) : targetJob.budgetRsd;
    const boardType = body.boardType || targetJob.boardType;
    const status = body.status || targetJob.status;
    const images = Array.isArray(body.images) ? body.images : targetJob.images;

    if (description.length < 10 || title.length < 2) {
      res.status(400).json({ error: 'Naslov (min 2) i opis (min 10 karaktera) su obavezni.' });
      return;
    }

    const updatedJob: JobPost = {
      ...targetJob,
      title: title.slice(0, 140),
      description: description.slice(0, 3000),
      city: city.slice(0, 100),
      municipality: municipality ? municipality.slice(0, 100) : undefined,
      category: category as JobPost['category'],
      subcategory: subcategory ? subcategory.slice(0, 120) : undefined,
      contact: contact.slice(0, 120),
      phone: phone ? normalizePhoneToInternational(phone) || phone : undefined,
      budgetRsd: Number.isFinite(budgetRsd) ? Math.min(100_000_000, Math.round(budgetRsd)) : null,
      boardType: boardType === 'ponuda' ? 'ponuda' : 'potraznja',
      status: status === 'active' || status === 'expired' || status === 'paused' ? status : 'active',
      images: Array.isArray(images) ? images.filter((img): img is string => typeof img === 'string').slice(0, 3) : undefined,
    };

    db.jobs = db.jobs.map((j) => (j.id === jobId ? updatedJob : j));
    await persistDatabase();
    broadcastJobsUpdated();

    const viewerUserId = authCtx?.user?.id;
    res.json({
      job: sanitizeJobForPublic(updatedJob, viewerUserId),
      jobs: db.jobs.map((j) => sanitizeJobForPublic(j, viewerUserId)),
      updatedAt: db.updatedAt,
    });
  });

  // Submit offer / inquiry to an active non-demo ad
  app.post('/api/jobs/:id/offers', async (req: Request, res: Response) => {
    const jobId = req.params.id;
    const targetJob = db.jobs.find((j) => j.id === jobId);
    if (!targetJob) {
      res.status(404).json({ error: 'Oglas nije pronađen.' });
      return;
    }
    if (targetJob.isDemo) {
      res
        .status(403)
        .json({ error: 'Prijave na demonstracioni primer oglasa su zaključane.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const bidderName =
      typeof body.bidderName === 'string' ? body.bidderName.trim() : '';
    const providerTypeRaw =
      typeof body.providerType === 'string'
        ? body.providerType.trim()
        : 'fizicko-lice';
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const priceRsd = Number(body.priceRsd);

    if (!bidderName || bidderName.length > 120) {
      res.status(400).json({ error: 'Unesite vaše ime i prezime.' });
      return;
    }
    if (!Number.isFinite(priceRsd) || priceRsd <= 0 || priceRsd > 100_000_000) {
      res.status(400).json({ error: 'Unesite ispravnu cenu u dinarima (RSD).' });
      return;
    }
    if (message.length < 5 || message.length > 2000) {
      res.status(400).json({ error: 'Poruka mora imati između 5 i 2000 karaktera.' });
      return;
    }
    if (!phone || phone.length > 50) {
      res.status(400).json({ error: 'Kontakt telefon je obavezan.' });
      return;
    }

    const providerType: ProviderType =
      providerTypeRaw === 'majstor' ? 'majstor' : 'fizicko-lice';

    const newOffer: Offer = {
      id: `off-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      jobId,
      bidderName,
      providerType,
      priceRsd: Math.round(priceRsd),
      message,
      phone,
      createdAt: new Date().toISOString(),
    };

    db.jobs = db.jobs.map((job) =>
      job.id === jobId ? { ...job, offers: [newOffer, ...job.offers] } : job
    );
    await persistDatabase();
    broadcastJobsUpdated();

    const authCtx = getSessionFromRequest(req);
    const viewerUserId = authCtx?.user?.id;
    const updatedJob = db.jobs.find((j) => j.id === jobId)!;
    res.status(201).json({
      offer: newOffer,
      job: sanitizeJobForPublic(updatedJob, viewerUserId),
      jobs: db.jobs.map((j) => sanitizeJobForPublic(j, viewerUserId)),
      updatedAt: db.updatedAt,
    });
  });

  // Accept an offer (owner or admin)
  app.post(
    '/api/jobs/:id/offers/:offerId/accept',
    async (req: Request, res: Response) => {
      const { id: jobId, offerId } = req.params;
      const targetJob = db.jobs.find((j) => j.id === jobId);
      if (!targetJob) {
        res.status(404).json({ error: 'Oglas nije pronađen.' });
        return;
      }
      if (targetJob.isDemo) {
        res.status(403).json({ error: 'Demo oglas je zaključan.' });
        return;
      }

      const authCtx = getSessionFromRequest(req);
      const isAdmin = authCtx?.session.role === 'admin';
      const isOwner = Boolean(
        authCtx?.user &&
          (!targetJob.ownerId || targetJob.ownerId === authCtx.user.id)
      );
      if (!isAdmin && targetJob.ownerId && !isOwner) {
        res.status(403).json({
          error: 'Samo vlasnik oglasa može da prihvati ponudu.',
        });
        return;
      }

      db.jobs = db.jobs.map((job) =>
        job.id === jobId
          ? {
              ...job,
              offers: job.offers.map((offer) => ({
                ...offer,
                accepted: offer.id === offerId,
              })),
            }
          : job
      );
      await persistDatabase();
      broadcastJobsUpdated();

      const viewerUserId = authCtx?.user?.id;
      res.json({
        jobs: db.jobs.map((j) => sanitizeJobForPublic(j, viewerUserId)),
        updatedAt: db.updatedAt,
      });
    }
  );

  // Renew ad for 30 days (owner, admin, or deep-link #obnovi/<jobId>)
  app.post('/api/jobs/:id/renew', async (req: Request, res: Response) => {
    const jobId = req.params.id;
    const targetJob = db.jobs.find((j) => j.id === jobId);
    if (!targetJob || targetJob.isDemo) {
      res.status(404).json({ error: 'Oglas za obnovu nije pronađen.' });
      return;
    }

    const nextExpiresAt = computeAdExpiresAt();
    const renewedIso = new Date().toISOString();

    db.jobs = db.jobs.map((j) =>
      j.id === jobId
        ? {
            ...j,
            status: 'active',
            expiresAt: nextExpiresAt,
            expiryReminderSentAt: undefined,
            renewedAt: renewedIso,
          }
        : j
    );

    await persistDatabase();
    broadcastJobsUpdated();

    const authCtx = getSessionFromRequest(req);
    const viewerUserId = authCtx?.user?.id;
    const updatedJob = db.jobs.find((j) => j.id === jobId)!;
    res.json({
      job: sanitizeJobForPublic(updatedJob, viewerUserId),
      jobs: db.jobs.map((j) => sanitizeJobForPublic(j, viewerUserId)),
      updatedAt: db.updatedAt,
    });
  });

  // Mark expiry reminder dispatched so duplicate reminders aren't sent across devices
  app.post(
    '/api/jobs/:id/reminder-sent',
    async (req: Request, res: Response) => {
      const jobId = req.params.id;
      const targetJob = db.jobs.find((j) => j.id === jobId);
      if (!targetJob || targetJob.isDemo) {
        res.status(404).json({ error: 'Oglas nije pronađen.' });
        return;
      }

      const remaining = getAdRemainingDays(targetJob);
      if (remaining === null || remaining > EXPIRY_REMINDER_DAYS) {
        const authCtx = getSessionFromRequest(req);
        if (authCtx?.session.role !== 'admin') {
          res.status(400).json({ error: 'Oglas još nije u periodu za podsetnik.' });
          return;
        }
      }

      const nowIso = new Date().toISOString();
      db.jobs = db.jobs.map((j) =>
        j.id === jobId && !j.expiryReminderSentAt
          ? { ...j, expiryReminderSentAt: nowIso }
          : j
      );
      await persistDatabase();

      res.json({ ok: true, updatedAt: db.updatedAt });
    }
  );

  // Submit promo package application (and optional immediate active job)
  app.post('/api/promo-applications', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const appInput = (body.application || {}) as Record<string, unknown>;
    const optionalJobInput = body.optionalJob as
      | Record<string, unknown>
      | undefined;

    const employerName =
      typeof appInput.employerName === 'string'
        ? appInput.employerName.trim()
        : '';
    const contact =
      typeof appInput.contact === 'string' ? appInput.contact.trim() : '';
    const city = typeof appInput.city === 'string' ? appInput.city.trim() : '';
    const packageIdRaw =
      typeof appInput.packageId === 'string' ? appInput.packageId.trim() : '';
    const packageName =
      typeof appInput.packageName === 'string'
        ? appInput.packageName.trim()
        : '';
    const note = typeof appInput.note === 'string' ? appInput.note.trim() : '';
    const referralCode =
      typeof appInput.referralCode === 'string'
        ? appInput.referralCode.trim().toUpperCase()
        : '';

    if (!employerName || !contact || !city || !VALID_PACKAGES.has(packageIdRaw)) {
      res
        .status(400)
        .json({ error: 'Unesite sva obavezna polja za promo prijavu.' });
      return;
    }

    const authCtx = getSessionFromRequest(req);
    let createdJob: JobPost | null = null;

    if (optionalJobInput) {
      if (!authCtx || authCtx.session.role !== 'user' || !authCtx.user) {
        res.status(401).json({
          error:
            'Prijava je neophodna za kreiranje i objavljivanje oglasa.',
        });
        return;
      }
      const jobResult = validateAndCreateJob(
        optionalJobInput,
        authCtx.user,
        Boolean(authCtx.session.isProUnlocked)
      );
      if (jobResult.error || !jobResult.job) {
        res.status(400).json({ error: jobResult.error });
        return;
      }
      createdJob = jobResult.job;
      db.jobs = [createdJob, ...db.jobs];
    }

    const newApp: PromoApplication = {
      id: `promo-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      employerName,
      contact,
      city,
      packageId: packageIdRaw as PackageId,
      packageName: packageName || packageIdRaw.toUpperCase(),
      note: note || undefined,
      referralCode: referralCode || undefined,
      referralApproved: false,
      createdAt: new Date().toISOString(),
    };

    db.promoApplications = [newApp, ...db.promoApplications];
    await persistDatabase();
    if (createdJob) {
      broadcastJobsUpdated();
    }

    const viewerUserId = authCtx?.user?.id;
    res.status(201).json({
      application: newApp,
      job: createdJob ? sanitizeJobForPublic(createdJob, viewerUserId) : null,
      jobs: db.jobs.map((j) => sanitizeJobForPublic(j, viewerUserId)),
      updatedAt: db.updatedAt,
    });
  });

  // Dual email confirmation endpoint (admin + user) for published ads
  app.post(
    '/api/notifications/ad-published',
    async (req: Request, res: Response) => {
      const authCtx = getSessionFromRequest(req);
      const body = req.body as Record<string, unknown>;
      const firebaseIdToken =
        typeof body.firebaseIdToken === 'string'
          ? body.firebaseIdToken.trim()
          : '';

      let verifiedEmail = authCtx?.user?.email || '';
      if (!authCtx?.user && firebaseIdToken) {
        try {
          const decoded = await verifyGoogleIdToken(firebaseIdToken);
          verifiedEmail = decoded.email;
        } catch {
          res.status(401).json({
            error: 'Autentifikacija za slanje email potvrde nije uspela.',
          });
          return;
        }
      } else if (!authCtx?.user && !firebaseIdToken) {
        res.status(401).json({
          error: 'Samo prijavljeni korisnici mogu pokrenuti slanje potvrde.',
        });
        return;
      }

      const ownerEmailRaw =
        typeof body.ownerEmail === 'string' ? body.ownerEmail.trim() : '';
      const ownerEmail = ownerEmailRaw || verifiedEmail;
      const ownerName =
        typeof body.ownerName === 'string'
          ? body.ownerName.trim().slice(0, 120)
          : 'Korisnik';
      const categoryName =
        typeof body.categoryName === 'string'
          ? body.categoryName.trim().slice(0, 120)
          : 'Ostalo';
      const adUrl =
        typeof body.adUrl === 'string' ? body.adUrl.trim().slice(0, 500) : '';
      const renewUrl =
        typeof body.renewUrl === 'string'
          ? body.renewUrl.trim().slice(0, 500)
          : '';
      const job = (body.job || {}) as Record<string, unknown>;
      const title =
        typeof job.title === 'string' ? job.title.trim().slice(0, 160) : '';
      const description =
        typeof job.description === 'string'
          ? job.description.trim().slice(0, 3000)
          : '';
      const city =
        typeof job.city === 'string' ? job.city.trim().slice(0, 100) : '';
      const municipality =
        typeof job.municipality === 'string'
          ? job.municipality.trim().slice(0, 100)
          : '';
      const phone =
        typeof job.phone === 'string' ? job.phone.trim().slice(0, 30) : '';
      const contact =
        typeof job.contact === 'string'
          ? job.contact.trim().slice(0, 120)
          : ownerName;
      const boardType = job.boardType === 'ponuda' ? 'ponuda' : 'potraznja';
      const subcategory =
        typeof job.subcategory === 'string'
          ? job.subcategory.trim().slice(0, 120)
          : '';
      const budgetRsd =
        typeof job.budgetRsd === 'number' && Number.isFinite(job.budgetRsd)
          ? Math.round(job.budgetRsd)
          : null;

      if (
        !ownerEmail ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail) ||
        !title ||
        !description ||
        !city
      ) {
        res.status(400).json({
          error: 'Nedostaju obavezni podaci za slanje email potvrde.',
        });
        return;
      }

      const resendApiKey = process.env.RESEND_API_KEY?.trim();
      const adminEmail = (
        process.env.ADMIN_EMAIL?.trim() || 'vignjevic333@gmail.com'
      ).toLowerCase();
      const fromAddress =
        process.env.RESEND_FROM_EMAIL?.trim() ||
        'Majstorteka <onboarding@resend.dev>';
      const includeAdmin = body.includeAdmin !== false;

      if (!resendApiKey) {
        res.json({
          ok: true,
          configured: false,
          userSent: false,
          adminSent: false,
        });
        return;
      }

      const boardLabel =
        boardType === 'ponuda'
          ? 'Ponuda majstora i firmi'
          : 'Potražnja (Tražim majstora)';
      const budgetText = budgetRsd ? `${budgetRsd} RSD` : 'Po dogovoru';
      const locationText = `${city}${municipality ? `, ${municipality}` : ''}`;

      const userText = [
        `Poštovani/a ${ownerName},`,
        '',
        'Vaš oglas na platformi Majstorteka je uspešno objavljen u Firestore bazi i odmah je vidljiv na sajtu.',
        '',
        `Naslov: ${title}`,
        `Sekcija: ${boardLabel}`,
        `Kategorija: ${categoryName}`,
        ...(subcategory ? [`Potkategorija: ${subcategory}`] : []),
        `Mesto: ${locationText}`,
        ...(phone ? [`Telefon za kontakt: ${phone}`] : []),
        `Budžet / cena: ${budgetText}`,
        `Opis: ${description}`,
        '',
        ...(adUrl ? [`Pregled oglasa: ${adUrl}`] : []),
        ...(renewUrl ? [`Brza obnova oglasa: ${renewUrl}`] : []),
      ].join('\n');

      const adminText = [
        'Novi oglas je upravo objavljen na sajtu Majstorteka.',
        '',
        `Naslov: ${title}`,
        `Sekcija: ${boardLabel}`,
        `Kategorija: ${categoryName}`,
        ...(subcategory ? [`Potkategorija: ${subcategory}`] : []),
        `Mesto: ${locationText}`,
        `Oglašivač: ${contact} (${ownerName})`,
        `Korisnik email: ${ownerEmail}`,
        ...(phone ? [`Telefon: ${phone}`] : []),
        `Budžet / cena: ${budgetText}`,
        `Opis: ${description}`,
        '',
        ...(adUrl ? [`Link oglasa: ${adUrl}`] : []),
      ].join('\n');

      const sendViaResend = async (
        to: string,
        subject: string,
        text: string,
        replyTo?: string
      ): Promise<boolean> => {
        try {
          const r = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromAddress,
              to: [to],
              subject,
              text,
              ...(replyTo ? { reply_to: replyTo } : {}),
            }),
          });
          return r.ok;
        } catch {
          return false;
        }
      };

      const shouldSendAdminSeparately =
        includeAdmin && ownerEmail.toLowerCase() !== adminEmail;

      const [userSettled, adminSettled] = await Promise.allSettled([
        sendViaResend(
          ownerEmail,
          `Potvrda objave oglasa na Majstorteci: ${title}`,
          userText
        ),
        shouldSendAdminSeparately
          ? sendViaResend(
              adminEmail,
              `[Majstorteka Admin] Novi oglas: ${title}`,
              adminText,
              ownerEmail
            )
          : Promise.resolve(false),
      ]);

      const userSent =
        userSettled.status === 'fulfilled' && Boolean(userSettled.value);
      const adminSent =
        ownerEmail.toLowerCase() === adminEmail
          ? userSent
          : adminSettled.status === 'fulfilled' && Boolean(adminSettled.value);

      res.json({
        ok: true,
        configured: true,
        userSent,
        adminSent,
      });
    }
  );

  // =========================================================================
  // Admin Auth & Management Endpoints
  // =========================================================================
  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const needsSetup = !envPasscode && !db.adminPasswordHash;
    res.json({ needsSetup });
  });

  app.post('/api/admin/setup', async (req: Request, res: Response) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode || db.adminPasswordHash) {
      res.status(409).json({
        error: 'Administratorska lozinka je već postavljena.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const password =
      typeof body.password === 'string' ? body.password.trim() : '';
    if (password.length < 6) {
      res.status(400).json({
        error: 'Lozinka mora imati najmanje 6 karaktera.',
      });
      return;
    }

    db.adminPasswordHash = hashPassword(password);
    const token = createSessionRecord('admin');
    await persistDatabase();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const password =
      typeof body.password === 'string' ? body.password.trim() : '';
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    if (!password) {
      res.status(400).json({ error: 'Unesite administratorsku lozinku.' });
      return;
    }

    let valid = false;
    if (envPasscode) {
      valid = safeTimingEqualStrings(password, envPasscode);
    } else if (db.adminPasswordHash) {
      valid = verifyPasswordHash(password, db.adminPasswordHash);
    } else {
      res.status(409).json({
        needsSetup: true,
        error: 'Administratorska lozinka još nije podešena. Kreirajte je prvo.',
      });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Pogrešna administratorska lozinka.' });
      return;
    }

    const token = createSessionRecord('admin');
    await persistDatabase();
    res.json({ token });
  });

  const requireAdmin = (
    req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    const authCtx = getSessionFromRequest(req);
    if (!authCtx || authCtx.session.role !== 'admin') {
      res.status(401).json({ error: 'Potreban je administratorski pristup.' });
      return;
    }
    next();
  };

  app.get('/api/admin/data', requireAdmin, (_req: Request, res: Response) => {
    res.json({
      jobs: db.jobs,
      promoApplications: db.promoApplications,
      referralCodes: db.referralCodes,
      registeredUsers: db.users,
      settings: db.settings,
      updatedAt: db.updatedAt,
    });
  });

  app.delete(
    '/api/admin/jobs/demo/all',
    requireAdmin,
    async (_req: Request, res: Response) => {
      db.jobs = db.jobs.filter((j) => !j.isDemo);
      await persistDatabase();
      broadcastJobsUpdated();
      res.json({ jobs: db.jobs, updatedAt: db.updatedAt });
    }
  );

  app.delete(
    '/api/admin/jobs/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      db.jobs = db.jobs.filter((j) => j.id !== req.params.id);
      await persistDatabase();
      broadcastJobsUpdated();
      res.json({ jobs: db.jobs, updatedAt: db.updatedAt });
    }
  );

  app.put(
    '/api/admin/jobs/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const jobId = req.params.id;
      const targetJob = db.jobs.find((j) => j.id === jobId);
      if (!targetJob) {
        res.status(404).json({ error: 'Oglas nije pronađen.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const title = typeof body.title === 'string' ? body.title.trim() : targetJob.title;
      const description = typeof body.description === 'string' ? body.description.trim() : targetJob.description;
      const city = typeof body.city === 'string' ? body.city.trim() : targetJob.city;
      const municipality = typeof body.municipality === 'string' ? body.municipality.trim() : targetJob.municipality;
      const category = body.category || targetJob.category;
      const subcategory = typeof body.subcategory === 'string' ? body.subcategory.trim() : targetJob.subcategory;
      const contact = typeof body.contact === 'string' ? body.contact.trim() : targetJob.contact;
      const phone = typeof body.phone === 'string' ? body.phone.trim() : targetJob.phone;
      const budgetRsd = body.budgetRsd !== undefined ? Number(body.budgetRsd) : targetJob.budgetRsd;
      const boardType = body.boardType || targetJob.boardType;
      const status = body.status || targetJob.status;
      const isFeatured = body.isFeatured !== undefined ? Boolean(body.isFeatured) : targetJob.isFeatured;
      const verifiedFirm = body.verifiedFirm !== undefined ? Boolean(body.verifiedFirm) : targetJob.verifiedFirm;

      const updatedJob: JobPost = {
        ...targetJob,
        title: title.slice(0, 140),
        description: description.slice(0, 3000),
        city: city.slice(0, 100),
        municipality: municipality ? municipality.slice(0, 100) : undefined,
        category: category as JobPost['category'],
        subcategory: subcategory ? subcategory.slice(0, 120) : undefined,
        contact: contact.slice(0, 120),
        phone: phone ? normalizePhoneToInternational(phone) || phone : undefined,
        budgetRsd: Number.isFinite(budgetRsd) ? Math.min(100_000_000, Math.round(budgetRsd)) : null,
        boardType: boardType === 'ponuda' ? 'ponuda' : 'potraznja',
        status: status === 'active' || status === 'expired' || status === 'paused' ? status : 'active',
        isFeatured,
        verifiedFirm,
      };

      db.jobs = db.jobs.map((j) => (j.id === jobId ? updatedJob : j));
      await persistDatabase();
      broadcastJobsUpdated();

      res.json({
        jobs: db.jobs,
        updatedAt: db.updatedAt,
      });
    }
  );

  app.patch(
    '/api/admin/jobs/:id/featured',
    requireAdmin,
    async (req: Request, res: Response) => {
      db.jobs = db.jobs.map((j) =>
        j.id === req.params.id ? { ...j, isFeatured: !j.isFeatured } : j
      );
      await persistDatabase();
      broadcastJobsUpdated();
      res.json({ jobs: db.jobs, updatedAt: db.updatedAt });
    }
  );

  app.delete(
    '/api/admin/jobs/:jobId/offers/:offerId',
    requireAdmin,
    async (req: Request, res: Response) => {
      const { jobId, offerId } = req.params;
      db.jobs = db.jobs.map((job) =>
        job.id === jobId
          ? { ...job, offers: job.offers.filter((o) => o.id !== offerId) }
          : job
      );
      await persistDatabase();
      broadcastJobsUpdated();
      res.json({ jobs: db.jobs, updatedAt: db.updatedAt });
    }
  );

  app.delete(
    '/api/admin/promo-applications/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      db.promoApplications = db.promoApplications.filter(
        (a) => a.id !== req.params.id
      );
      await persistDatabase();
      res.json({ promoApplications: db.promoApplications });
    }
  );

  app.post(
    '/api/admin/promo-applications/:id/approve',
    requireAdmin,
    async (req: Request, res: Response) => {
      db.promoApplications = db.promoApplications.map((a) =>
        a.id === req.params.id
          ? {
              ...a,
              referralApproved: true,
              referralApprovedAt: new Date().toISOString(),
            }
          : a
      );
      await persistDatabase();
      res.json({ promoApplications: db.promoApplications });
    }
  );

  app.post(
    '/api/admin/referral-codes',
    requireAdmin,
    async (req: Request, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const ownerName =
        typeof body.ownerName === 'string' ? body.ownerName.trim() : '';
      const ownerContact =
        typeof body.ownerContact === 'string' ? body.ownerContact.trim() : '';
      if (!ownerName) {
        res.status(400).json({ error: 'Ime vlasnika koda je obavezno.' });
        return;
      }

      const cleanedBase =
        ownerName
          .replace(/[čćČĆ]/g, 'c')
          .replace(/[šŠ]/g, 's')
          .replace(/[žŽ]/g, 'z')
          .replace(/[đĐ]/g, 'd')
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, ' ')
          .trim()
          .split(' ')[0] || 'KOLEGA';

      const existingCodes = new Set(db.referralCodes.map((r) => r.code));
      let candidate = `MAJSTORTEKA-${cleanedBase.slice(0, 10)}20`;
      let suffix = 2;
      while (existingCodes.has(candidate)) {
        candidate = `MAJSTORTEKA-${cleanedBase.slice(0, 8)}20-${suffix}`;
        suffix += 1;
      }

      const newCode: ReferralCode = {
        id: `ref-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        code: candidate,
        ownerName,
        ownerContact: ownerContact || undefined,
        createdAt: new Date().toISOString(),
      };
      db.referralCodes = [newCode, ...db.referralCodes];
      await persistDatabase();
      res.status(201).json({
        referralCode: newCode,
        referralCodes: db.referralCodes,
      });
    }
  );

  app.delete(
    '/api/admin/referral-codes/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      db.referralCodes = db.referralCodes.filter((c) => c.id !== req.params.id);
      await persistDatabase();
      res.json({ referralCodes: db.referralCodes });
    }
  );

  app.post(
    '/api/admin/users/:id/activate-pro',
    requireAdmin,
    async (req: Request, res: Response) => {
      const target = db.users.find((u) => u.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Korisnik nije pronađen.' });
        return;
      }

      const pinCode =
        target.pinCode ||
        String(crypto.randomInt(100000, 1000000));

      let assignedRefCode = target.referralCode;
      if (!assignedRefCode) {
        const ownerName = target.companyName || target.name;
        const cleanedBase =
          ownerName
            .replace(/[čćČĆ]/g, 'c')
            .replace(/[šŠ]/g, 's')
            .replace(/[žŽ]/g, 'z')
            .replace(/[đĐ]/g, 'd')
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, ' ')
            .trim()
            .split(' ')[0] || 'KOLEGA';
        const existingCodes = new Set(db.referralCodes.map((r) => r.code));
        let candidate = `MAJSTORTEKA-${cleanedBase.slice(0, 10)}20`;
        let suffix = 2;
        while (existingCodes.has(candidate)) {
          candidate = `MAJSTORTEKA-${cleanedBase.slice(0, 8)}20-${suffix}`;
          suffix += 1;
        }
        const refObj: ReferralCode = {
          id: `ref-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          code: candidate,
          ownerName,
          ownerContact: `${target.email} · ${target.phone}`,
          createdAt: new Date().toISOString(),
        };
        db.referralCodes = [refObj, ...db.referralCodes];
        assignedRefCode = refObj.code;
      }

      const updatedUser: UserProfile = {
        ...target,
        isPro: true,
        pinCode,
        referralCode: assignedRefCode,
      };
      db.users = db.users.map((u) => (u.id === target.id ? updatedUser : u));
      await persistDatabase();

      res.json({
        user: updatedUser,
        registeredUsers: db.users,
        referralCodes: db.referralCodes,
      });
    }
  );

  app.delete(
    '/api/admin/users/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      db.users = db.users.filter((u) => u.id !== req.params.id);
      db.sessions = db.sessions.filter((s) => s.userId !== req.params.id);
      await persistDatabase();
      res.json({ registeredUsers: db.users });
    }
  );

  app.put(
    '/api/admin/users/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const target = db.users.find((u) => u.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Korisnik nije pronađen.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : target.name;
      const email = typeof body.email === 'string' ? body.email.trim() : target.email;
      const phone = typeof body.phone === 'string' ? body.phone.trim() : target.phone;
      const city = typeof body.city === 'string' ? body.city.trim() : target.city;
      const accountTypeRaw = typeof body.accountType === 'string' ? body.accountType.trim() : target.accountType;
      const companyName = typeof body.companyName === 'string' ? body.companyName.trim() : target.companyName;
      const pib = typeof body.pib === 'string' ? body.pib.trim() : target.pib;
      const wantsNotifications = body.wantsNotifications !== undefined ? Boolean(body.wantsNotifications) : target.wantsNotifications;
      const isPro = body.isPro !== undefined ? Boolean(body.isPro) : target.isPro;
      const statusRaw = typeof body.status === 'string' ? body.status : target.status;
      const validStatuses = new Set(['active', 'posting_blocked', 'temp_blocked', 'permanently_blocked']);
      const status = validStatuses.has(statusRaw || '') ? (statusRaw as UserRestrictionStatus) : target.status;
      const blockedUntil = typeof body.blockedUntil === 'string' ? body.blockedUntil : target.blockedUntil;
      const restrictionReason = typeof body.restrictionReason === 'string' ? body.restrictionReason.slice(0, 1000) : target.restrictionReason;
      const restrictedAt = typeof body.restrictedAt === 'string' ? body.restrictedAt : target.restrictedAt;

      const updatedUser: UserProfile = {
        ...target,
        name: name.slice(0, 120),
        email: email.slice(0, 160),
        phone: phone.slice(0, 30),
        city: city.slice(0, 100),
        accountType: VALID_ACCOUNT_TYPES.has(accountTypeRaw) ? (accountTypeRaw as AccountType) : target.accountType,
        companyName: companyName ? companyName.slice(0, 140) : undefined,
        pib: pib ? pib.slice(0, 20) : undefined,
        wantsNotifications,
        isPro,
        status,
        blockedUntil,
        restrictionReason,
        restrictedAt,
      };

      db.users = db.users.map((u) => (u.id === target.id ? updatedUser : u));
      await persistDatabase();

      res.json({
        user: updatedUser,
        registeredUsers: db.users,
      });
    }
  );

  app.put(
    '/api/admin/settings',
    requireAdmin,
    async (req: Request, res: Response) => {
      const body = req.body as Record<string, unknown>;
      const heroTitle =
        typeof body.heroTitle === 'string' ? body.heroTitle.trim() : '';
      const heroSubtitle =
        typeof body.heroSubtitle === 'string' ? body.heroSubtitle.trim() : '';
      if (!heroTitle || !heroSubtitle) {
        res.status(400).json({ error: 'Naslov i podnaslov su obavezni.' });
        return;
      }
      db.settings = { heroTitle, heroSubtitle };
      await persistDatabase();
      broadcastJobsUpdated();
      res.json({ settings: db.settings });
    }
  );

  // Vite dev middleware OR static production build
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const setNoCacheHeaders = (res: Response) => {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, proxy-revalidate'
      );
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    };
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            setNoCacheHeaders(res);
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      setNoCacheHeaders(res);
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Majstorteka server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Majstorteka server:', err);
  process.exit(1);
});
