import { firebaseAuth } from '../firebase';
import { formatRsd, JobPost, Offer } from '../types/poslomat';
import { getUserAuthToken } from './api';

const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const WEB3FORMS_ACCESS_KEY = '651e2346-72aa-45cc-aacb-3d4e247c81b5';
const ADMIN_NOTIFICATION_EMAIL = 'vignjevic333@gmail.com';
const DEFAULT_SUBJECT = 'Nova poruka sa sajta Majstorteka';

export const SUCCESS_FORM_MESSAGE =
  'Hvala! Vaša poruka je uspešno poslata timu Majstorteke.';

export interface Web3FormsResult {
  success: boolean;
  message?: string;
}

export interface AdEmailDispatchResult extends Web3FormsResult {
  adminDispatched: boolean;
  userDispatched: boolean;
  web3Triggered: boolean;
}

export function buildAdUrl(job: Pick<JobPost, 'boardType' | 'category'>): string {
  if (typeof window === 'undefined') return 'https://majstorteka.rs';
  const base = `${window.location.origin}${window.location.pathname}`;
  const boardHash =
    job.boardType === 'ponuda' ? 'ponuda-majstora' : 'potraznja';
  return `${base}#${boardHash}/${job.category}`;
}

export function buildAdRenewUrl(jobId: string): string {
  if (typeof window === 'undefined') return `https://majstorteka.rs/#obnovi/${jobId}`;
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#obnovi/${jobId}`;
}

export async function submitToWeb3Forms(
  payload: Record<string, string | number | boolean | undefined>
): Promise<Web3FormsResult> {
  try {
    const cleanPayload: Record<string, string | number | boolean> = {};

    for (const [key, value] of Object.entries(payload)) {
      if (value !== undefined && value !== '') {
        cleanPayload[key] = value;
      }
    }

    cleanPayload.access_key = WEB3FORMS_ACCESS_KEY;
    if (typeof cleanPayload.subject !== 'string' || !cleanPayload.subject.trim()) {
      cleanPayload.subject = DEFAULT_SUBJECT;
    }

    const response = await fetch(WEB3FORMS_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(cleanPayload),
    });

    const data = (await response.json()) as {
      success?: boolean;
      message?: string;
    };

    if (response.ok && data.success) {
      return { success: true, message: data.message };
    }

    return {
      success: false,
      message: data.message || 'Slanje nije uspelo. Pokušajte ponovo.',
    };
  } catch {
    return {
      success: false,
      message: 'Greška u vezi sa serverom. Pokušajte ponovo.',
    };
  }
}

async function sendDualEmailViaServer(params: {
  job: JobPost;
  ownerEmail: string;
  ownerName: string;
  categoryName: string;
  adUrl: string;
  renewUrl: string;
  includeAdmin: boolean;
}): Promise<{ configured: boolean; userSent: boolean; adminSent: boolean }> {
  try {
    const fbUser = firebaseAuth.currentUser;
    const firebaseIdToken = fbUser ? await fbUser.getIdToken().catch(() => '') : '';
    const sessionToken = getUserAuthToken();
    if (!firebaseIdToken && !sessionToken) {
      return { configured: false, userSent: false, adminSent: false };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }

    const response = await fetch('/api/notifications/ad-published', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        firebaseIdToken,
        ownerEmail: params.ownerEmail,
        ownerName: params.ownerName,
        categoryName: params.categoryName,
        adUrl: params.adUrl,
        renewUrl: params.renewUrl,
        includeAdmin: params.includeAdmin,
        job: {
          title: params.job.title,
          description: params.job.description,
          city: params.job.city,
          municipality: params.job.municipality,
          phone: params.job.phone,
          contact: params.job.contact,
          boardType: params.job.boardType,
          subcategory: params.job.subcategory,
          budgetRsd: params.job.budgetRsd,
        },
      }),
    });

    if (!response.ok) {
      return { configured: false, userSent: false, adminSent: false };
    }

    const data = (await response.json()) as {
      configured?: boolean;
      userSent?: boolean;
      adminSent?: boolean;
    };
    return {
      configured: Boolean(data.configured),
      userSent: Boolean(data.userSent),
      adminSent: Boolean(data.adminSent),
    };
  } catch {
    return { configured: false, userSent: false, adminSent: false };
  }
}

