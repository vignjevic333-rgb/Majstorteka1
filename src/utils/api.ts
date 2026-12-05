import type {
  AccountType,
  AuthMethod,
  JobPost,
  Offer,
  PromoApplication,
  ProviderType,
  ReferralCode,
  SiteSettings,
  UserProfile,
} from '../types/poslomat';

export class ApiError extends Error {
  status: number;
  notFound?: boolean;
  needsSetup?: boolean;

  constructor(
    message: string,
    status: number,
    extra?: { notFound?: boolean; needsSetup?: boolean }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.notFound = extra?.notFound;
    this.needsSetup = extra?.needsSetup;
  }
}

let userAuthToken: string | null = null;
let adminAuthToken: string | null = null;

export function setUserAuthToken(token: string | null): void {
  userAuthToken = token;
}

export function getUserAuthToken(): string | null {
  return userAuthToken;
}

export function setAdminAuthToken(token: string | null): void {
  adminAuthToken = token;
}

export function getAdminAuthToken(): string | null {
  return adminAuthToken;
}

async function apiRequest<T>(
  url: string,
  options: RequestInit & { tokenMode?: 'user' | 'admin' | 'none' } = {}
): Promise<T> {
  const { tokenMode = 'user', headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }

  const token =
    tokenMode === 'admin'
      ? adminAuthToken
      : tokenMode === 'user'
        ? userAuthToken
        : null;
  if (token) {
    reqHeaders.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...rest,
    cache: 'no-store',
    headers: reqHeaders,
  });

  const rawText = await response.text().catch(() => '');
  let data: Record<string, unknown> = {};
  let parsedOk = false;
  if (rawText) {
    try {
      const parsed: unknown = JSON.parse(rawText);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        data = parsed as Record<string, unknown>;
        parsedOk = true;
      }
    } catch {
      parsedOk = false;
    }
  }

  if (!response.ok) {
    const errMsg =
      typeof data.error === 'string'
        ? data.error
        : 'Došlo je do greške u komunikaciji sa serverom.';
    throw new ApiError(errMsg, response.status, {
      notFound: Boolean(data.notFound),
      needsSetup: Boolean(data.needsSetup),
    });
  }

  if (!parsedOk) {
    throw new ApiError(
      'Server je vratio neispravan odgovor.',
      response.status || 502
    );
  }

  return data as T;
}

export async function fetchBootstrap(): Promise<{
  jobs: JobPost[];
  settings: SiteSettings;
  updatedAt: string;
}> {
  const data = await apiRequest<{
    jobs?: JobPost[];
    settings?: SiteSettings;
    updatedAt?: string;
  }>('/api/bootstrap', { method: 'GET' });
  if (!Array.isArray(data.jobs)) {
    throw new ApiError('Neispravan format liste oglasa sa servera.', 502);
  }
  return {
    jobs: data.jobs,
    settings: data.settings as SiteSettings,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
  };
}

export async function fetchServerJobs(): Promise<{
  jobs: JobPost[];
  updatedAt: string;
}> {
  const data = await apiRequest<{
    jobs?: JobPost[];
    updatedAt?: string;
  }>('/api/jobs', { method: 'GET' });
  if (!Array.isArray(data.jobs)) {
    throw new ApiError('Neispravan format liste oglasa sa servera.', 502);
  }
  return {
    jobs: data.jobs,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
  };
}

export async function registerUserOnServer(payload: {
  name: string;
  email: string;
  phone: string;
  city: string;
  accountType: AccountType;
  companyName?: string;
  pib?: string;
  wantsNotifications: boolean;
  authMethod?: AuthMethod;
}): Promise<{ user: UserProfile; token: string }> {
  const res = await apiRequest<{ user: UserProfile; token: string }>(
    '/api/auth/register',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  setUserAuthToken(res.token);
  return res;
}

export async function loginUserOnServer(
  identifier: string,
  pin: string
): Promise<{ user: UserProfile; token: string }> {
  const res = await apiRequest<{ user: UserProfile; token: string }>(
    '/api/auth/login',
    {
      method: 'POST',
      tokenMode: 'none',
      body: JSON.stringify({ identifier, pin }),
    }
  );
  setUserAuthToken(res.token);
  return res;
}

export async function syncSessionOnServer(
  profile: UserProfile
): Promise<{ user: UserProfile; token: string }> {
  const res = await apiRequest<{ user: UserProfile; token: string }>(
    '/api/auth/sync-session',
    {
      method: 'POST',
      tokenMode: 'none',
      body: JSON.stringify({
        id: profile.id,
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        city: profile.city,
        accountType: profile.accountType,
        companyName: profile.companyName,
        pib: profile.pib,
        wantsNotifications: profile.wantsNotifications,
        authMethod: profile.authMethod,
      }),
    }
  );
  setUserAuthToken(res.token);
  return res;
}

export async function logoutUserOnServer(): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
  } catch {
    // Ignore logout errors
  } finally {
    setUserAuthToken(null);
  }
}

