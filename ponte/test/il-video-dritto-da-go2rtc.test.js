/* Il video delle telecamere dritto da go2rtc (`go2rtc.js`).
 *
 * Il ponte porta a go2rtc la trattativa WebRTC di chi guarda — e solo quella.
 * Qui si prova che:
 *
 *   · con la casella vuota non cambia niente, e nessuno viene chiamato;
 *   · il flusso lo sceglie il ponte dall'entita', non la pagina dal nome;
 *   · le regole delle telecamere sono quelle di sempre: solo chi e' entrato,
 *     non un ospite senza il permesso, non le telecamere di una plancia che
 *     non e' sua;
 *   · un go2rtc che non risponde e' un no, non un ponte che cade.
 *
 * go2rtc qui e' un servitore finto che parla come quello vero: l'elenco in
 * `GET /api/streams`, la trattativa in `POST /api/webrtc?src=…` con un JSON.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Commissioni, scaricaDavvero } from "../src/commissioni.js";
import { Configurazione } from "../src/configurazione.js";
import {
  ELENCO_PER,
  Go2rtc,
  SILENZIO_PER,
  flussiScritti,
  flussoDellaTelecamera,
  indirizzoDiGo2rtc,
} from "../src/go2rtc.js";
import { Plance } from "../src/plance.js";
import { appiattisci } from "../src/opzioni.js";

const ZITTO = { info() {}, attenzione() {}, errore() {} };
const LEI = "a".repeat(32);
const LUI = "b".repeat(32);
const OFFERTA = "v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n";
const RISPOSTA = "v=0\r\no=- 3 4 IN IP4 127.0.0.1\r\ns=go2rtc\r\nt=0 0\r\n";

/* Un go2rtc finto, con i flussi che gli si danno. Ricorda cosa gli chiedono. */
async function go2rtcFinto(flussi = ["cancello", "camera.portico", "nome scelto"]) {
  const chieste = [];
  const servitore = createServer((richiesta, risposta) => {
    const pezzi = [];
    richiesta.on("data", (pezzo) => pezzi.push(pezzo));
    richiesta.on("end", () => {
      const dove = new URL(richiesta.url, "http://go2rtc.invalid");
      chieste.push({
        metodo: richiesta.method,
        via: dove.pathname,
        src: dove.searchParams.get("src"),
        origine: richiesta.headers.origin ?? null,
        chi: richiesta.headers.authorization ?? null,
        corpo: Buffer.concat(pezzi).toString("utf8"),
      });
      if (richiesta.method === "GET" && dove.pathname === "/api/streams") {
        risposta.writeHead(200, { "content-type": "application/json" });
        risposta.end(JSON.stringify(Object.fromEntries(flussi.map((nome) => [nome, {}]))));
        return;
      }
      if (richiesta.method === "POST" && dove.pathname === "/api/webrtc") {
        if (!flussi.includes(dove.searchParams.get("src"))) {
          risposta.writeHead(404, { "content-type": "text/plain" });
          risposta.end("stream not found");
          return;
        }
        risposta.writeHead(200, { "content-type": "application/json" });
        risposta.end(JSON.stringify({ type: "answer", sdp: RISPOSTA }));
        return;
      }
      risposta.writeHead(404);
      risposta.end();
    });
  });
  await new Promise((fatto) => servitore.listen(0, "127.0.0.1", fatto));
  return {
    indirizzo: `127.0.0.1:${servitore.address().port}`,
    chieste,
    flussi,
    spegni: () => new Promise((fatto) => servitore.close(fatto)),
  };
}

/* Una casa con due plance: la principale col cancello e il portico, e una
 * riservata a lei con la camera da letto, che in go2rtc si chiama «notte». */
