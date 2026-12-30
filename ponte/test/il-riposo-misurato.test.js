/* Il riposo misurato nell'Analisi hardware.
 *
 * Da un NSPanel a riposo sulle foto con la neve: il compositore della pagina
 * a meta' di un core per sei fotogrammi al secondo. Al banco non si rifa',
 * quindi lo si prova sul pannello: il lavoro dei fili a riposo, com'e' e
 * togliendo una cosa alla volta. Qui i pezzi che leggono le misure e ne
 * fanno le righe e il verdetto. */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  Installatore,
  PROVE_DEL_RIPOSO,
  cosaCEARiposo,
  lavoroDeiFili,
  rigaDelRiposo,
  stileDellaProva,
  verdettoDelRiposo,
} from "../src/installatore-pannelli.js";

const FILI = [
  "-- com.gdahome.muro ",
  "6% om.gdahome.muro",
  "4% RenderThread",
  "1% 1.raster",
  "-- com.android.webview:sandboxed_process0:org.chromium.content.",
  "49% Compositor",
  "5% CrRendererMain",
  "1% ThreadPoolForeg",
].join("\n");

const prove = (prima, pagine, tele, dopo) =>
  [prima, pagine, tele, dopo].map((compositore, i) => ({
    chiave: PROVE_DEL_RIPOSO[i].chiave,
    nome: PROVE_DEL_RIPOSO[i].nome,
    misura:
      compositore === null
        ? lavoroDeiFili("")
        : { compositore, pagina: 5, webview: compositore + 6, app: 11, fotogrammi: 20 },
  }));

test("i fili letti: il compositore e il filo della pagina, la WebView e l'app", () => {
  assert.deepEqual(lavoroDeiFili(FILI), { compositore: 49, pagina: 5, webview: 55, app: 11 });
});

test("un compositore che non compare fra i fili al lavoro e' fermo, non «non misurato»", () => {
  const letti = lavoroDeiFili(
    "-- com.gdahome.muro\n3% RenderThread\n-- com.android.webview:sandboxed\n2% CrRendererMain",
  );
  assert.deepEqual(letti, { compositore: 0, pagina: 2, webview: 2, app: 3 });
});

test("senza la WebView (o con un errore al posto dei fili) la prova non e' misurata", () => {
  for (const detto of ["", "? tempo scaduto", "-- com.gdahome.muro\n3% RenderThread"]) {
    const letti = lavoroDeiFili(detto);
    assert.equal(letti.webview, null);
    assert.match(rigaDelRiposo("com'e'", letti), /^com'e': non misurata/);
  }
});

test("la riga di una prova dice i fili e i fotogrammi chiesti", () => {
  assert.equal(
    rigaDelRiposo("com'e'", { ...lavoroDeiFili(FILI), fotogrammi: 24 }, 6),
    "com'e': compositore 49% · filo della pagina 5% · tutta la WebView 55% · l'app 11% · 24 fotogrammi chiesti in 6 s",
  );
  assert.doesNotMatch(rigaDelRiposo("com'e'", lavoroDeiFili(FILI)), /fotogrammi/);
});

