import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  apri,
  CARTELLE_IN_VALIGIA,
  chiudi,
  disfaLaValigia,
  FILE_IN_VALIGIA,
  LaValigia,
  MAI_IN_VALIGIA,
  ParolaCorta,
  ParolaSbagliata,
  PEZZO,
  ValigiaIllegibile,
} from "../src/valigia.js";

const PAROLA = "una parola lunga";

function unaCartella() {
  return mkdtempSync(join(tmpdir(), "valigia-"));
}

/* Porta una valigia fatta da una casa a un'altra, a pezzi, come fa l'app. */
async function trasloca(da, a, parola = PAROLA) {
  const fatta = await da.rispondi(
    { id: 1, type: "ponte/valigia/fai", parola },
    { amministra: true },
  );
  assert.equal(fatta.success, true, JSON.stringify(fatta.error));
  const { pezzi } = fatta.result;
  for (let quale = 0; quale < pezzi; quale += 1) {
    const pezzo = await da.rispondi(
      { id: 2, type: "ponte/valigia/pezzo", quale },
      { amministra: true },
    );
    assert.equal(pezzo.success, true);
    const portato = await a.rispondi(
      { id: 3, type: "ponte/valigia/porta", quale, di: pezzi, dati: pezzo.result.dati },
      { amministra: true },
    );
    assert.equal(portato.success, true, JSON.stringify(portato.error));
  }
  return fatta.result;
}

test("le liste: in valigia e mai in valigia non si toccano", () => {
  for (const nome of FILE_IN_VALIGIA) assert.ok(!MAI_IN_VALIGIA.includes(nome), nome);
  for (const nome of CARTELLE_IN_VALIGIA) assert.ok(!MAI_IN_VALIGIA.includes(nome), nome);
  /* Le chiavi, gli abbinamenti e i pannelli non partono mai. */
  for (const nome of ["casa.json", "dispositivi.json", "fornitori.json", "adb", "pannelli.json"]) {
    assert.ok(MAI_IN_VALIGIA.includes(nome), nome);
  }
});

test("chiusa con una parola: si apre solo con quella", () => {
  const contenuto = { formato: "gdahome-valigia", file: { "plancia.json": "{}" }, foto: {} };
  const chiusa = chiudi(contenuto, PAROLA);
  assert.equal(chiusa.subarray(0, 4).toString(), "GDAV");
  /* Dentro non si legge niente in chiaro. */
  assert.ok(!chiusa.includes(Buffer.from("plancia.json")));
  assert.deepEqual(apri(chiusa, PAROLA), contenuto);
  assert.throws(() => apri(chiusa, "un'altra parola"), ParolaSbagliata);
  assert.throws(() => chiudi(contenuto, "corta"), ParolaCorta);
  assert.throws(
    () => apri(Buffer.from("non e' una valigia, e' un testo"), PAROLA),
    ValigiaIllegibile,
  );
  /* Un byte cambiato e la valigia non si apre. */
  const toccata = Buffer.from(chiusa);
  toccata[toccata.length - 1] ^= 1;
  assert.throws(() => apri(toccata, PAROLA), ParolaSbagliata);
});

test("il trasloco: le plance e le foto vanno, le chiavi restano", async () => {
  const vecchia = unaCartella();
  writeFileSync(
    join(vecchia, "plancia.json"),
    JSON.stringify({ profiles: { primary: {}, cucina: {} } }),
  );
  writeFileSync(join(vecchia, "energia-di-casa.json"), JSON.stringify({ giorni: [1, 2, 3] }));
  writeFileSync(join(vecchia, "casa.json"), JSON.stringify({ casa: "casa_vecchia", segreto: "x" }));
  writeFileSync(join(vecchia, "dispositivi.json"), JSON.stringify({ dispositivi: ["segreto"] }));
  mkdirSync(join(vecchia, "www"));
  writeFileSync(join(vecchia, "www", "salotto.jpg"), Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3]));
  writeFileSync(join(vecchia, "www", "note.txt"), "non e' una foto");

  const nuova = unaCartella();
  writeFileSync(join(nuova, "casa.json"), JSON.stringify({ casa: "casa_nuova", segreto: "y" }));
  writeFileSync(join(nuova, "plancia.json"), JSON.stringify({ profiles: { primary: {} } }));

  const da = new LaValigia({
    cartella: vecchia,
    versione: "2.0.0",
    nomeDellaCasa: async () => "Casa di prova",
    adesso: () => 1_700_000_000_000,
  });
  let riavvii = 0;
  const a = new LaValigia({
    cartella: nuova,
    riavvia: async () => {
      riavvii += 1;
      return true;
    },
  });

  const fatta = await trasloca(da, a);
  assert.deepEqual(fatta.riassunto.file.sort(), ["energia-di-casa.json", "plancia.json"]);
  assert.equal(fatta.riassunto.plance, 2);
  assert.equal(fatta.riassunto.foto, 1);
  assert.equal(fatta.riassunto.casa, "Casa di prova");
  assert.equal(fatta.riassunto.versione, "2.0.0");

  /* Prima di aprirla si guarda cosa c'e' dentro. */
  const sbagliata = await a.rispondi(
    { id: 4, type: "ponte/valigia/guarda", parola: "non e' questa" },
    { amministra: true },
  );
  assert.equal(sbagliata.error.code, "parola_sbagliata");
  const vista = await a.rispondi(
    { id: 5, type: "ponte/valigia/guarda", parola: PAROLA },
    { amministra: true },
  );
  assert.equal(vista.result.plance, 2);

  const aperta = await a.rispondi(
    { id: 6, type: "ponte/valigia/apri", parola: PAROLA },
    { amministra: true },
  );
  assert.equal(aperta.success, true);
  assert.equal(aperta.result.riavvio, true);
  assert.equal(riavvii, 1);
  /* Finche' non riparte, i file di prima restano dove sono. */
  assert.deepEqual(JSON.parse(readFileSync(join(nuova, "plancia.json"), "utf8")), {
    profiles: { primary: {} },
  });

  /* All'avvio la valigia si disfa. */
  assert.equal(disfaLaValigia(nuova), 3);
  assert.deepEqual(
    Object.keys(JSON.parse(readFileSync(join(nuova, "plancia.json"), "utf8")).profiles),
    ["primary", "cucina"],
  );
  assert.ok(existsSync(join(nuova, "energia-di-casa.json")));
  assert.ok(existsSync(join(nuova, "www", "salotto.jpg")));
  assert.ok(!existsSync(join(nuova, "www", "note.txt")));
  /* La casa nuova resta lei, e i telefoni della vecchia non arrivano. */
  assert.equal(JSON.parse(readFileSync(join(nuova, "casa.json"), "utf8")).casa, "casa_nuova");
  assert.ok(!existsSync(join(nuova, "dispositivi.json")));
  /* Quello che c'era prima e' messo da parte. */
  assert.deepEqual(
    JSON.parse(readFileSync(join(nuova, "prima-della-valigia", "plancia.json"), "utf8")),
    { profiles: { primary: {} } },
  );
  /* Un secondo avvio non fa niente. */
  assert.equal(disfaLaValigia(nuova), 0);
});