function casa({ go2rtc, vivi = [LEI, LUI] } = {}) {
  const cartella = mkdtempSync(join(tmpdir(), "go2rtc-"));
  const plance = new Plance({ cartella, registro: ZITTO });
  const riservata = plance.aggiungi("Riservata");
  plance.chiLaVede(riservata.profilo, [LEI]);
  const configurazione = new Configurazione({ cartella });
  configurazione.scrivi("primary", {
    cd_cameras: JSON.stringify([
      { name: "Cancello", entity: "camera.cancello" },
      { name: "Portico", entity: "camera.portico" },
      { name: "Garage", entity: "camera.garage", stream: "nome scelto" },
      { name: "Senza flusso", entity: "camera.soffitta" },
    ]),
  });
  configurazione.scrivi(riservata.profilo, {
    cd_cameras: JSON.stringify([
      { name: "Camera da letto", entity: "camera.camera_da_letto", stream: "notte" },
    ]),
  });
  const commissioni = new Commissioni({
    casa: { indirizzo: "http://casa.invalid/core", segno: "segno" },
    registro: ZITTO,
    plance,
    configurazione,
    utenti: { eVivo: async (chi) => vivi.includes(chi) },
    go2rtc,
  });
  return { commissioni, spegni: () => rmSync(cartella, { recursive: true, force: true }) };
}

const chiede = (commissioni, detto, chi = {}) =>
  commissioni.rispondi({ id: 7, ...detto }, { chiChiede: LUI, amministra: false, ...chi });

/* ─── L'indirizzo ──────────────────────────────────────────────────────── */

test("l'indirizzo scritto nella scheda si mette in ordine, e quello storto vale spento", () => {
  assert.deepEqual(indirizzoDiGo2rtc("192.0.2.10:1984"), {
    base: "http://192.0.2.10:1984",
    intestazioni: {},
  });
  assert.equal(indirizzoDiGo2rtc(" http://go2rtc.local:1984/ ").base, "http://go2rtc.local:1984");
  assert.equal(
    indirizzoDiGo2rtc("https://casa.invalid/go2rtc/").base,
    "https://casa.invalid/go2rtc",
  );
  /* Nome e parola non restano nell'indirizzo: diventano l'intestazione. */
  const conChiave = indirizzoDiGo2rtc("http://uno:due%20tre@192.0.2.10:1984");
  assert.equal(conChiave.base, "http://192.0.2.10:1984");
  assert.equal(
    conChiave.intestazioni.authorization,
    `Basic ${Buffer.from("uno:due tre").toString("base64")}`,
  );
  for (const storto of [
    "",
    "   ",
    null,
    undefined,
    "ftp://192.0.2.10",
    "rtsp://192.0.2.10/a",
    "::",
  ])
    assert.equal(indirizzoDiGo2rtc(storto), null, String(storto));
  assert.equal(new Go2rtc({ indirizzo: "", scarica: scaricaDavvero }).acceso, false);
  assert.equal(new Go2rtc({ indirizzo: "ftp://x", scarica: scaricaDavvero }).acceso, false);
  assert.equal(new Go2rtc({ indirizzo: "192.0.2.10:1984", scarica: scaricaDavvero }).acceso, true);
});

test("la casella sta fra le avanzate, e senza casella go2rtc e' spento", () => {
  assert.equal(appiattisci({ avanzate: { go2rtc: "192.0.2.10:1984" } }).go2rtc, "192.0.2.10:1984");
  assert.equal(appiattisci({ avanzate: {} }).go2rtc, undefined);
});

/* ─── Quale flusso ─────────────────────────────────────────────────────── */

