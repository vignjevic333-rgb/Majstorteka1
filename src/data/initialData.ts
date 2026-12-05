import type {
  CategoryId,
  CategoryInfo,
  CityName,
  EmployerPackage,
  JobPost,
  QuickTagItem,
  SiteSettings,
} from '../types/poslomat.ts';

export const EMPLOYER_PACKAGES: EmployerPackage[] = [
  {
    id: 'start',
    name: 'START PAKET',
    promoPriceLabel: 'Prvi mesec 0 RSD',
    regularPriceLabel: 'posle 0 RSD zauvek',
    features: [
      '1 standardan oglas mesečno',
      'Vidljivost oglasa 15 dana',
      'Osnovna podrška putem mejla',
    ],
    ctaLabel: 'Postavi besplatno',
  },
  {
    id: 'istaknuti',
    name: 'ISTAKNUTI OGLAS',
    promoPriceLabel: 'Prvi mesec 0 RSD · 6 meseci 50%',
    regularPriceLabel: '950 RSD tokom 6 meseci (redovno 1.900 RSD po oglasu)',
    features: [
      'Oglas na vrhu liste 15 dana',
      'Zlatni okvir i bedž „ISTAKNUTO“',
      'Veća vidljivost i brže ponude',
    ],
    ctaLabel: 'Isprobaj besplatno',
    highlighted: true,
  },
  {
    id: 'biznis',
    name: 'BIZNIS PAKET',
    promoPriceLabel: 'Prvi mesec 0 RSD · 6 meseci 50%',
    regularPriceLabel: '3.450 RSD/mes tokom 6 meseci (redovno 6.900 RSD)',
    features: [
      'Neograničen broj oglasa',
      '3 istaknuta oglasa mesečno',
      'Bedž „Proveren poslodavac“',
    ],
    ctaLabel: 'Aktiviraj promo mesec',
  },
];

