/* Il pannello a muro che si apre chiede la licenza e la plancia di origine una
 * volta sola.
 *
 * «Ha difficolta' ad aprire la pagina della plancia su HA. Quando l'ha aperta
 * le entita' sono "non trovate" per poi dopo arrivare.» Dentro Home Assistant
 * ogni domanda al ponte e' una presa nuova, e per il ponte un filo nuovo verso
 * Home Assistant. All'apertura `rileggi` parte da cinque avvisi insieme, e
 * ognuno chiedeva per conto suo: sei domande per la licenza e sette per la
 * plancia di origine, tredici fili per due risposte — su una casa lenta,
 * secondi di pannello con le luci «Non trovata». Adesso chi arriva mentre una
 * domanda e' in viaggio aspetta quella.
 *
 * E un ponte che non risponde in tempo non fa piu' diventare la casa «Base»
 * nel ricordo del tablet: si tiene quello che si sapeva, e si richiede. */
import assert from "node:assert/strict";
import test from "node:test";

const domande = [];
let rispondi = true;
/* Un ponte di oggi conosce la domanda dell'origine del muro; l'integrazione di
 * Home Assistant senza ponte no, e la rifiuta. */
let conosceLaFonte = true;
const FONTE_DAL_PONTE = {
  centrali: ["alarm_control_panel.perimetrale", "alarm_control_panel.garage"],
  aree: [
    { entita: "alarm_control_panel.perimetrale", nome: "Perimetrale" },
    { entita: "alarm_control_panel.garage", nome: "Garage" },
  ],
};

class PresaFinta {
  constructor() {
    this.readyState = 0;
    setTimeout(() => {
      this.readyState = 1;
      this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) });
    }, 5);
  }
  send(testo) {
    const detto = JSON.parse(testo);
    domande.push(detto.type);
    if (!rispondi) return;
    if (detto.type === "ponte/muro/fonte" && !conosceLaFonte) {
      setTimeout(
        () =>
          this.onmessage?.({
            data: JSON.stringify({
              id: detto.id,
              type: "result",
              success: false,
              error: { code: "unknown_command", message: "Unknown command." },
            }),
          }),
        20,
      );
      return;
    }
    const result =
      detto.type === "ponte/licenza/stato"
        ? { gdahome: { attiva: true } }
        : detto.type === "ponte/muro/fonte"
          ? { fonte: FONTE_DAL_PONTE, origine: detto.origine }
          : {
              snapshot: {
                values: { cd_luci: JSON.stringify({ "light.led_centrali": "LED centrali" }) },
              },
            };
    setTimeout(
      () =>
        this.onmessage?.({
          data: JSON.stringify({ id: detto.id, type: "result", success: true, result }),
        }),
      20,
    );
  }
  close() {
    this.readyState = 3;
  }
}

globalThis.__DASHBOARDMODERN_HOSTED__ = true;
globalThis.__DASHBOARDMODERN_BRIDGE_WS__ = PresaFinta;
globalThis.__DASHBOARDMODERN_PROFILE__ = "salone";

const { premiumDellaCasa, fonteDelMuro } =
  await import("../src/sections/plancia-a-muro-section.js");

test("cinque richieste insieme: una domanda per la licenza e una per l'origine", async () => {
  domande.length = 0;
  const licenze = await Promise.all([1, 2, 3, 4, 5].map(() => premiumDellaCasa({ forza: true })));
  assert.deepEqual(licenze, [true, true, true, true, true]);
  const fonti = await Promise.all(
    [1, 2, 3, 4, 5].map(() => fonteDelMuro({ fonte: "primary" }, { forza: true })),
  );
  assert.equal(new Set(fonti).size, 1, "tutti hanno la stessa risposta");
  assert.deepEqual(domande, ["ponte/licenza/stato", "ponte/muro/fonte"]);
  /* Finita la domanda, la prossima parte davvero. */
  await premiumDellaCasa({ forza: true });
  assert.equal(domande.filter((tipo) => tipo === "ponte/licenza/stato").length, 2);
});

test("un ponte che non risponde in tempo non fa diventare la casa Base", async () => {
  rispondi = false;
  const prima = Date.now();
  const detto = await premiumDellaCasa({ forza: true });
  rispondi = true;
  assert.equal(detto, true, "si tiene quello che si sapeva");
  assert.ok(Date.now() - prima >= 7000, "ha aspettato la sua attesa");
  /* E non si e' scritto «Base» nel ricordo del tablet. */
  const ricordo = JSON.parse(globalThis.localStorage?.getItem?.("dm_muro_ricordo") || "{}");
  assert.notEqual(ricordo.premium, false);
});

/* «Selezionando la plancia principale con tutti i dati dentro si concatena
 * qualcosa.» L'origine si leggeva scaricando tutta la sua configurazione —
 * megabyte, con le foto — e in otto secondi non arrivava: il muro restava coi
 * dati della plancia stessa. Adesso si chiede al ponte solo quello che il muro
 * mostra, con l'origine scelta, anche prima di salvarla. */
test("l'origine si chiede al ponte, piccola e con la plancia scelta", async () => {
  domande.length = 0;
  const inviate = [];
  const manda = PresaFinta.prototype.send;
  PresaFinta.prototype.send = function (testo) {
    inviate.push(JSON.parse(testo));
    return manda.call(this, testo);
  };
  try {
    const fonte = await fonteDelMuro({ fonte: "primary" }, { forza: true });
    assert.deepEqual(
      fonte.aree.map((a) => a.nome),
      ["Perimetrale", "Garage"],
    );
    assert.deepEqual(domande, ["ponte/muro/fonte"], "niente configurazione intera");
    const chiesta = inviate.find((d) => d.type === "ponte/muro/fonte");
    assert.equal(chiesta.profile, "salone");
    assert.equal(chiesta.origine, "primary");
  } finally {
    PresaFinta.prototype.send = manda;
  }
});

test("chi non conosce la domanda (Home Assistant senza ponte) legge la configurazione", async () => {
  domande.length = 0;
  conosceLaFonte = false;
  try {
    const fonte = await fonteDelMuro({ fonte: "primary" }, { forza: true });
    assert.deepEqual(domande, ["ponte/muro/fonte", "dashboardmodern/config/get"]);
    assert.deepEqual(fonte.aree, [], "la fonte e' quella della configurazione letta");
  } finally {
    conosceLaFonte = true;
  }
});