test("il flusso di una telecamera: il nome scritto, poi quello dell'entita', e solo se c'e'", () => {
  const flussi = new Set(["cancello", "camera.portico", "nome scelto", "giardino"]);
  const dichiarati = new Map([["camera.garage", ["nome scelto"]]]);
  const diChi = new Map([["giardino", new Set(["camera.riservata"])]]);
  const di = (entita) => flussoDellaTelecamera(entita, { flussi, dichiarati, diChi });
  assert.equal(di("camera.garage"), "nome scelto");
  assert.equal(di("camera.cancello"), "cancello");
  assert.equal(di("camera.portico"), "camera.portico");
  assert.equal(di("CAMERA.Cancello"), "cancello");
  assert.equal(di("camera.soffitta"), "");
  /* «giardino» qualcuno l'ha scritto per un'altra telecamera: non si indovina. */
  assert.equal(di("camera.giardino"), "");
  /* Scritto per lei stessa, anche solo in una plancia che non si vede, il
   * nome dell'entita' resta suo. */
  assert.equal(
    flussoDellaTelecamera("camera.giardino", {
      flussi,
      diChi: new Map([["giardino", new Set(["camera.giardino"])]]),
    }),
    "giardino",
  );
  /* Niente che non sia una telecamera, e niente senza elenco. */
  for (const no of ["light.sala", "camera.", "camera.a/b", "cancello", "", null])
    assert.equal(di(no), "", String(no));
  assert.equal(flussoDellaTelecamera("camera.cancello", { flussi: new Set() }), "");
  assert.equal(flussoDellaTelecamera("camera.cancello", {}), "");
});

test("i nomi scritti nella scheda Telecamere si leggono dal testo o dall'elenco", () => {
  const elenco = [
    { entity: "camera.Garage", stream: " nome scelto " },
    { camera_entity: "camera.portico", stream: "portico" },
    { entity: "camera.senza" },
    null,
    "storto",
  ];
  const attese = [
    ["camera.garage", "nome scelto"],
    ["camera.portico", "portico"],
  ];
  assert.deepEqual(flussiScritti({ cd_cameras: elenco }), attese);
  assert.deepEqual(flussiScritti({ cd_cameras: JSON.stringify(elenco) }), attese);
  for (const vuoto of [null, {}, { cd_cameras: "{" }, { cd_cameras: "7" }])
    assert.deepEqual(flussiScritti(vuoto), []);
});

/* ─── go2rtc ───────────────────────────────────────────────────────────── */

test("l'elenco dei flussi si chiede una volta e si tiene; uno mancato si richiede presto", async () => {
  let ora = 1_000;
  let volte = 0;
  let rotto = true;
  const go2rtc = new Go2rtc({
    indirizzo: "192.0.2.10:1984",
    adesso: () => ora,
    registro: ZITTO,
    scarica: async () => {
      volte += 1;
      if (rotto) throw new Error("connessione rifiutata");
      return { stato: 200, corpo: Buffer.from(JSON.stringify({ cancello: {} })) };
    },
  });
  /* Due domande insieme: una chiamata sola. */
  const [una, due] = await Promise.all([go2rtc.flussi(), go2rtc.flussi()]);
  assert.equal(volte, 1);
  assert.equal(una.size, 0);
  assert.equal(due.size, 0);
  /* Finche' tace non lo si richiama a ogni domanda… */
  await go2rtc.flussi();
  assert.equal(volte, 1);
  /* …ma presto si': appena torna, le telecamere tornano dirette. */
  rotto = false;
  ora += SILENZIO_PER + 1;
  assert.deepEqual([...(await go2rtc.flussi())], ["cancello"]);
  assert.equal(volte, 2);
  ora += ELENCO_PER - 1;
  await go2rtc.flussi();
  assert.equal(volte, 2);
  ora += 2;
  await go2rtc.flussi();
  assert.equal(volte, 3);
});

test("un go2rtc che tace si scrive nel registro una volta, non a ogni giro", async () => {
  let ora = 0;
  const avvisi = [];
  const go2rtc = new Go2rtc({
    indirizzo: "192.0.2.10:1984",
    adesso: () => ora,
    registro: { ...ZITTO, attenzione: (frase) => avvisi.push(frase) },
    scarica: async () => {
      throw new Error("connessione rifiutata");
    },
  });
  for (let giro = 0; giro < 4; giro += 1) {
    await go2rtc.flussi();
    ora += SILENZIO_PER + 1;
  }
  assert.equal(avvisi.length, 1);
});

