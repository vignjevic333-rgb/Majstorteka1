export type CityName = string;

export type CategoryId =
  | 'celicne-konstrukcije'
  | 'limari-krovopokrivaci'
  | 'beton-zidari'
  | 'fasaderi-izolacija'
  | 'moleri-gipsari'
  | 'keramicari-podopolagaci'
  | 'vodoinstalateri-grejanje'
  | 'elektricari-klime'
  | 'stolari-namestaj'
  | 'uredjenje-doma'
  | 'sitne-popravke'
  | 'slep-prevoz'
  | 'selidbe-fizicki-poslovi'
  | 'dvoriste-imanje'
  | 'ciscenje-pranje'
  | 'kucni-ljubimci'
  | 'nabavka-pomoc-ostalo'
  | 'ostali-poslovi';

export type ProviderType = 'majstor' | 'fizicko-lice';

export type PackageId = 'start' | 'istaknuti' | 'biznis';

export interface Offer {
  id: string;
  jobId: string;
  authorUid?: string;
  bidderName: string;
  providerType: ProviderType;
  priceRsd: number;
  message: string;
  phone: string;
  createdAt: string;
  accepted?: boolean;
}

export type JobBoardType = 'potraznja' | 'ponuda';

export type AdStatus = 'active' | 'expired' | 'paused';

export interface JobPost {
  id: string;
  authorUid?: string;
  title: string;
  description: string;
  city: CityName;
  municipality?: string;
  category: CategoryId;
  subcategory?: string;
  contact: string;
  phone?: string;
  budgetRsd?: number | null;
  createdAt: string;
  offers: Offer[];
  offersCount?: number;
  lastOfferId?: string;
  status?: AdStatus;
  isFeatured?: boolean;
  packageType?: PackageId;
  isDemo?: boolean;
  boardType?: JobBoardType;
  verifiedFirm?: boolean;
  images?: string[];
  ownerId?: string;
  ownerName?: string;
  ownerEmail?: string;
  expiresAt?: string;
  expiryReminderSentAt?: string;
  renewedAt?: string;
}

export interface EmployerPackage {
  id: PackageId;
  name: string;
  promoPriceLabel: string;
  regularPriceLabel: string;
  features: string[];
  ctaLabel: string;
  highlighted?: boolean;
}

export interface PromoApplication {
  id: string;
  employerName: string;
  contact: string;
  city: CityName;
  packageId: PackageId;
  packageName: string;
  note?: string;
  referralCode?: string;
  referralApproved?: boolean;
  referralApprovedAt?: string;
  createdAt: string;
}

export interface ReferralCode {
  id: string;
  code: string;
  ownerName: string;
  ownerContact?: string;
  createdAt: string;
}

export interface SiteSettings {
  heroTitle: string;
  heroSubtitle: string;
}

export type AccountType = 'trazim-pomoc' | 'samostalni-majstor' | 'firma';

export type AuthMethod = 'google' | 'apple' | 'telefon' | 'standard';

export type UserRestrictionStatus =
  | 'active'
  | 'posting_blocked'
  | 'temp_blocked'
  | 'permanently_blocked';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: CityName;
  accountType: AccountType;
  companyName?: string;
  pib?: string;
  wantsNotifications: boolean;
  authMethod?: AuthMethod;
  role?: 'user' | 'admin';
  isPro?: boolean;
  pinCode?: string;
  referralCode?: string;
  status?: UserRestrictionStatus;
  blockedUntil?: string;
  restrictionReason?: string;
  restrictedAt?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  adminEmail: string;
  adminUid: string;
  action: string;
  targetType: 'job' | 'user' | 'system';
  targetId: string;
  targetTitle: string;
  reason?: string;
  createdAt: string;
}

export interface CategoryInfo {
  id: CategoryId;
  name: string;
  description: string;
  subcategories: string[];
}

export interface QuickTagItem {
  label: string;
  category: CategoryId;
  subcategory: string;
  templateTitle: string;
  templateDescription: string;
}

export function formatRsd(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formatted} RSD`;
}

export function formatRelativeSerbianTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return 'Upravo sada';
  }
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Upravo sada';
  if (diffMin < 60) return `Pre ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    if (diffHours === 1) return 'Pre 1 sat';
    if (diffHours >= 2 && diffHours <= 4) return `Pre ${diffHours} sata`;
    return `Pre ${diffHours} sati`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Juče';
  return `Pre ${diffDays} dana`;
}

