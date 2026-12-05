import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  LayoutGrid,
  Lock,
  Phone,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { CATEGORIES } from '../data/initialData';
import {
  CategoryId,
  EXPIRY_REMINDER_DAYS,
  formatRelativeSerbianTime,
  formatRsd,
  getAdRemainingDays,
  JobBoardType,
  JobPost,
  matchesCityQuery,
  normalizeSerbianSearch,
  UserProfile,
} from '../types/poslomat';
import { CategoryIcon } from './CategoryIcon';
import { CityAutocompleteInput } from './CityAutocompleteInput';
import { DirectContactActions } from './DirectContactActions';

const PAGE_SIZE = 10;

interface ActiveJobsPageProps {
  boardType: JobBoardType;
  jobs: JobPost[];
  refreshNonce?: number;
  currentUser?: UserProfile | null;
  selectedCity: string;
  selectedCategory: CategoryId | 'sve';
  onCityChange: (city: string) => void;
  onCategoryChange: (cat: CategoryId | 'sve') => void;
  onOpenSendOffer: (job: JobPost) => void;
  onOpenViewOffers: (job: JobPost) => void;
  onOpenLightbox: (images: string[], index: number, title?: string) => void;
  onRenewJob?: (jobId: string) => void;
  onBackHome: () => void;
  onPublishFocus: (
    preselectCategory?: CategoryId,
    preselectBoard?: JobBoardType
  ) => void;
}

