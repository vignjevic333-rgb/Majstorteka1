import React from 'react';
import { ArrowLeft, Mail, PlusCircle } from 'lucide-react';
import { FaqSection } from './FaqSection';

interface FAQPageProps {
  onBackHome: () => void;
  onOpenContact: () => void;
  onPublishFocus: () => void;
}

export const FAQPage: React.FC<FAQPageProps> = ({
  onBackHome,
  onOpenContact,
  onPublishFocus,
}) => {
  return (
    <div className="bg-[#F7F9FC] min-h-[75vh]">
      <div className="bg-white border-b border-slate-200/80 py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#14366E] hover:text-[#F97316] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Nazad na početnu stranu</span>
          </button>
        </div>
      </div>

      <FaqSection />

      <section className="py-10 sm:py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-xs">
            <div className="space-y-1">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                Niste pronašli odgovor na vaše pitanje?
              </h2>
              <p className="text-sm text-slate-600">
                Pišite našem timu putem kontakt forme ili odmah besplatno objavite svoj oglas.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenContact}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#14366E] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>Kontakt i podrška</span>
              </button>
              <button
                type="button"
                onClick={onPublishFocus}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>Objavi šta ti treba</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