export async function authenticateWithGoogleOnServer(idToken: string): Promise<
  | { exists: true; user: UserProfile; token: string }
  | { exists: false; googleProfile: { email: string; name: string } }
> {
  const res = await apiRequest<
    | { exists: true; user: UserProfile; token: string }
    | { exists: false; googleProfile: { email: string; name: string } }
  >('/api/auth/google', {
    method: 'POST',
    tokenMode: 'none',
    body: JSON.stringify({ idToken }),
  });

  if (res.exists) {
    setUserAuthToken(res.token);
  }
  return res;
}

export async function completeGoogleRegistrationOnServer(payload: {
  idToken: string;
  city: string;
  phone: string;
  accountType: AccountType;
  companyName?: string;
  pib?: string;
  wantsNotifications: boolean;
}): Promise<{ user: UserProfile; token: string }> {
  const res = await apiRequest<{ user: UserProfile; token: string }>(
    '/api/auth/google/complete',
    {
      method: 'POST',
      tokenMode: 'none',
      body: JSON.stringify(payload),
    }
  );
  setUserAuthToken(res.token);
  return res;
}

export async function createJobOnServer(
  jobData: Omit<JobPost, 'id' | 'createdAt' | 'offers'>
): Promise<{ job: JobPost; jobs: JobPost[]; updatedAt: string }> {
  return apiRequest('/api/jobs', {
    method: 'POST',
    body: JSON.stringify(jobData),
  });
}

export async function submitOfferOnServer(
  jobId: string,
  offerData: {
    bidderName: string;
    providerType: ProviderType;
    priceRsd: number;
    message: string;
    phone: string;
  }
): Promise<{ offer: Offer; job: JobPost; jobs: JobPost[]; updatedAt: string }> {
  return apiRequest(`/api/jobs/${encodeURIComponent(jobId)}/offers`, {
    method: 'POST',
    body: JSON.stringify(offerData),
  });
}

export async function acceptOfferOnServer(
  jobId: string,
  offerId: string
): Promise<{ jobs: JobPost[]; updatedAt: string }> {
  return apiRequest(
    `/api/jobs/${encodeURIComponent(jobId)}/offers/${encodeURIComponent(
      offerId
    )}/accept`,
    {
      method: 'POST',
    }
  );
}

export async function renewJobOnServer(
  jobId: string
): Promise<{ job: JobPost; jobs: JobPost[]; updatedAt: string }> {
  return apiRequest(`/api/jobs/${encodeURIComponent(jobId)}/renew`, {
    method: 'POST',
  });
}

export async function markExpiryReminderSentOnServer(
  jobId: string
): Promise<void> {
  await apiRequest(`/api/jobs/${encodeURIComponent(jobId)}/reminder-sent`, {
    method: 'POST',
  });
}

export async function submitPromoApplicationOnServer(
  application: Omit<PromoApplication, 'id' | 'createdAt'>,
  optionalJob?: Omit<JobPost, 'id' | 'createdAt' | 'offers'>
): Promise<{
  application: PromoApplication;
  job: JobPost | null;
  jobs: JobPost[];
  updatedAt: string;
}> {
  return apiRequest('/api/promo-applications', {
    method: 'POST',
    body: JSON.stringify({ application, optionalJob }),
  });
}

// Admin API helpers
export async function fetchAdminStatus(): Promise<{ needsSetup: boolean }> {
  return apiRequest('/api/admin/status', {
    method: 'GET',
    tokenMode: 'none',
  });
}

export async function setupAdminPasswordOnServer(
  password: string
): Promise<{ token: string }> {
  const res = await apiRequest<{ token: string }>('/api/admin/setup', {
    method: 'POST',
    tokenMode: 'none',
    body: JSON.stringify({ password }),
  });
  setAdminAuthToken(res.token);
  return res;
}

export async function loginAdminOnServer(
  password: string
): Promise<{ token: string }> {
  const res = await apiRequest<{ token: string }>('/api/admin/login', {
    method: 'POST',
    tokenMode: 'none',
    body: JSON.stringify({ password }),
  });
  setAdminAuthToken(res.token);
  return res;
}

