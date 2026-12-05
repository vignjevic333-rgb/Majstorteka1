import React, { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { FAQ_ITEMS } from '../data/initialData';
import { normalizeSerbianSearch } from '../types/poslomat';

export const FaqSection: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredItems = useMemo(() => {
    const q = normalizeSerbianSearch(searchQuery);
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (item) =>
        normalizeSerbianSearch(item.question).includes(q) ||
        normalizeSerbianSearch(item.answer).includes(q)
    );
  }, [searchQuery]);

  return (
    <section id="faq" className="py-12 sm:py-16 bg-white border-b border-slate-200/80">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-600 mb-1.5">
              Baza znanja · Pitanja i odgovori
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Najčešća pitanja i uputstva
            </h1>
            <p className="text-sm sm:text-base text-slate-600 mt-2">
              Sve što treba da znate o objavi oglasa, slanju ponuda u RSD, slikama, paketima za majstore i firmama, preporukama i prijavi na nalog.
            </p>
          </div>

          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setOpenIndex(0);
              }}
              placeholder="Pretraži pitanja (npr. cena, slike, PIN, preporuka, selo, PRO)..."
              aria-label="Pretraži najčešća pitanja"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-2">
            <p className="font-display text-base font-semibold text-slate-900">
              Nema pitanja koja odgovaraju pojmu „{searchQuery.trim()}“
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-sm font-semibold text-[#F97316] hover:text-[#EA580C] cursor-pointer"
            >
              Prikaži sva pitanja ({FAQ_ITEMS.length})
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white overflow-hidden">
            {filteredItems.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={item.question}>
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-5 sm:px-6 py-4.5 text-left flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <span className="font-display text-base font-semibold text-slate-900">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-orange-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-5 pt-1 text-sm sm:text-[15px] text-slate-600 leading-relaxed bg-slate-50/40">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
