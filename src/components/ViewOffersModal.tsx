import React from 'react';
import { CheckCircle2, Lock, Phone, Send, X } from 'lucide-react';
import {
  buildDirectContactLinks,
  formatRelativeSerbianTime,
  formatRsd,
  JobPost,
} from '../types/poslomat';

interface ViewOffersModalProps {
  job: JobPost;
  isLoadingOffers?: boolean;
  offersAccessNotice?: string | null;
  onClose: () => void;
  onAcceptOffer: (jobId: string, offerId: string) => void;
  onSwitchToSendOffer: (job: JobPost) => void;
}

export const ViewOffersModal: React.FC<ViewOffersModalProps> = ({
  job,
  isLoadingOffers = false,
  offersAccessNotice = null,
  onClose,
  onAcceptOffer,
  onSwitchToSendOffer,
}) => {
  const isDemo = Boolean(job.isDemo);
  const totalCount = isDemo
    ? job.offers.length
    : Math.max(job.offersCount ?? 0, job.offers.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-offers-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl overflow-hidden my-auto">
        <div className="px-6 py-4 bg-[#14366E] text-white flex items-center justify-between gap-4">
          <div>
            <h2 id="view-offers-title" className="font-display text-lg font-bold">
              Pristigle ponude ({totalCount})
            </h2>
            <p className="text-xs text-slate-200 mt-0.5 line-clamp-1">
              {job.title} · {job.city}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zatvori prozor"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-4">
          {isDemo && (
            <div className="flex items-start gap-2.5 bg-slate-100 border border-slate-200 text-slate-700 rounded-xl px-4 py-3 text-xs sm:text-sm">
              <Lock className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <span className="font-semibold text-slate-900">
                  Primer oglasa (Zaključano):
                </span>{' '}
                Prikazane ponude su demonstracioni primeri izgleda platforme. Slanje novih ponuda, prihvatanje i pozivanje na ovom oglasu su zaključani.
              </div>
            </div>
          )}

          {!isDemo && offersAccessNotice && (
            <div className="flex items-start gap-2.5 bg-blue-50 border border-blue-200 text-[#14366E] rounded-xl px-4 py-3 text-xs sm:text-sm">
              <Lock className="w-4 h-4 text-[#14366E] mt-0.5 shrink-0" aria-hidden="true" />
              <span>{offersAccessNotice}</span>
            </div>
          )}

          {isLoadingOffers ? (
            <div className="text-center py-8 bg-slate-50 border border-slate-200 rounded-xl px-4">
              <p className="text-sm font-medium text-slate-600">
                Učitavanje ponuda iz baze podataka...
              </p>
            </div>
          ) : job.offers.length === 0 ? (
            <div className="text-center py-8 bg-slate-50 border border-slate-200 rounded-xl px-4">
              <p className="font-display text-base font-semibold text-slate-900">
                {totalCount > 0
                  ? `Oglas ima ukupno ${totalCount} pristiglih ponuda`
                  : 'Još uvek nema ponuda za ovaj oglas'}
              </p>
              <p className="text-sm text-slate-600 mt-1">
                {isDemo
                  ? 'Prijave na ovaj demonstracioni primer su zaključane.'
                  : totalCount > 0
                    ? 'Detalje ponuda može videti autor oglasa ili možete poslati svoju ponudu.'
                    : 'Budi prvi koji će poslati svoju ponudu i predložiti cenu u dinarima.'}
              </p>
              {!isDemo && (
                <button
                  type="button"
                  onClick={() => onSwitchToSendOffer(job)}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>Pošalji ponudu</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              {job.offers.map((offer) => (
                <div
                  key={offer.id}
                  className={`rounded-xl border p-4 sm:p-5 transition-colors ${
                    offer.accepted
                      ? 'bg-emerald-50/60 border-emerald-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                        <span className="font-medium text-slate-700">
                          {offer.providerType === 'majstor'
                            ? 'Majstor / Profesionalac'
                            : 'Fizičko lice / Komšija'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeSerbianTime(offer.createdAt)}</span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {offer.bidderName}
                      </h3>
                    </div>

                    <div className="font-display text-xl font-extrabold text-[#EA580C] tabular-nums shrink-0">
                      {formatRsd(offer.priceRsd)}
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed mt-2.5">
                    {offer.message}
                  </p>

                  <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    {isDemo ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        <span>Prihvatanje i kontakt zaključani (primer oglasa)</span>
                      </div>
                    ) : offer.accepted ? (
                      (() => {
                        const offerLinks = buildDirectContactLinks(offer.phone);
                        return (
                          <div className="flex flex-wrap items-center gap-2.5 w-full justify-between">
                            <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              <span>Ponuda prihvaćena</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={
                                  offerLinks?.telHref ||
                                  `tel:${offer.phone.replace(/\s+/g, '')}`
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors tabular-nums"
                              >
                                <Phone className="w-4 h-4" aria-hidden="true" />
                                <span>Pozovi: {offerLinks?.display || offer.phone}</span>
                              </a>
                              {offerLinks && (
                                <>
                                  <a
                                    href={offerLinks.viberHref}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#5B47D6] bg-[#7360F2]/10 hover:bg-[#7360F2]/20 border border-[#7360F2]/30 rounded-lg transition-colors"
                                  >
                                    <span>Viber</span>
                                  </a>
                                  <a
                                    href={offerLinks.whatsappHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#15803D] bg-[#25D366]/12 hover:bg-[#25D366]/22 border border-[#25D366]/35 rounded-lg transition-colors"
                                  >
                                    <span>WhatsApp</span>
                                  </a>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <>
                        <span className="text-xs text-slate-500">
                          Telefon dostupan nakon prihvatanja ponude
                        </span>
                        <button
                          type="button"
                          onClick={() => onAcceptOffer(job.id, offer.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg transition-colors cursor-pointer"
                        >
                          <Phone className="w-4 h-4" aria-hidden="true" />
                          <span>Prihvati ponudu / Pozovi</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          {isDemo ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>Primer oglasa · Prijave zaključane</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onSwitchToSendOffer(job)}
              className="text-sm font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
            >
              + Pošalji novu ponudu
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            Zatvori
          </button>
        </div>
      </div>
    </div>
  );
};