export async function sendAdPublishedNotificationEmail(params: {
  job: JobPost;
  ownerEmail: string;
  ownerName: string;
  categoryName: string;
}): Promise<AdEmailDispatchResult> {
  const { job, ownerEmail, ownerName, categoryName } = params;
  const cleanOwnerEmail = ownerEmail.trim();
  const adUrl = buildAdUrl(job);
  const renewUrl = buildAdRenewUrl(job.id);
  const budgetText = job.budgetRsd ? formatRsd(job.budgetRsd) : 'Po dogovoru';
  const boardLabel =
    job.boardType === 'ponuda'
      ? 'Ponuda majstora i firmi'
      : 'Potražnja (Tražim majstora)';
  const expiresLabel = job.expiresAt
    ? new Date(job.expiresAt).toLocaleDateString('sr-RS')
    : '30 dana od objave';

  const message = [
    `Poštovani/a ${ownerName},`,
    '',
    `Oglas na platformi Majstorteka je uspešno kreiran u Firestore bazi i odmah je aktivan i vidljiv posetiocima.`,
    '',
    `Detalji oglasa:`,
    `- Naslov: ${job.title}`,
    `- Sekcija: ${boardLabel}`,
    `- Kategorija: ${categoryName}`,
    ...(job.subcategory ? [`- Potkategorija: ${job.subcategory}`] : []),
    `- Mesto: ${job.city}${job.municipality ? `, ${job.municipality}` : ''}`,
    `- Oglašivač: ${job.contact} (${cleanOwnerEmail})`,
    ...(job.phone ? [`- Telefon za kontakt: ${job.phone}`] : []),
    `- Budžet / cena: ${budgetText}`,
    `- Opis: ${job.description}`,
    `- Važi do: ${expiresLabel}`,
    '',
    `Pregled oglasa na sajtu: ${adUrl}`,
    `Link za brzu obnovu oglasa: ${renewUrl}`,
  ].join('\n');

  const isDifferentFromAdmin =
    Boolean(cleanOwnerEmail) &&
    cleanOwnerEmail.toLowerCase() !== ADMIN_NOTIFICATION_EMAIL;

  const [web3Result, serverResult] = await Promise.all([
    submitToWeb3Forms({
      subject: `Potvrda objave oglasa na Majstorteci: ${job.title}`,
      tip_obavestenja: 'Potvrda o uspešno objavljenom oglasu (Administrator + Korisnik)',
      from_name: ownerName,
      email: cleanOwnerEmail,
      replyto: cleanOwnerEmail,
      ccemail: isDifferentFromAdmin ? cleanOwnerEmail : undefined,
      admin_email: ADMIN_NOTIFICATION_EMAIL,
      korisnik_email: cleanOwnerEmail,
      naslov_oglasa: job.title,
      smer_oglasa: boardLabel,
      kategorija: categoryName,
      potkategorija: job.subcategory,
      grad: job.city,
      opstina: job.municipality,
      kontakt: job.contact,
      telefon: job.phone,
      budzet_rsd: budgetText,
      broj_slika: job.images?.length ?? 0,
      link_oglasa: adUrl,
      link_za_obnovu: renewUrl,
      message,
    }),
    cleanOwnerEmail
      ? sendDualEmailViaServer({
          job,
          ownerEmail: cleanOwnerEmail,
          ownerName,
          categoryName,
          adUrl,
          renewUrl,
          includeAdmin: false,
        })
      : Promise.resolve({ configured: false, userSent: false, adminSent: false }),
  ]);

  let adminDispatched = web3Result.success || serverResult.adminSent;
  if (!web3Result.success && serverResult.configured && cleanOwnerEmail) {
    const adminFallback = await sendDualEmailViaServer({
      job,
      ownerEmail: cleanOwnerEmail,
      ownerName,
      categoryName,
      adUrl,
      renewUrl,
      includeAdmin: true,
    });
    adminDispatched = adminFallback.adminSent || adminDispatched;
  }

  const userDispatched =
    serverResult.userSent || (web3Result.success && !isDifferentFromAdmin);

  return {
    success: adminDispatched || userDispatched || web3Result.success,
    adminDispatched,
    userDispatched,
    web3Triggered: web3Result.success,
    message: web3Result.message,
  };
}

