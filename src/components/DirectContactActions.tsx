import React, { useState } from 'react';
import { Phone } from 'lucide-react';
import {
  buildDirectContactLinks,
  JobPost,
  resolveJobPhone,
} from '../types/poslomat';

interface DirectContactActionsProps {
  job: Pick<JobPost, 'id' | 'title' | 'phone' | 'contact' | 'isDemo'>;
}

const ViberIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.45 0-2.82-.36-4.02-1L4 20.5l1.25-3.95A8.46 8.46 0 0 1 4 11.5 8.5 8.5 0 0 1 12.5 3 8.5 8.5 0 0 1 21 11.5Z" />
    <path d="M9.6 8.6c.25-.25.63-.24.86.03l1 1.18c.19.23.18.57-.03.78l-.52.52a5.7 5.7 0 0 0 2.52 2.52l.52-.52c.21-.21.55-.22.78-.03l1.18 1c.27.23.28.61.03.86l-.48.48c-.44.44-1.08.62-1.69.45a8.6 8.6 0 0 1-4.8-4.8c-.17-.61.01-1.25.45-1.69l.48-.48Z" />
  </svg>
);

const WhatsAppIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M20.5 11.8a8.5 8.5 0 0 1-12.58 7.45L3.5 20.5l1.28-4.26A8.5 8.5 0 1 1 20.5 11.8Z" />
    <path d="M9.5 8.9c.22-.22.58-.21.79.02l.9 1.07c.18.21.17.52-.02.71l-.48.48a5.4 5.4 0 0 0 2.38 2.38l.48-.48c.19-.19.5-.2.71-.02l1.07.9c.23.21.24.57.02.79l-.44.44c-.41.41-1 .57-1.57.41a8.2 8.2 0 0 1-4.53-4.53c-.16-.57 0-1.16.41-1.57l.44-.44Z" />
  </svg>
);

export const DirectContactActions: React.FC<DirectContactActionsProps> = ({
  job,
}) => {
  const [isNumberRevealed, setIsNumberRevealed] = useState(false);

  const resolvedPhone = resolveJobPhone(job);
  const links = buildDirectContactLinks(resolvedPhone);

  if (!links) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pt-0.5">
      <a
        href={links.telHref}
        onClick={() => setIsNumberRevealed(true)}
        title={`Pozovi ${links.display}`}
        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs sm:text-[13px] font-semibold text-white bg-[#14366E] hover:bg-[#0F2A57] rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums"
      >
        <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>
          {isNumberRevealed ? `Pozovi: ${links.display}` : 'Prikaži broj / Pozovi'}
        </span>
      </a>

      <a
        href={links.viberHref}
        title={`Pošalji Viber poruku na ${links.display}`}
        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs sm:text-[13px] font-semibold text-[#5B47D6] bg-[#7360F2]/10 hover:bg-[#7360F2]/20 border border-[#7360F2]/30 rounded-lg transition-colors whitespace-nowrap shrink-0"
      >
        <ViberIcon className="w-3.5 h-3.5 shrink-0" />
        <span>Viber</span>
      </a>

      <a
        href={links.whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        title={`Pošalji WhatsApp poruku na ${links.display}`}
        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs sm:text-[13px] font-semibold text-[#15803D] bg-[#25D366]/12 hover:bg-[#25D366]/22 border border-[#25D366]/35 rounded-lg transition-colors whitespace-nowrap shrink-0"
      >
        <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
        <span>WhatsApp</span>
      </a>
    </div>
  );
};