/* ─── Le commissioni ───────────────────────────────────────────────────── */

test("con la casella vuota non cambia niente e non si chiama nessuno", async () => {
  let chiamate = 0;
  const go2rtc = new Go2rtc({
    indirizzo: "",
    scarica: async () => {
      chiamate += 1;
      return { stato: 200, corpo: Buffer.from("{}") };
    },
  });
  for (const con of [go2rtc, null]) {
    const { commissioni, spegni } = casa({ go2rtc: con });
    try {
      const stato = await chiede(commissioni, {
        type: "ponte/go2rtc/stato",
        entita: ["camera.cancello"],
      });
      assert.deepEqual(stato.result, { acceso: false, telecamere: [] });
      const offerta = await chiede(commissioni, {
        type: "ponte/go2rtc/offerta",
        entity_id: "camera.cancello",
        offer: OFFERTA,
      });
      assert.equal(offerta.success, false);
      assert.equal(offerta.error.code, "not_found");
    } finally {
      spegni();
    }
  }
  assert.equal(chiamate, 0);
});

test("lo stato dice quali telecamere go2rtc ha, senza dire i nomi dei flussi", async () => {
  const finto = await go2rtcFinto();
  const { commissioni, spegni } = casa({
    go2rtc: new Go2rtc({ indirizzo: finto.indirizzo, scarica: scaricaDavvero, registro: ZITTO }),
  });
  try {
    const risposta = await chiede(commissioni, {
      type: "ponte/go2rtc/stato",
      entita: [
        "camera.cancello",
        "camera.portico",
        "camera.garage",
        "camera.soffitta",
        "camera.cancello",
        "light.sala",
        7,
      ],
    });
    assert.equal(risposta.success, true);
    assert.deepEqual(risposta.result, {
      acceso: true,
      telecamere: ["camera.cancello", "camera.portico", "camera.garage"],
    });
    assert.equal(JSON.stringify(risposta).includes("nome scelto"), false);
    /* Un elenco solo, per quante domande arrivino. */
    await chiede(commissioni, { type: "ponte/go2rtc/stato", entita: ["camera.cancello"] });
    assert.equal(finto.chieste.filter((una) => una.via === "/api/streams").length, 1);
  } finally {
    spegni();
    await finto.spegni();
  }
});

test("l'offerta arriva a go2rtc col flusso scelto dal ponte, e torna la sua risposta", async () => {
  const finto = await go2rtcFinto();
  const { commissioni, spegni } = casa({
    go2rtc: new Go2rtc({
      indirizzo: `http://uno:due@${finto.indirizzo}/`,
      scarica: scaricaDavvero,
      registro: ZITTO,
    }),
  });
  try {
    for (const [entita, flusso] of [
      ["camera.cancello", "cancello"],
      ["camera.portico", "camera.portico"],
      ["camera.garage", "nome scelto"],
    ]) {
      const risposta = await chiede(commissioni, {
        type: "ponte/go2rtc/offerta",
        entity_id: entita,
        offer: OFFERTA,
        /* Un nome detto dalla pagina non conta: decide il ponte. */
        src: "notte",
        flusso: "notte",
      });
      assert.equal(risposta.success, true, JSON.stringify(risposta));
      assert.deepEqual(risposta.result, { answer: RISPOSTA });
      const ultima = finto.chieste.at(-1);
      assert.equal(ultima.metodo, "POST");
      assert.equal(ultima.via, "/api/webrtc");
      assert.equal(ultima.src, flusso);
      assert.deepEqual(JSON.parse(ultima.corpo), { type: "offer", sdp: OFFERTA });
      assert.equal(ultima.chi, `Basic ${Buffer.from("uno:due").toString("base64")}`);
    }
    /* Una telecamera che go2rtc non ha, e una cosa che non e' un'offerta. */
    const senza = await chiede(commissioni, {
      type: "ponte/go2rtc/offerta",
      entity_id: "camera.soffitta",
      offer: OFFERTA,
    });
    assert.equal(senza.error.code, "not_found");
    for (const storta of ["", "ciao", null, { sdp: OFFERTA }, `v=0${"x".repeat(70_000)}`]) {
      const no = await chiede(commissioni, {
        type: "ponte/go2rtc/offerta",
        entity_id: "camera.cancello",
        offer: storta,
      });
      assert.equal(no.error.code, "invalid_format", JSON.stringify(storta).slice(0, 40));
    }
    for (const storta of [
      "rtsp://192.0.2.9/a",
      "cancello",
      "camera.cancello?src=notte",
      "",
      null,
    ]) {
      const no = await chiede(commissioni, {
        type: "ponte/go2rtc/offerta",
        entity_id: storta,
        offer: OFFERTA,
      });
      assert.equal(no.error.code, "invalid_format", String(storta));
    }
    const trattative = finto.chieste.filter((una) => una.via === "/api/webrtc");
    assert.equal(trattative.length, 3);
  } finally {
    spegni();
    await finto.spegni();
  }
});

