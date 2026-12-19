/* Il pannello a muro e la sua origine, per chi non vede la plancia principale.
 *
 * «Il pc e' collegato come MarcoHouse e il 4 pollici come rustico: sul 4
 * pollici non vedo la plancia come la vedo sul pc.» La principale era
 * riservata e rustico non c'era: il ponte non gliene dava la configurazione,
 * giustamente, e il pannello restava coi posti vuoti.
 *
 * Adesso a chi vede il pannello il ponte da' l'origine — e si guarda che la
 * dia solo a chi e' entrato e vede il pannello, solo per un pannello vero, e
 * solo quello che il pannello mostra: niente configurazione della principale
 * e nessun codice dell'antifurto.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Commissioni } from "../src/commissioni.js";
import { Configurazione } from "../src/configurazione.js";
import { Plance } from "../src/plance.js";

const ZITTO = { info() {}, attenzione() {}, errore() {}, debug() {} };

const MARCO = "a1b2c3d4e5f60718293a4b5c6d7e8f90";
const RUSTICO = "0f9e8d7c6b5a49382716f5e4d3c2b1a0";
const ESTRANEO = "ffffffffffffffffffffffffffffffff";

const SCATTO = { keys_revision: 1, writer_generation: 1, updated_at: 0 };

function unaCasa() {
  const cartella = mkdtempSync(join(tmpdir(), "muro-origine-"));
  const configurazione = new Configurazione({ cartella, adesso: () => 5000 });
  const plance = new Plance({ cartella, registro: ZITTO, adesso: () => 1000 });
  const muro = plance.aggiungi("Plancia a muro");
  /* La principale solo per Marco; il pannello per Marco e rustico. */
  plance.chiLaVede("primary", [MARCO]);
  plance.chiLaVede(muro.profilo, [MARCO, RUSTICO]);
  configurazione.scrivi(
    "primary",
    {
      dm_dashboard_state: JSON.stringify({
        schema_version: 4,
        sections: {
          rooms: [{ id: "salotto", name: "Salotto" }],
          lights: [{ entity: "light.salotto", name: "Luce salotto", room: "salotto" }],
          covers: [{ entity: "cover.serranda_piccola", name: "Serranda Piccola", room: "salotto" }],
        },
      }),
      cd_antifurto_su_misura: JSON.stringify([
        { id: "notte", nome: "Notte", entita: "script.notte", pin: "1234" },
        { id: "via", nome: "Via", entita: "script.via" },
      ]),
      cd_avvisi_custom: "[]",
      cd_segreto_della_principale: "non deve uscire",
    },
    SCATTO,
  );
  configurazione.scrivi(
    muro.profilo,
    { cd_muro: JSON.stringify({ attiva: true, fonte: "primary", pagine: [] }) },
    SCATTO,
  );
  const commissioni = new Commissioni({ registro: ZITTO, configurazione });
  commissioni.plance = plance;
  return { cartella, commissioni, plance, configurazione, muro: muro.profilo };
}

const chiedi = (casa, chi, profilo = casa.muro) =>
  casa.commissioni.rispondi(
    { id: 1, type: "ponte/muro/fonte", profile: profilo },
    { chiChiede: chi },
  );

test("rustico vede il pannello: riceve l'origine, anche se la principale non la vede", async () => {
  const casa = unaCasa();
  try {
    /* Prima, la principale per nome: no, e resta no. */
    const principale = await casa.commissioni.rispondi(
      { id: 1, type: "dashboardmodern/config/get", profile: "primary" },
      { chiChiede: RUSTICO },
    );
    assert.equal(principale.error.code, "not_found");

    const detto = await chiedi(casa, RUSTICO);
    assert.equal(detto.success, true);
    const { fonte } = detto.result;
    assert.deepEqual(
      fonte.stanze.map((s) => s.name),
      ["Salotto"],
    );
    assert.deepEqual(
      fonte.luci.map((l) => l.entity),
      ["light.salotto"],
    );
    assert.deepEqual(
      fonte.tapparelle.map((t) => t.entity),
      ["cover.serranda_piccola"],
    );
  } finally {
    rmSync(casa.cartella, { recursive: true, force: true });
  }
});

