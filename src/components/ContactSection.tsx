import React, { useState } from 'react';
import { CheckCircle2, Mail, Send } from 'lucide-react';
import {
  submitToWeb3Forms,
  SUCCESS_FORM_MESSAGE,
} from '../utils/web3forms';

interface ContactSectionProps {
  nameInputRef?: React.RefObject<HTMLInputElement | null>;
}

export const ContactSection: React.FC<ContactSectionProps> = ({
  nameInputRef,
}) => {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [topic, setTopic] = useState('Opšte pitanje');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleScrollToForm = () => {
    const el = document.getElementById('kontakt-forma');
    el?.scrollIntoView({ behavior: 'smooth' });
    window.setTimeout(() => {
      nameInputRef?.current?.focus();
    }, 300);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!name.trim()) {
      setErrorMsg('Unesite vaše ime i prezime.');
      return;
    }
    if (!contact.trim()) {
      setErrorMsg('Unesite vašu email adresu ili broj telefona.');
      return;
    }
    if (message.trim().length < 5) {
      setErrorMsg('Napišite kratku poruku (najmanje 5 karaktera).');
      return;
    }

    setIsSubmitting(true);
    const result = await submitToWeb3Forms({
      tip_forme: 'Kontakt forma',
      from_name: name.trim(),
      name: name.trim(),
      kontakt: contact.trim(),
      tema: topic,
      message: message.trim(),
    });
    setIsSubmitting(false);

    if (result.success) {
      setName('');
      setContact('');
      setTopic('Opšte pitanje');
      setMessage('');
      setSuccessMsg(SUCCESS_FORM_MESSAGE);
    } else {
      setErrorMsg(
        result.message || 'Došlo je do greške pri slanju poruke. Pokušajte ponovo.'
      );
    }
  };

  return (
    <section
      id="kontakt-forma"
      className="py-12 sm:py-16 bg-[#F7F9FC] border-b border-slate-200/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Contact Info */}
          <div className="lg:col-span-5 min-w-0 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-orange-600 mb-1.5">
                Kontakt i podrška
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Pišite timu Majstorteke
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
                Imate pitanje oko objave oglasa, promo paketa za poslodavce ili saradnje? Naš tim odgovara u najkraćem roku.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Zvanična adresa
              </div>
              <button
                type="button"
                onClick={handleScrollToForm}
                className="inline-flex items-center gap-2 text-base font-bold text-[#14366E] hover:text-[#F97316] transition-colors cursor-pointer"
              >
                <Mail className="w-4 h-4 text-[#F97316] shrink-0" aria-hidden="true" />
                <span>info@majstorteka.rs</span>
              </button>
              <p className="text-sm text-slate-600 leading-relaxed">
                Za najbrži odgovor, pišite nam direktno putem forme na sajtu.
              </p>
            </div>
          </div>

          {/* Right Column: Web3Forms Contact Form */}
          <div className="lg:col-span-7 min-w-0">
            <form
              onSubmit={handleSubmit}
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-7 shadow-xs space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Ime i prezime
                  </label>
                  <input
                    ref={nameInputRef}
                    id="contact-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Npr. Nikola Jovanović"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-info"
                    className="block text-sm font-semibold text-slate-800 mb-1.5"
                  >
                    Email adresa ili telefon
                  </label>
                  <input
                    id="contact-info"
                    type="text"
                    value={contact}
                    onChange={(e) => {
                      setContact(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder="Npr. nikola@mail.rs ili 064 123 4567"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="contact-topic"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Razlog javljanja
                </label>
                <select
                  id="contact-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  <option value="Opšte pitanje">Opšte pitanje</option>
                  <option value="Prijava poslodavca / firme">
                    Prijava poslodavca / firme
                  </option>
                  <option value="Promo paket (0 RSD + 50% popusta)">
                    Promo paket (0 RSD + 50% popusta)
                  </option>
                  <option value="Tehnička podrška">Tehnička podrška</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Poruka
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Napišite vaše pitanje ili zahtev..."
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
                  className="flex items-start gap-2.5 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-3"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-3 rounded-lg bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{isSubmitting ? 'Slanje poruke...' : 'Pošalji poruku'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
