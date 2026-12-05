import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { CATEGORIES } from '../data/initialData';
import { CategoryId, JobPost } from '../types/poslomat';
import { CategoryIcon } from './CategoryIcon';

interface CategoriesSectionProps {
  jobs?: JobPost[];
  onSelectCategory: (categoryId: CategoryId) => void;
}

export const CategoriesSection: React.FC<CategoriesSectionProps> = ({
  jobs = [],
  onSelectCategory,
}) => {
  const countsByCategory = useMemo(() => {
    const demandJobs = jobs.filter(
      (job) =>
        (job.boardType || 'potraznja') === 'potraznja' &&
        (job.status || 'active') === 'active'
    );
    const categoriesWithRealAds = new Set<CategoryId>();
    for (const job of demandJobs) {
      if (!job.isDemo) {
        categoriesWithRealAds.add(job.category);
      }
    }
    const counts: Record<string, number> = {};
    for (const job of demandJobs) {
      if (job.isDemo && categoriesWithRealAds.has(job.category)) continue;
      counts[job.category] = (counts[job.category] || 0) + 1;
    }
    return counts;
  }, [jobs]);

  return (
    <section
      id="kategorije"
      className="py-12 sm:py-16 bg-white border-b border-slate-200/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-8 sm:mb-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-orange-600 mb-1.5">
            Kategorije usluga · {CATEGORIES.length} oblasti
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            Od čeličnih konstrukcija i građevine do sitne komšijske pomoći
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-2">
            Izaberi jednu od {CATEGORIES.length} konkretnih sekcija da odmah pregledaš aktivne oglase ili objaviš svoj zadatak.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CATEGORIES.map((category) => {
            const activeCount = countsByCategory[category.id] || 0;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onSelectCategory(category.id)}
                className="group text-left bg-[#F8FAFC] hover:bg-white border border-slate-200 hover:border-orange-300 rounded-xl p-5 transition-colors flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <div className="w-10 h-10 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center group-hover:bg-[#F97316] group-hover:text-white transition-colors">
                      <CategoryIcon categoryId={category.id} className="w-5 h-5" />
                    </div>
                    {activeCount > 0 && (
                      <span className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md bg-orange-50 text-[#EA580C] border border-orange-200/80">
                        {activeCount} {activeCount === 1 ? 'oglas' : 'oglasa'}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 leading-snug">
                    {category.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-1.5">
                    {category.description}
                  </p>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 group-hover:text-orange-700">
                  <span>Pogledaj oglase</span>
                  <ArrowRight
                    className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