test("solo chi amministra, e i pezzi arrivano in ordine", async () => {
  const valigia = new LaValigia({ cartella: unaCartella() });
  const no = await valigia.rispondi({ id: 1, type: "ponte/valigia/fai", parola: PAROLA });
  assert.equal(no.error.code, "unauthorized");
  const corta = await valigia.rispondi(
    { id: 2, type: "ponte/valigia/fai", parola: "corta" },
    { amministra: true },
  );
  assert.equal(corta.error.code, "parola_corta");
  const fuori = await valigia.rispondi(
    { id: 3, type: "ponte/valigia/porta", quale: 1, di: 2, dati: "AAAA" },
    { amministra: true },
  );
  assert.equal(fuori.error.code, "valigia_illegibile");
  const enorme = await valigia.rispondi(
    { id: 4, type: "ponte/valigia/porta", quale: 0, di: 1000, dati: "AAAA" },
    { amministra: true },
  );
  assert.equal(enorme.error.code, "valigia_illegibile");
  /* A meta' non si apre. */
  await valigia.rispondi(
    { id: 5, type: "ponte/valigia/porta", quale: 0, di: 2, dati: "AAAA" },
    { amministra: true },
  );
  const meta = await valigia.rispondi(
    { id: 6, type: "ponte/valigia/apri", parola: PAROLA },
    { amministra: true },
  );
  assert.equal(meta.error.code, "valigia_illegibile");
  /* Un pezzo di una valigia mai fatta non c'e'. */
  const niente = await valigia.rispondi(
    { id: 7, type: "ponte/valigia/pezzo", quale: 0 },
    { amministra: true },
  );
  assert.equal(niente.error.code, "valigia_illegibile");
});

test("una valigia grande va a pezzi, e torna intera", async () => {
  const vecchia = unaCartella();
  mkdirSync(join(vecchia, "riposo-foto"));
  /* Byte a caso: non si comprimono, e la valigia supera un pezzo. */
  const grande = randomBytes(PEZZO + 1000);
  writeFileSync(join(vecchia, "riposo-foto", "mare.jpg"), grande);
  const nuova = unaCartella();
  const fatta = await trasloca(
    new LaValigia({ cartella: vecchia }),
    new LaValigia({ cartella: nuova, riavvia: async () => false }),
  );
  assert.ok(fatta.pezzi >= 2);
  const a = new LaValigia({ cartella: nuova });
  /* Una valigia nuova per ogni ponte: quella arrivata sta nell'altro. */
  assert.equal(
    (await a.rispondi({ id: 1, type: "ponte/valigia/apri", parola: PAROLA }, { amministra: true }))
      .error.code,
    "valigia_illegibile",
  );
});

test("le foto di una valigia non escono dalla loro cartella", async () => {
  const contenuto = {
    formato: "gdahome-valigia",
    file: { "casa.json": '{"casa":"intrusa"}', "plancia.json": "non json" },
    foto: {
      "www/../casa.json": Buffer.from("x").toString("base64"),
      "adb/chiave.jpg": Buffer.from("x").toString("base64"),
      "www/.nascosta.jpg": Buffer.from("x").toString("base64"),
      "www/buona.png": Buffer.from("x").toString("base64"),
    },
  };
  const nuova = unaCartella();
  writeFileSync(join(nuova, "casa.json"), '{"casa":"mia"}');
  const valigia = new LaValigia({ cartella: nuova });
  const chiusa = chiudi(contenuto, PAROLA).toString("base64");
  await valigia.rispondi(
    { id: 1, type: "ponte/valigia/porta", quale: 0, di: 1, dati: chiusa },
    { amministra: true },
  );
  const aperta = await valigia.rispondi(
    { id: 2, type: "ponte/valigia/apri", parola: PAROLA },
    { amministra: true },
  );
  assert.equal(aperta.success, true);
  /* Solo la foto buona: casa.json non e' un file da valigia, e plancia.json
   * che non si legge non prende il posto di niente. */
  assert.equal(disfaLaValigia(nuova), 1);
  assert.equal(readFileSync(join(nuova, "casa.json"), "utf8"), '{"casa":"mia"}');
  assert.ok(existsSync(join(nuova, "www", "buona.png")));
  assert.ok(!existsSync(join(nuova, "adb")));
  assert.ok(!existsSync(join(nuova, "plancia.json")));
});
