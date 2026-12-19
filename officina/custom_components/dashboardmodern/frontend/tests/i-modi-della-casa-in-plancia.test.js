/* «Quando inserisco la Notte la casa deve spegnere le luci e chiudere le
 * tapparelle da sola.»
 *
 * La plancia scrive le regole e racconta cosa faranno; le fa il ponte. Qui si
 * prova la parte della plancia: la scheda nella configurazione, le parole, il
 * riquadro in Sicurezza, e che la casella viaggi con la configurazione.
 */

import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

import { CONFIG_KEYS } from "../src/core/chiavi-di-configurazione.js";
import { CHIAVE_MODI_DELLA_CASA, impostazioniPulite } from "../src/core/i-modi-della-casa.js";
import {
  adessoInParole,
  centraliConLaNotte,
  cosaFaLaRegola,
  cosaFarebbeAdesso,
  elencoDelFatto,
  lUltimaVolta,
  laNotteDellaScheda,
  laNotteMarkup,
  laNotteVuoleIlCodice,
  raccontoDellaNotte,
  regoleDellaScheda,
  riquadroDeiModi,
  schedaDeiModiMarkup,
} from "../src/sections/i-modi-della-casa-section.js";

const leggi = (quale) => readFileSync(new URL(quale, import.meta.url), "utf8");

const REGOLE = impostazioniPulite({
  attivi: true,
  notte: { luci: "spegni", tapparelle: "chiudi", clima: 18, scene: ["scene.buonanotte"] },
  fuori: { luci: "spegni", clima: "spegni" },
  rientro: { tapparelle: "apri" },
  tranne: ["light.lumino"],
});

const STATI = {
  "light.soggiorno": { state: "on", attributes: {} },
  "light.cucina": { state: "on", attributes: {} },
  "light.lumino": { state: "on", attributes: {} },
  "cover.soggiorno": { state: "open", attributes: { device_class: "shutter" } },
  "cover.garage": { state: "open", attributes: { device_class: "garage" } },
  "climate.casa": { state: "heat", attributes: { temperature: 21 } },
};

test("la casella viaggia con la configurazione e si trova nella ricerca", () => {
  assert.equal(CHIAVE_MODI_DELLA_CASA, "cd_modi_della_casa");
  assert.ok(CONFIG_KEYS.includes("cd_modi_della_casa"));
  assert.match(leggi("../src/sections/cerca-nel-config-section.js"), /cd_modi_della_casa: "sez4"/);
  assert.match(leggi("../src/sections/section-runtime.js"), /senzaCadere\(installModiDellaCasa\)/);
});

test("spenti per chi non li ha accesi", () => {
  assert.equal(impostazioniPulite(null).attivi, false);
  assert.equal(riquadroDeiModi(impostazioniPulite(null)), "");
  assert.equal(riquadroDeiModi({ ...REGOLE, attivi: false }), "");
});

test("cosa fa una regola, detto in breve", () => {
  assert.equal(
    cosaFaLaRegola(REGOLE.notte),
    "1 scena · luci spente · tapparelle chiuse · clima a 18°",
  );
  assert.equal(cosaFaLaRegola(REGOLE.fuori), "luci spente · clima spento");
  assert.equal(cosaFaLaRegola(REGOLE.rientro), "tapparelle aperte");
  assert.equal(cosaFaLaRegola(REGOLE.casa), "");
});

test("cosa farebbe adesso: la stessa regola della casa, sugli stati di adesso", () => {
  const conta = cosaFarebbeAdesso("notte", REGOLE, STATI);
  /* Il lumino e' fra le eccezioni, il garage non e' una finestra. */
  assert.deepEqual(conta, { scene: 1, luci: 2, tapparelle: 1, clima: 1 });
  assert.equal(elencoDelFatto(conta), "1 scena, 2 luci, 1 tapparella, 1 clima");
  assert.equal(adessoInParole(conta), "Adesso toccherebbe 1 scena, 2 luci, 1 tapparella, 1 clima");
  assert.equal(adessoInParole({}), "Adesso non ci sarebbe niente da fare");
});

