import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  CheckCircle2,
  Dog,
  Hammer,
  Laptop,
  Sofa,
  Sparkles,
  Trees,
  Users,
  Wrench,
} from 'lucide-react';
import { CategoryId } from '../types/poslomat';

interface CoveragePageProps {
  onBackHome: () => void;
  onPublishFocus: (preselectCategory?: CategoryId) => void;
  onViewActiveJobs: () => void;
}

interface DetailedCoverageCategory {
  id: string;
  mappedCategory: CategoryId;
  title: string;
  subtitle: string;
  description: string;
  examples: string[];
  icon: React.ReactNode;
}

const COVERAGE_CATEGORIES: DetailedCoverageCategory[] = [
  {
    id: 'gradjevinski',
    mappedCategory: 'moleri-gipsari',
    title: 'Građevinski i završni radovi',
    subtitle: 'Renoviranje, adaptacije i majstorski zahvati u stanu ili kući',
    description:
      'Bilo da osvežavate jednu sobu krečenjem ili uređujete ceo stan, na Majstorteci možete pronaći proverene majstore i ekipe za sve vrste građevinskih i završnih radova. Opišite kvadraturu i vrstu posla, a majstori će vam poslati konkretne ponude u dinarima.',
    examples: [
      'Moleri i gipsari (krečenje, gletovanje, spušteni plafoni, pregradni zidovi)',
      'Keramičari, fasaderi i zidari (postavljanje pločica, termoizolacija, sanacije)',
      'Parketari i podopolagači (postavljanje laminata, hoblovanje i lakiranje parketa)',
      'Hidroizolacija kupatila i terasa, rušenje pregrada i odvoz šuta',
    ],
    icon: <Hammer className="w-6 h-6" aria-hidden="true" />,
  },
  {
    id: 'instalacije',
    mappedCategory: 'sitne-popravke',
    title: 'Kućne instalacije i hitne popravke',
    subtitle: 'Brze intervencije i svakodnevno održavanje domaćinstva',
    description:
      'Kada procuri slavina, zatreba novi priključak ili kupite nameštaj koji treba precizno sklopiti i montirati na zid, ne morate gubiti dane tražeći kontakt. Na Majstorteci se javljaju i profesionalni serviseri i vešti majstori iz vašeg komšiluka.',
    examples: [
      'Električari i vodoinstalateri (zamena utičnica, osigurača, slavina, sifona i ventila)',
      'Serviseri bojlera, klima uređaja i bele tehnike (čišćenje, montaža i popravke)',
      'Bravari i stolari (podešavanje vrata i prozora, zamena brava i okova)',
      'Montaža nameštaja, kačenje polica, ogledala, lustera, garnišni, zavesa i televizora',
    ],
    icon: <Wrench className="w-6 h-6" aria-hidden="true" />,
  },
  {
    id: 'auto-transport',
    mappedCategory: 'slep-prevoz',
    title: 'Auto-usluge i transport',
    subtitle: 'Prevoz robe, selidbe bez stresa i pomoć na putu',
    description:
      'Od hitne pomoći na putu do prevoza jednog ormana ili kompletne selidbe na drugi kraj grada — na Majstorteci spajamo ljude kojima je potreban pouzdan prevoz sa auto-prevoznicima, kombi vozačima i ekipama za nošenje stvari.',
    examples: [
      'Šlep služba 0–24h za putnička vozila i laka dostavna vozila',
      'Prevoz robe, bele tehnike, građevinskog materijala i kombi prevoz',
      'Pomoć pri selidbama (kompletno pakovanje u kutije, nošenje nameštaja, utovar i istovar)',
      'Vulkanizeri na terenu, auto-mehaničari i auto-električari za brze dijagnostike',
    ],
    icon: <Car className="w-6 h-6" aria-hidden="true" />,
  },
  {
    id: 'dvoriste-imanje',
    mappedCategory: 'dvoriste-imanje',
    title: 'Održavanje dvorišta i imanja',
    subtitle: 'Uređenje zelenih površina, vikendica i seoskih domaćinstava',
    description:
      'Održavanje dvorišta, voćnjaka ili vikendice zahteva vreme, snagu i odgovarajući alat. Objavite šta treba uraditi i pronađite ljude iz okoline koji imaju trimere, testere, perače pod pritiskom ili su spremni da priskoče u pomoć.',
    examples: [
      'Košenje trave, trimerisanje zapuštenih placeva i skupljanje lišća',
      'Orezivanje voća, šišanje žive ograde i uklanjanje suvih grana',
      'Čišćenje dvorišta, šupa, tavana i podruma, kao i cepanje i slaganje ogrevnog drva',
      'Pranje dvorišta, staza i fasada pod pritiskom i sitni radovi na selu i vikendicama',
    ],
    icon: <Trees className="w-6 h-6" aria-hidden="true" />,
  },
  {
    id: 'ciscenje',
    mappedCategory: 'ciscenje-pranje',
    title: 'Čišćenje i održavanje prostora',
    subtitle: 'Blistavo čisti stanovi, automobili, lokali i poslovni objekti',
    description:
      'Bilo da vam je potrebno detaljno čišćenje nakon majstora i selidbe, dubinsko pranje garniture ili redovno održavanje ulaza i kancelarije, ovde možete uporediti ponude iskusnih pojedinaca i servisa za čišćenje.',
    examples: [
      'Dubinsko pranje nameštaja (ugaone garniture, dušeci, tepisi) i unutrašnjosti automobila',
      'Generalno čišćenje stanova, kuća i lokala posle krečenja, renoviranja ili selidbe',
      'Detaljno pranje prozora, terasa, roletni i kuhinjskih elemenata',
      'Redovno nedeljno ili mesečno održavanje zgrada, ulaza i kancelarija',
    ],
    icon: <Sparkles className="w-6 h-6" aria-hidden="true" />,
  },
  {
    id: 'ljubimci-pomoc',
    mappedCategory: 'kucni-ljubimci',
    title: 'Kućni ljubimci i svakodnevna pomoć',
    subtitle: 'Prijateljska podrška iz komšiluka kada ne stižete sve sami',
    description:
      'Ubrzan tempo života često ne ostavlja dovoljno vremena za sve svakodnevne obaveze. Majstorteka vam omogućava da se oslonite na odgovorne komšije, studente i ljubitelje životinja iz vašeg kraja.',
    examples: [
      'Šetanje pasa u terminu koji vama odgovara (ujutru, popodne ili uveče)',
      'Čuvanje i obilazak kućnih ljubimaca u vašem domu dok ste na putu',
      'Odlazak u prodavnicu, apoteku, poštu ili na pijacu uz dostavu na kućnu adresu',
      'Plaćanje računa, čekanje u redovima i pomoć starijim osobama oko nabavke i kućnih poslova',
    ],
    icon: <Dog className="w-6 h-6" aria-hidden="true" />,
  },
  {
    id: 'digitalne-kreativne',
    mappedCategory: 'nabavka-pomoc-ostalo',
    title: 'Digitalne, kreativne i ostale usluge',
    subtitle: 'Znanje, organizacija događaja, edukacija i tehnička podrška',
    description:
      'Majstorteka nije namenjena samo fizičkim radovima — ovde možete pronaći i ljude koji vam mogu pomoći oko učenja, računara, organizacije porodičnih slavlja ili čuvanja dece. Svaka veština ima svoju vrednost.',
    examples: [
      'Privatni časovi i instrukcije za osnovce, srednjoškolce i studente',
      'Prevodi tekstova, kucanje dokumenata i administrativna pomoć',
      'Pomoć oko računara, laptopa, štampača, instalacije programa i podešavanja telefona',
      'Fotografisanje događaja, ketering i pomoć oko proslava, kao i povremeno čuvanje dece',
    ],
    icon: <Laptop className="w-6 h-6" aria-hidden="true" />,
  },
  {
    id: 'uredjenje-doma',
    mappedCategory: 'uredjenje-doma',
    title: 'Uređenje doma',
    subtitle: 'Unutrašnji dizajn, stilizovanje prostora i planiranje enterijera',
    description:
      'Želite da osvežite izgled stana, kuće ili poslovnog prostora bez nepotrebnog lutanja? Na Majstorteci se možete povezati sa dizajnerima enterijera i kreativnim stručnjacima koji će vam pomoći oko funkcionalnog rasporeda nameštaja, izbora boja i završnih dekorativnih detalja.',
    examples: [
      'Konsultacije i idejna rešenja za unutrašnji dizajn soba, stanova i lokala',
      'Stilizovanje prostora, usklađivanje boja zidova, rasvete, zavesa i tekstila',
      'Odabir dekorativnih detalja, slika, ogledala i ukrasnih elemenata',
      'Planiranje optimalnog rasporeda nameštaja za više prostora i svetlosti',
    ],
    icon: <Sofa className="w-6 h-6" aria-hidden="true" />,
  },
];