test("esce solo quello che il pannello mostra: niente configurazione e nessun codice", async () => {
  const casa = unaCasa();
  try {
    const detto = await chiedi(casa, RUSTICO);
    const scritto = JSON.stringify(detto);
    assert.equal(scritto.includes("non deve uscire"), false);
    assert.equal(scritto.includes("dm_dashboard_state"), false);
    assert.equal(scritto.includes("snapshot"), false);
    /* Il tasto col codice c'e', ma senza il codice: col segno che lo tiene
     * il ponte. Quello senza codice resta com'e'. */
    assert.equal(scritto.includes("1234"), false);
    const [notte, via] = detto.result.fonte.antifurto.suMisura;
    assert.equal(notte.id, "notte");
    assert.equal(notte.codiceAlPonte, true);
    assert.equal("pin" in notte, false);
    assert.equal(via.id, "via");
    assert.equal(via.codiceAlPonte, undefined);
  } finally {
    rmSync(casa.cartella, { recursive: true, force: true });
  }
});

test("senza un utente, o per chi non vede il pannello, non esce niente", async () => {
  const casa = unaCasa();
  try {
    assert.equal((await chiedi(casa, "")).error.code, "unauthorized");
    assert.equal((await chiedi(casa, ESTRANEO)).error.code, "not_found");
  } finally {
    rmSync(casa.cartella, { recursive: true, force: true });
  }
});

test("solo un pannello vero, che legge da un'altra plancia che c'e'", async () => {
  const casa = unaCasa();
  try {
    /* La principale non e' un pannello: chiederla cosi' non apre niente. */
    assert.equal((await chiedi(casa, MARCO, "primary")).error.code, "not_found");
    /* Una plancia che non c'e'. */
    assert.equal((await chiedi(casa, RUSTICO, "nessuna")).error.code, "not_found");
    /* Un pannello spento non legge. */
    casa.configurazione.scrivi(
      casa.muro,
      { cd_muro: JSON.stringify({ attiva: false, fonte: "primary", pagine: [] }) },
      { ...SCATTO, keys_revision: 2 },
    );
    assert.equal((await chiedi(casa, RUSTICO)).error.code, "not_found");
    /* E uno che punta a una plancia che non c'e' nemmeno. */
    casa.configurazione.scrivi(
      casa.muro,
      { cd_muro: JSON.stringify({ attiva: true, fonte: "inventata", pagine: [] }) },
      { ...SCATTO, keys_revision: 3 },
    );
    assert.equal((await chiedi(casa, RUSTICO)).error.code, "not_found");
  } finally {
    rmSync(casa.cartella, { recursive: true, force: true });
  }
});

const codice = (casa, chi, scritto, modo = "notte") =>
  casa.commissioni.rispondi(
    { id: 2, type: "ponte/muro/codice", profile: casa.muro, modo, codice: scritto },
    { chiChiede: chi },
  );

test("il codice scritto sul pannello lo controlla il ponte: risponde si' o no, e basta", async () => {
  const casa = unaCasa();
  try {
    const giusto = await codice(casa, RUSTICO, "1234");
    assert.deepEqual(giusto.result, { giusto: true });
    const sbagliato = await codice(casa, RUSTICO, "0000");
    assert.deepEqual(sbagliato.result, { giusto: false });
    assert.equal(JSON.stringify(sbagliato).includes("1234"), false);
    /* Un tasto che non c'e'. */
    assert.equal((await codice(casa, RUSTICO, "1234", "inventato")).error.code, "not_found");
    /* Le stesse porte della fonte: chi non e' entrato, chi non vede il pannello. */
    assert.equal((await codice(casa, "", "1234")).error.code, "unauthorized");
    assert.equal((await codice(casa, ESTRANEO, "1234")).error.code, "not_found");
  } finally {
    rmSync(casa.cartella, { recursive: true, force: true });
  }
});

test("il tastierino non si prova a forza: cinque sbagliati e per un minuto no", async () => {
  const casa = unaCasa();
  try {
    for (let volta = 0; volta < 5; volta += 1)
      assert.equal((await codice(casa, RUSTICO, "0000")).result.giusto, false);
    /* Anche quello giusto, per quel minuto: non si guarda nemmeno. */
    assert.equal((await codice(casa, RUSTICO, "1234")).error.code, "rate_limited");
    /* Un altro utente non paga per lui. */
    assert.equal((await codice(casa, MARCO, "1234")).result.giusto, true);
  } finally {
    rmSync(casa.cartella, { recursive: true, force: true });
  }
});