export const CITIES: CityName[] = [
  'Beograd',
  'Novi Sad',
  'Niš',
  'Kragujevac',
  'Subotica',
  'Čačak',
  'Leskovac',
  'Zrenjanin',
  'Pančevo',
  'Kraljevo',
  'Kruševac',
  'Smederevo',
  'Valjevo',
  'Šabac',
  'Užice',
  'Sombor',
  'Požarevac',
  'Vranje',
  'Novi Pazar',
  'Jagodina',
  'Zaječar',
  'Pirot',
  'Kikinda',
  'Sremska Mitrovica',
  'Vršac',
  'Bor',
  'Prokuplje',
  'Loznica',
  'Inđija',
  'Stara Pazova',
  'Ruma',
  'Paraćin',
  'Ćuprija',
  'Aranđelovac',
  'Gornji Milanovac',
  'Obrenovac',
  'Lazarevac',
  'Mladenovac',
  'Zemun',
  'Novi Beograd',
  'Vračar',
  'Voždovac',
  'Zvezdara',
  'Palilula',
  'Čukarica',
  'Rakovica',
];

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'celicne-konstrukcije',
    name: 'Čelične konstrukcije, bravari i zavarivači',
    description:
      'Izrada i montaža hala, nadstrešnica, metalnih kapija, ograda, gelendera i zavarivanje.',
    subcategories: [
      'Izrada i montaža čeličnih hala',
      'Metalne nadstrešnice i tende',
      'Klizne i krilne metalne kapije',
      'Ograde, gelenderi i stepeništa',
      'Bravarske popravke i zavarivanje',
      'Ostali bravarski radovi',
    ],
  },
  {
    id: 'limari-krovopokrivaci',
    name: 'Limari i krovopokrivači',
    description:
      'Postavljanje i sanacija krovova, oluka, snegobrana, opšivanje dimnjaka i limeni pokrivači.',
    subcategories: [
      'Postavljanje i zamena oluka',
      'Sanacija i pokrivanje krovova',
      'Opšivanje dimnjaka i okapnice',
      'Ugradnja snegobrana',
      'Limeni krovni pokrivači',
      'Ostali limarski radovi',
    ],
  },
  {
    id: 'beton-zidari',
    name: 'Beton, behaton, zidari i zemljani radovi',
    description:
      'Betoniranje staza i ploča, ugradnja behatona, zidanje, kopanje temelja i ravnanje terena.',
    subcategories: [
      'Postavljanje behaton ploča',
      'Betoniranje staza, dvorišta i ploča',
      'Zidanje i šalovanje',
      'Kopanje temelja i zemljani radovi',
      'Ravnanje i priprema terena',
      'Ostali zidarski radovi',
    ],
  },
  {
    id: 'fasaderi-izolacija',
    name: 'Fasaderi i izolacija',
    description:
      'Postavljanje stiropora, kamene vune, bavalita, termo i hidroizolacija kuća i terasa.',
    subcategories: [
      'Demit fasada (stiropor)',
      'Fasada od kamene vune',
      'Bavalit i završni fasadni slojevi',
      'Hidroizolacija terasa, krovova i kupatila',
      'Popravka i krečenje fasade',
      'Ostala izolacija',
    ],
  },
  {
    id: 'moleri-gipsari',
    name: 'Moleri i gipsari',
    description:
      'Krečenje, gletovanje, spušteni plafoni, pregradni rigips zidovi i dekorativne tehnike.',
    subcategories: [
      'Krečenje stanova i kuća',
      'Gletovanje zidova i plafona',
      'Spušteni plafoni i rigips radovi',
      'Pregradni gipsani zidovi',
      'Dekorativne zidne tehnike',
      'Ostali molerski radovi',
    ],
  },
  {
    id: 'keramicari-podopolagaci',
    name: 'Keramičari i podopolagači (parket, laminat)',
    description:
      'Lepljenje pločica, postavljanje laminata, hoblovanje i lakiranje parketa i lajsni.',
    subcategories: [
      'Lepljenje keramičkih pločica',
      'Postavljanje laminata i vinila',
      'Postavljanje i hoblovanje parketa',
      'Postavljanje podnih lajsni',
      'Nivelacija podloge i hidroizolacija',
      'Ostali podopolagački radovi',
    ],
  },
  {
    id: 'vodoinstalateri-grejanje',
    name: 'Vodoinstalateri i grejanje',
    description:
      'Zamena cevi, ventila, slavina, bojlera, sanitarija, kotlova i radijatorskog grejanja.',
    subcategories: [
      'Hitne popravke cevi i ventila',
      'Zamena slavina, sifona i sanitarija',
      'Ugradnja i servis bojlera',
      'Odgušenje kanalizacije i odvoda',
      'Centralno, podno i radijatorsko grejanje',
      'Ostale vodoinstalaterske usluge',
    ],
  },
  {
    id: 'elektricari-klime',
    name: 'Električari i klima uređaji',
    description:
      'Elektroinstalacije, table sa osiguračima, rasveta, ugradnja i servis klima uređaja.',
    subcategories: [
      'Elektroinstalacije i razvodne table',
      'Zamena utičnica, prekidača i osigurača',
      'Postavljanje rasvete i lustera',
      'Ugradnja klima uređaja',
      'Servis i čišćenje klima uređaja',
      'Ostali elektro radovi',
    ],
  },
  {
    id: 'stolari-namestaj',
    name: 'Stolari, PVC/ALU stolarija i montaža nameštaja',
    description:
      'Izrada i popravka nameštaja, podešavanje i ugradnja PVC/ALU prozora, vrata i roletni.',
    subcategories: [
      'Montaža i sklapanje nameštaja',
      'Izrada nameštaja po meri',
      'Ugradnja i štelovanje PVC/ALU prozora',
      'Ugradnja i popravka sobnih i ulaznih vrata',
      'Roletne, venecijaneri i komarnici',
      'Ostali stolarski radovi',
    ],
  },
  {
    id: 'uredjenje-doma',
    name: 'Uređenje doma',
    description:
      'Unutrašnji dizajn, stilizovanje prostora, odabir dekorativnih detalja i planiranje rasporeda nameštaja.',
    subcategories: [
      'Idejno rešenje i dizajn enterijera',
      'Planiranje rasporeda nameštaja',
      'Stilizovanje prostora i odabir boja',
      'Dekorativni detalji i rasveta',
      'Ostalo uređenje doma',
    ],
  },
  {
    id: 'sitne-popravke',
    name: 'Sitne kućne popravke (kućni majstor)',
    description:
      'Kačenje ogledala, slika, polica, televizora, garnišni, zamena brava, kvaka i šarki.',
    subcategories: [
      'Kačenje ogledala, slika i polica',
      'Montaža TV nosača i garnišni',
      'Zamena brava, kvaka i šarki',
      'Popravka nameštaja i kućnih sitnica',
      'Ostale sitne popravke',
    ],
  },
  {
    id: 'slep-prevoz',
    name: 'Šlep služba, kombi i kamionski prevoz',
    description:
      'Šlepanje vozila 0–24h, prevoz robe, bele tehnike, nameštaja i građevinskog materijala.',
    subcategories: [
      'Šlep služba 0–24h',
      'Kombi prevoz nameštaja i bele tehnike',
      'Kamionski prevoz robe i materijala',
      'Auto-mehaničar i pomoć na putu',
      'Ostale usluge prevoza',
    ],
  },
  {
    id: 'selidbe-fizicki-poslovi',
    name: 'Selidbe, utovar i fizički poslovi',
    description:
      'Pakovanje stvari u kutije, nošenje teškog nameštaja, utovar, istovar, rušenje i šut.',
    subcategories: [
      'Pakovanje stvari u kutije',
      'Nošenje nameštaja i bele tehnike',
      'Utovar i istovar robe',
      'Rušenje i iznošenje šuta',
      'Ostali fizički poslovi',
    ],
  },
  {
    id: 'dvoriste-imanje',
    name: 'Dvorište, košenje trave i održavanje imanja',
    description:
      'Košenje i trimerisanje, orezivanje voća i žive ograde, cepanje drva i pranje dvorišta.',
    subcategories: [
      'Košenje trave i trimerisanje',
      'Orezivanje voća i žive ograde',
      'Cepanje i slaganje ogrevnog drva',
      'Pranje dvorišta, staza i fasada',
      'Čišćenje snega i uređenje imanja',
      'Ostali dvorišni poslovi',
    ],
  },
  {
    id: 'ciscenje-pranje',
    name: 'Čišćenje i dubinsko pranje',
    description:
      'Generalno čišćenje stanova i lokala, dubinsko pranje garnitura, tepiha i automobila.',
    subcategories: [
      'Generalno čišćenje stanova i kuća',
      'Čišćenje poslovnih prostora i lokala',
      'Dubinsko pranje nameštaja i dušeka',
      'Dubinsko pranje tepiha i automobila',
      'Pranje prozora i terasa',
      'Ostale usluge čišćenja',
    ],
  },
  {
    id: 'kucni-ljubimci',
    name: 'Kućni ljubimci, šetanje pasa i čuvanje',
    description:
      'Šetanje pasa, hranjenje, obilazak i čuvanje kućnih ljubimaca dok ste na putu ili poslu.',
    subcategories: [
      'Šetanje pasa',
      'Čuvanje i obilazak kućnih ljubimaca',
      'Hranjenje ljubimaca dok ste na putu',
      'Prevoz ili pratnja kod veterinara',
      'Ostala briga o ljubimcima',
    ],
  },
  {
    id: 'nabavka-pomoc-ostalo',
    name: 'Nabavka, dostava, pomoć starijima i ostale usluge',
    description:
      'Odlazak u prodavnicu, apoteku i poštu, pomoć starijima, časovi i ostali praktični poslovi.',
    subcategories: [
      'Nabavka u prodavnici i na pijaci',
      'Odlazak u apoteku, poštu i banku',
      'Pomoć starijim osobama',
      'Privatni časovi i podučavanje',
      'Čuvanje dece i pomoć u kući',
      'Ostale praktične usluge',
    ],
  },
  {
    id: 'ostali-poslovi',
    name: 'Ostali poslovi i posebne usluge',
    description:
      'Sve ostale vrste radova, pomoći i usluga koje nisu navedene u prethodnim sekcijama.',
    subcategories: [
      'Posebni zanatski i tehnički radovi',
      'Pomoć oko proslava i događaja',
      'Sezonski i povremeni poslovi',
      'Ostale usluge po dogovoru',
    ],
  },
];

