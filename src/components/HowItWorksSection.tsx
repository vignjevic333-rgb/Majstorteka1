import React from 'react';

const STEPS = [
  {
    number: '01',
    title: 'Upiši šta ti treba',
    description:
      'Opiši posao za manje od minut — bilo da je kačenje ogledala, šetanje psa ili pakovanje kutija. Grad i opcioni budžet u RSD unosiš odmah.',
  },
  {
    number: '02',
    title: 'Uporedi ponude u dinarima',
    description:
      'Na tvoj oglas se javljaju i profesionalni majstori i ljudi iz komšiluka. Svako šalje svoju konkretnu cenu u RSD i kratku poruku.',
  },
  {
    number: '03',
    title: 'Izaberi najbolju ponudu i završi posao',
    description:
      'Pregledaj sve pristigle ponude na jednom mestu, izaberi onu koja ti najviše odgovara i pozovi ponuđača direktno radi dogovora.',
  },
];

export const HowItWorksSection: React.FC<{ onPublishFocus: () => void }> = ({
  onPublishFocus,
}) => {
  return (
    <section
      id="kako-funkcionise"
      className="py-12 sm:py-16 bg-[#F7F9FC] border-b border-slate-200/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-600 mb-1.5">
              Jednostavan proces
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Kako funkcioniše Majstorteka u 3 koraka
            </h2>
          </div>
          <button
            type="button"
            onClick={onPublishFocus}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
          >
            Objavi prvi zadatak
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="bg-white border border-slate-200 rounded-xl p-6"
            >
              <div className="font-display text-2xl font-extrabold text-orange-500 tabular-nums mb-3">
                {step.number}.
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 mb-2">
                {step.title}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