export async function sendNewOfferNotificationEmail(params: {
  job: JobPost;
  offer: Omit<Offer, 'id' | 'jobId' | 'createdAt'>;
  categoryName: string;
  ownerEmail?: string;
}): Promise<Web3FormsResult> {
  const { job, offer, categoryName, ownerEmail } = params;
  const adUrl = buildAdUrl(job);
  const resolvedOwnerEmail = ownerEmail || job.ownerEmail;
  const providerLabel =
    offer.providerType === 'majstor'
      ? 'Majstor / Profesionalac'
      : 'Fizičko lice / Komšija';

  const message = [
    `Poštovani/a ${job.ownerName || job.contact},`,
    '',
    `Imate novu poruku / ponudu za Vaš oglas „${job.title}“ na Majstorteci.`,
    '',
    `Detalji upita / ponude:`,
    `- Pošiljalac: ${offer.bidderName} (${providerLabel})`,
    `- Ponuđena cena: ${formatRsd(offer.priceRsd)}`,
    `- Kontakt telefon: ${offer.phone}`,
    `- Poruka: ${offer.message}`,
    '',
    `Posetite sajt Majstorteka da pregledate ponudu i odgovorite ili prihvatite saradnju:`,
    adUrl,
  ].join('\n');

  return submitToWeb3Forms({
    subject: 'Imate novu poruku / ponudu za Vaš oglas na Majstorteci!',
    tip_obavestenja: 'Obaveštenje vlasniku oglasa o novoj ponudi/upitu',
    from_name: offer.bidderName,
    email: resolvedOwnerEmail,
    vlasnik_oglasa: job.ownerName || job.contact,
    vlasnik_oglasa_email: resolvedOwnerEmail || 'Nije evidentiran',
    naslov_oglasa: job.title,
    kategorija: categoryName,
    grad: job.city,
    ponudjac: offer.bidderName,
    status_ponudjaca: providerLabel,
    ponudjena_cena: formatRsd(offer.priceRsd),
    telefon_ponudjaca: offer.phone,
    poruka_upita: offer.message,
    link_oglasa: adUrl,
    message,
  });
}

export async function sendAdExpiryReminderEmail(params: {
  job: JobPost;
  ownerEmail?: string;
  daysRemaining: number;
  categoryName: string;
}): Promise<Web3FormsResult> {
  const { job, ownerEmail, daysRemaining, categoryName } = params;
  const resolvedEmail = ownerEmail || job.ownerEmail;
  const adUrl = buildAdUrl(job);
  const renewUrl = buildAdRenewUrl(job.id);
  const expiresLabel = job.expiresAt
    ? new Date(job.expiresAt).toLocaleDateString('sr-RS')
    : 'uskoro';
  const remainingLabel =
    daysRemaining <= 0
      ? 'danas ističe'
      : daysRemaining === 1
        ? 'ističe za 1 dan'
        : `ističe za ${daysRemaining} dana`;

  const message = [
    `Poštovani/a ${job.ownerName || job.contact},`,
    '',
    `Podsećamo Vas da Vaš oglas „${job.title}“ na Majstorteci ${remainingLabel} (datum isteka: ${expiresLabel}).`,
    '',
    `Ukoliko Vam je posao ili usluga i dalje aktuelna, kliknite na link ispod da ga besplatno obnovite jednim klikom za narednih 30 dana:`,
    renewUrl,
    '',
    `Pregled oglasa: ${adUrl}`,
  ].join('\n');

  return submitToWeb3Forms({
    subject: 'Vaš oglas na Majstorteci uskoro ističe – obnovite ga besplatno!',
    tip_obavestenja: 'Automatski podsetnik pred istek oglasa',
    from_name: 'Majstorteka Podsetnik',
    email: resolvedEmail,
    korisnik_email: resolvedEmail || 'Nije evidentiran',
    vlasnik_oglasa: job.ownerName || job.contact,
    naslov_oglasa: job.title,
    kategorija: categoryName,
    grad: job.city,
    preostalo_dana: Math.max(0, daysRemaining),
    datum_isteka: expiresLabel,
    link_oglasa: adUrl,
    link_za_brzu_obnovu: renewUrl,
    message,
  });
}
