/* Le integrazioni portate seguono l'add-on, da sole.
 *
 * «Devi far in modo che quando si aggiorna l'add-on vengono aggiornate anche
 * tutte le integrazioni automaticamente.» Fin qui la copia nuova arrivava su
 * disco da sola solo per quelle messe dall'add-on; una messa da HACS voleva un
 * tasto, e in ogni caso Home Assistant andava riavviato a mano dalla plancia.
 * Ora all'avvio del ponte quella che c'e' in casa si prende in carico da sola
 * (mai una piu' vecchia sopra una piu' nuova), e quando una in uso e' cambiata
 * Home Assistant si riavvia — una volta. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  DA_RIAVVIARE,
  FOGLIETTO,
  RiavvioPerLeIntegrazioni,
  integrazioneGdaauto,
  nonPiuVecchia,
} from "../src/centrale-tecnoalarm.js";
import { leggiLeOpzioni } from "../src/opzioni.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const SORGENTE = join(QUI, "..", "integrazioni", "gdaauto");
const ZITTO = { info() {}, attenzione() {}, errore() {} };
const versione = () => JSON.parse(readFileSync(join(SORGENTE, "manifest.json"), "utf8")).version;
const VOCE = { entry_id: "e1", domain: "gdaauto", title: "Saetta", state: "loaded" };

function unaCasa({ caricata = "", voci = [], stato = "RUNNING", muta = false } = {}) {
  const casa = {
    caricata,
    voci,
    stato,
    muta,
    chieste: [],
    async chiedi(c) {
      casa.chieste.push(c);
      if (casa.muta) throw new Error("il filo e' giu'");
      if (c.type === "get_config") return { state: casa.stato };
      if (c.type === "manifest/get") {
        if (!casa.caricata) throw new Error("Integration not found");
        return { domain: "gdaauto", version: casa.caricata };
      }
      if (c.type === "config_entries/get") return casa.voci;
      if (c.type === "config/entity_registry/list") return [];
      throw new Error(`domanda inattesa ${c.type}`);
    },
  };
  return casa;
}

function unBanco({ installata = "0.7.1", ...comeLaCasa } = {}) {
  const radice = mkdtempSync(join(tmpdir(), "seguono-"));
  const destinazione = join(radice, "custom_components", "gdaauto");
  if (installata) {
    mkdirSync(destinazione, { recursive: true });
    writeFileSync(join(destinazione, "manifest.json"), JSON.stringify({ version: installata }));
    writeFileSync(join(destinazione, "vecchio.py"), "# un file che la copia nuova non ha\n");
  }
  const ha = unaCasa(comeLaCasa);
  const gdaauto = integrazioneGdaauto({
    casa: ha,
    registro: ZITTO,
    sorgente: SORGENTE,
    destinazione,
    ricordo: join(radice, "dati", "in-carico"),
  });
  const riavvii = [];
  const riavvio = new RiavvioPerLeIntegrazioni({
    casa: ha,
    integrazioni: [gdaauto],
    riavvia: async () => {
      riavvii.push(Date.now());
    },
    registro: ZITTO,
    ricordo: join(radice, "dati", "riavvio-chiesto"),
  });
  return {
    radice,
    destinazione,
    ha,
    gdaauto,
    riavvio,
    riavvii,
    via: () => rmSync(radice, { recursive: true, force: true }),
  };
}

test("le versioni si confrontano a numeri, non a lettere", () => {
  assert.equal(nonPiuVecchia("0.8.0", "0.7.1"), true);
  assert.equal(nonPiuVecchia("0.8.0", "0.8.0"), true);
  assert.equal(nonPiuVecchia("0.8.0", "0.10.0"), false);
  assert.equal(nonPiuVecchia("1.0", "0.99.9"), true);
  assert.equal(nonPiuVecchia("0.8", "0.8.1"), false);
});

test("una messa da HACS, piu' vecchia di quella dell'add-on, si prende in carico da sola", () => {
  const b = unBanco({ installata: "0.7.1" });
  try {
    assert.equal(b.gdaauto.seguiLAddon(), true);
    assert.equal(b.gdaauto.nostra, true);
    assert.equal(b.gdaauto.inCarico, true);
    assert.equal(existsSync(join(b.destinazione, FOGLIETTO)), true);
    assert.equal(existsSync(join(b.destinazione, "vecchio.py")), false);
    assert.equal(
      JSON.parse(readFileSync(join(b.destinazione, "manifest.json"), "utf8")).version,
      versione(),
    );
    /* A Home Assistant non si e' chiesto niente: le voci restano dove sono. */
    assert.deepEqual(b.ha.chieste, []);
  } finally {
    b.via();
  }
});

test("una piu' nuova di quella dell'add-on resta dov'e', e nemmeno si riprende", async () => {
  const b = unBanco({ installata: "99.0.0", voci: [VOCE] });
  try {
    assert.equal(b.gdaauto.seguiLAddon(), false);
    assert.equal(b.gdaauto.nostra, false);
    assert.equal(b.gdaauto.inCarico, false);
    assert.equal(existsSync(join(b.destinazione, "vecchio.py")), true);
    /* Anche se un giorno era stata presa in carico: quella piu' nuova che
     * qualcuno ha rimesso non si riporta indietro. */
    mkdirSync(dirname(b.gdaauto.ricordo), { recursive: true });
    writeFileSync(b.gdaauto.ricordo, "ieri\n");
    assert.equal(await b.gdaauto.riprendiSeInCarico(), false);
    assert.equal(existsSync(join(b.destinazione, "vecchio.py")), true);
  } finally {
    b.via();
  }
});

