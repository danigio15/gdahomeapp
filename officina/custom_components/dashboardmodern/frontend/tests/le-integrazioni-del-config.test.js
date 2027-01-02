/* «Nella parte iniziale del config metterei una nuova sezione chiamata
 * integrazioni… struttura anche le integrazioni per inverter,
 * elettrodomestici, per tutto.» I conti e la ricerca della pagina. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import { AREE, VOCI } from "../src/core/config-nuovo.js";
import { SCHEDE } from "../src/core/alberatura-del-config.js";
import {
  FAMIGLIE,
  IN_PRIMA_PAGINA,
  cosaFaLaNostra,
  dentroLaFamiglia,
  famiglieConQualcosa,
  iConti,
  laFamiglia,
  leMarche,
  vaGuardata,
} from "../src/core/integrazioni-del-config.js";

const voce = (id, dominio, famiglia, altro = {}) => ({
  id,
  dominio,
  famiglia,
  stato: "ok",
  nostra: false,
  ...altro,
});
const STATO = {
  premium: true,
  famiglie: [
    { chiave: "energia", marche: 2 },
    { chiave: "servizi", marche: 1 },
  ],
  nostre: [
    {
      chiave: "antifurto",
      famiglia: "antifurto",
      nome: "GdAHome Antifurto",
      dominio: "gdahome_antifurto",
      marche: [{ id: "sirena", nome: "Sirena", via: "casa" }],
    },
    {
      chiave: "tecnoalarm",
      famiglia: "antifurto",
      nome: "Tecnoalarm",
      dominio: "tecnoalarm",
      marche: [],
    },
  ],
  voci: [
    voce("1", "gdahome_antifurto", "antifurto", { nostra: true }),
    voce("2", "sole", "energia"),
    voce("3", "sole", "energia", { stato: "non-risponde" }),
    voce("4", "vento", "energia", { stato: "errore", disattivata: true }),
    voce("5", "meteo", "servizi"),
  ],
  trovate: [{ flow_id: "f1", famiglia: "luci" }],
  riparazioni: [{ flow_id: "f2", famiglia: "energia", voce: "3" }],
};
const CATALOGO = {
  marche: [
    { dominio: "sole", nome: "Solè Inverter", famiglia: "energia", via: "casa" },
    { dominio: "sirena", nome: "Sirena", famiglia: "antifurto", via: "internet" },
    { dominio: "lava", nome: "Lucida", famiglia: "elettrodomestici", con: "Lava e Asciuga" },
  ],
};

test("le Integrazioni non stanno fra le schede di «Configura Entità»: hanno la loro finestra", () => {
  assert.ok(!AREE.some((area) => area.chiave === "integrazioni"));
  assert.ok(!VOCI.some((voce) => voce.schede.includes("integrazioni")));
  assert.ok(!SCHEDE.integrazioni);
  const pagina = readFileSync(
    new URL("../src/sections/la-pagina-configurazione-section.js", import.meta.url),
    "utf8",
  );
  assert.match(pagina, /apriLeIntegrazioni\(\)/);
});

test("ogni famiglia porta a una scheda che esiste", () => {
  const voci = new Set(VOCI.flatMap((una) => una.schede));
  for (const una of FAMIGLIE) if (una.scheda) assert.ok(voci.has(una.scheda), una.chiave);
  for (const chiave of IN_PRIMA_PAGINA) assert.ok(laFamiglia(chiave), chiave);
});

/* Le famiglie le decide il ponte: se qui ne manca una, quello che ci sta
 * dentro non si vede. */
test("le famiglie sono quelle del ponte", async (t) => {
  const ponte = new URL("../../../../../ponte/src/famiglie-delle-integrazioni.js", import.meta.url);
  if (!existsSync(ponte)) return t.skip("il ponte non è qui");
  const { ORDINE } = await import(ponte);
  assert.deepEqual([...ORDINE].sort(), FAMIGLIE.map((f) => f.chiave).sort());
  const sezione = readFileSync(
    new URL("../src/sections/integrazioni-section.js", import.meta.url),
    "utf8",
  );
  for (const una of FAMIGLIE) assert.ok(sezione.includes(`case "${una.chiave}":`), una.chiave);
});

test("i conti: per marca, senza i servizi; una cosa rotta si conta una volta", () => {
  assert.deepEqual(iConti(STATO), {
    collegate: 5,
    /* La «3» non risponde e chiede di rientrare: è una cosa sola. */
    daGuardare: 1,
    trovate: 1,
    nostre: 1,
    tutte: 3,
  });
  assert.equal(vaGuardata(STATO.voci[3]), false, "spenta apposta");
  assert.deepEqual(iConti(null), { collegate: 0, daGuardare: 0, trovate: 0, nostre: 0, tutte: 0 });
  const antifurto = dentroLaFamiglia(STATO, "antifurto");
  assert.equal(antifurto.marche, 2);
  assert.equal(antifurto.daGuardare, false);
  assert.equal(dentroLaFamiglia(STATO, "energia").daGuardare, true);
  assert.deepEqual(
    famiglieConQualcosa(STATO).map((f) => f.chiave),
    ["antifurto", "energia", "servizi"],
  );
});

test("la nostra davanti a quella di Home Assistant con lo stesso nome", () => {
  const sirene = leMarche(STATO, CATALOGO, { cerca: "sirena" });
  assert.deepEqual(
    sirene.map((m) => m.nostra),
    [true, false],
  );
  /* La conosce anche Home Assistant: ha un logo. */
  assert.equal(sirene[0].logo, "sirena");
  assert.equal(leMarche(STATO, CATALOGO, { famiglia: "antifurto" })[1].nome, "Tecnoalarm");
});

test("si cerca per marca, per chi la serve, per famiglia; senza accenti", () => {
  const nomi = (chiave) => (chiave === "elettrodomestici" ? ["Lavatrice, forno"] : []);
  const trova = (cerca) => leMarche(STATO, CATALOGO, { cerca, nomi }).map((m) => m.nome);
  assert.deepEqual(trova("SOLE"), ["Solè Inverter"]);
  assert.deepEqual(trova("lava e a"), ["Lucida"]);
  assert.deepEqual(trova("forno"), ["Lucida"]);
  assert.deepEqual(trova("zzz"), []);
});

test("il passo che manca a una nostra", () => {
  assert.equal(cosaFaLaNostra({ installata: false }), "aggiungi");
  assert.equal(cosaFaLaNostra({ installata: true, serveRiavvio: true }), "riavvia");
  assert.equal(cosaFaLaNostra({ installata: true, caricata: true }), "collega");
  assert.equal(cosaFaLaNostra({ installata: true, siPrende: true }), "prendi");
});
