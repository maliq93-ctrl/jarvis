// ============================================================
// JARVIS // COMMAND – High-End-Widget für Scriptable
// Empfohlene Größe: GROSS (large)
// Zeigt: Uhr, Begrüßung, Wetter, Akku, Tagesfortschritt,
//        nächste Termine (heute + morgen), fällige Erinnerungen
// ============================================================

// ---------- Einstellungen ----------
const DASHBOARD_URL = ""; // GitHub-Pages-Adresse eintragen → Tipp öffnet das Dashboard
const ORT_NAME = "Hildesheim";
const LAT = 52.15, LON = 9.95;   // Koordinaten für Wetter (ohne API-Key, via Open-Meteo)
const MAX_TERMINE = 3;
const MAX_ERINNERUNGEN = 2;

// ---------- Farben & Schrift ----------
const BG    = new Color("#070605");
const AMBER = new Color("#f5a83c");
const EMBER = new Color("#ff5a2d");
const TEXT  = new Color("#ede6db");
const DIM   = new Color("#8a7e6f");
const GREEN = new Color("#5fe0a0");
const LINE  = new Color("#2a211a");
const mono  = (s) => new Font("Menlo", s);

// ---------- Helfer ----------
const jetzt = new Date();
const tf = new DateFormatter(); tf.dateFormat = "HH:mm";
const df = new DateFormatter(); df.dateFormat = "EEEE, d. MMMM"; df.locale = "de_DE";

function balken(anteil, breite) {
  const voll = Math.round(anteil * breite);
  return "▰".repeat(voll) + "▱".repeat(breite - voll);
}
function gruss() {
  const h = jetzt.getHours();
  if (h < 5)  return "Nachtschicht, Malik?";
  if (h < 11) return "Guten Morgen, Malik.";
  if (h < 17) return "Guten Tag, Malik.";
  if (h < 22) return "Guten Abend, Malik.";
  return "Späte Stunde, Malik.";
}
function wetterText(code) {
  if (code === 0) return "Klar";
  if (code <= 2)  return "Teils bewölkt";
  if (code === 3) return "Bedeckt";
  if (code <= 48) return "Nebel";
  if (code <= 57) return "Niesel";
  if (code <= 67) return "Regen";
  if (code <= 77) return "Schnee";
  if (code <= 82) return "Schauer";
  return "Gewitter";
}

// ---------- Daten sammeln ----------

// Wetter (Open-Meteo, kostenlos, kein Schlüssel nötig)
let wetter = null;
try {
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + LAT +
    "&longitude=" + LON +
    "&current=temperature_2m,weather_code" +
    "&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1";
  const r = new Request(url);
  const j = await r.loadJSON();
  wetter = {
    temp: Math.round(j.current.temperature_2m),
    code: j.current.weather_code,
    max: Math.round(j.daily.temperature_2m_max[0]),
    min: Math.round(j.daily.temperature_2m_min[0])
  };
} catch (e) { wetter = null; }

// Termine: Rest von heute + morgen
let termine = [];
try {
  const heute = await CalendarEvent.today([]);
  const morgen = await CalendarEvent.tomorrow([]);
  const kommendHeute = heute
    .filter(e => !e.isAllDay && e.endDate > jetzt)
    .map(e => ({ zeit: tf.string(e.startDate), titel: e.title, morgen: false }));
  const kommendMorgen = morgen
    .filter(e => !e.isAllDay)
    .map(e => ({ zeit: tf.string(e.startDate), titel: e.title, morgen: true }));
  termine = kommendHeute.concat(kommendMorgen).slice(0, MAX_TERMINE);
} catch (e) { termine = null; }

// Erinnerungen, die heute fällig sind
let erinnerungen = [];
try {
  const alle = await Reminder.allDueToday();
  erinnerungen = alle.filter(r => !r.isCompleted).slice(0, MAX_ERINNERUNGEN);
} catch (e) { erinnerungen = null; }

// Akku & Tag
const akku = Device.batteryLevel();
const laedt = Device.isCharging();
const tagAnteil = (jetzt.getHours()*3600 + jetzt.getMinutes()*60) / 86400;