test("e nemmeno a forza di richieste insieme: il tentativo si conta prima di aspettare", async () => {
  const casa = unaCasa();
  try {
    /* Diecimila codici partiti tutti insieme: prima il conto si leggeva prima
     * dell'`await` e si aggiornava dopo, e passavano tutti — il giusto
     * compreso. Adesso ne passano cinque, e gli altri sono un no. */
    const tutte = await Promise.all(
      Array.from({ length: 10000 }, (_, n) =>
        codice(casa, RUSTICO, String(n).padStart(4, "0")).then((risposta) => ({ n, risposta })),
      ),
    );
    const guardati = tutte.filter((una) => una.risposta.success === true);
    assert.equal(guardati.length, 5);
    assert.equal(
      tutte.some((una) => una.risposta.result?.giusto === true),
      false,
      "il codice giusto non si trova a forza di richieste",
    );
    assert.equal(
      tutte.filter((una) => una.risposta.error?.code === "rate_limited").length,
      10000 - 5,
    );
  } finally {
    rmSync(casa.cartella, { recursive: true, force: true });
  }
});

test("un tasto che non c'e', o un pannello che non si vede, non consumano tentativi", async () => {
  const casa = unaCasa();
  try {
    for (let volta = 0; volta < 10; volta += 1)
      assert.equal((await codice(casa, RUSTICO, "0000", "inventato")).error.code, "not_found");
    assert.equal((await codice(casa, RUSTICO, "1234")).result.giusto, true);
  } finally {
    rmSync(casa.cartella, { recursive: true, force: true });
  }
});

/* «Selezionando la plancia principale con tutti i dati dentro si concatena
 * qualcosa.» Il Config del muro, scelta un'altra origine, la leggeva
 * scaricandone tutta la configurazione — megabyte, con le foto — e in otto
 * secondi non arrivava. Adesso chiede `origine` a questa porta, anche prima di
 * salvarla, e riceve solo quello che il muro mostra. Ma un'origine diversa da
 * quella salvata la riceve solo chi la vede. */
const chiediLOrigine = (casa, chi, origine, profilo = casa.muro) =>
  casa.commissioni.rispondi(
    { id: 3, type: "ponte/muro/fonte", profile: profilo, origine },
    { chiChiede: chi },
  );

test("l'origine scelta nel Config, prima di salvarla: a chi la vede, solo quello che il muro mostra", async () => {
  const casa = unaCasa();
  try {
    /* Il muro salvato legge da se stesso, ed e' ancora spento: come il Config
     * di chi lo sta preparando. */
    casa.configurazione.scrivi(
      casa.muro,
      { cd_muro: JSON.stringify({ attiva: false, fonte: casa.muro, pagine: [] }) },
      { ...SCATTO, keys_revision: 2 },
    );
    const detto = await chiediLOrigine(casa, MARCO, "primary");
    assert.equal(detto.success, true);
    assert.deepEqual(
      detto.result.fonte.luci.map((l) => l.entity),
      ["light.salotto"],
    );
    const scritto = JSON.stringify(detto);
    assert.equal(scritto.includes("non deve uscire"), false);
    assert.equal(scritto.includes("1234"), false);
    /* Rustico la principale non la vede: un'origine che non e' quella
     * salvata, per lui, non c'e'. */
    assert.equal((await chiediLOrigine(casa, RUSTICO, "primary")).error.code, "not_found");
    /* Il muro non legge da se stesso per questa porta, ne' da un nome storto. */
    assert.equal((await chiediLOrigine(casa, MARCO, casa.muro)).error.code, "not_found");
    assert.equal((await chiediLOrigine(casa, MARCO, "../primary")).error.code, "not_found");
    /* Chi non e' entrato, o non vede il pannello, niente comunque. */
    assert.equal((await chiediLOrigine(casa, "", "primary")).error.code, "unauthorized");
    assert.equal((await chiediLOrigine(casa, ESTRANEO, "primary")).error.code, "not_found");
  } finally {
    rmSync(casa.cartella, { recursive: true, force: true });
  }
});

test("l'origine gia' salvata, chiesta per nome, vale come prima anche per chi non la vede", async () => {
  const casa = unaCasa();
  try {
    const detto = await chiediLOrigine(casa, RUSTICO, "primary");
    assert.equal(detto.success, true);
    assert.deepEqual(
      detto.result.fonte.stanze.map((s) => s.name),
      ["Salotto"],
    );
  } finally {
    rmSync(casa.cartella, { recursive: true, force: true });
  }
});