export const POPULAR_CATEGORY_IDS: CategoryId[] = [
  'sitne-popravke',
  'celicne-konstrukcije',
  'moleri-gipsari',
  'vodoinstalateri-grejanje',
  'elektricari-klime',
  'slep-prevoz',
  'ciscenje-pranje',
];

export const QUICK_TAGS: QuickTagItem[] = [
  {
    label: 'Čelična kapija / nadstrešnica',
    category: 'celicne-konstrukcije',
    subcategory: 'Metalne nadstrešnice i tende',
    templateTitle: 'Izrada i montaža metalne nadstrešnice ili kapije',
    templateDescription:
      'Potreban bravar/zavarivač za izradu i montažu metalne nadstrešnice dimenzija oko 4x3m uz farbanje konstrukcije.',
  },
  {
    label: 'Sitne kućne popravke',
    category: 'sitne-popravke',
    subcategory: 'Kačenje ogledala, slika i polica',
    templateTitle: 'Kačenje ogledala i dve zidne police u hodniku',
    templateDescription:
      'Potrebno bušenje zidova, kačenje većeg ogledala i dve police, kao i podešavanje šarki na kuhinjskom elementu.',
  },
  {
    label: 'Molerski radovi',
    category: 'moleri-gipsari',
    subcategory: 'Krečenje stanova i kuća',
    templateTitle: 'Krečenje dve sobe i hodnika u belu boju',
    templateDescription:
      'Potrebno gletovanje manjih oštećenja i krečenje stana površine oko 50 kvadrata u dve ruke.',
  },
  {
    label: 'Šetanje psa',
    category: 'kucni-ljubimci',
    subcategory: 'Šetanje pasa',
    templateTitle: 'Šetanje psa u popodnevnim satima',
    templateDescription:
      'Potrebno šetanje psa u trajanju od 45 minuta oko 17h u blizini parka. Pas je miran i naviknut na povodac.',
  },
  {
    label: 'Selidba i utovar',
    category: 'selidbe-fizicki-poslovi',
    subcategory: 'Pakovanje stvari u kutije',
    templateTitle: 'Pomoć pri pakovanju kutija i nošenju stvari',
    templateDescription:
      'Potrebna pomoć za pakovanje stvari u kutije i spuštanje lakših komada nameštaja iz stana na drugom spratu.',
  },
  {
    label: 'Čišćenje stana',
    category: 'ciscenje-pranje',
    subcategory: 'Generalno čišćenje stanova i kuća',
    templateTitle: 'Čišćenje stana i pranje prozora',
    templateDescription:
      'Potrebno detaljno čišćenje jednosobnog stana (kupatilo, kuhinja, usisavanje i pranje prozora). Sredstva su obezbeđena.',
  },
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  heroTitle:
    'Treba ti pomoć ili tražiš posao? Objavi oglas na Majstorteci i poveži se sa pravim ljudima.',
  heroSubtitle:
    'Od kačenja ogledala i sitnih popravki, do šetanja psa, odlaska u prodavnicu, čišćenja ili pomoći pri pakovanju za selidbu — opiši zadatak i pusti da ti se jave majstori ili ljudi iz komšiluka sa svojom ponudom.',
};

