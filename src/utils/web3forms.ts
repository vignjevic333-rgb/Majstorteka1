import { formatRsd, JobPost, Offer } from '../types/poslomat';

const WEB3FORMS_ENDPOINT = 'https://api.web3forms.com/submit';
const WEB3FORMS_ACCESS_KEY = '651e2346-72aa-45cc-aacb-3d4e247c81b5';
const DEFAULT_SUBJECT = 'Nova poruka sa sajta Majstorteka';

export const SUCCESS_FORM_MESSAGE =
  'Hvala! Vaša poruka je uspešno poslata timu Majstorteke.';

export interface Web3FormsResult {
  success: boolean;
  message?: string;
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

export async function sendAdPublishedNotificationEmail(params: {
  job: JobPost;
  ownerEmail: string;
  ownerName: string;
  categoryName: string;
}): Promise<Web3FormsResult> {
  const { job, ownerEmail, ownerName, categoryName } = params;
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
    `Vaš oglas na platformi Majstorteka je uspešno kreiran i sada je aktivan i vidljiv posetiocima.`,
    '',
    `Detalji oglasa:`,
    `- Naslov: ${job.title}`,
    `- Sekcija: ${boardLabel}`,
    `- Kategorija: ${categoryName}`,
    `- Mesto: ${job.city}${job.municipality ? `, ${job.municipality}` : ''}`,
    ...(job.phone ? [`- Telefon za kontakt: ${job.phone}`] : []),
    `- Budžet / cena: ${budgetText}`,
    `- Opis: ${job.description}`,
    `- Važi do: ${expiresLabel}`,
    '',
    `Pregled oglasa na sajtu: ${adUrl}`,
    `Link za brzu obnovu oglasa: ${renewUrl}`,
  ].join('\n');

  return submitToWeb3Forms({
    subject: 'Vaš oglas na Majstorteci je uspešno objavljen!',
    tip_obavestenja: 'Potvrda o uspešno objavljenom oglasu',
    from_name: ownerName,
    email: ownerEmail,
    replyto: ownerEmail,
    korisnik_email: ownerEmail,
    naslov_oglasa: job.title,
    smer_oglasa: boardLabel,
    kategorija: categoryName,
    grad: job.city,
    opstina: job.municipality,
    kontakt: job.contact,
    telefon: job.phone,
    budzet_rsd: budgetText,
    broj_slika: job.images?.length ?? 0,
    link_oglasa: adUrl,
    link_za_obnovu: renewUrl,
    message,
  });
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
