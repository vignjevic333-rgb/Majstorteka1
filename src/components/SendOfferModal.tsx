import React, { useState } from 'react';
import { CheckCircle2, Lock, X } from 'lucide-react';
import { CATEGORIES } from '../data/initialData';
import {
  formatRsd,
  JobPost,
  Offer,
  ProviderType,
  UserProfile,
} from '../types/poslomat';
import {
  sendNewOfferNotificationEmail,
  SUCCESS_FORM_MESSAGE,
} from '../utils/web3forms';

interface SendOfferModalProps {
  job: JobPost;
  currentUser: UserProfile | null;
  resolvedOwnerEmail?: string;
  onClose: () => void;
  onSubmitOffer: (
    jobId: string,
    offerData: Omit<Offer, 'id' | 'jobId' | 'createdAt'>
  ) => Promise<void> | void;
}

export const SendOfferModal: React.FC<SendOfferModalProps> = ({
  job,
  currentUser,
  resolvedOwnerEmail,
  onClose,
  onSubmitOffer,
}) => {
  const [bidderName, setBidderName] = useState(currentUser?.name || '');
  const [providerType, setProviderType] =
    useState<ProviderType>('fizicko-lice');
  const [priceInput, setPriceInput] = useState('');
  const [message, setMessage] = useState('');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isDemo = Boolean(job.isDemo);
  const isProviderInquiry = job.boardType === 'ponuda';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDemo) {
      setErrorMsg('Prijave na demonstracioni primer oglasa su zaključane.');
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedName = bidderName.trim();
    const trimmedMessage = message.trim();
    const trimmedPhone = phone.trim();
    const numericPrice = Number(priceInput.replace(/\D/g, ''));

    if (trimmedName.length < 2) {
      setErrorMsg('Unesite vaše ime i prezime (najmanje 2 karaktera).');
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice <= 0 || numericPrice > 100000000) {
      setErrorMsg('Unesite vašu ponuđenu cenu u dinarima (RSD).');
      return;
    }
    if (trimmedMessage.length < 5 || trimmedMessage.length > 2000) {
      setErrorMsg('Napišite poruku između 5 i 2000 karaktera (npr. kada možete da dođete).');
      return;
    }
    if (trimmedPhone.length < 6 || trimmedPhone.length > 24) {
      setErrorMsg('Unesite ispravan kontakt telefon (najmanje 6 cifara).');
      return;
    }

    setIsSubmitting(true);

    try {
      await onSubmitOffer(job.id, {
        bidderName: trimmedName,
        providerType,
        priceRsd: numericPrice,
        message: trimmedMessage,
        phone: trimmedPhone,
      });
    } catch (err) {
      setIsSubmitting(false);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Došlo je do greške prilikom slanja ponude na server.'
      );
      return;
    }

    const categoryName =
      CATEGORIES.find((c) => c.id === job.category)?.name || job.category;

    void sendNewOfferNotificationEmail({
      job,
      offer: {
        bidderName: trimmedName,
        providerType,
        priceRsd: numericPrice,
        message: trimmedMessage,
        phone: trimmedPhone,
      },
      categoryName,
      ownerEmail: resolvedOwnerEmail || job.ownerEmail,
    });

    setIsSubmitting(false);
    setBidderName('');
    setPriceInput('');
    setMessage('');
    setPhone('');
    setSuccessMsg(SUCCESS_FORM_MESSAGE);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-offer-title"
    >
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden my-auto">
        <div className="px-6 py-4 bg-[#14366E] text-white flex items-center justify-between gap-4">
          <div>
            <h2 id="send-offer-title" className="font-display text-lg font-bold">
              {isProviderInquiry ? 'Pošalji upit majstoru' : 'Pošalji ponudu'}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3 text-xs text-slate-600 flex items-center justify-between gap-2">
            <span>
              {isProviderInquiry
                ? 'Početna cena usluge:'
                : 'Okvirni budžet naručioca:'}
            </span>
            <strong className="font-semibold text-slate-900 tabular-nums">
              {job.budgetRsd ? formatRsd(job.budgetRsd) : 'Po dogovoru'}
            </strong>
          </div>

          <div>
            <label
              htmlFor="offer-name"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Vaše ime i prezime
            </label>
            <input
              id="offer-name"
              type="text"
              value={bidderName}
              onChange={(e) => setBidderName(e.target.value)}
              placeholder="Npr. Petar Petrović"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-800 mb-1.5">
              Nastupate kao
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setProviderType('majstor')}
                className={`px-3 py-2.5 text-sm font-medium rounded-lg border text-center transition-colors cursor-pointer ${
                  providerType === 'majstor'
                    ? 'border-[#F97316] bg-orange-50 text-orange-800 font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Majstor / Profesionalac
              </button>
              <button
                type="button"
                onClick={() => setProviderType('fizicko-lice')}
                className={`px-3 py-2.5 text-sm font-medium rounded-lg border text-center transition-colors cursor-pointer ${
                  providerType === 'fizicko-lice'
                    ? 'border-[#F97316] bg-orange-50 text-orange-800 font-semibold'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Fizičko lice / Komšija
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="offer-price"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Vaša ponuđena cena (RSD)
              </label>
              <div className="relative">
                <input
                  id="offer-price"
                  type="number"
                  min={100}
                  step={50}
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="Npr. 1500"
                  className="w-full rounded-lg border border-slate-300 px-3.5 pr-14 py-2.5 text-sm text-slate-900 tabular-nums focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                  RSD
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="offer-phone"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Kontakt telefon
              </label>
              <input
                id="offer-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="064 123 4567"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="offer-message"
              className="block text-sm font-semibold text-slate-800 mb-1.5"
            >
              Kratka poruka naručiocu
            </label>
            <textarea
              id="offer-message"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Napiši kada možeš da obaviš posao, da li imaš svoj alat ili iskustvo..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
            >
              {errorMsg}
            </p>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2.5 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              {successMsg ? 'Zatvori' : 'Odustani'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isDemo}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              {isDemo && <Lock className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>
                {isDemo
                  ? 'Zaključan primer'
                  : isSubmitting
                    ? 'Slanje...'
                    : 'Pošalji ponudu'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