test("le prove: com'e' per prima e per ultima, in mezzo una cosa tolta alla volta", () => {
  assert.deepEqual(
    PROVE_DEL_RIPOSO.map((p) => p.chiave),
    ["prima", "pagine", "tele", "dopo"],
  );
  assert.equal(PROVE_DEL_RIPOSO[0].stile, "");
  assert.equal(PROVE_DEL_RIPOSO.at(-1).stile, "");
  /* Solo le pagine messe via: lo strato del riposo, in vista, resta. */
  assert.match(PROVE_DEL_RIPOSO[1].stile, /\.mu-strato\.mu-via\{content-visibility:hidden/);
  assert.match(PROVE_DEL_RIPOSO[2].stile, /canvas\{display:none/);
});

test("lo stile della prova si mette e si toglie, uno alla volta", () => {
  const nodi = new Map();
  const document = {
    getElementById: (id) => nodi.get(id) || null,
    createElement: () => ({
      remove() {
        nodi.delete(this.id);
      },
    }),
    head: { appendChild: (s) => nodi.set(s.id, s) },
  };
  const esegui = (codice) => new Function("document", `return ${codice}`)(document);
  assert.equal(esegui(stileDellaProva("canvas{display:none}")), true);
  assert.equal(nodi.get("dm-prova-del-riposo").textContent, "canvas{display:none}");
  esegui(stileDellaProva("a{b:c}"));
  assert.equal(nodi.size, 1);
  assert.equal(nodi.get("dm-prova-del-riposo").textContent, "a{b:c}");
  esegui(stileDellaProva(""));
  assert.equal(nodi.size, 0);
});

test("che cosa c'e' a riposo, in chiaro", () => {
  assert.equal(
    cosaCEARiposo({ riposo: true, messiVia: 5, dipinti: 1, tele: 1, nodi: 5538 }),
    "a riposo: 5 pagine tenute pronte sotto, 1 dipinte · 1 tele che si disegnano · 5538 pezzi in pagina",
  );
  assert.match(
    cosaCEARiposo({ riposo: true, messiVia: 0, dipinti: 0, tele: 0, nodi: 300 }),
    /nessuna pagina tenuta pronta sotto/,
  );
  assert.match(cosaCEARiposo({ riposo: false }), /non e' andato a riposo/);
  assert.match(cosaCEARiposo(null), /non ho potuto guardare/);
});

test("il verdetto: pesano le pagine sotto il riposo", () => {
  assert.equal(
    verdettoDelRiposo(prove(49, 22, 45, 51)),
    "Verdetto: a riposo il compositore sta al 50% di un core. Pesano le pagine tenute pronte sotto il riposo (28 punti in meno senza).",
  );
});

test("il verdetto: pesa quello che si muove, o tutti e due", () => {
  assert.match(
    verdettoDelRiposo(prove(48, 46, 6, 50)),
    /di un core\. Pesa quello che si muove sul riposo \(43 punti in meno senza\)\.$/,
  );
  assert.match(
    verdettoDelRiposo(prove(50, 25, 5, 50)),
    /Pesano le pagine tenute pronte sotto il riposo \(25 punti in meno senza\) e quello che si muove sul riposo \(45 punti in meno senza\)\.$/,
  );
});

test("il verdetto: una differenza piu' piccola di quanto balla la misura non conta", () => {
  /* Fra i due «com'e'» ci sono 20 punti: i 12 tolti dalle pagine non dicono niente. */
  assert.match(verdettoDelRiposo(prove(60, 38, 55, 40)), /il lavoro e' altrove\.$/);
  assert.match(
    verdettoDelRiposo(prove(50, 48, 47, 50)),
    /balla di 0 punti\): il lavoro e' altrove\.$/,
  );
});

test("il verdetto: un compositore che a riposo lavora poco non ha niente da togliere", () => {
  assert.match(verdettoDelRiposo(prove(8, 6, 2, 10)), /lavora poco \(9% di un core\)/);
});

test("il verdetto: senza misure, o con un solo «com'e'», non inventa", () => {
  assert.equal(verdettoDelRiposo(prove(null, null, null, null)), "Verdetto: non misurato.");
  assert.equal(verdettoDelRiposo([]), "Verdetto: non misurato.");
  /* Un solo «com'e'»: quanto balla la misura non si sa, e trenta punti in
   * meno potrebbero essere il pannello che in quel momento faceva altro. */
  for (const una of [prove(50, 20, null, null), prove(null, 20, 5, 50)]) {
    const verdetto = verdettoDelRiposo(una);
    assert.match(
      verdetto,
      /^Verdetto: a riposo il compositore sta al 50% di un core, ma una delle due/,
    );
    assert.match(verdetto, /che cosa pesa non si puo' dire/);
    assert.doesNotMatch(verdetto, /Pesa/);
  }
});

/* Il giro intero, con un pannello finto: la pagina risponde alle domande, i
 * fili li dice la shell. */
function pannelloFinto({
  sveglio = true,
  saRiposare = true,
  conLaTraccia = true,
  compositore = [49, 20, 47, 51],
} = {}) {
  const fatto = {
    stili: [],
    comandi: [],
    chiusa: false,
    riposo: !sveglio,
    svegliato: 0,
    tracce: 0,
    finite: 0,
  };
  let giro = 0;
  let alSegnale = () => {};
  const cdp = async (metodo, { expression = "" } = {}) => {
    if (metodo === "Tracing.start") {
      if (!conLaTraccia) throw new Error("niente traccia qui");
      fatto.tracce += 1;
      return {};
    }
    if (metodo === "Tracing.end") {
      if (fatto.tracce > fatto.finite) {
        fatto.finite += 1;
        alSegnale({
          method: "Tracing.dataCollected",
          params: {
            value: [
              { ph: "M", name: "thread_name", pid: 7, tid: 9, args: { name: "Compositor" } },
              { ph: "X", name: "LayerTreeHostImpl::PrepareToDraw", pid: 7, tid: 9, dur: 2_400_000 },
            ],
          },
        });
        alSegnale({ method: "Tracing.tracingComplete" });
      }
      return {};
    }
    assert.equal(metodo, "Runtime.evaluate");
    let value = null;
    if (expression.includes("dm-prova-del-riposo")) {
      fatto.stili.push(expression.match(/const stile = (".*?");/)[1]);
      value = true;
    } else if (expression.startsWith("!!document.querySelector")) value = fatto.riposo;
    else if (expression.includes("dmMuro?.riposa")) {
      if (saRiposare) fatto.riposo = true;
      value = saRiposare;
    } else if (expression.includes("messiVia"))
      value = { riposo: fatto.riposo, messiVia: 5, dipinti: 1, tele: 1, nodi: 5000 };
    else if (expression.includes("fotogrammiChiesti")) value = { fotogrammiChiesti: 18 };
    else if (expression.includes("riposo.click()")) {
      fatto.riposo = false;
      fatto.svegliato += 1;
      value = true;
    }
    return { result: { value } };
  };
  const io = {
    muroPackage: "com.gdahome.muro",
    adb: {
      shell: async (_indirizzo, comando) => {
        fatto.comandi.push(comando);
        return `-- com.gdahome.muro\n6% RenderThread\n-- com.android.webview:sandboxed_process0\n${compositore[giro++]}% Compositor\n5% CrRendererMain`;
      },
    },
    _apriLaPlancia: async (_indirizzo, segnale) => {
      alSegnale = segnale;
      return { cdp, chiudi: async () => (fatto.chiusa = true) };
    },
  };
  const misura = () =>
    Installatore.prototype._ilRiposoMisurato.call(io, "192.0.2.10", {
      secondi: 6,
      assesto: 0,
      fraLeProve: 0,
      traccia: 0,
    });
  return { fatto, misura, io };
}

test("il giro intero: a riposo, le quattro prove, il verdetto, e il pannello torna com'era", async () => {
  const { fatto, misura } = pannelloFinto();
  const righe = (await misura()).split("\n");
  assert.match(righe[0], /^a riposo: 5 pagine tenute pronte sotto, 1 dipinte/);
  assert.match(
    righe[1],
    /^com'e': compositore 49% · filo della pagina 5% · tutta la WebView 54% · l'app 6% · 18 fotogrammi chiesti in 6 s$/,
  );
  assert.match(righe[2], /^con le pagine messe via tutte spente: compositore 20%/);
  assert.match(righe[3], /^senza quello che si muove .*: compositore 47%/);
  assert.match(righe[4], /^com'e', di nuovo: compositore 51%/);
  assert.match(
    righe[6],
    /^Verdetto: .* Pesano le pagine tenute pronte sotto il riposo \(30 punti in meno senza\)\.$/,
  );
  /* Poi la traccia del riposo com'e': chi lavora, e a fare che cosa. */
  assert.deepEqual(righe.slice(7), [
    "",
    "-- chi lavora a riposo (traccia di 0 secondi):",
    "2400 ms  Compositor · LayerTreeHostImpl::PrepareToDraw",
    "fotogrammi disegnati nella traccia: 0",
  ]);
  assert.equal(fatto.tracce, 1);
  /* Uno stile per prova, e nessuno durante la traccia e alla fine. */
  assert.deepEqual(
    fatto.stili.map((s) => JSON.parse(s)),
    [...PROVE_DEL_RIPOSO.map((p) => p.stile), "", ""],
  );
  assert.equal(fatto.comandi.length, 4);
  /* Era sveglio: lo si risveglia. E la presa si chiude. */
  assert.equal(fatto.svegliato, 1);
  assert.equal(fatto.chiusa, true);
});

test("un pannello che era gia' a riposo resta a riposo", async () => {
  const { fatto, misura } = pannelloFinto({ sveglio: false });
  await misura();
  assert.equal(fatto.svegliato, 0);
  assert.equal(fatto.riposo, true);
});

test("una plancia che non va a riposo a comando lo dice, senza misurare", async () => {
  const { fatto, misura } = pannelloFinto({ saRiposare: false });
  assert.equal(await misura(), "questa plancia non va a riposo a comando");
  assert.equal(fatto.comandi.length, 0);
  assert.equal(fatto.chiusa, true);
});

test("una plancia che non si lascia guardare: si dice il perche'", async () => {
  const { io } = pannelloFinto();
  io._apriLaPlancia = async () => "GdAHome Muro non gira";
  assert.equal(
    await Installatore.prototype._ilRiposoMisurato.call(io, "192.0.2.10"),
    "GdAHome Muro non gira",
  );
});

test("un pannello che non si lascia tracciare da' lo stesso le prove e il verdetto", async () => {
  const { fatto, misura } = pannelloFinto({ conLaTraccia: false });
  const righe = (await misura()).split("\n");
  assert.match(righe.at(-1), /^Verdetto: /);
  assert.equal(fatto.tracce, 0);
  assert.equal(fatto.svegliato, 1);
});

test("il tempo che finisce: le prove che non ci stanno non partono, e niente traccia", async () => {
  const { fatto, io } = pannelloFinto();
  const righe = (
    await Installatore.prototype._ilRiposoMisurato.call(io, "192.0.2.10", {
      secondi: 6,
      assesto: 0,
      fraLeProve: 0,
      traccia: 0,
      tetto: 0,
    })
  ).split("\n");
  assert.equal(righe[1], "(il tempo e' finito: le altre prove non le ho fatte)");
  assert.equal(righe.at(-1), "Verdetto: non misurato.");
  assert.equal(fatto.comandi.length, 0);
  assert.equal(fatto.tracce, 0);
  /* E il pannello torna com'era lo stesso. */
  assert.equal(fatto.svegliato, 1);
  assert.equal(fatto.chiusa, true);
  assert.equal(JSON.parse(fatto.stili.at(-1)), "");
});

test("la lettura dei fili non aspetta piu' di una prova", async () => {
  const { io, misura } = pannelloFinto();
  const attese = [];
  const vera = io.adb.shell;
  io.adb.shell = (indirizzo, comando, opzioni) => {
    attese.push(opzioni.attesa);
    return vera(indirizzo, comando, opzioni);
  };
  await misura();
  assert.deepEqual(attese, [26_000, 26_000, 26_000, 26_000]);
});
