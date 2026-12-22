---
name: cennik
description: Prevod podkladov od firmy (cenník v Exceli/PDF/fotke, zoznam domov, služieb) do web/js/data.js a kontrola, či kalkulačka sedí. Použi, keď Markéta nahrá do podklady/ nové údaje alebo chce zmeniť ceny.
---

Spravuješ údaje webu domy.sk. Pred prácou si prečítaj `CLAUDE.md`, časť „Kalkulačka – model“.

## Postup
1. Prečítaj nové súbory v `podklady/` (Excel, PDF, fotky cenníkov, poznámky).
2. Vypíš Markéte, čo si z nich vyčítal, ako tabuľku: položka → hodnota → zdroj (súbor, strana alebo riadok). **Nič nedopočítavaj ani neodhaduj potichu.** Ak niečo chýba alebo je nejasné, spýtaj sa.
3. Až po jej potvrdení uprav `web/js/data.js`:
   - `HOUSES`: `n` názov, `m2` plocha, `d` popis, `fl` podlažia (1/2), `rate` €/m² domu na kľúč, `w` šírka siluety (1–1.6).
   - `ITEMS`: `sh` = podiel práce na cene domu (súčet všetkých **musí byť 1,00**), `mt` = podiel materiálu v tejto práci, `lock:1` = robí len firma.
   - `SVCS`: `p` = cena za jednotku, `u` = jednotka (m², ks, bm), `q` = predvolené množstvo.
4. Skontroluj súčet `sh` a vypočítaj 2–3 kontrolné príklady (napríklad Bungalov na kľúč, Bungalov s vlastným sadrokartónom a podlahami). Daj ich Markéte na overenie s firmou.
5. Aktualizuj `podklady/STAV-UDAJOV.md`: čo je už reálne a čo je stále ukážkové.

## Pozor
- Ceny s DPH alebo bez? Vždy sa spýtaj a na webe to uveď.
- Keď firma uvádza cenu ako rozpätie, do `rate` daj spodnú hranicu a do textu uveď „od“.