export function normalizeSerbianSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[čć]/g, 'c')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z')
    .replace(/đ/g, 'dj')
    .trim();
}

export function matchesCityQuery(
  jobCity: string,
  jobMunicipality: string | undefined,
  query: string
): boolean {
  const q = normalizeSerbianSearch(query);
  if (!q) return true;
  const combined = normalizeSerbianSearch(
    `${jobCity} ${jobMunicipality || ''}`
  );
  return combined.includes(q);
}

export const AD_VALIDITY_DAYS = 30;
export const EXPIRY_REMINDER_DAYS = 3;

export function computeAdExpiresAt(fromIso?: string): string {
  const baseMs = fromIso ? new Date(fromIso).getTime() : Date.now();
  const safeBase = Number.isNaN(baseMs) ? Date.now() : baseMs;
  return new Date(safeBase + AD_VALIDITY_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export function getAdRemainingDays(job: JobPost): number | null {
  if (job.isDemo) return null;
  const expiresIso = job.expiresAt || computeAdExpiresAt(job.createdAt);
  const expiresMs = new Date(expiresIso).getTime();
  if (Number.isNaN(expiresMs)) return null;
  return Math.ceil((expiresMs - Date.now()) / (24 * 60 * 60 * 1000));
}

export const WHATSAPP_DEFAULT_MESSAGE =
  'Zdravo, javljam se povodom vašeg oglasa na Majstorteci...';

export function normalizePhoneToInternational(rawPhone: string): string | null {
  if (typeof rawPhone !== 'string') return null;
  const trimmed = rawPhone.trim();
  if (!trimmed) return null;

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;

  let normalizedDigits = '';
  if (trimmed.startsWith('+')) {
    normalizedDigits = digits.startsWith('3810')
      ? `381${digits.slice(4)}`
      : digits;
  } else if (digits.startsWith('00')) {
    const rest = digits.slice(2);
    normalizedDigits = rest.startsWith('3810') ? `381${rest.slice(4)}` : rest;
  } else if (digits.startsWith('381') && digits.length >= 10) {
    normalizedDigits = digits.startsWith('3810')
      ? `381${digits.slice(4)}`
      : digits;
  } else if (digits.startsWith('0')) {
    const withoutZero = digits.replace(/^0+/, '');
    if (withoutZero.length < 6 || withoutZero.length > 12) return null;
    normalizedDigits = `381${withoutZero}`;
  } else {
    normalizedDigits = `381${digits}`;
  }

  if (normalizedDigits.length < 8 || normalizedDigits.length > 15) {
    return null;
  }
  return `+${normalizedDigits}`;
}

export function formatPhoneForDisplay(rawOrInternational: string): string {
  const e164 = normalizePhoneToInternational(rawOrInternational);
  if (!e164) return rawOrInternational.trim();

  if (e164.startsWith('+381') && e164.length >= 11) {
    const local = e164.slice(4);
    const prefix = local.slice(0, 2);
    const mid = local.slice(2, 5);
    const tail = local.slice(5);
    return `+381 ${prefix} ${mid} ${tail}`.trim();
  }

  return e164;
}

export interface DirectContactLinks {
  e164: string;
  display: string;
  telHref: string;
  viberHref: string;
  whatsappHref: string;
}

export function buildDirectContactLinks(
  rawPhone: string | undefined | null
): DirectContactLinks | null {
  if (!rawPhone) return null;
  const e164 = normalizePhoneToInternational(rawPhone);
  if (!e164 || !/^\+\d{8,15}$/.test(e164)) return null;

  const waDigits = e164.slice(1);
  return {
    e164,
    display: formatPhoneForDisplay(e164),
    telHref: `tel:${e164}`,
    viberHref: `viber://chat?number=${encodeURIComponent(e164)}`,
    whatsappHref: `https://wa.me/${waDigits}?text=${encodeURIComponent(
      WHATSAPP_DEFAULT_MESSAGE
    )}`,
  };
}

export function resolveJobPhone(
  job: Pick<JobPost, 'phone' | 'contact' | 'isDemo'>
): string | null {
  if (job.isDemo) return null;
  if (job.phone) {
    const normalized = normalizePhoneToInternational(job.phone);
    if (normalized) return normalized;
  }
  if (job.contact) {
    const match = job.contact.match(/(?:\+|00|0)\s*[\d\s/\-()]{6,18}\d/);
    if (match?.[0]) {
      return normalizePhoneToInternational(match[0]);
    }
  }
  return null;
}