test("l'ultima volta, e la casa che non c'e'", () => {
  const alle = new Date(2026, 11, 8, 23, 12).getTime();
  const detto = lUltimaVolta(
    { modo: "notte", alle, fatto: { luci: 6, tapparelle: 4 }, errori: 0 },
    alle + 60_000,
  );
  assert.equal(detto, "Ultima volta: Notte alle 23:12 · 6 luci, 4 tapparelle");
  assert.equal(lUltimaVolta(null), "");
  const riquadro = riquadroDeiModi(REGOLE, null, true);
  assert.match(riquadro, /Serve l&#39;add-on|Serve l'add-on/);
  /* Una riga per modo che fa qualcosa: Casa non c'e'. */
  assert.equal((riquadro.match(/class="dm-mc-riga"/g) || []).length, 3);
  assert.doesNotMatch(riquadro, /data-modo="casa"/);
});

test("la scheda: quattro modi, l'interruttore spento, il rientro che apre", () => {
  const vuota = schedaDeiModiMarkup(impostazioniPulite(null), STATI);
  assert.equal((vuota.match(/data-mc-modo="/g) || []).length, 4);
  assert.match(vuota, /<input type="checkbox" data-mc-attivi>/);
  /* «Aprile» solo al rientro: chi esce non vuole le tapparelle aperte. */
  assert.equal((vuota.match(/<option value="apri"/g) || []).length, 1);
  const piena = schedaDeiModiMarkup(REGOLE, STATI);
  assert.match(piena, /data-mc-attivi checked/);
  assert.match(piena, />scene\.buonanotte<\/textarea>/);
  assert.match(piena, />light\.lumino<\/textarea>/);
  assert.match(piena, /data-mc-gradi type="number"[^>]*value="18"/);
  assert.match(piena, /Adesso toccherebbe 1 scena, 2 luci, 1 tapparella, 1 clima/);
});

test("l'arrivo col navigatore: sotto il rientro, spento di serie, e si salva", () => {
  const vuota = schedaDeiModiMarkup(impostazioniPulite(null), STATI);
  /* Una casella sola, nella carta del rientro. */
  assert.equal((vuota.match(/data-mc-arrivo[ >]/g) || []).length, 1);
  assert.match(vuota, /<input type="checkbox" data-mc-arrivo>/);
  assert.ok(vuota.indexOf("data-mc-arrivo") > vuota.indexOf('data-mc-modo="rientro"'));
  assert.match(vuota, /<option value="10" selected>10 minuti prima<\/option>/);
  const con = impostazioniPulite({ ...REGOLE, arrivo: { attivo: true, minuti: 15 } });
  const piena = schedaDeiModiMarkup(con, STATI);
  assert.match(piena, /data-mc-arrivo checked/);
  assert.match(piena, /<option value="15" selected>/);
  /* Nel riquadro di Sicurezza il rientro lo dice. */
  assert.match(riquadroDeiModi(con), /tapparelle aperte · anche 15 min prima, col navigatore/);
  assert.doesNotMatch(riquadroDeiModi(REGOLE), /navigatore/);
  /* L'ultima volta fatta dal navigatore. */
  const alle = new Date(2026, 11, 8, 18, 40).getTime();
  assert.equal(
    lUltimaVolta({ modo: "rientro", da: "navigatore", alle, fatto: { clima: 1 } }, alle),
    "Ultima volta: Rientro col navigatore alle 18:40 · 1 clima",
  );
  /* Dalla scheda alle regole: le caselle come le ha lasciate chi scrive. */
  const campi = {
    "[data-mc-attivi]": { checked: true },
    "[data-mc-tranne]": { value: "" },
    "[data-mc-arrivo]": { checked: true },
    "[data-mc-arrivo-minuti]": { value: "20" },
  };
  const blocco = {
    querySelector: (quale) => campi[quale] ?? null,
    querySelectorAll: () => [],
  };
  assert.deepEqual(regoleDellaScheda(blocco).regole.arrivo, { attivo: true, minuti: 20 });
  campi["[data-mc-arrivo]"].checked = false;
  assert.deepEqual(regoleDellaScheda(blocco).regole.arrivo, { attivo: false, minuti: 20 });
});

/* La Notte automatica: la casa mette la Notte la sera e la toglie la mattina,
 * agli orari scelti qui. Il codice va al ponte e non torna. */
const CENTRALI = {
  "alarm_control_panel.centrale_di_prova": {
    state: "disarmed",
    attributes: {
      friendly_name: "Centrale di prova",
      supported_features: 7,
      code_format: "number",
      code_arm_required: true,
    },
  },
  "alarm_control_panel.senza_notte": {
    state: "disarmed",
    attributes: { friendly_name: "Senza notte", supported_features: 3 },
  },
};

test("la Notte automatica: spenta di serie, solo le centrali che sanno la Notte", () => {
  const vuota = laNotteMarkup(impostazioniPulite(null), CENTRALI);
  assert.match(vuota, /<input type="checkbox" data-na-attiva>/);
  assert.deepEqual(
    centraliConLaNotte(CENTRALI).map((c) => c.id),
    ["alarm_control_panel.centrale_di_prova"],
  );
  assert.match(
    vuota,
    /<option value="alarm_control_panel\.centrale_di_prova" selected>Centrale di prova</,
  );
  assert.doesNotMatch(vuota, /senza_notte/);
  assert.match(vuota, /data-na-sera value="23:30"/);
  assert.match(vuota, /data-na-mattina value="07:00"/);
  assert.match(vuota, /<option value="10" selected>10 minuti<\/option>/);
  /* La centrale vuole il codice: il campo c'e', e non porta mai un valore. */
  assert.match(vuota, /<div class="dm-na-codice" data-na-codice>/);
  assert.match(vuota, /type="password"[^>]*data-na-codice-campo/);
  assert.doesNotMatch(vuota, /data-na-codice-campo[^>]*value=/);
  const senzaCodice = laNotteMarkup(impostazioniPulite(null), {
    "alarm_control_panel.centrale_di_prova": {
      state: "disarmed",
      attributes: { supported_features: 4 },
    },
  });
  assert.match(senzaCodice, /data-na-codice hidden/);
  /* Senza centrali che sappiano la Notte l'interruttore non si accende. */
  assert.match(laNotteMarkup(impostazioniPulite(null), {}), /data-na-attiva disabled/);
  assert.equal(laNotteVuoleIlCodice(CENTRALI["alarm_control_panel.centrale_di_prova"]), true);
  assert.equal(laNotteVuoleIlCodice(CENTRALI["alarm_control_panel.senza_notte"]), false);
});

test("la Notte automatica racconta cosa farà, e cosa la ferma", () => {
  const righe = raccontoDellaNotte({ sera: "23:00", mattina: "06:30", minuti: 15 });
  assert.equal(
    righe[0],
    "Ogni sera alle 23:00, se l'antifurto è disinserito, mette la Notte. Se c'è il Totale non lo tocca.",
  );
  assert.match(righe[1], /per 15 minuti, rimette la Notte/);
  assert.equal(righe[2], "Alle 06:30 toglie la Notte. Il Totale resta com'è.");
  assert.equal(righe.length, 4);
  assert.match(raccontoDellaNotte({}, { codice: false }).at(-1), /Manca il codice/);
  assert.match(raccontoDellaNotte({ sera: "07:00", mattina: "07:00" }).at(-1), /stessa ora/);
});

test("la Notte automatica dalla scheda: orari giusti, e si tiene con i modi", () => {
  const campi = {
    "[data-na-attiva]": { checked: true },
    "[data-na-centrale]": { value: "alarm_control_panel.centrale_di_prova" },
    "[data-na-sera]": { value: "22:45" },
    "[data-na-mattina]": { value: "06:15" },
    "[data-na-minuti]": { value: "20" },
  };
  const blocco = { querySelector: (quale) => campi[quale] ?? null };
  assert.deepEqual(laNotteDellaScheda(blocco).notte, {
    attiva: true,
    centrale: "alarm_control_panel.centrale_di_prova",
    sera: "22:45",
    mattina: "06:15",
    minuti: 20,
  });
  campi["[data-na-mattina]"].value = "22:45";
  assert.match(laNotteDellaScheda(blocco).errore, /ore diverse/);
  campi["[data-na-sera]"].value = "";
  assert.match(laNotteDellaScheda(blocco).errore, /ora della sera/);
  /* Il codice non sta mai nella casella che viaggia. */
  const regole = impostazioniPulite({
    notteAutomatica: {
      attiva: true,
      centrale: "alarm_control_panel.centrale_di_prova",
      codice: "246810",
    },
  });
  assert.doesNotMatch(JSON.stringify(regole), /246810|codice/);
  /* La sezione non scrive codici in nessuna casella del dispositivo. */
  const sorgente = leggi("../src/sections/i-modi-della-casa-section.js");
  assert.doesNotMatch(sorgente, /localStorage|writeJsonIfChanged\([^)]*codice/i);
  assert.match(sorgente, /type: "ponte\/modi-della-casa\/codice"/);
});