const NOW_MS = Date.now();
const minutesAgo = (mins: number): string =>
  new Date(NOW_MS - mins * 60000).toISOString();

export const INITIAL_JOBS: JobPost[] = [
  {
    id: 'job-1',
    isDemo: true,
    title: 'Šetanje zlatnog retrivera 45 min',
    description:
      'Potrebna osoba iz kraja za šetnju mog zlatnog retrivera Lea danas oko 17:30 u Tašmajdanskom parku. Leo je druželjubiv i poslušan.',
    city: 'Beograd',
    municipality: 'Vračar / Palilula',
    category: 'kucni-ljubimci',
    subcategory: 'Šetanje pasa',
    contact: 'Milica K.',
    budgetRsd: 1200,
    createdAt: minutesAgo(22),
    offers: [
      {
        id: 'off-101',
        jobId: 'job-1',
        bidderName: 'Ana Petrović',
        providerType: 'fizicko-lice',
        priceRsd: 1000,
        message:
          'Živim na Vračaru i svakodnevno šetam pse u Tašmajdanu. Slobodna sam od 17:15.',
        phone: '064 552 8190',
        createdAt: minutesAgo(14),
      },
      {
        id: 'off-102',
        jobId: 'job-1',
        bidderName: 'Marko Nikolić',
        providerType: 'fizicko-lice',
        priceRsd: 1200,
        message:
          'Mogu da preuzmem Lea tačno u 17:30 i vratim ga posle 45–50 minuta šetnje.',
        phone: '063 841 2204',
        createdAt: minutesAgo(6),
      },
    ],
  },
  {
    id: 'job-2',
    isDemo: true,
    title: 'Kačenje dva ogledala i police',
    description:
      'Potreban majstor ili neko vešt sa alatom da izbuši beton/ciglu i postavi dva ogledala u kupatilu i hodniku, plus jednu drvenu policu u dnevnoj sobi.',
    city: 'Novi Sad',
    municipality: 'Grbavica',
    category: 'sitne-popravke',
    subcategory: 'Kačenje ogledala, slika i polica',
    contact: 'Nemanja S.',
    budgetRsd: 2500,
    images: ['/src/assets/images/demo_wall_mirror_1796308219445.jpg'],
    createdAt: minutesAgo(65),
    offers: [
      {
        id: 'off-201',
        jobId: 'job-2',
        bidderName: 'Dragan Majstorović',
        providerType: 'majstor',
        priceRsd: 2400,
        message:
          'Imam profesionalnu bušilicu, laser za nivelaciju i kvalitetne tiple. Mogu sutra prepodne.',
        phone: '065 310 4478',
        createdAt: minutesAgo(40),
      },
      {
        id: 'off-202',
        jobId: 'job-2',
        bidderName: 'Stefan Ilić',
        providerType: 'fizicko-lice',
        priceRsd: 2000,
        message:
          'Sa Grbavice sam, imam sav alat kod sebe i mogu da dođem već danas posle 18h.',
        phone: '062 904 1153',
        createdAt: minutesAgo(19),
      },
    ],
  },
  {
    id: 'job-3',
    isDemo: true,
    title: 'Odlazak u nabavku u supermarket',
    description:
      'Treba mi pomoć za nabavku osnovnih namirnica i vode iz obližnjeg supermarketa u Bloku 23 i donošenje do stana na 3. spratu (ima lift).',
    city: 'Beograd',
    municipality: 'Novi Beograd',
    category: 'nabavka-pomoc-ostalo',
    subcategory: 'Nabavka u prodavnici i na pijaci',
    contact: 'Gordana M.',
    budgetRsd: null,
    createdAt: minutesAgo(140),
    offers: [
      {
        id: 'off-301',
        jobId: 'job-3',
        bidderName: 'Luka Jovanović',
        providerType: 'fizicko-lice',
        priceRsd: 900,
        message:
          'U blizini sam Bloka 23, mogu odmah da preuzmem spisak i donesem sve sa računom.',
        phone: '064 771 3902',
        createdAt: minutesAgo(95),
      },
    ],
  },
  {
    id: 'job-4',
    isDemo: true,
    title: 'Pomoć pri pakovanju stvari u kutije',
    description:
      'Selim se za vikend i potrebna mi je pomoć jedne ili dve osobe na par sati za pakovanje knjiga, posuđa i garderobe u kartonske kutije.',
    city: 'Niš',
    municipality: 'Medijana',
    category: 'selidbe-fizicki-poslovi',
    subcategory: 'Pakovanje stvari u kutije',
    contact: 'Jelena V.',
    budgetRsd: 4000,
    createdAt: minutesAgo(230),
    offers: [
      {
        id: 'off-401',
        jobId: 'job-4',
        bidderName: 'Miloš i Petar',
        providerType: 'majstor',
        priceRsd: 3800,
        message:
          'Dolazimo u paru, donosimo i dodatnu lepljivu traku i streč foliju za zaštitu.',
        phone: '061 440 8821',
        createdAt: minutesAgo(180),
      },
      {
        id: 'off-402',
        jobId: 'job-4',
        bidderName: 'Tamara Đorđević',
        providerType: 'fizicko-lice',
        priceRsd: 3200,
        message:
          'Veoma sam pedantna i brza oko pakovanja osetljivih stvari i garderobe.',
        phone: '069 218 5530',
        createdAt: minutesAgo(110),
      },
    ],
  },
  {
    id: 'job-5',
    isDemo: true,
    title: 'Generalno čišćenje stana',
    description:
      'Potrebno detaljno čišćenje stana od 48 kvadrata nakon izlaska prethodnih stanara — kuhinja, kupatilo, podovi i prozori.',
    city: 'Beograd',
    municipality: 'Zvezdara',
    category: 'ciscenje-pranje',
    subcategory: 'Generalno čišćenje stanova i kuća',
    contact: 'Vladimir R.',
    budgetRsd: 5500,
    createdAt: minutesAgo(320),
    offers: [
      {
        id: 'off-501',
        jobId: 'job-5',
        bidderName: 'Biljana Kovačević',
        providerType: 'majstor',
        priceRsd: 5200,
        message:
          'Imam višegodišnje iskustvo u generalnom čišćenju stanova i donosim svoja sredstva.',
        phone: '064 319 7045',
        createdAt: minutesAgo(260),
      },
    ],
  },
  {
    id: 'job-6',
    isDemo: true,
    title: 'Izrada i montaža metalne kapije i nadstrešnice',
    description:
      'Potrebna bravarska radionica ili iskusan zavarivač za izradu klizne dvorišne kapije širine 4 metra i nadstrešnice za auto od čeličnih profila sa osnovnom zaštitom.',
    city: 'Beograd',
    municipality: 'Zemun / Altina',
    category: 'celicne-konstrukcije',
    subcategory: 'Klizne i krilne metalne kapije',
    contact: 'Dejan T.',
    budgetRsd: 48000,
    createdAt: minutesAgo(410),
    offers: [
      {
        id: 'off-601',
        jobId: 'job-6',
        bidderName: 'Bravarija Savić',
        providerType: 'majstor',
        priceRsd: 45000,
        message:
          'Radimo konstrukcije od kutijastih profila sa CO2 zavarivanjem i antikorozivnim premazom. Izlazimo na merenje sutra.',
        phone: '064 812 9901',
        createdAt: minutesAgo(350),
      },
      {
        id: 'off-602',
        jobId: 'job-6',
        bidderName: 'Zoran Kostić (Zavarivač)',
        providerType: 'majstor',
        priceRsd: 42000,
        message:
          'Moguća izrada na licu mesta ili u radionici uz montažu šine i točkića za kliznu kapiju.',
        phone: '063 502 1844',
        createdAt: minutesAgo(290),
      },
    ],
  },
  {
    id: 'job-7',
    isDemo: true,
    title: 'Zamena oluka i opšivanje dimnjaka na kući',
    description:
      'Na porodičnoj kući treba zameniti oko 18 metara dotrajalih oluka, postaviti nove okapnice i opšiti jedan dimnjak pocinkovanim bojenim limom.',
    city: 'Novi Sad',
    municipality: 'Klisa',
    category: 'limari-krovopokrivaci',
    subcategory: 'Postavljanje i zamena oluka',
    contact: 'Svetlana P.',
    budgetRsd: 22000,
    createdAt: minutesAgo(520),
    offers: [
      {
        id: 'off-701',
        jobId: 'job-7',
        bidderName: 'Limar Mile i ekipa',
        providerType: 'majstor',
        priceRsd: 20500,
        message:
          'Imamo svoju savijačicu za lim i kompletan pribor za krovne opšivke. Završavamo sve u jednom danu.',
        phone: '065 621 4409',
        createdAt: minutesAgo(460),
      },
    ],
  },
  {
    id: 'job-8',
    isDemo: true,
    title: 'Postavljanje behaton ploča u dvorištu (35 m²)',
    description:
      'Potrebna priprema podloge (iskop, tamponiranje i nabijanje vibro pločom), postavljanje ivičnjaka i ugradnja behaton kocki za parking mesto u dvorištu.',
    city: 'Kragujevac',
    municipality: 'Aerodrom',
    category: 'beton-zidari',
    subcategory: 'Postavljanje behaton ploča',
    contact: 'Miodrag Ž.',
    budgetRsd: 54000,
    images: ['/src/assets/images/demo_yard_pavers_1796308220149.jpg'],
    createdAt: minutesAgo(640),
    offers: [
      {
        id: 'off-801',
        jobId: 'job-8',
        bidderName: 'Gradnja Šumadija',
        providerType: 'majstor',
        priceRsd: 51000,
        message:
          'Imamo žabu i vibro ploču, radimo kompletno ravnanje terena, padove za kišnicu i sečenje behatona.',
        phone: '062 745 3180',
        createdAt: minutesAgo(540),
      },
    ],
  },
  {
    id: 'provider-demo-1',
    isDemo: true,
    boardType: 'ponuda',
    isFeatured: true,
    verifiedFirm: true,
    packageType: 'biznis',
    title: 'Bravarija Kovačević — izrada čeličnih konstrukcija, kapija i nadstrešnica',
    description:
      'Preko 12 godina iskustva u izradi i montaži čeličnih hala, kliznih dvorišnih kapija, metalnih ograda, stepeništa i nadstrešnica od kutijastih profila sa antikorozivnom zaštitom. Besplatan izlazak na merenje i precizna ponuda.',
    city: 'Beograd',
    municipality: 'Zemun / cela Srbija',
    category: 'celicne-konstrukcije',
    subcategory: 'Klizne i krilne metalne kapije',
    contact: 'Bravarija Kovačević d.o.o. (Primer)',
    budgetRsd: null,
    images: ['/src/assets/images/demo_steel_gate_1796308220682.jpg'],
    createdAt: minutesAgo(90),
    offers: [],
  },
  {
    id: 'provider-demo-2',
    isDemo: true,
    boardType: 'ponuda',
    isFeatured: true,
    packageType: 'istaknuti',
    title: 'Molersko-gipsarski tim „Beli Zid“ — krečenje, gletovanje i spušteni plafoni',
    description:
      'Brzo, čisto i pedantno gletovanje, krečenje stanova i lokala, postavljanje rigips pregradnih zidova, spuštenih plafona i dekorativnih tehnika. Potpuna zaštita nameštaja i podova pre početka radova.',
    city: 'Novi Sad',
    municipality: 'Liman / Grbavica',
    category: 'moleri-gipsari',
    subcategory: 'Krečenje stanova i kuća',
    contact: 'Milan J. — Beli Zid (Primer)',
    budgetRsd: null,
    images: ['/src/assets/images/demo_painter_room_1796308219269.jpg'],
    createdAt: minutesAgo(150),
    offers: [],
  },
  {
    id: 'provider-demo-3',
    isDemo: true,
    boardType: 'ponuda',
    verifiedFirm: true,
    packageType: 'biznis',
    title: 'Šlep služba „Brza Pomoć 0–24h“ i siguran kombi prevoz',
    description:
      'Hitno šlepanje putničkih i lakih teretnih vozila 0–24h na teritoriji grada i autoputa E-75, kao i kombi prevoz nameštaja, bele tehnike i robe širom Srbije po povoljnim cenama.',
    city: 'Niš',
    municipality: 'Medijana / okolina',
    category: 'slep-prevoz',
    subcategory: 'Šlep služba 0–24h',
    contact: 'Auto-prevoz Brza Pomoć (Primer)',
    budgetRsd: 3500,
    images: ['/src/assets/images/demo_tow_truck_1796308220103.jpg'],
    createdAt: minutesAgo(210),
    offers: [],
  },
];