test("le telecamere di una plancia riservata restano chiuse anche da go2rtc", async () => {
  const finto = await go2rtcFinto(["cancello", "notte", "camera_da_letto"]);
  const { commissioni, spegni } = casa({
    go2rtc: new Go2rtc({ indirizzo: finto.indirizzo, scarica: scaricaDavvero, registro: ZITTO }),
  });
  try {
    const tutte = ["camera.cancello", "camera.camera_da_letto"];
    /* Lui la plancia riservata non la vede. */
    const perLui = await chiede(commissioni, { type: "ponte/go2rtc/stato", entita: tutte });
    assert.deepEqual(perLui.result.telecamere, ["camera.cancello"]);
    const no = await chiede(commissioni, {
      type: "ponte/go2rtc/offerta",
      entity_id: "camera.camera_da_letto",
      offer: OFFERTA,
    });
    assert.equal(no.success, false);
    assert.equal(no.error.code, "unauthorized");
    assert.equal(finto.chieste.filter((una) => una.via === "/api/webrtc").length, 0);
    /* Lei si', col nome scritto nella sua plancia. */
    const perLei = await chiede(
      commissioni,
      { type: "ponte/go2rtc/stato", entita: tutte },
      { chiChiede: LEI },
    );
    assert.deepEqual(perLei.result.telecamere, tutte);
    const si = await chiede(
      commissioni,
      { type: "ponte/go2rtc/offerta", entity_id: "camera.camera_da_letto", offer: OFFERTA },
      { chiChiede: LEI },
    );
    assert.equal(si.success, true);
    assert.equal(finto.chieste.at(-1).src, "notte");
    /* E chi amministra le vede tutte, come in Home Assistant: per lui vale
     * il nome scritto in qualunque plancia. */
    const admin = await chiede(
      commissioni,
      { type: "ponte/go2rtc/offerta", entity_id: "camera.camera_da_letto", offer: OFFERTA },
      { chiChiede: LUI, puoAmministrare: true },
    );
    assert.equal(admin.success, true);
    assert.equal(finto.chieste.at(-1).src, "notte");
  } finally {
    spegni();
    await finto.spegni();
  }
});

