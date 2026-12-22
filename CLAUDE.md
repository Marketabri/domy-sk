# domy.sk – web a marketing rodinnej stavebnej firmy

## O projekte
Rodinná stavebná firma stavia **montované domy** (na kľúč aj hrubé stavby na svojpomocné dokončenie) a robí **menšie stavebné práce** (základové dosky, sadrokartón, zateplenie a fasády, prístavby…). Firma má roky skúseností, ale doteraz nerobila žiadnu reklamu. Projekt zahŕňa:

1. **Web** na doméne `domy.sk` (registrovaná vo WebHouse; hosting sa neplatil, doména je zaparkovaná).
2. **Vizuálnu identitu**: logo, animáciu loga, šablóny.
3. **Instagram a Facebook**: obsahový plán, príspevky, reels, texty reklám.

Hlavná myšlienka značky: *zákazník si veľa vecí vie urobiť sám*. Firma postaví celý dom, alebo len to, čo si zákazník neurobí. Preto má web **kalkulačku orientačnej ceny** s voľbou Firma / Materiál / Sám pri každej práci.

## Štruktúra
```
web/                 statický web bez build kroku (verzia 2, 12/2026)
  index.html         úvod: hero, konfigurátor „Nakreslite si svoj dom“, ukážka katalógu, svojpomocné etapy, postup, CTA
  katalog.html       katalóg s filtrami (strecha, plocha, zoradenie)
  dom.html#<id>      detail domu: obrázky, 3D náhľad, parametre, orientačná cena, výber svojpomocných etáp
  kontakt.html       formulár → e-mail cez FormSubmit (FIRMA.formEndpoint v data.js)
  css/style.css      dizajn (premenné v :root)
  js/data.js         VŠETKY údaje: FIRMA, DOMY (katalóg), ETAPY, ODHAD (koeficienty konfigurátora)
  js/common.js       hlavička, pätička, karta domu, ukladanie výberu zákazníka (localStorage „domyVyber“)
  js/house3d.js      parametrický 3D model domu (three.js r128) – konfigurátor, 3D náhľad aj obrázky katalógu
  js/index.js        logika úvodnej stránky
  js/vendor/         three.min.js r128 (záloha, ak nefunguje CDN)
  img/domy/          vizualizácie katalógu: <id>-<strecha>-1.jpg (spredu), -2.jpg (zozadu)
  render.html        POMOCNÝ nástroj na vygenerovanie obrázkov katalógu (nenahrávať na hosting)
web-v1/              prvá verzia webu (archív)
brand/               logo a ďalšie podklady značky
podklady/            materiály od firmy; STAV-UDAJOV.md = čo je ešte ukážkové
marketing/           príspevky, scenáre videí, obsahový plán
.claude/agents/      špecializovaní agenti (web-vyvojar, cennik, socialne-siete)
```

## Pravidlá (platia pre všetkých agentov)
- **Jazyk:** všetko pre zákazníka po slovensky, spisovne a bez anglicizmov. Netykať, vykať („vám“, „urobíte“).
- **Nevymýšľať fakty.** Žiadne ceny, počet rokov, počet domov, referencie, certifikáty, záruky ani recenzie, ktoré firma nedodala. Ak údaj chýba, použi zreteľne označený placeholder a zapíš ho do `podklady/STAV-UDAJOV.md`.
- Ceny sú vždy **orientačné**. Pri kalkulačke musí zostať veta, že nejde o záväznú ponuku.
- **Údaje meniť len v `js/data.js`**, nie natvrdo v HTML alebo v main.js.
- Tón: rodinná firma, istá a ľudská, bez reklamných fráz („najlepší“, „špičkový“, „100 % spokojnosť“).
- Po každej zmene webu ho otvor a skontroluj na šírke 1440 px aj 390 px, vrátane konzoly bez chýb.

## Značka
- Farby: kriedová `#f5f3ee` (pozadie), grafit `#121614` (text), tehlová terakota `#d0532f` (akcent, tlačidlá), kameň `#ebe7df`, tmavé pásy `#151a18`.
- Písmo: **Sora** 700 (nadpisy), **Inter** (text).
- Logo: dve vrstvené strechy (vonkajšia grafitová, vnútorná terakotová) nad základovou čiarou + wordmark „domy“ a terakotové „.sk“. Súbor: `brand/logo.svg` (= `web/img/logo.svg`).
- Animácia loga: ťahy striech sa postupne nakreslia, potom sa objaví text (CSS `.logo-anim` v style.css).

## Konfigurátor a ceny
- Katalóg: ceny na kľúč prevzaté orientačne z montovany-dom.net (12/2026) – firma ich musí overiť a potvrdiť, že tieto projekty môže ponúkať.
- Konfigurátor: úžitková plocha ≈ dĺžka × hĺbka × podlažia × 0,8; cena ≈ 48 000 € + 560 € × m² (odvodené z cien katalógu) + príplatky v `ODHAD`; zobrazuje sa rozpätie ±10 %.
- Svojpomocné etapy sa NEPRECEŇUJÚ – cena sa upraví po dohode. Výber sa len pošle s dopytom.
- Vizualizácie sú ilustračné (generované z rozmerov), nie reálne projekty. Po dodaní fotiek/vizualizácií od firmy ich nahradiť.

## Nasadenie
- Odporúčaný hosting: Cloudflare Pages alebo Netlify (zadarmo, statický web). Publikuje sa priečinok `web/`.
- Doména zostáva vo WebHouse. Vo WebHouse sa nastavia DNS záznamy na hosting.
- Formulár zatiaľ nič neodosiela. Pri spustení napojiť napríklad Formspree (akcia formulára v `main.js`).
