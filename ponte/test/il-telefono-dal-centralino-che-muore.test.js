/* Il telefono dal centralino che muore non resta «collegato adesso».
 *
 * Sabato mattina, tredici riavvii dell'add-on: l'app restava a «sto cercando
 * la casa», e la console diceva lo stesso telefono «collegato adesso». Dal
 * centralino il battito del ponte non controllava niente: il colpetto finiva
 * su un canale (`canale.js`) che rispondeva da solo di si', e l'ultimo segno
 * di vita si spostava avanti a ogni giro anche per un telefono che non c'era
 * piu'. Il collegamento restava aperto finche' non lo chiudeva il centralino,
 * minuti dopo.
 *
 * Adesso dal centralino il segno di vita sono i messaggi veri — l'app manda
 * il suo `ping` ogni mezzo minuto — e dopo un minuto e mezzo di silenzio il
 * collegamento si chiude come quello di casa. E ogni uscita lascia una riga
 * nel registro, come ogni entrata: anche quelle per battito, anche quelle
 * senza un perche'.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { accetta } from "../src/presa.js";
import { Canale } from "../src/canale.js";
import { Casa } from "../src/casa.js";
import { Dispositivi } from "../src/dispositivi.js";
import { Ponte, durataDetta } from "../src/ponte.js";

const SEGNO_DEL_SUPERVISOR = "il-segno-della-casa";

/* Una Home Assistant finta: stringe la mano e risponde a tutto di si'. */
async function casaFinta() {
  const prese = [];
  const server = createServer((_richiesta, risposta) => {
    risposta.writeHead(200, { "content-type": "application/json" });
    risposta.end(JSON.stringify({ message: "API running." }));
  });
  server.on("upgrade", (richiesta, socket) => {
    const presa = accetta(richiesta, socket, {
      onMessaggio: (testo) => {
        const detto = JSON.parse(testo);
        if (detto.type === "auth") {
          presa.manda(JSON.stringify({ type: "auth_ok", ha_version: "2025.1.0" }));
          return;
        }
        presa.manda(
          JSON.stringify(
            detto.type === "ping"
              ? { id: detto.id, type: "pong" }
              : { id: detto.id, type: "result", success: true },
          ),
        );
      },
    });
    if (!presa) return;
    prese.push(presa);
    presa.manda(JSON.stringify({ type: "auth_required", ha_version: "2025.1.0" }));
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return {
    indirizzo: `http://127.0.0.1:${server.address().port}`,
    spegni: async () => {
      for (const presa of prese) presa.chiudi();
      await new Promise((ok) => server.close(ok));
    },
  };
}

/* La chiamata col centralino, vista da un canale: quello che il ponte manda
 * al telefono si raccoglie, e i canali chiusi si contano. */
function chiamataFinta() {
  return {
    mandati: [],
    chiusi: [],
    mandaSulCanale(_numero, testo) {
      this.mandati.push(testo);
      return true;
    },
    chiudiIlCanale(numero) {
      this.chiusi.push(numero);
    },
  };
}

/* Un telefono entrato dal centralino, col registro che si scrive. */
async function entratoDalCentralino() {
  const cartella = mkdtempSync(join(tmpdir(), "ponte-centralino-"));
  const ha = await casaFinta();
  const righe = [];
  const registro = {
    info: (riga) => righe.push(["info", riga]),
    attenzione: (riga) => righe.push(["attenzione", riga]),
    errore: (riga) => righe.push(["errore", riga]),
  };
  const dispositivi = new Dispositivi({ cartella });
  const ponte = new Ponte({
    casa: new Casa({ indirizzo: ha.indirizzo, segno: SEGNO_DEL_SUPERVISOR }),
    dispositivi,
    registro,
  });
  const { segno } = dispositivi.abbina({ nome: "Pixel di prova", sistema: "android" });

  const chiamata = chiamataFinta();
  const canale = new Canale(7, chiamata);
  const collegamento = ponte.accogli(canale, { da: "centralino 203.0.113.9" });
  canale.onMessaggio(JSON.stringify({ type: "auth", access_token: segno }));
  await attendi(() => chiamata.mandati.some((testo) => testo.includes("auth_ok")));

  return {
    ponte,
    canale,
    chiamata,
    collegamento,
    righe,
    uscite: () => righe.filter(([, riga]) => riga.includes("e' uscito")),
    spegni: async () => {
      ponte.chiudiTutto();
      await ha.spegni();
      rmSync(cartella, { recursive: true, force: true });
    },
  };
}

test("un telefono dal centralino che muore non resta collegato", async () => {
  const b = await entratoDalCentralino();
  try {
    const c = b.collegamento;
    assert.equal(b.ponte.collegatiPerDispositivo().size, 1);

    /* Un minuto di silenzio, e il battito passa: il colpetto parte, ma dal
     * centralino non torna niente — e non deve inventarselo nessuno. */
    const zittoDa = Date.now() - 60_000;
    c.vistoIl = zittoDa;
    c._controlla();
    assert.equal(c.chiuso, false, "un minuto di silenzio non basta");
    assert.equal(c.vistoIl, zittoDa, "un colpetto senza risposta non e' un segno di vita");

    /* Mezzo minuto dopo, ancora niente: un minuto e mezzo, come in casa. */
    c.vistoIl -= 31_000;
    c._controlla();
    assert.equal(c.chiuso, true, "il telefono morto doveva essere chiuso");
    assert.equal(b.ponte.collegamenti.has(c), false);
    assert.equal(
      b.ponte.collegatiPerDispositivo().size,
      0,
      "la console non lo dice piu' collegato",
    );
    assert.deepEqual(b.chiamata.chiusi, [7], "il canale si chiude anche dal centralino");

    /* E il registro lo dice, una volta, col perche'. */
    const uscite = b.uscite();
    assert.equal(uscite.length, 1, JSON.stringify(b.righe));
    assert.equal(uscite[0][0], "attenzione");
    assert.match(
      uscite[0][1],
      /^Pixel di prova e' uscito da centralino 203\.0\.113\.9 dopo \d+ s: nessun segno di vita$/,
    );
  } finally {
    await b.spegni();
  }
});

test("un telefono dal centralino che manda i suoi ping resta collegato", async () => {
  const b = await entratoDalCentralino();
  try {
    const c = b.collegamento;
    /* L'app ferma sulla home: non chiede niente, ma ogni mezzo minuto manda
     * il suo `ping` di Home Assistant. E' quello il suo segno di vita. */
    c.vistoIl = Date.now() - 80_000;
    b.canale.onMessaggio(JSON.stringify({ id: 9, type: "ping" }));
    assert.ok(Date.now() - c.vistoIl < 5_000, "il ping del telefono e' un segno di vita");

    c._controlla();
    assert.equal(c.chiuso, false);
    assert.equal(b.uscite().length, 0);
  } finally {
    await b.spegni();
  }
});

test("un'uscita senza un perche' lascia la sua riga, una sola", async () => {
  const b = await entratoDalCentralino();
  try {
    /* Il centralino dice che il telefono se n'e' andato, e non dice altro:
     * e' il caso normale, l'app chiusa. Prima non lasciava traccia. */
    b.canale.finita();
    const uscite = b.uscite();
    assert.equal(uscite.length, 1, JSON.stringify(b.righe));
    assert.equal(uscite[0][0], "info");
    assert.match(
      uscite[0][1],
      /^Pixel di prova e' uscito da centralino 203\.0\.113\.9 dopo \d+ s, senza un perche'$/,
    );

    /* E chiudere dopo non ne scrive un'altra. */
    b.collegamento.chiudi(1000, "di nuovo");
    assert.equal(b.uscite().length, 1);
  } finally {
    await b.spegni();
  }
});

test("chi apre e non si presenta non lascia righe d'uscita", async () => {
  const righe = [];
  const ponte = new Ponte({
    casa: null,
    dispositivi: null,
    registro: { info: (r) => righe.push(r), attenzione: (r) => righe.push(r), errore() {} },
  });
  const canale = new Canale(3, chiamataFinta());
  const collegamento = ponte.accogli(canale, { da: "centralino" });
  collegamento.chiudi(1008, "troppo tempo senza presentarsi");
  assert.deepEqual(righe, []);
});

test("la durata si dice come a voce", () => {
  assert.equal(durataDetta(40_400), "40 s");
  assert.equal(durataDetta(12 * 60_000 + 5_000), "12 min");
  assert.equal(durataDetta(3 * 3_600_000 + 5 * 60_000), "3 h 5 min");
  assert.equal(durataDetta(2 * 3_600_000), "2 h");
  assert.equal(durataDetta(-5), "0 s");
});

const nuovoGiro = (millesimi = 5) => new Promise((ok) => setTimeout(ok, millesimi));

async function attendi(condizione, entro = 4000) {
  const fine = Date.now() + entro;
  while (Date.now() < fine) {
    if (condizione()) return;
    await nuovoGiro();
  }
  throw new Error("l'attesa e' scaduta");
}
