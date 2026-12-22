/* ÚDAJE WEBU – meníme len tu.
   Ceny katalógu sú ORIENTAČNÉ, prevzaté z katalógu montovany-dom.net (12/2026) – firma ich musí overiť.
   Vizualizácie sú ilustračné, generované z rozmerov (nie sú to reálne projekty). */

const FIRMA = {
  nazov: 'domy.sk',
  konatel: 'Anton Briš',              // konateľ firmy, kontaktná osoba
  telefon: '+421 915 366 371',
  email: '',                          // nový e-mail sa zakladá – doplniť (napr. info@domy.sk)
  region: '',                         // doplniť región, kde firma stavia (prázdne = nezobrazí sa)
  // Odosielanie formulárov: FormSubmit pošle dopyt e-mailom na FIRMA.email.
  // Pri prvom odoslaní príde na ten e-mail aktivačný odkaz, ktorý treba raz potvrdiť.
  get formEndpoint() { return this.email ? 'https://formsubmit.co/ajax/' + this.email : ''; },
  get telHref() { return 'tel:' + this.telefon.replace(/\s/g, ''); }
};

/* Katalóg: zast = zastavaná plocha, uzit = úžitková plocha, ceny na kľúč podľa strechy. */
const DOMY = [
  {id:'bungalov-7', n:'Bungalov 7', zast:85.5,  uzit:68.08,  izby:'2 izby + obývačka', ceny:{valbova:89800, sedlova:89900}, styl:'klasik'},
  {id:'bungalov-5', n:'Bungalov 5', zast:100,   uzit:80.04,  izby:'3 izby + obývačka', ceny:{valbova:96500, sedlova:97100}, styl:'klasik'},
  {id:'bungalov-6', n:'Bungalov 6', zast:140.06,uzit:112.34, izby:'3 izby + obývačka', ceny:{valbova:109200, sedlova:108100}, styl:'klasik'},
  {id:'bungalov-3', n:'Bungalov 3', zast:162.7, uzit:136.1,  izby:'3 izby + obývačka', ceny:{sedlova:108200, valbova:106800}, styl:'klasik'},
  {id:'bungalov-1', n:'Bungalov 1', zast:139,   uzit:96.5,   izby:'3 izby + obývačka', ceny:{sedlova:117100}, styl:'drevo'},
  {id:'bungalov-2', n:'Bungalov 2', zast:184,   uzit:125,    izby:'3 izby + obývačka s kuchyňou', ceny:{sedlova:118900}, styl:'drevo', garaz:true},
  {id:'bungalov-4', n:'Bungalov 4', zast:211,   uzit:157.7,  izby:'3 izby + obývačka', ceny:{valbova:133900}, styl:'klasik', garaz:true},
  {id:'laguna-8',   n:'Laguna 8',   zast:84,    uzit:68.7,   izby:'2 izby + obývačka', ceny:{sedlova:93400}, styl:'moderny'},
  {id:'laguna-10',  n:'Laguna 10',  zast:97.8,  uzit:76.8,   izby:'2 izby + obývačka', ceny:{sedlova:98800}, styl:'moderny'},
  {id:'laguna-11',  n:'Laguna 11',  zast:100,   uzit:82.9,   izby:'3 izby + obývačka', ceny:{sedlova:98000}, styl:'moderny'},
  {id:'laguna-19',  n:'Laguna 19',  zast:108,   uzit:87.74,  izby:'3 izby + obývačka', ceny:{sedlova:99700}, styl:'moderny'},
  {id:'laguna-40',  n:'Laguna 40',  zast:139.7, uzit:102.5,  izby:'3 izby + obývačka', ceny:{sedlova:110900}, styl:'moderny'},
  {id:'laguna-420', n:'Laguna 420', zast:146.2, uzit:110.5,  izby:'3 izby + obývačka', ceny:{sedlova:113600}, styl:'moderny'}
];

const STRECHY = {sedlova:'Sedlová', valbova:'Valbová', plocha:'Plochá', pultova:'Pultová'};

