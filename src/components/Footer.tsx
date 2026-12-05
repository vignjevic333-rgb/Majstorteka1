import React from 'react';
import { Mail } from 'lucide-react';
import { CATEGORIES, POPULAR_CATEGORY_IDS } from '../data/initialData';
import { CategoryId } from '../types/poslomat';
import { PoslomatLogo } from './PoslomatLogo';

interface FooterProps {
  onSelectCategory: (categoryId: CategoryId) => void;
  onPublishFocus: () => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenCoverage: () => void;
  onOpenJobs: () => void;
  onOpenProviders: () => void;
  onOpenPricing: () => void;
  onOpenFaq: () => void;
  onContactFocus: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onSelectCategory,
  onPublishFocus,
  onNavigateSection,
  onOpenCoverage,
  onOpenJobs,
  onOpenProviders,
  onOpenPricing,
  onOpenFaq,
  onContactFocus,
}) => {
  return (
    <footer className="bg-[#0F2447] text-slate-300 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-white/10">
          {/* Brand Column */}
          <div className="space-y-3">
            <PoslomatLogo variant="navbar" />
            <p className="text-sm text-slate-300/90 leading-relaxed max-w-xs">
              Platforma za sve vrste malih poslova, usluga i pomoći u svakodnevnom životu širom Srbije.
            </p>
          </div>

          {/* Brzi linkovi */}
          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-3.5">
              Brzi linkovi
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={onOpenJobs}
                  className="text-slate-300 hover:text-orange-400 transition-colors cursor-pointer"
                >
                  Potražnja (Tražim majstora)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenProviders}
                  className="text-slate-300 hover:text-orange-400 transition-colors cursor-pointer"
                >
                  Ponuda majstora i firmi
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onPublishFocus}
                  className="text-slate-300 hover:text-orange-400 transition-colors cursor-pointer"
                >
                  Objavi šta ti treba
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenCoverage}
                  className="text-slate-300 hover:text-orange-400 transition-colors cursor-pointer"
                >
                  O nama i uslugama
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateSection('kako-funkcionise')}
                  className="text-slate-300 hover:text-orange-400 transition-colors cursor-pointer"
                >
                  Kako funkcioniše
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="text-slate-300 hover:text-orange-400 transition-colors cursor-pointer"
                >
                  Cenovnik za poslodavce
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenFaq}
                  className="text-slate-300 hover:text-orange-400 transition-colors cursor-pointer"
                >
                  Najčešća pitanja
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onContactFocus}
                  className="text-slate-300 hover:text-orange-400 transition-colors cursor-pointer"
                >
                  Kontakt forma
                </button>
              </li>
            </ul>
          </div>

          {/* Kategorije poslova */}
          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-3.5">
              Popularne sekcije
            </h3>
            <ul className="space-y-2 text-sm">
              {CATEGORIES.filter((cat) =>
                POPULAR_CATEGORY_IDS.includes(cat.id)
              ).map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat.id)}
                    className="text-left text-slate-300 hover:text-orange-400 transition-colors cursor-pointer"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
              <li className="pt-1">
                <button
                  type="button"
                  onClick={onOpenJobs}
                  className="text-left text-orange-400 hover:text-orange-300 font-semibold transition-colors cursor-pointer"
                >
                  Sve sekcije usluga ({CATEGORIES.length}) →
                </button>
              </li>
            </ul>
          </div>

          {/* Kontakt */}
          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-3.5">
              Kontakt i podrška
            </h3>
            <button
              type="button"
              onClick={onContactFocus}
              className="inline-flex items-center gap-2 text-sm text-orange-400 hover:text-orange-300 font-medium transition-colors cursor-pointer"
            >
              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>info@majstorteka.rs</span>
            </button>
            <p className="text-xs text-slate-300/90 mt-2.5 leading-relaxed">
              Za najbrži odgovor, pišite nam direktno putem forme na sajtu.
            </p>
            <p className="text-xs text-slate-400 mt-3 leading-relaxed">
              Sve ponude i dogovori na platformi iskazuju se isključivo u dinarima (RSD).
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Majstorteka. Sva prava zadržana.</p>
          <p>Usluge, majstori i pomoć iz okoline · Srbija</p>
        </div>
      </div>
    </footer>
  );
};