test("un nome di flusso scritto per una telecamera riservata non lo apre un'altra entita'", async () => {
  /* «notte» e' il flusso della camera da letto, riservata. Una telecamera
   * che si chiama `camera.notte` non lo deve aprire per nome. */
  const finto = await go2rtcFinto(["notte"]);
  const { commissioni, spegni } = casa({
    go2rtc: new Go2rtc({ indirizzo: finto.indirizzo, scarica: scaricaDavvero, registro: ZITTO }),
  });
  try {
    const stato = await chiede(commissioni, {
      type: "ponte/go2rtc/stato",
      entita: ["camera.notte"],
    });
    assert.deepEqual(stato.result.telecamere, []);
    const no = await chiede(commissioni, {
      type: "ponte/go2rtc/offerta",
      entity_id: "camera.notte",
      offer: OFFERTA,
    });
    assert.equal(no.error.code, "not_found");
    assert.equal(finto.chieste.filter((una) => una.via === "/api/webrtc").length, 0);
  } finally {
    spegni();
    await finto.spegni();
  }
});

test("solo chi e' entrato: senza utente, con un utente spento o da ospite senza permesso, no", async () => {
  const finto = await go2rtcFinto();
  const { commissioni, spegni } = casa({
    go2rtc: new Go2rtc({ indirizzo: finto.indirizzo, scarica: scaricaDavvero, registro: ZITTO }),
    vivi: [LEI],
  });
  try {
    const offerta = { type: "ponte/go2rtc/offerta", entity_id: "camera.cancello", offer: OFFERTA };
    const stato = { type: "ponte/go2rtc/stato", entita: ["camera.cancello"] };
    for (const chi of [
      { chiChiede: "" },
      { chiChiede: LUI },
      { chiChiede: LEI, ospite: { permessi: { luci: true } } },
    ]) {
      for (const detto of [offerta, stato]) {
        const no = await chiede(commissioni, detto, chi);
        assert.equal(no.success, false, JSON.stringify(chi));
        assert.equal(no.error.code, "unauthorized");
      }
    }
    assert.equal(finto.chieste.filter((una) => una.via === "/api/webrtc").length, 0);
    /* Un ospite col permesso delle telecamere si'. */
    const si = await chiede(commissioni, offerta, {
      chiChiede: LEI,
      ospite: { permessi: { telecamere: true } },
    });
    assert.equal(si.success, true);
  } finally {
    spegni();
    await finto.spegni();
  }
});

test("un go2rtc spento o che dice di no e' un no alla pagina, non un ponte che cade", async () => {
  const finto = await go2rtcFinto(["cancello"]);
  const go2rtc = new Go2rtc({
    indirizzo: finto.indirizzo,
    scarica: scaricaDavvero,
    registro: ZITTO,
  });
  const { commissioni, spegni } = casa({ go2rtc });
  const offerta = { type: "ponte/go2rtc/offerta", entity_id: "camera.cancello", offer: OFFERTA };
  try {
    assert.equal((await chiede(commissioni, offerta)).success, true);
    /* Il flusso sparisce da go2rtc dopo che l'elenco e' stato letto: 404, e
     * l'elenco vecchio si butta. */
    finto.flussi.length = 0;
    const sparito = await chiede(commissioni, offerta);
    assert.equal(sparito.error.code, "not_found");
    const dopo = await chiede(commissioni, {
      type: "ponte/go2rtc/stato",
      entita: ["camera.cancello"],
    });
    assert.deepEqual(dopo.result, { acceso: true, telecamere: [] });
  } finally {
    await finto.spegni();
  }
  try {
    /* go2rtc spento del tutto, con un elenco ancora in mano. */
    go2rtc._elenco = { nomi: new Set(["cancello"]), finoA: Date.now() + 60_000 };
    const spento = await chiede(commissioni, offerta);
    assert.equal(spento.success, false);
    assert.equal(spento.error.code, "go2rtc-non-risponde");
  } finally {
    spegni();
  }
});

test("i due comandi sono del ponte: non vanno a Home Assistant", () => {
  const { commissioni, spegni } = casa({});
  try {
    assert.equal(commissioni.riconosce({ type: "ponte/go2rtc/stato" }), true);
    assert.equal(commissioni.riconosce({ type: "ponte/go2rtc/offerta" }), true);
  } finally {
    spegni();
  }
});
