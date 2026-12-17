/* Quello che si configura qui si ritrova di la'.
 *
 * La configurazione della plancia vive in localStorage e viaggia fra i
 * dispositivi solo se la sua casella sta nell'elenco `CONFIG_KEYS`. Chi
 * aggiunge una sezione scrive la propria casella e si dimentica l'elenco: la
 * cosa funziona benissimo sul dispositivo dove e' stata configurata, e non
 * esiste su tutti gli altri. Non da' errore, non si vede in nessuna prova, e
 * salta fuori mesi dopo come «l'ho messo sul telefono e sul tablet non c'e'».
 *
 * Contando chi scrive cosa ne sono uscite tre: le icone degli avvisi, le
 * entita' assegnate a mano a una stanza, e il segno progressivo delle auto —
 * quest'ultimo la guardia contro gli identificativi riusati, che senza
 * viaggiare non guardava niente.
 *
 * Questa prova legge i sorgenti, trova ogni casella che qualcuno scrive
 * davvero, e pretende che ognuna stia o nell'elenco che viaggia o nell'elenco
 * qui sotto — quello di cio' che e' giusto resti su un dispositivo solo, con
 * scritto accanto il perche'. Aggiungere una casella nuova senza decidere dove
 * sta fa cadere questa prova.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const RADICE = fileURLToPath(new URL("../", import.meta.url));

/* Cio' che resta su un dispositivo solo, e perche'. */
const SOLO_DI_QUESTO_DISPOSITIVO = Object.freeze({
  cd_connection: "le credenziali di questo dispositivo",
  dm_config_nuovo:
    "il Config nuovo si prova su QUESTO schermo: chi lo accende sul computer non lo impone al tablet a muro ne' agli altri della casa",
  dm_alexa_musica_echo:
    "su quali Echo fa partire la musica QUESTO schermo, in Alexa › Musica: la scelta e' di chi tocca, non della casa",
  dm_radio_dove:
    "su quale lettore suona la radio da QUESTO schermo: il tablet in cucina sceglie l'Echo della cucina, il telefono di uno il Sonos del salotto",
  dm_messaggio_scelte:
    "a chi scrive la card Messaggio da QUESTO schermo — quali Echo, quali persone: il tablet in cucina scrive alla famiglia, il telefono di uno scrive a chi vuole lui",
  dm_muro_ricordo:
    "quello che il tablet a muro ha saputo l'ultima volta — la licenza e la plancia di origine — per disegnarsi subito all'avvio: e' una memoria di questo schermo, non una scelta",
  cd_theme: "il tema scelto qui (la barra invece viaggia: e' una scelta della plancia)",
  cd_aspetto:
    "lo stile scelto su QUESTO schermo («classico» per la plancia di prima), come il tema: si cambia senza cambiare la plancia degli altri",
  cd_tavolozza:
    "quale tavolozza si e' scelta QUI (#436): sta accanto al tema e vale quanto lui — il tablet in cucina puo' stare sul chiaro mentre il telefono sta sul notte, e imporre a tutti la scelta di uno non e' una comodita', e' una sorpresa",
  cd_energy_plant: "quale impianto e' aperto adesso, non cosa e' configurato",
  cd_sicurezza_vista:
    "quale linguetta della Sicurezza e' aperta su QUESTO schermo — Centrale antifurto o Telecamere —, come l'impianto aperto dell'Energia: non e' configurazione",
  cd_ev_image: "il disegno dell'auto attiva qui: viaggia dentro cd_ev_cars",
  cd_ev_photos_moved: "segno che la migrazione delle foto e' gia' passata",
  cd_carichi_travasati_puliti:
    "segno che il giro sul sensore travasato fra due impianti e' gia' passato",
  cd_irr_lastrun: "quando ha girato l'irrigazione su questo dispositivo",
  cd_posta_stato:
    "cosa sa questo dispositivo della cassetta: com'era l'ultima volta che l'ha guardata, e se chi guarda ha gia' visto la posta. Lo scatto di prima e' quello che permette di accorgersi di un'apertura avvenuta mentre non si guardava, e condividerlo vorrebbe dire che il tablet acceso in cucina se ne accorge per primo e al telefono non resta piu' niente da confrontare",
  cd_campanello_squilli:
    "gli ultimi squilli che il tablet a muro ha visto, con l'istantanea di quel momento: sono la memoria di questo schermo — un altro tablet ha visto i suoi — e un'istantanea pesa troppo per viaggiare con la configurazione",
  dm_assistente_finiti:
    "quando questo dispositivo ha visto finire la lavatrice e le altre: lo sa solo chi le ha viste lavorare, e un altro schermo che guardava la casa da spento non ha niente da aggiungere",
  cd_cam_strade:
    "quale strada — WebRTC, HLS, MJPEG, istantanee — ha aperto ogni telecamera da QUI. Non e' una proprieta' della telecamera, e' una proprieta' della strada di rete fra chi guarda e la telecamera: dal divano si passa in HLS, dal telefono fuori casa magari no, e scrivere la scelta di uno sull'altro vorrebbe dire far sbagliare strada a tutti e due",
  cd_pool_run: "il conteggio della pompa in corso qui",
  cd_pool_lastrun: "quando ha girato la pompa su questo dispositivo",
  cd_open_editor_after_reload: "riapri la configurazione dopo il ricaricamento",
  cd_sync_reloading: "guardia contro il ricaricamento a ciclo",
  cd_sync_rl2: "guardia contro il ricaricamento a ciclo",
  cd_sync_ts: "orologio della vecchia sincronizzazione, disinnescata",
  cd_sync_dirty: "segno della vecchia sincronizzazione, disinnescata",
  dm_fresh_start: "segno che la plancia e' appena stata svuotata",
  dm_flusso_ultimi_numeri:
    "l'ultimo numero del giorno e del mese che i cerchi del flusso hanno letto QUI, perche' alla riapertura non tornino a «—» mentre il Recorder risponde. E' una copia di quello che Home Assistant sa gia', non una scelta",
  dm_rq_domande_di_stile:
    "se il browser di QUESTO schermo capisce le domande di stile (`@container style`), provato una volta e tenuto scritto insieme al nome del browser: decide solo quale delle due scritture della stessa regola si installa, e la risposta di un tablet non vale per un telefono",
  dm_testa_fissa:
    "l'intestazione ferma su questo vetro: il tablet al muro la vuole, il telefono no",
  dm_torna_alla_home:
    "dopo quanti minuti senza toccare la plancia torna alla Home su QUESTO vetro (#654): il tablet appeso la vuole, il telefono no",
  dm_persistence_meta: "cosa sa questo dispositivo dell'ultimo salvataggio",
  dm_stanze_di_home_assistant:
    "la mappa «entita' → stanza» ricavata dai registri di QUESTA installazione di Home Assistant. Non e' una configurazione, e' una copia: ogni dispositivo collegato alla stessa casa se la ricava da solo, gratis, da quello che ha gia' in mano. Farla viaggiare vorrebbe dire spedire decine di kilobyte di roba ricavata dentro il salvataggio condiviso a ogni modifica, per consegnare a ognuno quello che ognuno sa gia'",
});

