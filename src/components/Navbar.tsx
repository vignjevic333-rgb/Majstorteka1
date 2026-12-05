import React, { useEffect, useRef, useState } from 'react';
import { Briefcase, Menu, User, X } from 'lucide-react';
import { PoslomatLogo } from './PoslomatLogo';
import { UserProfile } from '../types/poslomat';

interface NavbarProps {
  activePage:
    | 'home'
    | 'coverage'
    | 'jobs'
    | 'providers'
    | 'pricing'
    | 'contact'
    | 'faq';
  onSecretLogoClick: () => void;
  onOpenAuth: () => void;
  onOpenMyAds: () => void;
  userAdCount?: number;
  onPublishFocus: () => void;
  onNavigateSection: (sectionId: string) => void;
  onOpenCoverage: () => void;
  onOpenJobs: () => void;
  onOpenProviders: () => void;
  onOpenPricing: () => void;
  onOpenContact: () => void;
  onOpenFaq: () => void;
  currentUser: UserProfile | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  onSecretLogoClick,
  onOpenAuth,
  onOpenMyAds,
  userAdCount,
  onPublishFocus,
  onNavigateSection,
  onOpenCoverage,
  onOpenJobs,
  onOpenProviders,
  onOpenPricing,
  onOpenContact,
  onOpenFaq,
  currentUser,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  const handleNavClick = () => {
    setMenuOpen(false);
  };

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-[#14366E] border-b border-[#1E478C] shadow-sm"
    >
      <div className="max-w-7xl mx-auto px-2 sm:px-5 lg:px-6 h-16 flex items-center justify-between gap-1 sm:gap-3">
        {/* Left: Brand Logo */}
        <PoslomatLogo
          variant="navbar"
          onClick={() => {
            setMenuOpen(false);
            onSecretLogoClick();
          }}
        />

        {/* Right: Prijavi se + Objavi šta ti treba + 3-line Menu Icon */}
        <div className="flex items-center gap-1 min-[400px]:gap-1.5 sm:gap-2.5">
          {/* Moji oglasi (Odvojeno od prijavi se) */}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenMyAds();
            }}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 text-[10.5px] min-[400px]:text-xs sm:text-[13px] font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Moji oglasi"
            title="Moji objavljeni oglasi"
          >
            <Briefcase className="w-3 h-3 min-[400px]:w-3.5 min-[400px]:h-3.5 sm:w-4 sm:h-4 text-orange-400 shrink-0" aria-hidden="true" />
            <span>Moji oglasi</span>
            {typeof userAdCount === 'number' && userAdCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#F97316] text-white text-[9px] sm:text-[10px] font-bold leading-none">
                {userAdCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenAuth();
            }}
            className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 min-[400px]:px-2 sm:px-3 py-1.5 sm:py-2 text-[10.5px] min-[400px]:text-xs sm:text-[13px] font-medium text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={currentUser ? `Nalog: ${currentUser.name}` : 'Prijavi se'}
          >
            <User className="w-3 h-3 min-[400px]:w-3.5 min-[400px]:h-3.5 sm:w-4 sm:h-4 text-white/90 shrink-0" aria-hidden="true" />
            <span className="max-w-[54px] min-[400px]:max-w-[76px] sm:max-w-[140px] truncate">
              {currentUser ? currentUser.name.trim().split(/\s+/)[0] || 'Nalog' : 'Prijavi se'}
            </span>
            {currentUser?.isPro && (
              <span className="px-1 sm:px-1.5 py-0.5 rounded bg-amber-400 text-[#14366E] text-[9px] sm:text-[10px] font-extrabold leading-none shrink-0">
                PRO
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onPublishFocus();
            }}
            className="px-2 min-[400px]:px-2.5 sm:px-4 py-1.5 sm:py-2 text-[10.5px] min-[400px]:text-xs sm:text-[13px] font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Objavi šta ti treba
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="p-1 min-[400px]:p-1.5 sm:p-2 text-white hover:bg-white/10 rounded-lg transition-colors shrink-0 cursor-pointer"
            aria-label={menuOpen ? 'Zatvori meni' : 'Otvori meni'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Collapsible Menu (Desktop, Tablet & Mobile) */}
      {menuOpen && (
        <nav
          aria-label="Glavna navigacija"
          className="bg-[#102C5A] border-t border-[#1E478C] shadow-xl"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-5 lg:px-6 py-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  handleNavClick();
                  onOpenMyAds();
                }}
                className="w-full text-left px-3.5 py-2.5 text-sm font-semibold rounded-lg bg-white/15 text-orange-300 hover:bg-white/20 transition-colors cursor-pointer flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-orange-400" aria-hidden="true" />
                  <span>Moji objavljeni oglasi</span>
                </span>
                {typeof userAdCount === 'number' && userAdCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#F97316] text-white text-xs font-bold">
                    {userAdCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavClick();
                  onOpenJobs();
                }}
                className={`w-full text-left px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  activePage === 'jobs'
                    ? 'text-orange-300 bg-white/10 font-semibold'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                Potražnja (Tražim majstora)
              </button>

              <button
                type="button"
                onClick={() => {
                  handleNavClick();
                  onOpenProviders();
                }}
                className={`w-full text-left px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  activePage === 'providers'
                    ? 'text-orange-300 bg-white/10 font-semibold'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                Ponuda majstora i firmi
              </button>

              <a
                href="#kategorije"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick();
                  onNavigateSection('kategorije');
                }}
                className="block px-3.5 py-2.5 text-sm font-medium text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                Kategorije usluga
              </a>

              <button
                type="button"
                onClick={() => {
                  handleNavClick();
                  onOpenCoverage();
                }}
                className={`w-full text-left px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  activePage === 'coverage'
                    ? 'text-orange-300 bg-white/10 font-semibold'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                O nama i uslugama
              </button>

              <a
                href="#kako-funkcionise"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick();
                  onNavigateSection('kako-funkcionise');
                }}
                className="block px-3.5 py-2.5 text-sm font-medium text-white hover:bg-white/10 rounded-lg transition-colors"
              >
                Kako funkcioniše
              </a>

              <button
                type="button"
                onClick={() => {
                  handleNavClick();
                  onOpenPricing();
                }}
                className={`w-full text-left px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  activePage === 'pricing'
                    ? 'text-orange-300 bg-white/10 font-semibold'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                Cenovnik
              </button>

              <button
                type="button"
                onClick={() => {
                  handleNavClick();
                  onOpenFaq();
                }}
                className={`w-full text-left px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  activePage === 'faq'
                    ? 'text-orange-300 bg-white/10 font-semibold'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                Česta pitanja
              </button>

              <button
                type="button"
                onClick={() => {
                  handleNavClick();
                  onOpenContact();
                }}
                className={`w-full text-left px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  activePage === 'contact'
                    ? 'text-orange-300 bg-white/10 font-semibold'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                Kontakt i podrška
              </button>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
};