// ---------- Widget bauen ----------
const w = new ListWidget();
w.backgroundColor = BG;
w.setPadding(16, 18, 16, 18);
if (DASHBOARD_URL) w.url = DASHBOARD_URL;

// Kopf
const kopf = w.addStack();
kopf.centerAlignContent();
let t = kopf.addText("◉ JARVIS // COMMAND");
t.font = mono(11); t.textColor = AMBER;
kopf.addSpacer();
t = kopf.addText("ONLINE");
t.font = mono(9); t.textColor = GREEN;

w.addSpacer(6);

// Uhr + Begrüßung
const uhr = w.addDate(jetzt);
uhr.applyTimeStyle();
uhr.font = mono(34);
uhr.textColor = TEXT;
t = w.addText(df.string(jetzt).toUpperCase() + "  ·  " + gruss());
t.font = mono(9); t.textColor = DIM; t.lineLimit = 1;

w.addSpacer(8);

// Wetterzeile
const wz = w.addStack();
t = wz.addText("WETTER ");
t.font = mono(10); t.textColor = DIM;
if (wetter) {
  t = wz.addText(wetter.temp + "°C " + wetterText(wetter.code));
  t.font = mono(10); t.textColor = TEXT;
  wz.addSpacer();
  t = wz.addText("↑" + wetter.max + "° ↓" + wetter.min + "°  " + ORT_NAME);
  t.font = mono(10); t.textColor = DIM;
} else {
  t = wz.addText("nicht erreichbar");
  t.font = mono(10); t.textColor = DIM;
}

w.addSpacer(6);

// Akku + Tagesfortschritt als Balken
const az = w.addStack();
t = az.addText("AKKU   ");
t.font = mono(10); t.textColor = DIM;
t = az.addText(balken(akku, 14) + " " + Math.round(akku*100) + "%" + (laedt ? " ⚡" : ""));
t.font = mono(10);
t.textColor = (akku <= 0.2 && !laedt) ? EMBER : AMBER;

const tz = w.addStack();
t = tz.addText("TAG    ");
t.font = mono(10); t.textColor = DIM;
t = tz.addText(balken(tagAnteil, 14) + " " + Math.round(tagAnteil*100) + "%");
t.font = mono(10); t.textColor = TEXT;

w.addSpacer(8);
t = w.addText("─".repeat(38));
t.font = mono(8); t.textColor = LINE;
w.addSpacer(4);

// Termine
t = w.addText("TERMINE");
t.font = mono(9); t.textColor = DIM;
if (termine === null) {
  t = w.addText("Kalenderzugriff nicht erlaubt");
  t.font = mono(11); t.textColor = DIM;
} else if (termine.length === 0) {
  t = w.addText("Nichts mehr geplant – freie Bahn.");
  t.font = mono(11); t.textColor = TEXT;
} else {
  for (const ev of termine) {
    const z = w.addStack();
    t = z.addText((ev.morgen ? "MO " : "   ") + ev.zeit + "  ");
    t.font = mono(11); t.textColor = ev.morgen ? DIM : AMBER;
    t = z.addText(ev.titel);
    t.font = mono(11); t.textColor = TEXT; t.lineLimit = 1;
  }
}

// Erinnerungen
if (erinnerungen && erinnerungen.length > 0) {
  w.addSpacer(6);
  t = w.addText("HEUTE FÄLLIG");
  t.font = mono(9); t.textColor = DIM;
  for (const r of erinnerungen) {
    t = w.addText("▸ " + r.title);
    t.font = mono(11); t.textColor = EMBER; t.lineLimit = 1;
  }
}

w.addSpacer();

// Fußzeile
const fuss = w.addStack();
t = fuss.addText("SYS NOMINAL");
t.font = mono(8); t.textColor = GREEN;
fuss.addSpacer();
const st = fuss.addDate(jetzt);
st.applyRelativeStyle();
st.font = mono(8); st.textColor = DIM;

// Etwa alle 10 Minuten aktualisieren (iOS taktet selbst)
w.refreshAfterDate = new Date(Date.now() + 10 * 60 * 1000);

// ---------- Anzeigen ----------
if (config.runsInWidget) {
  Script.setWidget(w);
} else {
  await w.presentLarge();
}
Script.complete();