test("una cartella che non c'e' resta che non c'e'", () => {
  const b = unBanco({ installata: "" });
  try {
    assert.equal(b.gdaauto.seguiLAddon(), false);
    assert.equal(b.gdaauto.installata, false);
  } finally {
    b.via();
  }
});

test("cambiata una in uso, Home Assistant si riavvia da solo: una volta", async () => {
  const b = unBanco({ installata: "0.7.1", caricata: "0.7.1", voci: [VOCE] });
  try {
    b.gdaauto.seguiLAddon();
    assert.equal(await b.gdaauto.vuoleIlRiavvio(), true);
    assert.equal(await b.riavvio.guarda(), "riavviato");
    assert.equal(b.riavvii.length, 1);
    /* Al giro dopo non c'e' piu' niente da guardare. */
    assert.equal(await b.riavvio.guarda(), "niente");
    assert.equal(b.riavvii.length, 1);

    /* Home Assistant e' ripartito con la copia nuova: un ponte che riparte
     * guarda di nuovo, e non trova niente da fare. */
    b.ha.caricata = versione();
    rmSync(join(b.destinazione, DA_RIAVVIARE), { force: true });
    b.gdaauto.daGuardare = true;
    assert.equal(await b.riavvio.guarda(), "niente");
    assert.equal(b.riavvii.length, 1);
  } finally {
    b.via();
  }
});

test("se dopo il riavvio la copia non e' ancora quella, non si riprova all'infinito", async () => {
  const b = unBanco({ installata: "0.7.1", caricata: "0.7.1", voci: [VOCE] });
  try {
    b.gdaauto.seguiLAddon();
    assert.equal(await b.riavvio.guarda(), "riavviato");
    /* Il ponte riparte (o l'add-on si riavvia) e Home Assistant gira ancora
     * con quella di prima: per la stessa copia si e' gia' chiesto. */
    b.gdaauto.daGuardare = true;
    assert.equal(await b.riavvio.guarda(), "gia-chiesto");
    assert.equal(b.riavvii.length, 1);

    /* Una copia rimessa dopo (HACS l'ha riscritta, la si e' ripresa) e' un'altra
     * storia: il segno e' nuovo, e si chiede di nuovo. */
    const segno = join(b.destinazione, DA_RIAVVIARE);
    const domani = new Date(Date.now() + 86_400_000);
    writeFileSync(segno, "");
    utimesSync(segno, domani, domani);
    b.gdaauto.daGuardare = true;
    assert.equal(await b.riavvio.guarda(), "riavviato");
    assert.equal(b.riavvii.length, 2);
  } finally {
    b.via();
  }
});

test("senza voci nessuno la usa: la copia si aggiorna, Home Assistant non si riavvia", async () => {
  const b = unBanco({ installata: "0.7.1", caricata: "0.7.1", voci: [] });
  try {
    b.gdaauto.seguiLAddon();
    assert.equal(await b.gdaauto.vuoleIlRiavvio(), false);
    assert.equal(await b.riavvio.guarda(), "niente");
    assert.deepEqual(b.riavvii, []);
  } finally {
    b.via();
  }
});

test("mentre Home Assistant parte o non risponde si aspetta, e poi si guarda di nuovo", async () => {
  const b = unBanco({ installata: "0.7.1", caricata: "0.7.1", voci: [VOCE], stato: "STARTING" });
  try {
    b.gdaauto.seguiLAddon();
    assert.equal(await b.riavvio.guarda(), "aspetta");
    b.ha.stato = "RUNNING";
    b.ha.muta = true;
    assert.equal(await b.riavvio.guarda(), "aspetta");
    assert.deepEqual(b.riavvii, []);
    /* Tornato su, con la copia nuova gia' caricata mentre partiva: niente. */
    b.ha.muta = false;
    b.ha.caricata = versione();
    rmSync(join(b.destinazione, DA_RIAVVIARE), { force: true });
    assert.equal(await b.riavvio.guarda(), "niente");
    assert.deepEqual(b.riavvii, []);
  } finally {
    b.via();
  }
});

test("se Home Assistant rifiuta il riavvio non si insiste: resta il tasto", async () => {
  const b = unBanco({ installata: "0.7.1", caricata: "0.7.1", voci: [VOCE] });
  try {
    b.gdaauto.seguiLAddon();
    b.riavvio.riavvia = async () => {
      throw new Error("la configurazione non e' valida");
    };
    assert.equal(await b.riavvio.guarda(), "rifiutato");
    b.gdaauto.daGuardare = true;
    assert.equal(await b.riavvio.guarda(), "gia-chiesto");
    /* E la plancia continua a dirlo. */
    const stato = await b.gdaauto.stato();
    assert.equal(stato.serveRiavvio, true);
  } finally {
    b.via();
  }
});

test("la casella dell'add-on: accesa di serie, spenta solo da chi scrive di no", (t) => {
  const scheda = (cosa) => {
    const cartella = mkdtempSync(join(tmpdir(), "opzioni-"));
    t.after(() => rmSync(cartella, { recursive: true, force: true }));
    writeFileSync(join(cartella, "options.json"), JSON.stringify(cosa));
    return leggiLeOpzioni(cartella);
  };
  assert.equal(scheda({}).integrazioniDaSole, true);
  assert.equal(scheda({ avanzate: { integrazioni_da_sole: true } }).integrazioniDaSole, true);
  assert.equal(scheda({ avanzate: { integrazioni_da_sole: false } }).integrazioniDaSole, false);
});
