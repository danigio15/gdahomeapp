/* Un lavoro alla volta per pannello, e nessun pannello «occupato» per sempre.
 *
 * Visto provando l'add-on col vero adb contro pannelli finti:
 *  - un'analisi finisce staccando il collegamento di adb: fatta durante una
 *    copia, la copia cadeva («failed to read copy response»);
 *  - un secondo «Aggiorna» prendeva il posto del primo, che continuava;
 *  - si poteva riavviare un pannello mentre l'add-on gli scriveva il logo
 *    dell'accensione (che non era un «lavoro»);
 *  - un aggiornamento andato male restava a schermo e teneva il pannello
 *    «occupato» fino al riavvio dell'add-on: il giro dopo lo saltava sempre.
 *
 * Qui con un installatore finto che finisce quando glielo si dice. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Pannelli } from "../src/pannelli.js";
import { RITOCCO } from "../src/installatore-pannelli.js";

const premium = { stato: () => ({ gdahome: { attiva: true } }) };
const PEZZI = { os: { codice: 620, nome: "2.0.0" }, muro: { codice: 621, nome: "1.19.83" } };
const VECCHI = { os: { codice: 620, nome: "2.0.0" }, muro: { codice: 600, nome: "1.19.60" } };

/* Una promessa che si chiude da fuori. */
function inSospeso() {
  let chiudi;
  const attesa = new Promise((fatto) => {
    chiudi = fatto;
  });
  return { attesa, chiudi };
}

/* Un installatore finto: ogni lavoro resta in corso finche' non lo si chiude
 * (`chiudi.aggiorna(esito)`, `chiudi.analisi(testo)`…). */
function installatoreLento({ sulPannello = VECCHI } = {}) {
  const partiti = [];
  const chiudi = {};
  /* Lo stesso, per indirizzo: quando i pannelli al lavoro sono due. */
  const chiudiDi = {};
  const lavoro = (nome, dati) => {
    partiti.push(nome);
    const s = inSospeso();
    chiudi[nome] = s.chiudi;
    chiudiDi[dati.indirizzo] = s.chiudi;
    return s.attesa.then((esito) => (typeof esito === "function" ? esito(dati) : esito));
  };
  return {
    partiti,
    chiudi,
    chiudiDi,
    versioniDeiPezzi: () => PEZZI,
    versioniSulPannello: async () => sulPannello,
    daAggiornare: (sul, p) => (sul.muro.codice < p.muro.codice ? ["muro"] : []),
    aggiorna: (dati) => {
      dati.avanti({ passo: 0 });
      return lavoro("aggiorna", dati);
    },
    analisi: (dati) => lavoro("analisi", dati),
    logoDellAccensione: (dati) => lavoro("logo", dati),
    riavvia: (dati) => lavoro("riavvia", dati),
    sonoff: (dati) => lavoro("sonoff", dati),
  };
}

function unaCasa(installatore, altro = {}) {
  const dir = mkdtempSync(join(tmpdir(), "un-lavoro-"));
  const adb = {
    staccati: [],
    async provaCollegamento() {
      return { ok: true, causa: "" };
    },
    async connetti() {
      return true;
    },
    async stacca(ind) {
      adb.staccati.push(ind);
    },
    async shell() {
      return "";
    },
    async getprop() {
      return "";
    },
    async root() {
      return "0";
    },
  };
  const pannelli = new Pannelli({
    cartella: dir,
    adb,
    installatore,
    licenze: premium,
    dorme: async () => {},
    ...altro,
  });
  pannelli.archivio.dati.pannelli.push(
    { id: "pm_a", indirizzo: "192.168.1.40", nome: "Salone", stato: "pronto", ritocco: RITOCCO },
    { id: "pm_b", indirizzo: "192.168.1.41", nome: "Corridoio", stato: "pronto", ritocco: RITOCCO },
  );
  return { pannelli, adb, via: () => rmSync(dir, { recursive: true, force: true }) };
}

const unAttimo = () => new Promise((fatto) => setTimeout(fatto, 5));
const occupato = (cosa) => (e) =>
  e.perUtente === true && e.causa === "occupato" && e.message.includes(cosa);

