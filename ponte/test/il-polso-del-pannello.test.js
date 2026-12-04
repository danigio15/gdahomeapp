/* «Il pannello tiene il processore occupato anche quando sullo schermo non
 * succede niente.» L'analisi del pannello adesso conta quello che a schermo
 * fermo continua ad arrivare, per poter confrontare un prima e un dopo sullo
 * stesso pannello:
 *
 *  - il polso che l'app del pannello scrive nel registro una volta al minuto
 *    (`app/lib/muro/polso_del_muro.dart`): buste dalla casa, messaggi alla
 *    pagina, fotogrammi di Flutter;
 *  - le prese della pagina viste dal microscopio: quanti cambi di stato,
 *    quanti arrivati due volte, quanti per entita' che il pannello non guarda;
 *  - chi chiede fotogrammi alla pagina (animazioni, `requestAnimationFrame`);
 *  - i fotogrammi che escono davvero in otto secondi.
 *
 * I nomi dentro la riga del polso sono un patto con l'app: la prova di la'
 * (`app/test/muro/polso_del_muro_test.dart`) tiene fermi gli stessi. */
import assert from "node:assert/strict";
import test from "node:test";
import {
  cambiDiStato,
  chiSiMuove,
  fotogrammiAlLavoro,
  leggiIlPolso,
  riassuntoDelTraffico,
} from "../src/installatore-pannelli.js";

const polso = (cosa) =>
  `12-02 10:00:00.000  1234  1234 I flutter : GdAHome Muro: polso ${JSON.stringify(cosa)}`;

const UN_MINUTO_PRIMA = {
  t: 3600,
  buste: 40_000,
  car: 24_000_000,
  msg: 40_000,
  byte: 44_000_000,
  su: 300,
  pag: 39_900,
  pag_byte: 43_900_000,
  pag_su: 500,
  prese: 360,
  http: 400,
  script: 4,
  parole: 9,
  sensori: 3600,
  fot: 4,
  lenti: 1,
  blocchi: 0,
  blocco_max: 0,
  lavori: { "buste aperte qui": [40_000, 30_000], "passati alla plancia": [39_900, 9000] },
};
const ADESSO = {
  ...UN_MINUTO_PRIMA,
  t: 3660,
  buste: 41_200,
  car: 24_737_280,
  msg: 41_200,
  byte: 45_351_680,
  su: 303,
  pag: 41_100,
  pag_byte: 45_251_680,
  pag_su: 506,
  prese: 366,
  http: 400,
  sensori: 3660,
  fot: 3,
  lenti: 2,
  blocchi: 2,
  blocco_max: 180,
  lavori: { "buste aperte qui": [41_200, 31_200], "passati alla plancia": [41_100, 9300] },
};

test("dalle ultime due righe del polso esce quanto passa al secondo", () => {
  const detto = leggiIlPolso(
    [polso({ ...UN_MINUTO_PRIMA, t: 3540 }), polso(UN_MINUTO_PRIMA), polso(ADESSO)].join("\n"),
  );
  assert.match(detto, /^in 60 s \(app accesa da 1,0 h\):/);
  /* 1200 buste in 60 s, 737280 caratteri sul filo, 1351680 byte aperti. */
  assert.match(
    detto,
    /dalla casa: 20,0 buste\/s · 12,0 KB\/s sul filo \(in media 0,6 KB a busta\) · 20,0 messaggi\/s, 22,0 KB\/s una volta aperti · alla casa 0,1 messaggi\/s/,
  );
  assert.match(detto, /alla pagina: 20,0 messaggi\/s, 22,0 KB\/s · dalla pagina 0,1 messaggi\/s/);
  assert.match(
    detto,
    /la pagina ha aperto 6 prese e fatto 0 richieste · script dall'app alla pagina: 0 · parole dalla pagina all'app: 0 · letture dei sensori: 60/,
  );
  assert.match(
    detto,
    /Flutter nell'ultimo minuto: 3 fotogrammi \(2 lenti\) · blocchi del filo principale: 2 \(il peggiore 180 ms\)/,
  );
  assert.match(
    detto,
    /lavori: buste aperte qui 1200x 1200 ms \(1,00 ms l'uno\); passati alla plancia 1200x 300 ms \(0,25 ms l'uno\)/,
  );
});