export const CoveragePage: React.FC<CoveragePageProps> = ({
  onBackHome,
  onPublishFocus,
  onViewActiveJobs,
}) => {
  return (
    <div className="bg-[#F7F9FC]">
      {/* 1. Uvodni deo na vrhu stranice */}
      <section className="bg-white border-b border-slate-200/80 py-10 sm:py-14 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-6">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#14366E] hover:text-[#F97316] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Nazad na početnu stranu</span>
            </button>
          </div>

          <div className="max-w-4xl space-y-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">
              O NAMA I USLUGAMA • NAŠA MISIJA
            </p>
            <h1
              className="font-display font-extrabold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]"
              style={{ fontSize: 'clamp(2rem, 3.8vw, 3.25rem)' }}
            >
              Brza, povoljna i pouzdana pomoć za svaki posao — od komšiluka do vrhunskih majstora.
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-slate-600">
              Naš glavni cilj je jednostavan: da svaki čovek kome zatreba bilo kakva pomoć ili majstor tu pomoć pronađe brzo, jeftino i efikasno, bez dugog čekanja i skrivenih troškova. Majstorteka je nastala iz želje da direktno poveže obične ljude, komšije, samostalne majstore i proverene firme širom Srbije. Bilo da vam treba neko da vam povoljno okreči sobu, pričuva ili prošeta psa, pokosi dvorište, preveze stvari ili podigne čeličnu konstrukciju — na Majstorteci besplatno objavite šta vam treba, uporedite ponude u dinarima (RSD) i izaberite rešenje koje najviše odgovara vašem budžetu.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
              <span className="font-semibold text-slate-800">8 glavnih oblasti rada</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>Profesionalci i komšije iz okoline</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>Sve cene u RSD po dogovoru</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Detaljne kategorije sa opširnim opisima i primerima */}
      <section className="py-12 sm:py-16 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-9">
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-600 mb-1.5">
              Sve oblasti i poslovi
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Detaljan pregled usluga koje možete objaviti ili ponuditi
            </h2>
            <p className="text-sm sm:text-base text-slate-600 mt-2">
              Svaki zadatak — mali ili veliki — ima svoje mesto. Pogledajte konkretne primere poslova po oblastima.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {COVERAGE_CATEGORIES.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start gap-4 mb-4">
                    <div className="w-12 h-12 rounded-xl bg-orange-100 text-[#EA580C] flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div>
                      <h3 className="font-display text-xl font-bold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="text-sm font-medium text-[#14366E] mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed mb-5">
                    {item.description}
                  </p>

                  <div className="bg-[#F8FAFC] border border-slate-200/80 rounded-xl p-4 sm:p-5">
                    <h4 className="font-display text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
                      Primeri poslova i usluga:
                    </h4>
                    <ul className="space-y-2.5">
                      {item.examples.map((ex) => (
                        <li
                          key={ex}
                          className="flex items-start gap-2.5 text-sm text-slate-700 leading-snug"
                        >
                          <CheckCircle2
                            className="w-4 h-4 text-[#F97316] mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{ex}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onPublishFocus(item.mappedCategory)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EA580C] hover:text-[#C2410C] transition-colors cursor-pointer"
                  >
                    <span>Objavi posao iz ove oblasti</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onViewActiveJobs}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                  >
                    Pogledaj aktivne oglase
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Dva jasna bloka na dnu stranice („Za koga je Majstorteka?“) */}
      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-9">
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-600 mb-1.5">
              Dvosmerna platforma za celu zajednicu
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Za koga je Majstorteka?
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
            {/* Levo: Za one kojima treba pomoć */}
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-lg bg-orange-100 text-[#EA580C] flex items-center justify-center mb-4">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  Za one kojima treba pomoć
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-5">
                  Ne morate da zovete deset brojeva telefona i objašnjavate isti problem iznova. Na Majstorteci u <strong>3 jednostavna koraka</strong> potpuno besplatno postavljate svoj oglas: napišete šta treba uraditi, izaberete grad i opciono upišete okvirni budžet u dinarima.
                </p>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <span className="font-display font-bold text-[#EA580C] tabular-nums">1.</span>
                    <span>Besplatno objavite oglas za manje od jednog minuta.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-display font-bold text-[#EA580C] tabular-nums">2.</span>
                    <span>Uporedite konkretne ponude i cene u RSD koje vam šalju majstori i ljudi iz okoline.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-display font-bold text-[#EA580C] tabular-nums">3.</span>
                    <span>Izaberete najboljeg izvođača, otključate telefon i direktno se dogovorite.</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Desno: Za majstore, firme i ljude koji žele da zarade */}
            <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="w-11 h-11 rounded-lg bg-blue-100 text-[#14366E] flex items-center justify-center mb-4">
                  <Users className="w-6 h-6" aria-hidden="true" />
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mb-3">
                  Za majstore, firme i ljude koji žele da zarade
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-5">
                  Bez obzira da li ste iskusan zanatlija, registrovani servis ili student i komšija koji želi da popuni slobodno popodne i ostvari dodatni prihod, Majstorteka vam donosi stvarne zahteve ljudi iz vašeg grada — bez komplikovanih ugovora i posrednika.
                </p>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#14366E] mt-0.5 shrink-0" aria-hidden="true" />
                    <span>Pronalazite dodatni ili glavni posao tačno u svom kraju i opštini.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#14366E] mt-0.5 shrink-0" aria-hidden="true" />
                    <span>Sami formirate svoju ukupnu cenu u dinarima (RSD) za svaki zadatak.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#14366E] mt-0.5 shrink-0" aria-hidden="true" />
                    <span>Šaljete ponudu jednim klikom sa kratkom porukom i vašim brojem telefona.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Na samom dnu veliko narandžasto i plavo dugme */}
          <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onPublishFocus()}
              className="w-full sm:w-auto px-7 py-3.5 text-base font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-xl shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              Objavi šta ti treba
            </button>
            <button
              type="button"
              onClick={onViewActiveJobs}
              className="w-full sm:w-auto px-7 py-3.5 text-base font-semibold text-white bg-[#14366E] hover:bg-[#0F2A57] rounded-xl shadow-xs transition-colors whitespace-nowrap cursor-pointer"
            >
              Pogledaj aktivne oglase
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