export const INITIAL_DEMO_JOB_IDS = new Set<string>(
  INITIAL_JOBS.map((job) => job.id)
);

export const FAQ_ITEMS: Array<{ question: string; answer: string }> = [
  {
    question: 'Da li moram biti registrovani majstor da bih poslao ponudu?',
    answer:
      'Ne. Na Majstorteci ponude mogu slati kako profesionalni majstori, zanatlije i firme, tako i obični ljudi, studenti ili komšije iz okoline koji žele da pomognu oko šetanja psa, nabavke, pakovanja, košenja trave ili sitnih kućnih poslova.',
  },
  {
    question:
      'Koja je razlika između „Potražnja (Tražim majstora)“ i „Ponuda majstora i firmi“?',
    answer:
      'Sekcija „Potražnja“ je namenjena klijentima koji objavljuju šta im treba da se uradi, nakon čega im majstori šalju ponude. Sekcija „Ponuda majstora i firmi“ je katalog gde majstori, servisi i firme oglašavaju svoje usluge, iskustvo i kontakt kako bi ih klijenti direktno kontaktirali.',
  },
  {
    question: 'Da li je objavljivanje oglasa besplatno?',
    answer:
      'Da, postavljanje oglasa za pomoć i pregled pristiglih ponuda za korisnike su potpuno besplatni. Oglas objavljujete za manje od jednog minuta u jednoj od 18 oblasti i odmah postaje vidljiv na tabli aktivnih poslova.',
  },
  {
    question: 'Kako se određuje cena posla na Majstorteci?',
    answer:
      'Ne postoji fiksna cena po satu. Osoba koja objavljuje posao može navesti okvirni budžet u dinarima (RSD) ili ostaviti opciju „Ponude po dogovoru“, a svako ko se javlja na oglas sam predlaže svoju ukupnu cenu u RSD za taj zadatak.',
  },
  {
    question: 'Šta ako ne znam koliki budžet da napišem za svoj oglas?',
    answer:
      'Polje za okvirni budžet u RSD je potpuno opciono. Ako niste sigurni koliko neki posao košta, jednostavno ga ostavite prazno — vaš oglas će dobiti oznaku „Ponude po dogovoru“ i ponuđači će vam sami slati svoje predloge cena.',
  },
  {
    question: 'Kako biram ponuđača i kako stupamo u kontakt?',
    answer:
      'Kada kliknete na „Pogledaj ponude“, vidite ime svakog ponuđača, njegovu predloženu cenu u RSD i kratku poruku. Kada kliknete „Prihvati ponudu / Pozovi“, dobijate njegov broj telefona radi direktnog dogovora oko termina i detalja posla.',
  },
  {
    question: 'Mogu li da dodam fotografije uz oglas ili ponudu svojih radova?',
    answer:
      'Da. Prilikom objave oglasa možete dodati do 3 fotografije (JPG, PNG ili WEBP) sa telefona ili računara — na primer sliku zida, dvorišta, kvara ili vaših završenih radova. Slike se automatski optimizuju i prikazuju u galeriji sa uvećanjem preko celog ekrana.',
  },
  {
    question:
      'Da li Majstorteka pokriva i manja mesta i sela, ili samo velike gradove?',
    answer:
      'Majstorteka pokriva celu Srbiju. U polje za grad ili mesto možete slobodno upisati bilo koji grad, opštinu, prigradsko naselje ili selo (npr. Čačak, Subotica, Leskovac, Inđija, Zlatibor, okolna mesta), a pametni predlozi će vam olakšati unos.',
  },
  {
    question:
      'Kako funkcioniše besplatan prvi mesec (30 dana) i plaćanje plaćenih paketa?',
    answer:
      'Za „Istaknuti oglas“ i „Biznis paket“ prvih 30 dana je potpuno besplatno i ne tražimo broj platne kartice unapred. Nakon isteka probnog perioda, ako želite da nastavite ili istaknete oglas, na mejl dobijate instrukcije za uplatu preko tekućeg računa, e-bankinga ili IPS QR koda.',
  },
  {
    question: 'Kako funkcioniše program preporuka i kod za popust?',
    answer:
      'Svaki korisnik plaćenog paketa dobija svoj jedinstveni kod za preporuku (npr. MAJSTORTEKA-MARKO20). Kada novi majstor ili firma upiše taj kod prilikom prijave i zaista zakupi plaćeni paket, oboje ostvarujete dodatni popust na sledeću obnovu (popust ne važi samo za besplatnu registraciju).',
  },
  {
    question:
      'Kako da se prijavim na postojeći nalog sa drugog telefona ili računara?',
    answer:
      'Kliknite na dugme „Prijavi se“ u gornjoj traci, izaberite karticu „Prijava na postojeći nalog“ i upišite svoj registrovani e-mail ili broj telefona. Za standardne naloge PIN kod nije potreban, dok korisnici plaćenih paketa unose i svoj 6-cifreni PIN kod za otključavanje PRO statusa.',
  },
  {
    question:
      'Šta znače oznake „Primer · Zaključano“, „ISTAKNUTO“ i „Proverena firma“?',
    answer:
      'Oznaka „Primer · Zaključano“ označava pokazni primer oglasa koji služi da vidite kako platforma funkcioniše dok u toj sekciji ne stignu novi oglasi korisnika. „ISTAKNUTO“ označava oglase i majstore na vrhu liste, a „Proverena firma“ potvrđene poslovne korisnike.',
  },
];