/* Etapy stavby – zákazník si označí, ktoré urobí sám. Cena sa upraví po dohode. */
const ETAPY = [
  {k:'projekt',  n:'Projekt a stavebné povolenie'},
  {k:'zaklady',  n:'Zemné práce a základová doska'},
  {k:'steny',    n:'Obvodové a nosné steny'},
  {k:'strecha',  n:'Krov a strešná krytina'},
  {k:'okna',     n:'Okná a vchodové dvere'},
  {k:'rozvody',  n:'Elektro, voda, kúrenie, kanalizácia'},
  {k:'fasada',   n:'Zateplenie a fasáda'},
  {k:'sdk',      n:'Sadrokartón a podkrovie'},
  {k:'podlahy',  n:'Poter a podlahy'},
  {k:'obklady',  n:'Obklady a dlažby'},
  {k:'malovanie',n:'Maľovanie'},
  {k:'teren',    n:'Terénne úpravy a oplotenie'}
];

/* Konfigurátor: orientačný odhad odvodený z cien katalógu (≈ 48 000 € + 560 € za m² úžitkovej plochy).
   Príplatky sú predbežné – firma ich musí potvrdiť. */
const ODHAD = {zaklad:48000, zaM2:560, poschodieM2:-0.05,
  strecha:{sedlova:0, valbova:.01, plocha:.04, pultova:.02},
  garaz:18000, terasa:4500, presklenie:3500, drevo:4000, rozpatie:.10};

/* Plánovač interiéru: typy miestností, predvolený počet a plocha (m²), zóna pre schému dispozície.
   foto = súbor v img/foto/ (ilustračné fotky interiéru). */
const MIESTNOSTI = [
  {k:'obyvacka', n:'Obývačka',          pocet:1, min:0, max:1, m2:26, rozsah:[16,45], zona:'den',   foto:'obyvacka',
   moznosti:[['krb','Krb alebo pec'],['vychod','Východ na terasu']]},
  {k:'kuchyna',  n:'Kuchyňa a jedáleň', pocet:1, min:1, max:1, m2:16, rozsah:[8,30],  zona:'den',   foto:'kuchyna',
   typ:[['otvorena','Otvorená do obývačky'],['samostatna','Samostatná']], moznosti:[['ostrovcek','Kuchynský ostrovček'],['spajza','Špajza']]},
  {k:'spalna',   n:'Spálňa',            pocet:1, min:0, max:2, m2:14, rozsah:[10,24], zona:'noc',   foto:'spalna',
   moznosti:[['satnik','Vlastný šatník'],['kupelna','Vlastná kúpeľňa']]},
  {k:'detska',   n:'Detská izba',       pocet:2, min:0, max:5, m2:12, rozsah:[8,18],  zona:'noc',   foto:'detska'},
  {k:'pracovna', n:'Pracovňa / hosťovská', pocet:0, min:0, max:2, m2:10, rozsah:[7,16], zona:'den', foto:'pracovna'},
  {k:'kupelna',  n:'Kúpeľňa',           pocet:1, min:1, max:3, m2:7,  rozsah:[4,14],  zona:'noc',   foto:'kupelna',
   typ:[['sprcha','Sprchovací kút'],['vana','Vaňa'],['oboje','Vaňa aj sprcha']], moznosti:[['dvojumyvadlo','Dvojumývadlo'],['okno','Okno v kúpeľni']]},
  {k:'wc',       n:'Samostatné WC',     pocet:1, min:0, max:2, m2:2,  rozsah:[1.5,4], zona:'sluzby'},
  {k:'satnik',   n:'Šatník',            pocet:0, min:0, max:2, m2:5,  rozsah:[3,10],  zona:'sluzby'},
  {k:'technicka',n:'Technická miestnosť',pocet:1, min:0, max:1, m2:6,  rozsah:[3,12],  zona:'sluzby', moznosti:[['pracka','Práčovňa']]},
  {k:'zadverie', n:'Zádverie a chodba', pocet:1, min:1, max:1, m2:10, rozsah:[5,25],  zona:'sluzby'}
];