function tuttiIFile(cartella, out = []) {
  for (const voce of readdirSync(cartella)) {
    const percorso = join(cartella, voce);
    if (statSync(percorso).isDirectory()) tuttiIFile(percorso, out);
    else if (percorso.endsWith(".js")) out.push(percorso);
  }
  return out;
}

const SCRITTURE = [
  /writeJson(?:IfChanged)?\(\s*["'`]((?:cd|dm)_[a-zA-Z0-9_.-]+)["'`]/g,
  /setItem\(\s*["'`]((?:cd|dm)_[a-zA-Z0-9_.-]+)["'`]/g,
];
const DICHIARAZIONE =
  /\b(?:export\s+)?const\s+([A-Z][A-Z_0-9]*)\s*=\s*["'`]((?:cd|dm)_[a-zA-Z0-9_.-]+)["'`]/g;

function chiaviScritte() {
  const file = [...tuttiIFile(join(RADICE, "src")), ...tuttiIFile(join(RADICE, "legacy"))];
  const sorgenti = new Map(file.map((percorso) => [percorso, readFileSync(percorso, "utf8")]));

  /* Le costanti viaggiano fra i file: una sezione importa la chiave da core/.
   * Quelle dichiarate nel file stesso vincono, perche' piu' moduli chiamano
   * CONFIG_KEY la propria. */
  const globali = new Map();
  for (const testo of sorgenti.values())
    for (const m of testo.matchAll(DICHIARAZIONE)) globali.set(m[1], m[2]);

  const scritte = new Map();
  for (const [percorso, originale] of sorgenti) {
    const proprie = new Map([...originale.matchAll(DICHIARAZIONE)].map((m) => [m[1], m[2]]));
    let testo = originale;
    for (const [simbolo, valore] of new Map([...globali, ...proprie]))
      testo = testo.replace(new RegExp(`\\b${simbolo}\\b`, "g"), `"${valore}"`);
    for (const espressione of SCRITTURE)
      for (const m of testo.matchAll(espressione)) {
        if (!scritte.has(m[1])) scritte.set(m[1], new Set());
        scritte
          .get(m[1])
          .add(
            relative(RADICE, percorso).replace(
              /legacy\/dashboard-runtime-(it|en)\.js/,
              "legacy/dashboard-runtime.js",
            ),
          );
      }
  }
  return scritte;
}

function chiaviCheViaggiano() {
  const sorgente = readFileSync(join(RADICE, "src/core/chiavi-di-configurazione.js"), "utf8");
  const apertura = sorgente.indexOf("export const CONFIG_KEYS = Object.freeze([");
  const blocco = sorgente.slice(apertura, sorgente.indexOf("]);", apertura));
  return new Set([...blocco.matchAll(/"((?:cd|dm)_[a-zA-Z0-9_.-]+)"/g)].map((m) => m[1]));
}

test("ogni casella scritta o viaggia, o e' dichiarata di questo dispositivo", () => {
  const viaggiano = chiaviCheViaggiano();
  const senzaPosto = [];
  for (const [chiave, chi] of chiaviScritte()) {
    if (viaggiano.has(chiave)) continue;
    if (Object.prototype.hasOwnProperty.call(SOLO_DI_QUESTO_DISPOSITIVO, chiave)) continue;
    senzaPosto.push(`${chiave} (scritta da ${[...chi].sort().join(", ")})`);
  }
  assert.deepEqual(
    senzaPosto,
    [],
    `Queste caselle non viaggiano e non sono dichiarate di questo dispositivo.\n` +
      `Vanno messe in CONFIG_KEYS (e la revisione va alzata), oppure in\n` +
      `SOLO_DI_QUESTO_DISPOSITIVO con scritto il perche':\n  ${senzaPosto.join("\n  ")}`,
  );
});

test("l'elenco di cio' che resta qui non elenca cose che viaggiano", () => {
  const viaggiano = chiaviCheViaggiano();
  const doppie = Object.keys(SOLO_DI_QUESTO_DISPOSITIVO).filter((chiave) => viaggiano.has(chiave));
  assert.deepEqual(doppie, [], `Dichiarate in due posti: ${doppie.join(", ")}`);
});