export const ActiveJobsPage: React.FC<ActiveJobsPageProps> = ({
  boardType,
  jobs,
  refreshNonce = 0,
  currentUser,
  selectedCity,
  selectedCategory,
  onCityChange,
  onCategoryChange,
  onOpenSendOffer,
  onOpenViewOffers,
  onOpenLightbox,
  onRenewJob,
  onBackHome,
  onPublishFocus,
}) => {
  const isProviderBoard = boardType === 'ponuda';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState('');
  const [sectionDropdownOpen, setSectionDropdownOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const sectionDropdownRef = useRef<HTMLDivElement | null>(null);
  const adsListTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedSubcategory('');
  }, [boardType, selectedCategory]);

  useEffect(() => {
    setCurrentPage(1);
  }, [boardType, selectedCategory, selectedSubcategory, selectedCity, searchQuery]);

  useEffect(() => {
    if (refreshNonce > 0) {
      setSearchQuery('');
      setSelectedSubcategory('');
      setCurrentPage(1);
    }
  }, [refreshNonce]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        sectionDropdownRef.current &&
        !sectionDropdownRef.current.contains(e.target as Node)
      ) {
        setSectionDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSectionDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const boardJobs = useMemo(
    () =>
      jobs.filter(
        (job) =>
          (job.boardType || 'potraznja') === boardType &&
          (job.status || 'active') === 'active'
      ),
    [jobs, boardType]
  );

  // Sekcije koje već imaju bar jedan pravi oglas na ovoj tabli (u njima sakrivamo demo primere)
  const sectionsWithRealAds = useMemo(() => {
    const set = new Set<CategoryId>();
    for (const job of boardJobs) {
      if (!job.isDemo) {
        set.add(job.category);
      }
    }
    return set;
  }, [boardJobs]);

  const effectiveJobs = useMemo(
    () =>
      boardJobs.filter(
        (job) => !(job.isDemo && sectionsWithRealAds.has(job.category))
      ),
    [boardJobs, sectionsWithRealAds]
  );

  const categoryNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of CATEGORIES) {
      map[c.id] = c.name;
    }
    return map;
  }, []);

  const sortJobsPriority = (list: JobPost[]): JobPost[] => {
    return [...list].sort((a, b) => {
      // 1. Pravi oglasi uvek ispred demo primera
      const aDemo = a.isDemo ? 1 : 0;
      const bDemo = b.isDemo ? 1 : 0;
      if (aDemo !== bDemo) return aDemo - bDemo;

      // 2. Među pravim oglasima uvek najnoviji na samom vrhu liste
      if (!aDemo && !bDemo) {
        const timeDiff =
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        if (timeDiff !== 0) return timeDiff;
      }

      // 3. Istaknuti oglasi i zatim najnoviji
      const aFeat = a.isFeatured ? 1 : 0;
      const bFeat = b.isFeatured ? 1 : 0;
      if (aFeat !== bFeat) return bFeat - aFeat;

      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  };

  const filteredJobs = useMemo(() => {
    const q = normalizeSerbianSearch(searchQuery);
    const matched = effectiveJobs.filter((job) => {
      if (!matchesCityQuery(job.city, job.municipality, selectedCity)) {
        return false;
      }
      if (selectedCategory !== 'sve' && job.category !== selectedCategory) {
        return false;
      }
      if (selectedSubcategory && (job.subcategory || '') !== selectedSubcategory) {
        return false;
      }
      if (q) {
        const haystack = normalizeSerbianSearch(
          `${job.title} ${job.description} ${job.city} ${
            job.municipality || ''
          } ${categoryNameMap[job.category] || ''} ${job.subcategory || ''}`
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return sortJobsPriority(matched);
  }, [
    effectiveJobs,
    selectedCity,
    selectedCategory,
    selectedSubcategory,
    searchQuery,
    categoryNameMap,
  ]);

  const cityFilteredCountByCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of CATEGORIES) {
      counts[c.id] = 0;
    }
    for (const job of effectiveJobs) {
      if (matchesCityQuery(job.city, job.municipality, selectedCity)) {
        counts[job.category] = (counts[job.category] || 0) + 1;
      }
    }
    return counts;
  }, [effectiveJobs, selectedCity]);

  const selectedCategoryInfo = useMemo(
    () =>
      selectedCategory === 'sve'
        ? null
        : CATEGORIES.find((c) => c.id === selectedCategory) || null,
    [selectedCategory]
  );

  const subcategoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!selectedCategoryInfo) return counts;
    for (const sub of selectedCategoryInfo.subcategories) {
      counts[sub] = 0;
    }
    for (const job of effectiveJobs) {
      if (
        job.category === selectedCategoryInfo.id &&
        matchesCityQuery(job.city, job.municipality, selectedCity) &&
        job.subcategory
      ) {
        counts[job.subcategory] = (counts[job.subcategory] || 0) + 1;
      }
    }
    return counts;
  }, [effectiveJobs, selectedCategoryInfo, selectedCity]);

  const hasActiveFilters =
    selectedCity.trim() !== '' ||
    selectedCategory !== 'sve' ||
    selectedSubcategory !== '' ||
    searchQuery.trim() !== '';

  // Paginacija (maksimalno 10 oglasa po stranici)
  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedJobs = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredJobs.slice(start, start + PAGE_SIZE);
  }, [filteredJobs, safePage]);

  const handlePageChange = (page: number) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    adsListTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleResetFilters = () => {
    onCityChange('');
    onCategoryChange('sve');
    setSelectedSubcategory('');
    setSearchQuery('');
    setSectionDropdownOpen(false);
    setCurrentPage(1);
  };

  const handleBackToAllSections = () => {
    onCategoryChange('sve');
    setSelectedSubcategory('');
    setSearchQuery('');
    setCurrentPage(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderJobCard = (job: JobPost) => {
    const acceptedOffer = job.offers.find((o) => o.accepted);
    const isFeatured = Boolean(job.isFeatured);
    const isDemo = Boolean(job.isDemo);
    const isVerifiedFirm = Boolean(
      job.verifiedFirm || job.packageType === 'biznis'
    );
    const remainingDays = getAdRemainingDays(job);
    const isExpiringSoon =
      !isDemo &&
      remainingDays !== null &&
      remainingDays <= EXPIRY_REMINDER_DAYS;
    const canRenew =
      isExpiringSoon &&
      Boolean(onRenewJob) &&
      ((!job.ownerId && !job.authorUid) ||
        currentUser?.id === job.ownerId ||
        currentUser?.id === job.authorUid);

    return (
      <article
        key={job.id}
        className={`rounded-xl p-5 sm:p-6 flex flex-col justify-between transition-colors ${
          isFeatured
            ? 'bg-gradient-to-br from-amber-50/55 via-white to-blue-50/45 border-2 border-amber-400 ring-1 ring-amber-200/70 shadow-xs'
            : 'bg-white border border-slate-200 hover:border-slate-300'
        }`}
      >
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">
                {job.city}
                {job.municipality ? `, ${job.municipality}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {categoryNameMap[job.category] || 'Ostalo'}
                {job.subcategory ? ` · ${job.subcategory}` : ''}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {formatRelativeSerbianTime(job.createdAt)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                  isProviderBoard
                    ? 'bg-blue-50 text-[#14366E] border-blue-200'
                    : 'bg-orange-50 text-[#EA580C] border-orange-200'
                }`}
              >
                {isProviderBoard
                  ? 'Nudim usluge · Majstor / Firma'
                  : 'Tražim majstora / pomoć'}
              </span>
              {isDemo ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold whitespace-nowrap shrink-0">
                  <Lock className="w-3 h-3 text-slate-500" aria-hidden="true" />
                  Primer · Zaključano
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold whitespace-nowrap shrink-0">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                  Aktivan
                </span>
              )}
              {isFeatured && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold tracking-wide whitespace-nowrap shrink-0">
                  <Star
                    className="w-3 h-3 fill-amber-500 text-amber-600"
                    aria-hidden="true"
                  />
                  ISTAKNUTO
                </span>
              )}
              {isVerifiedFirm && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    isProviderBoard
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-blue-50 text-[#14366E] border border-blue-200'
                  }`}
                >
                  {isProviderBoard ? (
                    <BadgeCheck className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  )}
                  {isProviderBoard ? 'Proverena firma' : 'Proveren poslodavac'}
                </span>
              )}
            </div>
          </div>

          <h3 className="font-display text-lg sm:text-[19px] font-bold text-slate-900 leading-snug">
            {job.title}
          </h3>

          <p className="text-sm text-slate-600 leading-relaxed mt-2">
            {job.description}
          </p>

          {job.images && job.images.length > 0 && (
            <div className="mt-3.5 grid grid-cols-3 gap-2">
              {job.images.slice(0, 3).map((src, idx) => (
                <button
                  key={`${job.id}-img-${idx}`}
                  type="button"
                  onClick={() => onOpenLightbox(job.images!, idx, job.title)}
                  aria-label={`Uvećaj fotografiju ${idx + 1} za ${job.title}`}
                  className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 hover:border-[#F97316] bg-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500/30 cursor-pointer"
                >
                  <img
                    src={src}
                    alt={`${job.title} — fotografija ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 space-y-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-sm">
              {job.budgetRsd && job.budgetRsd > 0 ? (
                <span className="text-slate-600">
                  {isProviderBoard ? 'Cena usluge od: ' : 'Okvirni budžet: '}
                  <strong className="font-display font-bold text-slate-900 tabular-nums">
                    {formatRsd(job.budgetRsd)}
                  </strong>
                </span>
              ) : (
                <span className="font-medium text-slate-700">
                  {isProviderBoard ? 'Cena po dogovoru' : 'Ponude po dogovoru'}
                </span>
              )}
            </div>
            <span className="text-xs text-slate-500 inline-flex items-center gap-1">
              {isProviderBoard && (
                <Phone className="w-3 h-3 text-slate-400" aria-hidden="true" />
              )}
              <span>
                {isProviderBoard ? 'Kontakt: ' : 'Objavio/la: '}
                <strong className="font-medium text-slate-700">{job.contact}</strong>
              </span>
            </span>
          </div>

          <DirectContactActions job={job} />

          {!isProviderBoard && acceptedOffer && (
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200/80 rounded-lg px-3 py-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Prihvaćena ponuda: {acceptedOffer.bidderName} (
                <span className="tabular-nums font-semibold">
                  {formatRsd(acceptedOffer.priceRsd)}
                </span>
                )
              </span>
            </div>
          )}

          {canRenew && onRenewJob && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-amber-950">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                <span>
                  {remainingDays !== null && remainingDays <= 0
                    ? 'Oglas je istekao'
                    : remainingDays === 1
                      ? 'Oglas ističe za 1 dan'
                      : `Oglas ističe za ${remainingDays} dana`}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onRenewJob(job.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#14366E] hover:bg-[#0F2A57] rounded-md transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                <span>Obnovi besplatno</span>
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {!isProviderBoard && (
              <button
                type="button"
                onClick={() => onOpenViewOffers(job)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span className="tabular-nums">
                  {isDemo
                    ? `Primer ponuda (${job.offers.length})`
                    : `Pogledaj ponude (${Math.max(job.offersCount ?? 0, job.offers.length)})`}
                </span>
              </button>
            )}

            {isProviderBoard && !isDemo && (
              <button
                type="button"
                onClick={() => onOpenViewOffers(job)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Eye className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span className="tabular-nums">
                  Upiti ({Math.max(job.offersCount ?? 0, job.offers.length)})
                </span>
              </button>
            )}

            {isDemo ? (
              <button
                type="button"
                disabled
                title="Ovo je demonstracioni primer oglasa. Prijave su zaključane."
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-500 bg-slate-100 border border-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-not-allowed ml-auto"
              >
                <Lock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span>Prijave zaključane</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenSendOffer(job)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ml-auto"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isProviderBoard ? 'Pošalji upit majstoru' : 'Pošalji ponudu'}
                </span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const renderPagination = () => {
    if (filteredJobs.length <= PAGE_SIZE) return null;
    const pages = Array.from({ length: totalPages }, (_, idx) => idx + 1);

    return (
      <nav
        aria-label="Navigacija po stranicama oglasa"
        className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3"
      >
        <p className="text-xs sm:text-sm text-slate-600 tabular-nums">
          Stranica <strong className="text-slate-900">{safePage}</strong> od{' '}
          <strong className="text-slate-900">{totalPages}</strong> (prikazano{' '}
          {paginatedJobs.length} od {filteredJobs.length} oglasa)
        </p>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={safePage === 1}
            onClick={() => handlePageChange(safePage - 1)}
            className="px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            ← Prethodna
          </button>

          {pages.map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              onClick={() => handlePageChange(pageNum)}
              aria-current={pageNum === safePage ? 'page' : undefined}
              className={`min-w-9 px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors tabular-nums cursor-pointer ${
                pageNum === safePage
                  ? 'bg-[#F97316] border-[#F97316] text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {pageNum}
            </button>
          ))}

          <button
            type="button"
            disabled={safePage === totalPages}
            onClick={() => handlePageChange(safePage + 1)}
            className="px-3 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            Sledeća →
          </button>
        </div>
      </nav>
    );
  };

  // =========================================================================
  // POSEBNA PODSTRANICA ZA IZABRANU SEKCIJU
  // =========================================================================
  if (selectedCategoryInfo) {
    return (
      <div className="bg-[#F7F9FC] min-h-[75vh]">
        <section className="bg-white border-b border-slate-200/80 py-8 sm:py-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleBackToAllSections}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-semibold text-[#14366E] bg-slate-50 hover:bg-orange-50 hover:text-[#EA580C] border border-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>← Nazad na sve sekcije</span>
              </button>

              <button
                type="button"
                onClick={() => onPublishFocus(selectedCategoryInfo.id, boardType)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isProviderBoard
                    ? '+ Objavi uslugu u ovoj sekciji'
                    : '+ Objavi oglas u ovoj sekciji'}
                </span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center shrink-0 ${
                  isProviderBoard
                    ? 'bg-blue-100 text-[#14366E]'
                    : 'bg-orange-100 text-[#EA580C]'
                }`}
              >
                <CategoryIcon
                  categoryId={selectedCategoryInfo.id}
                  className="w-7 h-7"
                />
              </div>
              <div className="space-y-1">
                <p
                  className={`text-xs font-semibold uppercase tracking-wider ${
                    isProviderBoard ? 'text-[#14366E]' : 'text-orange-600'
                  }`}
                >
                  {isProviderBoard ? 'Ponuda majstora i firmi' : 'Potražnja klijenata'} ·{' '}
                  {filteredJobs.length}{' '}
                  {filteredJobs.length === 1 ? 'aktivan oglas' : 'aktivnih oglasa'}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                  {selectedCategoryInfo.name}
                </h1>
                <p className="text-sm sm:text-base text-slate-600 max-w-3xl">
                  {selectedCategoryInfo.description}
                </p>
              </div>
            </div>

            {/* Traka za pretragu po gradu i ključnoj reči unutar izabrane sekcije */}
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-end gap-3.5">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="section-city-input"
                  className="block text-xs font-semibold text-slate-600 mb-1.5"
                >
                  Pretraga po gradu ili mestu
                </label>
                <CityAutocompleteInput
                  id="section-city-input"
                  value={selectedCity}
                  onChange={onCityChange}
                  placeholder="Počni da kucaš grad..."
                  variant="filter"
                  showClearButton
                />
              </div>

              <div className="flex-1 min-w-0">
                <label
                  htmlFor="section-keyword-input"
                  className="block text-xs font-semibold text-slate-600 mb-1.5"
                >
                  Pretraga unutar sekcije (opciono)
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="section-keyword-input"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Ključna reč u ovoj sekciji..."
                    className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              {(selectedCity.trim() !== '' ||
                searchQuery.trim() !== '' ||
                selectedSubcategory !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    onCityChange('');
                    setSelectedSubcategory('');
                    setSearchQuery('');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Resetuj pretragu</span>
                </button>
              )}
            </div>

            {/* Filter po potkategorijama izabrane sekcije */}
            {selectedCategoryInfo.subcategories.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-600">
                  Filtriraj po potkategoriji:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSubcategory('')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      selectedSubcategory === ''
                        ? isProviderBoard
                          ? 'bg-[#14366E] text-white border-[#14366E]'
                          : 'bg-[#F97316] text-white border-[#F97316]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    Sve potkategorije
                  </button>
                  {selectedCategoryInfo.subcategories.map((sub) => {
                    const count = subcategoryCounts[sub] || 0;
                    const active = selectedSubcategory === sub;
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() =>
                          setSelectedSubcategory(active ? '' : sub)
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? isProviderBoard
                              ? 'bg-[#14366E] text-white border-[#14366E]'
                              : 'bg-[#F97316] text-white border-[#F97316]'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {sub}
                        {count > 0 ? ` (${count})` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        <section ref={adsListTopRef} className="py-10 sm:py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            {paginatedJobs.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-xl px-6 py-12 text-center space-y-3">
                <p className="font-display text-lg font-semibold text-slate-900">
                  Trenutno nema aktivnih oglasa u sekciji „{selectedCategoryInfo.name}“
                  {selectedCity.trim() !== ''
                    ? ` za mesto „${selectedCity.trim()}“`
                    : ''}
                  .
                </p>
                <p className="text-sm text-slate-600 max-w-lg mx-auto">
                  {isProviderBoard
                    ? 'Budi prvi majstor ili firma koji će objaviti svoju ponudu usluga u ovoj oblasti i istakni svoj kontakt klijentima.'
                    : 'Budi prvi koji će objaviti zahtev u ovoj oblasti i primi ponude od majstora i ljudi iz okoline.'}
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleBackToAllSections}
                    className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    ← Nazad na sve sekcije
                  </button>
                  <button
                    type="button"
                    onClick={() => onPublishFocus(selectedCategoryInfo.id, boardType)}
                    className="px-4 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg cursor-pointer"
                  >
                    {isProviderBoard
                      ? '+ Objavi uslugu u ovoj sekciji'
                      : '+ Objavi oglas u ovoj sekciji'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {paginatedJobs.map((job) => renderJobCard(job))}
                </div>
                {renderPagination()}
              </>
            )}
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // GLAVNI PRIKAZ STRANICE „AKTIVNI OGLASI“ (17 KARTICA SEKCIJA ILI PRETRAGA)
  // =========================================================================
  const isSearchingAcrossAll = searchQuery.trim() !== '';

  return (
    <div className="bg-[#F7F9FC] min-h-[75vh]">
      <section className="bg-white border-b border-slate-200/80 py-8 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-5">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#14366E] hover:text-[#F97316] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Nazad na početnu stranu</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div>
              <p
                className={`text-xs font-semibold uppercase tracking-wider mb-1.5 ${
                  isProviderBoard ? 'text-[#14366E]' : 'text-orange-600'
                }`}
              >
                {isProviderBoard
                  ? `Ponuda majstora i firmi · ${CATEGORIES.length} sekcija za celu Srbiju`
                  : `Potražnja (Tražim majstora) · ${CATEGORIES.length} sekcija za celu Srbiju`}
              </p>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                {isProviderBoard
                  ? 'Ponuda majstora, zanatlija i firmi'
                  : 'Potražnja — Aktivni oglasi klijenata'}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-2xl">
                {isProviderBoard
                  ? 'Izaberi sekciju iz mreže ispod ili pretraži majstore, zanatlije i firme koji nude svoje usluge u tvom gradu.'
                  : 'Izaberi sekciju iz mreže ispod ili pretraži poslove gde klijenti traže pomoć majstora i ljudi iz Srbije.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <div className="text-sm text-slate-600 bg-slate-100 px-3.5 py-2 rounded-lg tabular-nums">
                {isProviderBoard ? 'Aktivnih ponuda: ' : 'Aktivno oglasa: '}
                <strong className="text-slate-900 font-bold">
                  {filteredJobs.length}
                </strong>
                {hasActiveFilters ? ` od ${effectiveJobs.length}` : ''}
              </div>
              <button
                type="button"
                onClick={() => onPublishFocus(undefined, boardType)}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isProviderBoard ? 'Objavi svoju uslugu' : 'Objavi novi oglas'}
                </span>
              </button>
            </div>
          </div>

          {/* Čista traka za pretragu (Ključna reč + Grad/Mesto sa predlozima + Sekcija dropdown + Resetuj filtere) */}
          <div className="mt-7 bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 sm:p-5">
            <div className="flex flex-col lg:flex-row lg:items-end gap-3.5">
              {/* Pretraga po ključnoj reči */}
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="active-jobs-search"
                  className="block text-xs font-semibold text-slate-600 mb-1.5"
                >
                  Pretraga po ključnoj reči
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="active-jobs-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Pretraži (npr. kapija, oluk, behaton, ogledalo, pas)..."
                    className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>
              </div>

              {/* Slobodno polje za grad ili mesto sa predlozima */}
              <div className="w-full lg:w-64 shrink-0">
                <label
                  htmlFor="active-jobs-city-input"
                  className="block text-xs font-semibold text-slate-600 mb-1.5"
                >
                  Grad ili mesto
                </label>
                <CityAutocompleteInput
                  id="active-jobs-city-input"
                  value={selectedCity}
                  onChange={onCityChange}
                  placeholder="Počni da kucaš grad..."
                  variant="filter"
                  showClearButton
                />
              </div>

              {/* Padajući meni za izbor sekcije sa ikonicom i nazivom */}
              <div
                ref={sectionDropdownRef}
                className="w-full lg:w-76 shrink-0 relative"
              >
                <span
                  id="active-jobs-section-label"
                  className="block text-xs font-semibold text-slate-600 mb-1.5"
                >
                  Izaberi sekciju
                </span>
                <button
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={sectionDropdownOpen}
                  aria-labelledby="active-jobs-section-label"
                  onClick={() => setSectionDropdownOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 hover:border-slate-300 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-orange-100 text-[#EA580C] flex items-center justify-center shrink-0">
                      <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span className="truncate">
                      Sve sekcije ({CATEGORIES.length})
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      sectionDropdownOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {sectionDropdownOpen && (
                  <ul
                    role="listbox"
                    aria-labelledby="active-jobs-section-label"
                    className="absolute z-30 left-0 right-0 mt-1.5 max-h-80 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl p-1.5 space-y-0.5"
                  >
                    <li role="option" aria-selected={selectedCategory === 'sve'}>
                      <button
                        type="button"
                        onClick={() => {
                          onCategoryChange('sve');
                          setSectionDropdownOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-sm bg-orange-50 text-[#EA580C] font-semibold cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <span className="truncate">
                            Sve sekcije ({CATEGORIES.length})
                          </span>
                        </span>
                        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </li>

                    {CATEGORIES.map((cat) => {
                      const countInCat = cityFilteredCountByCategory[cat.id] || 0;
                      return (
                        <li key={cat.id} role="option" aria-selected={false}>
                          <button
                            type="button"
                            onClick={() => {
                              onCategoryChange(cat.id);
                              setSectionDropdownOpen(false);
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs sm:text-sm text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span className="w-7 h-7 rounded-full bg-orange-100 text-[#EA580C] flex items-center justify-center shrink-0">
                                <CategoryIcon
                                  categoryId={cat.id}
                                  className="w-3.5 h-3.5"
                                />
                              </span>
                              <span className="truncate">{cat.name}</span>
                            </span>
                            <span className="text-xs text-slate-400 tabular-nums shrink-0">
                              {countInCat}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Dugme Resetuj filtere kada je nešto izabrano */}
              {hasActiveFilters && (
                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    <span>Resetuj filtere</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section ref={adsListTopRef} className="py-10 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {!isSearchingAcrossAll ? (
            /* Samo uredna mreža od 17 kartica sekcija (bez ređanja svih oglasa ispod) */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900">
                    Izaberi sekciju ({CATEGORIES.length})
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    Klikni na bilo koju sekciju da otvoriš oglase iz te oblasti.
                  </p>
                </div>
                {selectedCity.trim() !== '' && (
                  <span className="text-xs font-semibold text-[#14366E] bg-blue-50 border border-blue-200 px-3 py-1 rounded-lg">
                    Broj oglasa za mesto: {selectedCity.trim()}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {CATEGORIES.map((cat) => {
                  const countInCat = cityFilteredCountByCategory[cat.id] || 0;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        onCategoryChange(cat.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="group text-left bg-white hover:bg-orange-50/35 border border-slate-200 hover:border-[#F97316] rounded-xl p-4 sm:p-5 transition-all shadow-2xs hover:shadow-sm flex items-center gap-3.5 cursor-pointer"
                    >
                      <div
                        className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          isProviderBoard
                            ? 'bg-blue-100 text-[#14366E] group-hover:bg-[#14366E] group-hover:text-white'
                            : 'bg-orange-100 text-[#EA580C] group-hover:bg-[#F97316] group-hover:text-white'
                        }`}
                      >
                        <CategoryIcon categoryId={cat.id} className="w-5 h-5" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <h3 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 group-hover:text-[#EA580C] transition-colors truncate">
                          {cat.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {cat.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-semibold tabular-nums px-2.5 py-1 rounded-md whitespace-nowrap ${
                            countInCat > 0
                              ? 'bg-orange-50 text-[#EA580C] border border-orange-200/80'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {countInCat}{' '}
                          {countInCat === 1 ? 'oglas' : 'oglasa'}
                        </span>
                        <ChevronRight
                          className="w-4 h-4 text-slate-400 group-hover:text-[#F97316] group-hover:translate-x-0.5 transition-all shrink-0"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Rezultati kada korisnik ukuca nešto u pretragu */
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-[#14366E] bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>← Nazad na sve sekcije</span>
                  </button>
                  <div>
                    <h2 className="font-display text-xl font-bold text-slate-900">
                      Rezultati pretrage za „{searchQuery.trim()}“
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Pronađeno {filteredJobs.length}{' '}
                      {filteredJobs.length === 1 ? 'oglas' : 'oglasa'}
                      {selectedCity.trim() !== ''
                        ? ` za mesto „${selectedCity.trim()}“`
                        : ''}
                    </p>
                  </div>
                </div>
              </div>

              {paginatedJobs.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-xl px-6 py-10 text-center space-y-3">
                  <p className="font-display text-lg font-semibold text-slate-900">
                    Nema oglasa koji odgovaraju pojmu „{searchQuery.trim()}“
                  </p>
                  <p className="text-sm text-slate-600">
                    Pokušaj sa drugom ključnom rečju ili resetuj filtere da pregledaš svih {CATEGORIES.length} sekcija.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-4 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg cursor-pointer"
                  >
                    Resetuj filtere
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {paginatedJobs.map((job) => renderJobCard(job))}
                  </div>
                  {renderPagination()}
                </>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