test("due «Aggiorna» sullo stesso pannello: il secondo si sente dire di aspettare, e l'aggiornamento resta uno", async () => {
  const inst = installatoreLento();
  const { pannelli, via } = unaCasa(inst);
  try {
    const primo = await pannelli.azione("pm_a", "aggiorna");
    await assert.rejects(() => pannelli.azione("pm_a", "aggiorna"), occupato("l'aggiornamento"));
    assert.deepEqual(inst.partiti, ["aggiorna"]);
    /* L'altro pannello non c'entra: il suo parte. */
    await pannelli.azione("pm_b", "aggiorna");
    assert.equal(inst.partiti.length, 2);
    inst.chiudiDi["192.168.1.40"]({ app: "1.19.83", os: "2.0.0", ritocco: RITOCCO });
    await primo.finito;
  } finally {
    via();
  }
});

test("durante un aggiornamento niente analisi e niente riavvio; durante un'analisi niente aggiornamento", async () => {
  const inst = installatoreLento();
  const { pannelli, via } = unaCasa(inst);
  try {
    const { finito } = await pannelli.azione("pm_a", "aggiorna");
    /* L'analisi misura la rete e alla fine stacca adb: a meta' di una copia
     * la faceva cadere. */
    await assert.rejects(() => pannelli.azione("pm_a", "analizza"), occupato("l'aggiornamento"));
    await assert.rejects(() => pannelli.azione("pm_a", "riavvia"), /gia' un lavoro in corso/);
    assert.deepEqual(inst.partiti, ["aggiorna"]);
    inst.chiudi.aggiorna({ errore: "La copia si ferma." });
    await finito;

    /* Finito (male): il pannello e' libero subito, l'analisi parte. */
    assert.deepEqual(await pannelli.azione("pm_a", "analizza"), {
      avviata: true,
      dal: pannelli._analisiInCorso.get("pm_a").dal,
    });
    await assert.rejects(() => pannelli.azione("pm_a", "aggiorna"), occupato("l'analisi"));
    await assert.rejects(() => pannelli.azione("pm_a", "riavvia"), occupato("l'analisi"));
    inst.chiudi.analisi("== Dispositivo ==\nfinto");
    await unAttimo();
    assert.equal((await pannelli.azione("pm_a", "rapporto")).fatto, true);
    await pannelli.azione("pm_a", "aggiorna");
  } finally {
    via();
  }
});

test("mentre si scrive il logo dell'accensione il pannello non si riavvia", async () => {
  const inst = installatoreLento();
  const { pannelli, via } = unaCasa(inst);
  try {
    await pannelli.azione("pm_a", "logo");
    /* La partizione del logo e' quella da cui il pannello parte: un riavvio
     * a meta' scrittura la lascerebbe a meta'. */
    await assert.rejects(
      () => pannelli.azione("pm_a", "riavvia"),
      occupato("il logo dell'accensione"),
    );
    await assert.rejects(
      () => pannelli.azione("pm_a", "aggiorna"),
      occupato("il logo dell'accensione"),
    );
    assert.deepEqual(inst.partiti, ["logo"]);
    inst.chiudi.logo({ fatto: true, logo: "diritto" });
    await unAttimo();
    /* Scritto: adesso si'. (Il riavvio finto resta li', mandato e basta.) */
    const riavvio = await pannelli.azione("pm_a", "riavvia");
    assert.equal(riavvio.avviato, true);
    await unAttimo();
    assert.deepEqual(inst.partiti, ["logo", "riavvia"]);
    /* E mentre si riavvia, niente logo ne' altro. */
    await assert.rejects(() => pannelli.azione("pm_a", "aggiorna"), occupato("il riavvio"));
  } finally {
    via();
  }
});

test("il logo dopo un aggiornamento aspetta il suo turno, non si perde", async () => {
  const inst = installatoreLento();
  const { pannelli, via } = unaCasa(inst);
  try {
    const { finito } = await pannelli.azione("pm_a", "aggiorna");
    inst.chiudi.aggiorna({ app: "1.19.83", os: "2.0.0", ritocco: RITOCCO });
    await finito;
    await unAttimo();
    assert.deepEqual(inst.partiti, ["aggiorna", "logo"]);
    inst.chiudi.logo({ fatto: true, logo: "diritto" });
    await unAttimo();
    assert.equal(pannelli.archivio.dati.pannelli[0].logo, "diritto");
    assert.equal(pannelli._occupato("pm_a"), false);
  } finally {
    via();
  }
});

test("un aggiornamento andato male non tiene il pannello occupato: il giro dopo lo riprova", async () => {
  const inst = installatoreLento();
  const { pannelli, via } = unaCasa(inst);
  try {
    pannelli.archivio.dati.pannelli.pop(); /* un pannello solo */
    const esiti = [
      { errore: "La copia di l'app GdAHome Muro verso il pannello si ferma." },
      { app: "1.19.83", os: "2.0.0", versioni: PEZZI, ritocco: RITOCCO },
    ];
    /* Ogni lavoro si chiude da solo, appena parte. */
    const chiudiSubito = setInterval(() => {
      if (inst.partiti.length && inst.chiudi.aggiorna) {
        const c = inst.chiudi.aggiorna;
        inst.chiudi.aggiorna = null;
        c(esiti.shift());
      }
      if (inst.chiudi.logo) {
        const c = inst.chiudi.logo;
        inst.chiudi.logo = null;
        c({ fatto: true, logo: "diritto" });
      }
    }, 2);
    try {
      await pannelli.controllaGliAggiornamenti();
      const dopoIlPrimo = pannelli.lavori.get("pm_a");
      assert.match(dopoIlPrimo.errore, /si ferma/);
      /* L'errore resta a schermo, ma il pannello non e' «occupato»… */
      assert.equal(pannelli._occupato("pm_a"), false);
      /* …e il giro dopo ci riprova (prima lo saltava fino al riavvio
       * dell'add-on). */
      const secondo = await pannelli.controllaGliAggiornamenti();
      assert.equal(secondo.aggiornati, 1);
      assert.equal(inst.partiti.filter((p) => p === "aggiorna").length, 2);
      assert.equal(pannelli.archivio.dati.pannelli[0].app, "1.19.83");
    } finally {
      clearInterval(chiudiSubito);
    }
  } finally {
    via();
  }
});

test("il tasto «Aggiorna» del pannello: dopo uno andato male riparte, mentre gira dice «gia'»", async () => {
  const inst = installatoreLento();
  const { pannelli, via } = unaCasa(inst);
  try {
    pannelli.archivio.dati.pannelli[0].dispositivo = "dm_a";
    assert.deepEqual(await pannelli.dalPannello("dm_a", { cosa: "aggiorna" }), { avviato: true });
    assert.deepEqual(await pannelli.dalPannello("dm_a", { cosa: "aggiorna" }), {
      avviato: true,
      gia: true,
    });
    inst.chiudi.aggiorna({ errore: "Il pannello non ha risposto in tempo." });
    await unAttimo();
    /* Prima rispondeva «gia' avviato» per sempre, senza fare niente. */
    assert.deepEqual(await pannelli.dalPannello("dm_a", { cosa: "aggiorna" }), { avviato: true });
    assert.equal(inst.partiti.filter((p) => p === "aggiorna").length, 2);
  } finally {
    via();
  }
});

test("il giro non mette le mani su un pannello preso, nemmeno da un'analisi", async () => {
  const inst = installatoreLento();
  const { pannelli, via } = unaCasa(inst);
  try {
    pannelli.archivio.dati.pannelli.pop();
    await pannelli.azione("pm_a", "analizza");
    const esito = await pannelli.controllaGliAggiornamenti();
    assert.deepEqual(esito, { controllati: 0, aggiornati: 0 });
    assert.deepEqual(inst.partiti, ["analisi"]);
    inst.chiudi.analisi("fatto");
  } finally {
    via();
  }
});

test("finito di guardare un pannello, il giro chiude il collegamento: non resta aperto per ore", async () => {
  /* Un collegamento lasciato aperto, al primo inciampo del Wi-Fi il server
   * di adb lo tiene «offline» per conto suo: il lavoro chiesto dopo trovava
   * quello («Il pannello non risponde»), non un collegamento nuovo. */
  const inst = installatoreLento({ sulPannello: PEZZI });
  inst.logoDellAccensione = undefined;
  const { pannelli, adb, via } = unaCasa(inst);
  try {
    const esito = await pannelli.controllaGliAggiornamenti();
    assert.deepEqual(esito, { controllati: 2, aggiornati: 0 });
    assert.deepEqual(adb.staccati, ["192.168.1.40", "192.168.1.41"]);
  } finally {
    via();
  }
});

test("niente «Cerca in rete» durante un'analisi: la ricerca stacca i pannelli che trova", async () => {
  const inst = installatoreLento();
  const { pannelli, via } = unaCasa(inst);
  try {
    await pannelli.azione("pm_a", "analizza");
    assert.deepEqual(await pannelli.rete(), { trovati: [], adb: true, occupato: true });
    inst.chiudi.analisi("fatto");
  } finally {
    via();
  }
});

test("l'errore si segna sul passo dove si e' arrivati, non sempre sul primo", async () => {
  const inst = installatoreLento();
  const { pannelli, via } = unaCasa(inst);
  try {
    const { finito } = await pannelli.azione("pm_a", "aggiorna");
    inst.chiudi.aggiorna((dati) => {
      dati.avanti({ passo: 1 });
      dati.avanti({ passo: 2, dettaglio: "Tolgo quello che resta di Sonoff…" });
      return { errore: "Il collegamento col pannello e' caduto a meta' lavoro." };
    });
    await finito;
    const passi = pannelli.lavori.get("pm_a").passi.map((p) => p.stato);
    assert.deepEqual(passi, ["fatto", "fatto", "male"]);
  } finally {
    via();
  }
});

test("l'analisi che ha passato il suo tempo smette di fare domande, e il pannello resta suo finche' non ha finito davvero", async () => {
  const inst = installatoreLento();
  const { pannelli, via } = unaCasa(inst);
  try {
    pannelli.analisiAlMassimo = 15;
    let smetti = null;
    inst.analisi = (dati) => {
      smetti = dati.smetti;
      inst.partiti.push("analisi");
      const s = inSospeso();
      inst.chiudi.analisi = s.chiudi;
      return s.attesa;
    };
    await pannelli.azione("pm_a", "analizza");
    assert.equal(smetti(), false);
    await new Promise((fatto) => setTimeout(fatto, 40));
    /* Chi guardava si sente dire che ci ha messo troppo… */
    const rapporto = await pannelli.azione("pm_a", "rapporto");
    assert.equal(rapporto.fatto, true);
    assert.match(rapporto.errore, /ci ha messo troppo/);
    /* …l'installatore sa che deve smettere… */
    assert.equal(smetti(), true);
    /* …e finche' non ha smesso davvero nessun altro lavoro gli passa sopra. */
    await assert.rejects(() => pannelli.azione("pm_a", "aggiorna"), occupato("l'analisi"));
    inst.chiudi.analisi("quello che aveva");
    await unAttimo();
    await pannelli.azione("pm_a", "aggiorna");
  } finally {
    via();
  }
});

test("su un apparecchio che non si conosce la verifica dice prima quali app andrebbero via", async () => {
  const inst = installatoreLento();
  inst.riconosci = async () => ({
    famiglia: "android",
    percorso: "leggero",
    root: false,
    nome: "Tavoletta di prova",
    android: "12",
    schermo: "1280x800",
  });
  inst.cosaToglierebbe = async () => ({
    percorso: "leggero",
    toglie: Array.from({ length: 14 }, (_x, k) => ({
      pkg: `com.esempio.app${k + 1}`,
      perche: "si spegne",
      dove: "",
    })),
  });
  const { pannelli, via } = unaCasa(inst);
  try {
    const esito = await pannelli.verifica("192.168.1.77");
    const riga = esito.verifiche.find((v) => /non lo conosco/.test(v.detto));
    assert.equal(riga.esito, "giallo");
    assert.match(riga.detto, /spegnera' 14 app del produttore \(com\.esempio\.app1, /);
    assert.match(riga.detto, /e altre 2\)/);
    assert.equal(riga.app.length, 14);
    /* Uno Shelly lo si conosce: la riga non c'e'. */
    inst.riconosci = async () => ({
      famiglia: "shelly",
      percorso: "leggero",
      nome: "Shelly Wall Display",
      android: "7.0",
    });
    const shelly = await pannelli.verifica("192.168.1.78");
    assert.ok(!shelly.verifiche.some((v) => /non lo conosco/.test(v.detto)));
  } finally {
    via();
  }
});