test("con una riga sola del polso si dice la media dall'avvio", () => {
  const detto = leggiIlPolso(polso(UN_MINUTO_PRIMA));
  assert.match(detto, /^in media dall'avvio dell'app \(1,0 h\): una riga sola nel registro/);
  assert.match(detto, /dalla casa: 11,1 buste\/s/);
});

test("l'app ripartita fra due righe non fa numeri negativi", () => {
  const ripartita = {
    ...ADESSO,
    t: 60,
    buste: 900,
    car: 500_000,
    msg: 900,
    byte: 900_000,
    pag: 890,
    pag_byte: 890_000,
  };
  const detto = leggiIlPolso([polso(UN_MINUTO_PRIMA), polso(ripartita)].join("\n"));
  assert.match(detto, /^in media dall'avvio dell'app \(1 min\)/);
  assert.match(detto, /dalla casa: 15,0 buste\/s/);
  assert.doesNotMatch(detto, /-\d/);
});

test("i lavori azzerati dal filo che rientra valgono da zero", () => {
  const rientrato = { ...ADESSO, lavori: { "buste aperte qui": [300, 240] } };
  const detto = leggiIlPolso([polso(UN_MINUTO_PRIMA), polso(rientrato)].join("\n"));
  assert.match(detto, /lavori: buste aperte qui 300x 240 ms \(0,80 ms l'uno\)/);
});

test("senza righe, o con righe tagliate, il polso lo dice e non si rompe", () => {
  assert.match(leggiIlPolso(""), /nessuna riga nel registro/);
  assert.match(leggiIlPolso("? device offline"), /nessuna riga nel registro/);
  assert.match(
    leggiIlPolso('I flutter : GdAHome Muro: polso {"t":12,"buste":'),
    /nessuna riga nel registro/,
  );
});

/* Un cambio di stato come lo manda Home Assistant, girato a una presa. */
function cambio(presa, numero, entita, valore, quando) {
  const stato = (v) => ({ entity_id: entita, state: v, attributes: {}, last_updated: quando });
  return {
    presa,
    verso: "giu",
    testo: JSON.stringify({
      id: numero,
      type: "event",
      event: {
        event_type: "state_changed",
        data: { entity_id: entita, old_state: stato("0"), new_state: stato(valore) },
        time_fired: quando,
      },
    }),
  };
}

test("le prese della pagina: i doppioni e la roba che il pannello non guarda", () => {
  const telai = [];
  /* Otto cambi in casa, ognuno arrivato su tutte e due le prese abbonate:
   * sei di un contatore che il pannello non mostra, due di una luce che
   * mostra. */
  for (let i = 0; i < 8; i += 1) {
    const entita = i < 6 ? "sensor.contatore_di_prova" : "light.luce_di_prova";
    const quando = `2026-01-01T10:00:0${i}.000Z`;
    telai.push(cambio("presa-1", 3, entita, String(i), quando));
    telai.push(cambio("presa-2", 150001, entita, String(i), quando));
  }
  telai.push({ presa: "presa-3", verso: "su", testo: '{"id":1,"type":"ponte/config/revisioni"}' });
  telai.push({ presa: "presa-3", verso: "giu", testo: '{"id":1,"type":"result","success":true}' });

  assert.equal(cambiDiStato(telai).length, 16);
  const detto = riassuntoDelTraffico(telai, 8, ["light.luce_di_prova"]);
  assert.match(
    detto,
    /^3 prese · alla pagina 2,1 messaggi\/s, .* KB\/s · dalla pagina 0,1 messaggi\/s/,
  );
  assert.match(detto, /cambi di stato: 16 in 8 s \(2,0\/s\) di 2 entita', su 2 prese/);
  assert.match(
    detto,
    /arrivati piu' di una volta: 8 su 16 \(lo stesso cambio su piu' sottoscrizioni: in casa ne sono successi 8\); sulla stessa presa: 0/,
  );
  /* Due sottoscrizioni uguali sulla stessa presa (il broker che si abbonava
   * due volte all'avvio): si vedono a parte. */
  const doppia = [
    ...telai,
    cambio("presa-2", 150002, "light.luce_di_prova", "7", "2026-01-01T10:00:07.000Z"),
  ];
  assert.match(
    riassuntoDelTraffico(doppia, 8),
    /arrivati piu' di una volta: 9 su 17 .*; sulla stessa presa: 1/,
  );
  assert.match(
    detto,
    /per entita' che il pannello non mostra e non ha in configurazione: 12 su 16 \(75%\)/,
  );
  assert.match(detto, /per dominio: sensor 12, light 4/);
  assert.match(detto, /chi parla di piu': sensor\.contatore_di_prova 12, light\.luce_di_prova 4/);
});

test("le prese della pagina: una sottoscrizione sola non ha doppioni", () => {
  const telai = [
    cambio("presa-1", 3, "sensor.contatore_di_prova", "1", "2026-01-01T10:00:00.000Z"),
    cambio("presa-1", 3, "sensor.contatore_di_prova", "2", "2026-01-01T10:00:01.000Z"),
  ];
  const detto = riassuntoDelTraffico(telai, 8, null);
  assert.match(detto, /nessuno arrivato due volte/);
  assert.match(detto, /quali entita' guarda il pannello: la pagina non l'ha detto/);
  assert.equal(riassuntoDelTraffico([], 8), "nessun messaggio sulle prese della pagina");
  assert.match(
    riassuntoDelTraffico([{ presa: "p", verso: "giu", testo: '{"type":"pong"}' }], 8),
    /nessun cambio di stato/,
  );
  /* Un telaio che non e' JSON non rompe il conto. */
  assert.equal(
    cambiDiStato([{ presa: "p", verso: "giu", testo: 'non "state_changed" json' }]).length,
    0,
  );
});

test("le prese della pagina: una risposta grossa si nomina, con la domanda che l'ha chiesta", () => {
  /* Una foto della cornice, chiesta su una presa sua: e' una risposta sola,
   * e pesa piu' di tutti i cambi di stato del minuto. */
  const telai = [
    {
      presa: "presa-4",
      verso: "su",
      testo: '{"id":1,"type":"ponte/riposo/foto/leggi","foto":"abcdefgh12345678"}',
    },
    {
      presa: "presa-4",
      verso: "giu",
      testo: JSON.stringify({
        id: 1,
        type: "result",
        success: true,
        result: { data: "A".repeat(204_800) },
      }),
    },
    cambio("presa-1", 3, "sensor.contatore_di_prova", "1", "2026-01-01T10:00:00.000Z"),
  ];
  const detto = riassuntoDelTraffico(telai, 8, null);
  assert.match(detto, /risposte grosse: ponte\/riposo\/foto\/leggi 200,1 KB/);
  /* Senza risposte grosse la riga non c'e'. */
  assert.doesNotMatch(riassuntoDelTraffico(telai.slice(2), 8, null), /risposte grosse/);
});

test("chi chiede fotogrammi: le animazioni in corso e i giri di requestAnimationFrame", () => {
  const detto = chiSiMuove(
    {
      fotogrammiChiesti: 480,
      chi: { "muro.js:120": 470, "altro.js:9": 10 },
      quanteAnimazioni: 1,
      animazioni: [{ nome: "gira", su: "div.meteo", senzaFine: false, ms: 30000, siVede: false }],
      smil: 2,
      video: 0,
      nascosta: false,
    },
    8,
  );
  assert.match(
    detto,
    /requestAnimationFrame: 480 chiamate in 8 s \(60,0\/s\) — muro\.js:120 470, altro\.js:9 10/,
  );
  assert.match(detto, /animazioni in corso: 1 /);
  assert.match(detto, /gira su div\.meteo · 30000 ms · non si vede/);
  assert.match(detto, /SMIL\): 2/);

  const ferma = chiSiMuove(
    { fotogrammiChiesti: 0, chi: {}, quanteAnimazioni: 0, animazioni: [] },
    8,
  );
  assert.equal(ferma, "requestAnimationFrame: nessuna chiamata\nanimazioni in corso: nessuna");
  /* Una pagina che non risponde: si scrive quello che ha detto. */
  assert.equal(chiSiMuove("? la plancia non risponde"), "? la plancia non risponde");
});

test("lo script dei fotogrammi legge due volte, a otto secondi, e non scrive errori", () => {
  const script = fotogrammiAlLavoro("com.gdahome.muro", 8);
  assert.match(script, /dumpsys gfxinfo com\.gdahome\.muro/);
  assert.match(script, /Total frames rendered/);
  assert.match(script, /sleep 8/);
  assert.match(script, /SurfaceFlinger --latency /);
  assert.match(script, /2>\/dev\/null$/);
});
