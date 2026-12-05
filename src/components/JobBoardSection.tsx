import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { CATEGORIES } from '../data/initialData';
import { CityAutocompleteInput } from './CityAutocompleteInput';
import { DirectContactActions } from './DirectContactActions';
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

interface JobBoardSectionProps {
  jobs: JobPost[];
  refreshNonce?: number;
  currentUser?: UserProfile | null;
  activeBoardType?: JobBoardType | 'sve';
  selectedCity: string;
  selectedCategory: CategoryId | 'sve';
  previewLimit?: number;
  onBoardTypeChange?: (board: JobBoardType | 'sve') => void;
  onCityChange: (city: string) => void;
  onCategoryChange: (cat: CategoryId | 'sve') => void;
  onOpenSendOffer: (job: JobPost) => void;
  onOpenViewOffers: (job: JobPost) => void;
  onOpenLightbox: (images: string[], index: number, title?: string) => void;
  onRenewJob?: (jobId: string) => void;
  onScrollToPublish: () => void;
  onOpenAllJobsPage?: () => void;
  onOpenProvidersPage?: () => void;
}

export const JobBoardSection: React.FC<JobBoardSectionProps> = ({
  jobs,
  refreshNonce = 0,
  currentUser,
  activeBoardType,
  selectedCity,
  selectedCategory,
  previewLimit,
  onBoardTypeChange,
  onCityChange,
  onCategoryChange,
  onOpenSendOffer,
  onOpenViewOffers,
  onOpenLightbox,
  onRenewJob,
  onScrollToPublish,
  onOpenAllJobsPage,
  onOpenProvidersPage,
}) => {
  const [internalBoard, setInternalBoard] = useState<JobBoardType | 'sve'>(
    'sve'
  );
  const effectiveBoard = activeBoardType ?? internalBoard;
  const setBoard = (nextBoard: JobBoardType | 'sve') => {
    setInternalBoard(nextBoard);
    onBoardTypeChange?.(nextBoard);
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubcategory, setSelectedSubcategory] = useState('');
  const [showAllPreview, setShowAllPreview] = useState(false);

  useEffect(() => {
    setSelectedSubcategory('');
  }, [selectedCategory]);

  useEffect(() => {
    if (refreshNonce > 0) {
      setSearchQuery('');
      setSelectedSubcategory('');
      setShowAllPreview(false);
    }
  }, [refreshNonce]);

  const demandJobs = useMemo(
    () =>
      jobs.filter((job) => {
        if ((job.status || 'active') !== 'active') return false;
        if (effectiveBoard === 'sve') return true;
        return (job.boardType || 'potraznja') === effectiveBoard;
      }),
    [jobs, effectiveBoard]
  );

  const potraznjaCount = useMemo(
    () =>
      jobs.filter(
        (job) =>
          (job.boardType || 'potraznja') === 'potraznja' &&
          (job.status || 'active') === 'active'
      ).length,
    [jobs]
  );

  const ponudaCount = useMemo(
    () =>
      jobs.filter(
        (job) =>
          job.boardType === 'ponuda' &&
          (job.status || 'active') === 'active'
      ).length,
    [jobs]
  );

  const totalActiveCount = potraznjaCount + ponudaCount;

  const categoryNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of CATEGORIES) {
      map[c.id] = c.name;
    }
    return map;
  }, []);

  const availableSubcategories = useMemo(() => {
    if (selectedCategory === 'sve') return [];
    const cat = CATEGORIES.find((c) => c.id === selectedCategory);
    return cat ? cat.subcategories : [];
  }, [selectedCategory]);

  const filteredJobs = useMemo(() => {
    const q = normalizeSerbianSearch(searchQuery);
    const matched = demandJobs.filter((job) => {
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

    return [...matched].sort((a, b) => {
      const aDemo = a.isDemo ? 1 : 0;
      const bDemo = b.isDemo ? 1 : 0;
      if (aDemo !== bDemo) return aDemo - bDemo;
      if (!aDemo && !bDemo) {
        const timeDiff =
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        if (timeDiff !== 0) return timeDiff;
      }
      const aFeat = a.isFeatured ? 1 : 0;
      const bFeat = b.isFeatured ? 1 : 0;
      if (aFeat !== bFeat) return bFeat - aFeat;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [
    demandJobs,
    selectedCity,
    selectedCategory,
    selectedSubcategory,
    searchQuery,
    categoryNameMap,
  ]);

  const realFilteredCount = useMemo(
    () => filteredJobs.filter((j) => !j.isDemo).length,
    [filteredJobs]
  );

  const effectiveLimit = previewLimit
    ? Math.max(previewLimit, realFilteredCount)
    : filteredJobs.length;

  const displayedJobs = useMemo(() => {
    if (!previewLimit || showAllPreview) return filteredJobs;
    return filteredJobs.slice(0, effectiveLimit);
  }, [filteredJobs, previewLimit, showAllPreview, effectiveLimit]);

  const hasActiveFilters =
    selectedCity.trim() !== '' ||
    selectedCategory !== 'sve' ||
    selectedSubcategory !== '' ||
    searchQuery.trim() !== '';

  const resetAllFilters = () => {
    onCityChange('');
    onCategoryChange('sve');
    setSelectedSubcategory('');
    setSearchQuery('');
  };

  return (
    <section
      id="aktivni-oglasi"
      className="py-12 sm:py-16 bg-[#F7F9FC] border-b border-slate-200/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-600 mb-1.5">
              Uživo tabla poslova
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {effectiveBoard === 'ponuda'
                ? 'Aktivne ponude majstora i firmi'
                : effectiveBoard === 'potraznja'
                  ? 'Aktivni oglasi korisnika (Potražnja)'
                  : 'Aktivni oglasi (Potražnja i ponuda)'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-1.5 max-w-2xl">
              {effectiveBoard === 'ponuda'
                ? 'Pregledaj registrovane majstore i firme iz komšiluka i zatraži ponudu za svoj posao.'
                : effectiveBoard === 'potraznja'
                  ? 'Pregledaj aktuelne zahteve iz komšiluka i pošalji svoju ponudu sa ukupnom cenom u dinarima.'
                  : 'Pregledaj sve aktuelne oglase na jednom mestu — i zahteve korisnika i ponude majstora ili firmi.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="text-sm text-slate-600 tabular-nums">
              Ukupno{' '}
              <span className="font-semibold text-slate-900">
                {filteredJobs.length}
              </span>{' '}
              oglasa
            </div>
            {(effectiveBoard === 'ponuda' ? onOpenProvidersPage : onOpenAllJobsPage) && (
              <button
                type="button"
                onClick={
                  effectiveBoard === 'ponuda'
                    ? onOpenProvidersPage
                    : onOpenAllJobsPage
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#14366E] hover:bg-[#0F2A57] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Svi oglasi po sekcijama</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Board Switcher: Svi aktivni oglasi vs Potražnja vs Ponuda majstora */}
        <div className="flex flex-wrap items-center gap-2 mb-5">
          <button
            type="button"
            onClick={() => setBoard('sve')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
              effectiveBoard === 'sve'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            Svi aktivni oglasi · {totalActiveCount}
          </button>
          <button
            type="button"
            onClick={() => setBoard('potraznja')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
              effectiveBoard === 'potraznja'
                ? 'bg-[#F97316] text-white border-[#F97316]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            Potražnja (Tražim majstora) · {potraznjaCount}
          </button>
          <button
            type="button"
            onClick={() => setBoard('ponuda')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
              effectiveBoard === 'ponuda'
                ? 'bg-[#14366E] text-white border-[#14366E]'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            Ponuda majstora i firmi · {ponudaCount}
          </button>
        </div>

        {/* Filter Toolbar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 mb-7">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center">
            {/* Search */}
            <div className="md:col-span-4 min-w-0 relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pretraži poslove ili potkategorije..."
                aria-label="Pretraži aktivne oglase"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] pl-10 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            {/* City Free-Text Autocomplete Filter */}
            <CityAutocompleteInput
              className="md:col-span-4 min-w-0"
              value={selectedCity}
              onChange={onCityChange}
              placeholder="Počni da kucaš grad..."
              ariaLabel="Filtriraj po gradu ili mestu"
              variant="filter"
              showClearButton
              inputClassName="bg-[#F8FAFC] py-2 focus:bg-white"
            />

            {/* Category + Optional Subcategory Select + Reset */}
            <div className="md:col-span-4 min-w-0 flex flex-wrap sm:flex-nowrap items-center gap-2">
              <SlidersHorizontal
                className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block"
                aria-hidden="true"
              />
              <select
                value={selectedCategory}
                onChange={(e) =>
                  onCategoryChange(e.target.value as CategoryId | 'sve')
                }
                aria-label="Filter po kategoriji"
                className="w-full min-w-0 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-800 focus:bg-white focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              >
                <option value="sve">Sve kategorije</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              {availableSubcategories.length > 0 && (
                <select
                  value={selectedSubcategory}
                  onChange={(e) => setSelectedSubcategory(e.target.value)}
                  aria-label="Filter po potkategoriji"
                  className="w-full min-w-0 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm text-slate-800 focus:bg-white focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  <option value="">Sve potkategorije</option>
                  {availableSubcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              )}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-3 py-2 text-xs font-medium text-orange-700 hover:text-orange-800 hover:bg-orange-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Poništi
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Job Cards Grid / List */}
        {filteredJobs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <h3 className="font-display text-lg font-semibold text-slate-900">
              Nema aktivnih oglasa za izabrane filtere
            </h3>
            <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
              Pokušaj da promeniš grad, kategoriju ili potkategoriju, ili budi prvi koji će objaviti novi oglas.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Prikaži sve oglase
                </button>
              )}
              <button
                type="button"
                onClick={onScrollToPublish}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg transition-colors cursor-pointer"
              >
                Objavi novi oglas
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {displayedJobs.map((job) => {
                const acceptedOffer = job.offers.find((o) => o.accepted);
                const isFeatured = Boolean(job.isFeatured);
                const isDemo = Boolean(job.isDemo);
                const isProviderAd = job.boardType === 'ponuda';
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
                        {/* Clean unboxed metadata line */}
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
                              isProviderAd
                                ? 'bg-blue-50 text-[#14366E] border-blue-200'
                                : 'bg-orange-50 text-[#EA580C] border-orange-200'
                            }`}
                          >
                            {isProviderAd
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
                          {job.packageType === 'biznis' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-[#14366E] border border-blue-200 text-[11px] font-semibold whitespace-nowrap shrink-0">
                              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                              Proveren poslodavac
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
                              key={`${job.id}-board-img-${idx}`}
                              type="button"
                              onClick={() =>
                                onOpenLightbox(job.images!, idx, job.title)
                              }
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
                              {isProviderAd
                                ? 'Cena usluge od: '
                                : 'Okvirni budžet: '}
                              <strong className="font-display font-bold text-slate-900 tabular-nums">
                                {formatRsd(job.budgetRsd)}
                              </strong>
                            </span>
                          ) : (
                            <span className="font-medium text-slate-700">
                              {isProviderAd
                                ? 'Cena po dogovoru'
                                : 'Ponude po dogovoru'}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                          {isProviderAd && (
                            <Phone className="w-3 h-3 text-slate-400" aria-hidden="true" />
                          )}
                          <span>
                            {isProviderAd ? 'Kontakt: ' : 'Objavio/la: '}
                            <strong className="font-medium text-slate-700">
                              {job.contact}
                            </strong>
                          </span>
                        </span>
                      </div>

                      <DirectContactActions job={job} />

                      {!isProviderAd && acceptedOffer && (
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
                        <button
                          type="button"
                          onClick={() => onOpenViewOffers(job)}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Eye className="w-4 h-4 text-slate-500" aria-hidden="true" />
                          <span className="tabular-nums">
                            {isDemo
                              ? `Primer ponuda (${job.offers.length})`
                              : isProviderAd
                                ? `Upiti (${Math.max(job.offersCount ?? 0, job.offers.length)})`
                                : `Pogledaj ponude (${Math.max(job.offersCount ?? 0, job.offers.length)})`}
                          </span>
                        </button>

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
                              {isProviderAd
                                ? 'Pošalji upit majstoru'
                                : 'Pošalji ponudu'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {previewLimit && filteredJobs.length > effectiveLimit && (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllPreview((prev) => !prev)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#14366E] bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                >
                  <span>
                    {showAllPreview
                      ? 'Prikaži manje oglasa'
                      : `Prikaži sve aktivne oglase (${filteredJobs.length})`}
                  </span>
                </button>
              </div>
            )}
          </>
        )}

        {(onOpenAllJobsPage || onOpenProvidersPage) && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {onOpenAllJobsPage && (
              <button
                type="button"
                onClick={onOpenAllJobsPage}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm sm:text-base font-semibold text-white bg-[#14366E] hover:bg-[#0F2A57] rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <span>Potražnja: svi oglasi po sekcijama ({potraznjaCount})</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            {onOpenProvidersPage && (
              <button
                type="button"
                onClick={onOpenProvidersPage}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm sm:text-base font-semibold text-[#14366E] bg-white hover:bg-orange-50 border border-slate-300 hover:border-[#F97316] rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <span>Ponuda majstora i firmi ({ponudaCount})</span>
                <ArrowRight className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
