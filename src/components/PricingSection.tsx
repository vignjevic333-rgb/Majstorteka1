import React from 'react';
import { Check, Handshake, Mail, ShieldCheck, Star } from 'lucide-react';
import { EMPLOYER_PACKAGES } from '../data/initialData';
import { PackageId } from '../types/poslomat';

interface PricingSectionProps {
  onSelectPackage: (packageId: PackageId) => void;
  onContactFocus: () => void;
}

export const PricingSection: React.FC<PricingSectionProps> = ({
  onSelectPackage,
  onContactFocus,
}) => {
  return (
    <section
      id="cenovnik"
      className="py-12 sm:py-16 bg-[#F7F9FC] border-b border-slate-200/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Promo Banner */}
        <div className="mb-8 rounded-xl bg-gradient-to-r from-[#14366E] to-[#1D4B94] text-white px-5 py-4 sm:px-7 sm:py-5 border border-[#1E478C] shadow-xs">
          <p className="font-display text-sm sm:text-base font-bold text-center tracking-tight">
            🎁 PROMO AKCIJA: Prvi mesec korišćenja je potpuno BESPLATAN (0 RSD), a narednih 6 meseci ostvarujete 50% popusta za sve nove poslodavce (bez skrivenih troškova)!
          </p>
        </div>

        {/* Section Heading */}
        <div className="max-w-2xl mb-8 sm:mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-orange-600 mb-1.5">
            Za firme, servise i redovne oglašivače
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Cenovnik za poslodavce
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2">
            Izaberi paket koji ti odgovara — sve cene su jasno iskazane u dinarima (RSD), prvi mesec je 0 RSD, a narednih 6 meseci uz 50% popusta.
          </p>
        </div>

        {/* 3 Package Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {EMPLOYER_PACKAGES.map((pkg) => {
            const isHighlighted = Boolean(pkg.highlighted);
            return (
              <div
                key={pkg.id}
                className={`rounded-xl p-6 sm:p-7 flex flex-col justify-between transition-colors ${
                  isHighlighted
                    ? 'bg-white border-2 border-amber-400 ring-1 ring-amber-200/80 shadow-sm'
                    : 'bg-white border border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                      {pkg.name}
                    </h3>
                    {isHighlighted && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold tracking-wide whitespace-nowrap shrink-0">
                        <Star className="w-3 h-3 fill-amber-500 text-amber-600" aria-hidden="true" />
                        ISTAKNUTO
                      </span>
                    )}
                  </div>

                  <div className="pb-5 mb-5 border-b border-slate-100">
                    <div className="font-display text-2xl sm:text-[26px] font-extrabold text-[#EA580C] tabular-nums">
                      {pkg.promoPriceLabel}
                    </div>
                    <p className="text-sm font-medium text-slate-600 mt-1 tabular-nums">
                      {pkg.regularPriceLabel}
                    </p>
                  </div>

                  <ul className="space-y-3 mb-7">
                    {pkg.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-sm text-slate-700"
                      >
                        <Check
                          className="w-4 h-4 text-[#F97316] mt-0.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectPackage(pkg.id)}
                  className={`w-full py-3 px-4 rounded-lg font-semibold text-sm transition-colors text-center whitespace-normal sm:whitespace-nowrap shrink-0 cursor-pointer ${
                    isHighlighted
                      ? 'bg-[#F97316] hover:bg-[#EA580C] text-white shadow-xs'
                      : pkg.id === 'biznis'
                      ? 'bg-[#14366E] hover:bg-[#0F2A57] text-white'
                      : 'bg-orange-50 hover:bg-[#F97316] text-orange-800 hover:text-white border border-orange-200 hover:border-[#F97316]'
                  }`}
                >
                  {pkg.ctaLabel}
                </button>
              </div>
            );
          })}
        </div>

        {/* Program preporuka (Referral baner) */}
        <div className="mt-8 bg-gradient-to-r from-orange-50 via-white to-blue-50/80 border border-orange-200 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#F97316] text-white flex items-center justify-center shrink-0">
              <Handshake className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                🤝 Preporuči kolegu i ostvari dodatni popust na svoj paket!
              </h3>
              <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
                Svaki korisnik plaćenog paketa dobija svoj jedinstveni kod za pozivanje. Kada novi majstor ili firma upiše tvoj kod prilikom aktivacije i zakupi plaćeni paket (Istaknuti oglas ili Biznis paket), oboje dobijate 15% dodatnog popusta na sledeću obnovu paketa!{' '}
                <span className="font-semibold text-slate-900">
                  (Napomena: popust važi isključivo kada pozvani korisnik zakupi plaćeni paket, a ne samo za besplatnu registraciju).
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectPackage('istaknuti')}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-[#14366E] hover:bg-[#0F2A57] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start lg:self-center cursor-pointer"
          >
            Aktiviraj paket sa kodom
          </button>
        </div>

        {/* Kako funkcioniše besplatan prvi mesec i plaćanje */}
        <div className="mt-4 bg-white border border-blue-200/90 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row items-start gap-4">
          <div className="w-11 h-11 rounded-lg bg-blue-50 text-[#14366E] border border-blue-100 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Kako funkcioniše besplatan prvi mesec i plaćanje?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Prvih 30 dana korišćenja je potpuno besplatno i bez ikakvih obaveza (ne tražimo broj platne kartice unapred). Nakon isteka besplatnog perioda, ukoliko želite da produžite paket ili istaknete oglas, na mejl dobijate jasne instrukcije za uplatu putem tekućeg računa, e-bankinga ili IPS QR koda.
            </p>
          </div>
        </div>

        {/* Branded email + polite direct form note */}
        <div className="mt-4 bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-sm text-slate-700">
            <span className="font-medium text-slate-600">
              Pitanja oko paketa za poslodavce:
            </span>
            <button
              type="button"
              onClick={onContactFocus}
              className="inline-flex items-center gap-1.5 font-bold text-[#14366E] hover:text-[#F97316] transition-colors cursor-pointer"
            >
              <Mail className="w-4 h-4 text-[#F97316] shrink-0" aria-hidden="true" />
              <span>info@majstorteka.rs</span>
            </button>
          </div>
          <p className="text-xs sm:text-sm text-slate-600">
            Za najbrži odgovor, pišite nam direktno putem forme na sajtu.
          </p>
        </div>
      </div>
    </section>
  );
};