export async function fetchAdminDashboardData(): Promise<{
  jobs: JobPost[];
  promoApplications: PromoApplication[];
  referralCodes: ReferralCode[];
  registeredUsers: UserProfile[];
  settings: SiteSettings;
}> {
  return apiRequest('/api/admin/data', {
    method: 'GET',
    tokenMode: 'admin',
  });
}

export async function deleteJobAsAdmin(
  jobId: string
): Promise<{ jobs: JobPost[] }> {
  return apiRequest(`/api/admin/jobs/${encodeURIComponent(jobId)}`, {
    method: 'DELETE',
    tokenMode: 'admin',
  });
}

export async function clearDemoJobsAsAdmin(): Promise<{ jobs: JobPost[] }> {
  return apiRequest('/api/admin/jobs/demo/all', {
    method: 'DELETE',
    tokenMode: 'admin',
  });
}

export async function toggleFeaturedJobAsAdmin(
  jobId: string
): Promise<{ jobs: JobPost[] }> {
  return apiRequest(`/api/admin/jobs/${encodeURIComponent(jobId)}/featured`, {
    method: 'PATCH',
    tokenMode: 'admin',
  });
}

export async function deleteOfferAsAdmin(
  jobId: string,
  offerId: string
): Promise<{ jobs: JobPost[] }> {
  return apiRequest(
    `/api/admin/jobs/${encodeURIComponent(jobId)}/offers/${encodeURIComponent(
      offerId
    )}`,
    {
      method: 'DELETE',
      tokenMode: 'admin',
    }
  );
}

export async function deletePromoApplicationAsAdmin(
  appId: string
): Promise<{ promoApplications: PromoApplication[] }> {
  return apiRequest(
    `/api/admin/promo-applications/${encodeURIComponent(appId)}`,
    {
      method: 'DELETE',
      tokenMode: 'admin',
    }
  );
}

export async function approveReferralDiscountAsAdmin(
  appId: string
): Promise<{ promoApplications: PromoApplication[] }> {
  return apiRequest(
    `/api/admin/promo-applications/${encodeURIComponent(appId)}/approve`,
    {
      method: 'POST',
      tokenMode: 'admin',
    }
  );
}

export async function generateReferralCodeAsAdmin(
  ownerName: string,
  ownerContact?: string
): Promise<{ referralCode: ReferralCode; referralCodes: ReferralCode[] }> {
  return apiRequest('/api/admin/referral-codes', {
    method: 'POST',
    tokenMode: 'admin',
    body: JSON.stringify({ ownerName, ownerContact }),
  });
}

export async function deleteReferralCodeAsAdmin(
  codeId: string
): Promise<{ referralCodes: ReferralCode[] }> {
  return apiRequest(`/api/admin/referral-codes/${encodeURIComponent(codeId)}`, {
    method: 'DELETE',
    tokenMode: 'admin',
  });
}

export async function activateProUserAsAdmin(userId: string): Promise<{
  user: UserProfile;
  registeredUsers: UserProfile[];
  referralCodes: ReferralCode[];
}> {
  return apiRequest(
    `/api/admin/users/${encodeURIComponent(userId)}/activate-pro`,
    {
      method: 'POST',
      tokenMode: 'admin',
    }
  );
}

export async function deleteUserAsAdmin(
  userId: string
): Promise<{ registeredUsers: UserProfile[] }> {
  return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'DELETE',
    tokenMode: 'admin',
  });
}

export async function saveSettingsAsAdmin(
  settings: SiteSettings
): Promise<{ settings: SiteSettings }> {
  return apiRequest('/api/admin/settings', {
    method: 'PUT',
    tokenMode: 'admin',
    body: JSON.stringify(settings),
  });
}

export async function updateJobOnServer(
  jobId: string,
  jobData: Partial<JobPost>
): Promise<{ job: JobPost; jobs: JobPost[]; updatedAt: string }> {
  return apiRequest(`/api/jobs/${encodeURIComponent(jobId)}`, {
    method: 'PUT',
    body: JSON.stringify(jobData),
  });
}

export async function updateJobAsAdmin(
  jobId: string,
  jobData: Partial<JobPost>
): Promise<{ jobs: JobPost[]; updatedAt: string }> {
  return apiRequest(`/api/admin/jobs/${encodeURIComponent(jobId)}`, {
    method: 'PUT',
    tokenMode: 'admin',
    body: JSON.stringify(jobData),
  });
}

export async function updateUserAsAdmin(
  userId: string,
  userData: Partial<UserProfile>
): Promise<{ user: UserProfile; registeredUsers: UserProfile[] }> {
  return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}`, {
    method: 'PUT',
    tokenMode: 'admin',
    body: JSON.stringify(userData),
  });
}

