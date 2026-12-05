import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { CITIES } from '../data/initialData';
import { normalizeSerbianSearch } from '../types/poslomat';

interface CityAutocompleteInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  helperText?: string;
  showClearButton?: boolean;
  variant?: 'form' | 'filter';
  className?: string;
  inputClassName?: string;
  required?: boolean;
}

export const CityAutocompleteInput: React.FC<CityAutocompleteInputProps> = ({
  id,
  value,
  onChange,
  placeholder = 'Počni da kucaš grad...',
  ariaLabel,
  helperText,
  showClearButton = false,
  variant = 'form',
  className = '',
  inputClassName = '',
  required = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  const suggestions = useMemo(() => {
    const query = normalizeSerbianSearch(value);
    if (!query) {
      return CITIES.slice(0, 10);
    }

    const prefixMatches: string[] = [];
    const containsMatches: string[] = [];

    for (const city of CITIES) {
      const normalized = normalizeSerbianSearch(city);
      if (normalized === query) {
        prefixMatches.unshift(city);
      } else if (normalized.startsWith(query)) {
        prefixMatches.push(city);
      } else if (normalized.includes(query)) {
        containsMatches.push(city);
      }
    }

    return [...prefixMatches, ...containsMatches].slice(0, 10);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectCity = (cityName: string) => {
    onChange(cityName);
    setIsOpen(false);
    setHighlightedIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(suggestions.length > 0 ? 0 : -1);
      } else if (suggestions.length > 0) {
        setHighlightedIndex((prev) =>
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (isOpen && suggestions.length > 0) {
        setHighlightedIndex((prev) =>
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
      }
    } else if (e.key === 'Enter') {
      if (isOpen && highlightedIndex >= 0 && suggestions[highlightedIndex]) {
        e.preventDefault();
        handleSelectCity(suggestions[highlightedIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const baseInputStyle =
    variant === 'filter'
      ? 'w-full rounded-lg border border-slate-200 bg-white pl-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20'
      : 'w-full rounded-lg border border-slate-300 bg-white pl-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20';

  const paddingRight =
    showClearButton && value.trim().length > 0 ? 'pr-9' : 'pr-3.5';

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <MapPin
          className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={isOpen && suggestions.length > 0}
          aria-controls={listboxId}
          aria-label={ariaLabel}
          required={required}
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
            setHighlightedIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`${baseInputStyle} ${paddingRight} ${inputClassName}`.trim()}
        />

        {showClearButton && value.trim().length > 0 && (
          <button
            type="button"
            onClick={() => {
              onChange('');
              setHighlightedIndex(-1);
              inputRef.current?.focus();
            }}
            aria-label="Obriši izabrani grad"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && suggestions.length > 0 && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute z-40 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
        >
          <ul className="max-h-56 overflow-y-auto py-1">
            {suggestions.map((cityName, idx) => {
              const isHighlighted = idx === highlightedIndex;
              const isExact =
                normalizeSerbianSearch(cityName) ===
                normalizeSerbianSearch(value);
              return (
                <li
                  key={cityName}
                  role="option"
                  aria-selected={isExact}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectCity(cityName);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-sm transition-colors cursor-pointer ${
                      isHighlighted || isExact
                        ? 'bg-orange-50 text-[#EA580C] font-semibold'
                        : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <MapPin
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isHighlighted || isExact
                          ? 'text-[#F97316]'
                          : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{cityName}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="px-3.5 py-1.5 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-500">
            Možete slobodno upisati bilo koje mesto, opštinu ili selo u Srbiji.
          </div>
        </div>
      )}

      {helperText && (
        <p className="mt-1 text-[11px] text-slate-500">{helperText}</p>
      )}
    </div>
  );
};
