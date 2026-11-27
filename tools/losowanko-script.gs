/**
 * Wigilia Ekipy 2026 — Losowanko (Mikołajki). Osobny, samodzielny projekt Apps Script — NIE ten od Wódystopada.
 *
 * Wdrożenie (raz):
 *  1. script.new → wklej ten kod → zapisz (nazwa np. „Wigilia Ekipy 2026 — Losowanko”).
 *  2. Uruchom funkcję setup() i zezwól na dostęp (Arkusze). Tworzy arkusz „Wigilia Ekipy 2026 — Losowanko”
 *     w Twoim Drive (zakładka „Losowanie”) i od razu rozlosowuje pary (zapisane w ukrytych właściwościach skryptu).
 *  3. Wdróż → Nowe wdrożenie → Aplikacja internetowa → Wykonuj jako: Ja, Dostęp: Każdy → Wdróż.
 *  4. Adres …/exec wklej do CONFIG.api w losowanko/index.html.
 *
 * Zasady:
 *  - Pary rozlosowane z góry (losowa permutacja bez punktów stałych — nikt nie ma siebie).
 *  - Każda osoba losuje raz. Drugie losowanie → odmowa („already”). Serwer NIE pokazuje wyniku drugi raz.
 *  - Wynik trafia do arkusza w chwili losowania (Osoba · Kupuje prezent dla · Kiedy · Urządzenie).
 *  - Strona dostaje tylko listę osób, które już losowały — bez wyników.
 *  - Od nowa: reset() (czyści arkusz i losuje nowe pary).
 */
const PEOPLE = ['Wiktor', 'Kasia', 'Ola', 'Klaudia', 'Arek'];
const TITLE = 'Wigilia Ekipy 2026 — Losowanko';
const TAB = 'Losowanie';
const P = PropertiesService.getScriptProperties();

function ss_() {
  const id = P.getProperty('SS_ID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* skasowany — utwórz nowy */ } }
  const ss = SpreadsheetApp.create(TITLE);
  const sh = ss.getSheets()[0];
  sh.setName(TAB);
  head_(sh);
  P.setProperty('SS_ID', ss.getId());
  return ss;
}
function head_(sh) {
  sh.getRange(1, 1, 1, 4).setValues([['Osoba', 'Kupuje prezent dla', 'Kiedy', 'Urządzenie']]).setFontWeight('bold');
  sh.setFrozenRows(1);
  sh.setColumnWidths(1, 4, 170);
}
function sheet_() { const ss = ss_(); return ss.getSheetByName(TAB) || (function () { const s = ss.insertSheet(TAB); head_(s); return s; })(); }

/* losowa permutacja bez punktów stałych (rozkład jednostajny — losujemy aż do skutku) */
function derange_() {
  for (;;) {
    const a = PEOPLE.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.every((x, i) => x !== PEOPLE[i])) { const m = {}; PEOPLE.forEach((p, i) => { m[p] = a[i]; }); return m; }
  }
}
function pairs_() {
  let m = null;
  try { m = JSON.parse(P.getProperty('PAIRS') || 'null'); } catch (e) { m = null; }
  if (!m || PEOPLE.some(p => !m[p])) { m = derange_(); P.setProperty('PAIRS', JSON.stringify(m)); }
  return m;
}
function drawn_() {
  const v = sheet_().getDataRange().getValues().slice(1);
  return v.map(r => String(r[0])).filter(n => PEOPLE.indexOf(n) >= 0);
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet() {
  return json_({ ok: true, people: PEOPLE, drawn: drawn_() });
}

function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const name = String(b.name || '');
    if (PEOPLE.indexOf(name) < 0) return json_({ ok: false, error: 'Nie ma takiej osoby na liście.', drawn: drawn_() });
    const drawn = drawn_();
    if (drawn.indexOf(name) >= 0) return json_({ ok: false, already: true, drawn: drawn });
    const target = pairs_()[name];
    sheet_().appendRow([name, target, new Date(), String(b.dev || '').slice(0, 40)]);
    SpreadsheetApp.flush();
    return json_({ ok: true, target: target, drawn: drawn.concat(name) });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/* uruchom raz z edytora: autoryzacja + arkusz + pary */
function setup() {
  const ss = ss_(); pairs_();
  Logger.log('Arkusz: ' + ss.getUrl());
}

/* od nowa: czyści wyniki i losuje nowe pary */
function reset() {
  const sh = sheet_();
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 4).clearContent();
  P.setProperty('PAIRS', JSON.stringify(derange_()));
  Logger.log('Wyczyszczone, nowe pary rozlosowane.');
}
