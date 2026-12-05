import React, { useState } from 'react';
import {
  AlertCircle,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  MapPin,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data/initialData';
import {
  EXPIRY_REMINDER_DAYS,
  formatRelativeSerbianTime,
  formatRsd,
  getAdRemainingDays,
  JobPost,
  UserProfile,
} from '../types/poslomat';

interface MyAdsModalProps {
  user: UserProfile;
  ads: JobPost[];
  onClose: () => void;
  onEditJob: (job: JobPost) => void;
  onDeleteJob: (jobId: string) => Promise<void> | void;
  onRenewJob?: (jobId: string) => void;
  onPublishNew?: () => void;
}

export const MyAdsModal: React.FC<MyAdsModalProps> = ({
  user,
  ads,
  onClose,
  onEditJob,
  onDeleteJob,
  onRenewJob,
  onPublishNew,
}) => {
  const [jobPendingDeletion, setJobPendingDeletion] = useState<JobPost | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!jobPendingDeletion) return;
    setIsDeleting(true);
    try {
      await onDeleteJob(jobPendingDeletion.id);
      setJobPendingDeletion(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const getCategoryName = (catId: string) => {
    const found = CATEGORIES.find((c) => c.id === catId);
    return found ? found.name : catId;
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="my-ads-modal-title"
      >
        <div className="bg-[#F8FAFC] rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
          {/* Header */}
          <div className="px-6 py-4 bg-[#14366E] text-white flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center border border-white/15">
                <Briefcase className="w-5 h-5 text-orange-400" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 id="my-ads-modal-title" className="font-display text-lg sm:text-xl font-bold">
                    Moji objavljeni oglasi
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#F97316] text-white">
                    {ads.length}
                  </span>
                </div>
                <p className="text-xs text-slate-200 mt-0.5">
                  Pregledajte, izmenite ili obrišite oglase koje ste objavili ({user.name})
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Zatvori prozor"
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Action Toolbar */}
          <div className="px-6 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <p className="text-xs text-slate-600">
              Prikazani su samo oglasi povezani sa vašim nalogom: <strong>{user.email || user.phone}</strong>
            </p>
            {onPublishNew && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPublishNew();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg transition-colors shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Objavi novi oglas</span>
              </button>
            )}
          </div>

          {/* Content Body */}
          <div className="p-6 overflow-y-auto space-y-4 flex-1">
            {ads.length === 0 ? (
              <div className="text-center py-12 px-4 bg-white rounded-2xl border border-slate-200 shadow-xs max-w-md mx-auto my-6 space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center mx-auto text-[#F97316]">
                  <Briefcase className="w-8 h-8" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Trenutno nemate objavljenih oglasa
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-sm mx-auto">
                    Kada objavite potražnju za majstorom ili ponudu svojih usluga, ovde ćete moći u svakom trenutku da pratite, izmenite ili obrišete oglas.
                  </p>
                </div>
                {onPublishNew && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onPublishNew();
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-xl shadow-sm transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Objavi oglas odmah</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {ads.map((job) => {
                  const daysLeft = getAdRemainingDays(job);
                  const isSoon = daysLeft !== null && daysLeft <= EXPIRY_REMINDER_DAYS;
                  const isExpired = daysLeft !== null && daysLeft <= 0;
                  const firstPhoto = job.images && job.images.length > 0 ? job.images[0] : null;

                  return (
                    <div
                      key={job.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:border-slate-300 transition-all flex flex-col md:flex-row gap-5"
                    >
                      {/* Photo Thumbnail */}
                      <div className="w-full md:w-44 h-36 md:h-auto rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center relative">
                        {firstPhoto ? (
                          <img
                            src={firstPhoto}
                            alt={job.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-slate-400 p-3 text-center">
                            <Tag className="w-8 h-8 mb-1 text-slate-300" aria-hidden="true" />
                            <span className="text-[11px] font-medium text-slate-500">
                              Bez fotografije
                            </span>
                          </div>
                        )}
                        {job.images && job.images.length > 1 && (
                          <span className="absolute bottom-2 right-2 bg-slate-900/80 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                            +{job.images.length - 1} slike
                          </span>
                        )}
                      </div>

                      {/* Main Details */}
                      <div className="flex-1 flex flex-col justify-between space-y-3">
                        <div className="space-y-1.5">
                          {/* Badges Bar */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                job.boardType === 'ponuda'
                                  ? 'bg-blue-50 text-[#14366E] border-blue-200'
                                  : 'bg-orange-50 text-orange-800 border-orange-200'
                              }`}
                            >
                              {job.boardType === 'ponuda'
                                ? 'PONUDA MAJSTORA'
                                : 'POTRAŽNJA'}
                            </span>

                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                isExpired
                                  ? 'bg-red-50 text-red-800 border-red-200'
                                  : job.status === 'paused'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {isExpired
                                ? 'ISTEKAO'
                                : job.status === 'paused'
                                  ? 'PAUZIRAN'
                                  : 'AKTIVAN'}
                            </span>

                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                              <span>{job.city}{job.municipality ? `, ${job.municipality}` : ''}</span>
                            </span>

                            <span className="text-[11px] text-slate-400">·</span>

                            <span className="text-[11px] text-slate-600 font-medium">
                              {getCategoryName(job.category)}
                              {job.subcategory ? ` · ${job.subcategory}` : ''}
                            </span>
                          </div>

                          {/* Title */}
                          <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 leading-snug">
                            {job.title}
                          </h3>

                          {/* Description */}
                          <p className="text-xs sm:text-sm text-slate-600 line-clamp-3 leading-relaxed">
                            {job.description}
                          </p>
                        </div>

                        {/* Price, Expiry & Offers Footer */}
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                            <div>
                              <span className="text-slate-400">Budžet / Cena: </span>
                              <strong className="text-[#EA580C] text-sm tabular-nums">
                                {job.budgetRsd !== null && job.budgetRsd !== undefined
                                  ? formatRsd(job.budgetRsd)
                                  : 'Po dogovoru'}
                              </strong>
                            </div>

                            <div className="flex items-center gap-1 text-slate-500">
                              <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                              <span>
                                {daysLeft !== null
                                  ? isExpired
                                    ? 'Oglas je istekao'
                                    : `Važi još ${daysLeft} d.`
                                  : 'Objavljen: ' + formatRelativeSerbianTime(job.createdAt)}
                              </span>
                            </div>

                            {(job.offers?.length || job.offersCount || 0) > 0 && (
                              <span className="px-2 py-0.5 rounded bg-blue-50 text-[#14366E] border border-blue-200 font-semibold text-[11px]">
                                {job.offers?.length || job.offersCount} ponuda
                              </span>
                            )}
                          </div>

                          {/* Buttons: Izmeni, Obriši, Obnovi */}
                          <div className="flex flex-wrap items-center gap-2">
                            {onRenewJob && (
                              <button
                                type="button"
                                onClick={() => onRenewJob(job.id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                  isSoon || isExpired
                                    ? 'bg-[#F97316] hover:bg-[#EA580C] text-white shadow-xs'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                }`}
                              >
                                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Obnovi (+30d)</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => onEditJob(job)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                              <span>Izmeni oglas</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setJobPendingDeletion(job)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-600" aria-hidden="true" />
                              <span>Obriši oglas</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {jobPendingDeletion && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-6 space-y-4 my-auto">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h3 id="confirm-delete-title" className="font-display text-base font-bold text-slate-900">
                  Brisanje sopstvenog oglasa
                </h3>
                <p className="text-xs text-slate-500">Trajno uklanjanje iz baze</p>
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-normal">
              Da li ste sigurni da želite da obrišete ovaj oglas?
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800">
              <p className="font-bold truncate">{jobPendingDeletion.title}</p>
              <p className="text-slate-500 mt-0.5">
                {jobPendingDeletion.city} · {getCategoryName(jobPendingDeletion.category)}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setJobPendingDeletion(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Odustani
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                {isDeleting ? 'Brisanje...' : 'Obriši'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
