import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2, X } from 'lucide-react';
import { CATEGORIES } from '../data/initialData';
import { CityAutocompleteInput } from './CityAutocompleteInput';
import {
  CategoryId,
  JobBoardType,
  JobPost,
  AdStatus,
} from '../types/poslomat';
import {
  compressImageToDataUrl,
  MAX_JOB_IMAGES,
} from '../utils/imageCompression';

interface EditJobModalProps {
  job: JobPost;
  onClose: () => void;
  onSave: (updatedFields: Partial<JobPost>) => Promise<void>;
}

export const EditJobModal: React.FC<EditJobModalProps> = ({
  job,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState(job.title);
  const [description, setDescription] = useState(job.description);
  const [city, setCity] = useState(job.city);
  const [municipality, setMunicipality] = useState(job.municipality || '');
  const [category, setCategory] = useState<CategoryId>(job.category);
  const [subcategory, setSubcategory] = useState(job.subcategory || '');
  const [boardType, setBoardType] = useState<JobBoardType>(
    job.boardType || 'potraznja'
  );
  const [status, setStatus] = useState<AdStatus>(job.status || 'active');
  const [budgetRsd, setBudgetRsd] = useState(
    job.budgetRsd !== null && job.budgetRsd !== undefined
      ? String(job.budgetRsd)
      : ''
  );
  const [contact, setContact] = useState(job.contact);
  const [phone, setPhone] = useState(job.phone || '');
  const [images, setImages] = useState<string[]>(job.images || []);
  const [isCompressingImages, setIsCompressingImages] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedCategoryObj =
    CATEGORIES.find((c) => c.id === category) || null;
  const availableSubcategories = selectedCategoryObj?.subcategories || [];

  const handleImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setErrorMsg(null);
    const availableSlots = MAX_JOB_IMAGES - images.length;
    if (availableSlots <= 0) {
      setErrorMsg(`Maksimalan broj fotografija za oglas je ${MAX_JOB_IMAGES}.`);
      return;
    }

    const filesToProcess = Array.from(files).slice(0, availableSlots);
    setIsCompressingImages(true);

    try {
      const compressedResults: string[] = [];
      for (const file of filesToProcess) {
        const compressed = await compressImageToDataUrl(file);
        compressedResults.push(compressed);
      }
      setImages((prev) => [...prev, ...compressedResults].slice(0, MAX_JOB_IMAGES));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Obrada fotografije nije uspela. Pokušajte ponovo sa manjom slikom.'
      );
    } finally {
      setIsCompressingImages(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveImage = (indexToRemove: number) => {
    setImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const trimmedCity = city.trim();
    const trimmedContact = contact.trim();
    const trimmedPhone = phone.trim();

    if (trimmedTitle.length < 2) {
      setErrorMsg('Naslov oglasa mora imati najmanje 2 karaktera.');
      return;
    }
    if (trimmedDesc.length < 10) {
      setErrorMsg('Opis oglasa mora imati najmanje 10 karaktera.');
      return;
    }
    if (trimmedCity.length < 2) {
      setErrorMsg('Unesite grad ili mesto.');
      return;
    }
    if (trimmedContact.length < 2) {
      setErrorMsg('Unesite kontakt ime ili naziv firme.');
      return;
    }

    const numericBudget =
      budgetRsd.trim() !== '' ? Number(budgetRsd.trim()) : null;
    if (
      numericBudget !== null &&
      (!Number.isFinite(numericBudget) || numericBudget < 0)
    ) {
      setErrorMsg('Unesite validan iznos budžeta u dinarima.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSave({
        title: trimmedTitle,
        description: trimmedDesc,
        city: trimmedCity,
        municipality: municipality.trim() || undefined,
        category,
        subcategory: subcategory.trim() || undefined,
        boardType,
        status,
        budgetRsd: numericBudget,
        contact: trimmedContact,
        phone: trimmedPhone || undefined,
        images,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Izmena oglasa nije uspela.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-job-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-[#14366E] text-white flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="edit-job-title" className="font-display text-lg font-bold">
              Izmena oglasa: {job.title}
            </h2>
            <p className="text-xs text-slate-200">
              Ažurirajte detalje posla, cenu, kontakt i fotografije
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zatvori"
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tip oglasa (Sekcija)
              </label>
              <select
                value={boardType}
                onChange={(e) => setBoardType(e.target.value as JobBoardType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              >
                <option value="potraznja">Tražim majstora / pomoć (Potražnja)</option>
                <option value="ponuda">Nudim usluge kao majstor / firma</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status oglasa
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AdStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              >
                <option value="active">Aktivan</option>
                <option value="paused">Pauziran</option>
                <option value="expired">Istekao</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Naslov oglasa <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Opis posla ili usluge <span className="text-red-600">*</span>
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kategorija
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as CategoryId;
                  setCategory(nextCat);
                  setSubcategory('');
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            {availableSubcategories.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Potkategorija
                </label>
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                >
                  <option value="">Izaberi potkategoriju...</option>
                  {availableSubcategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Grad / Mesto <span className="text-red-600">*</span>
              </label>
              <CityAutocompleteInput
                value={city}
                onChange={setCity}
                placeholder="Grad..."
                variant="form"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Opština / Naselje (opciono)
              </label>
              <input
                type="text"
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                placeholder="Npr. Novi Beograd"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Budžet / Cena (RSD)
              </label>
              <input
                type="number"
                min={0}
                value={budgetRsd}
                onChange={(e) => setBudgetRsd(e.target.value)}
                placeholder="Po dogovoru"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kontakt ime <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Telefon (Viber / SMS)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="064 123 4567"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>
          </div>

          {/* Photo Management Section */}
          <div className="pt-2 border-t border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">
                Fotografije oglasa ({images.length}/{MAX_JOB_IMAGES})
              </label>
              {images.length < MAX_JOB_IMAGES && (
                <button
                  type="button"
                  disabled={isCompressingImages}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#14366E] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isCompressingImages ? 'Obrada...' : 'Dodaj fotografiju'}</span>
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={handleImageFileChange}
              className="hidden"
            />

            {images.length > 0 ? (
              <div className="grid grid-cols-3 gap-3">
                {images.map((imgSrc, idx) => (
                  <div
                    key={idx}
                    className="relative rounded-xl border border-slate-200 overflow-hidden bg-slate-100 aspect-video group"
                  >
                    <img
                      src={imgSrc}
                      alt={`Slika ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      title="Ukloni sliku"
                      className="absolute top-1.5 right-1.5 p-1 bg-red-600/90 hover:bg-red-700 text-white rounded-lg shadow-sm transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    {idx === 0 && (
                      <span className="absolute bottom-1.5 left-1.5 bg-[#14366E]/90 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                        Glavna
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-200 hover:border-orange-300 rounded-xl p-4 text-center cursor-pointer bg-slate-50 transition-colors"
              >
                <Camera className="w-6 h-6 mx-auto text-slate-400 mb-1" aria-hidden="true" />
                <p className="text-xs text-slate-600">
                  Kliknite da dodate fotografije (do {MAX_JOB_IMAGES} slike, JPG/PNG/WEBP)
                </p>
              </div>
            )}
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5"
            >
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
            >
              Otkaži
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isCompressingImages}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 rounded-xl cursor-pointer shadow-xs"
            >
              {isSubmitting ? 'Čuvanje...' : 'Sačuvaj izmene'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
