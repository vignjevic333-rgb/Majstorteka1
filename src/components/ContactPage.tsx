import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { ContactSection } from './ContactSection';

interface ContactPageProps {
  onBackHome: () => void;
  nameInputRef?: React.RefObject<HTMLInputElement | null>;
}

export const ContactPage: React.FC<ContactPageProps> = ({
  onBackHome,
  nameInputRef,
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

      <ContactSection nameInputRef={nameInputRef} />
    </div>
  );
};
