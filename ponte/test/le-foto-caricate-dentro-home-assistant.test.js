/* Le foto caricate dalla plancia, viste da dentro Home Assistant (#711).
 *
 * Dal campo: «Carica una foto e la scegli dal pc, ottengo sempre il
 * messaggio: La foto è salvata, ma il browser non riesce ad aprirla. […]
 * invece se clicco su sfoglia le cartelle di HA, l'immagine viene
 * visualizzata.»
 *
 * La foto caricata sta nel ponte, e la plancia la chiede a
 * `/dashboardmodern_static/www/…` sotto la strada dell'ingresso. A quella
 * porta rispondevano solo i file della plancia: per la foto era un 404, e la
 * foto c'era. Nell'app si vedeva lo stesso, perche' li' le richieste passano
 * dal filo del telefono.
 *
 * Quello che si guarda qui: dall'ingress la foto arriva, come immagine e
 * basta; quello che foto non e' resta fuori; e la porta dell'app — dove si
 * bussa senza essere entrati in Home Assistant — le foto di casa non le da'.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Foto } from "../src/foto.js";
import { Plancia } from "../src/plancia.js";
import { costruisciLaConsole, costruisciLaPortaDellApp } from "../src/server.js";

/* Un PNG di un punto: i byte contano, non il disegno. */
const PUNTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

function unaCasa() {
  const cartella = mkdtempSync(join(tmpdir(), "foto-in-casa-"));
  const www = join(cartella, "www");
  mkdirSync(join(www, "dashboardmodern", "riquadri"), { recursive: true });
  writeFileSync(join(www, "dashboardmodern", "auto.png"), PUNTO);
  writeFileSync(join(www, "dashboardmodern", "riquadri", "cavo staccato.png"), PUNTO);
  writeFileSync(join(www, "dashboardmodern", "appunti.txt"), "non e' una foto");
  writeFileSync(join(cartella, "segreto.png"), PUNTO);
  return { cartella, foto: new Foto({ cartella: www }) };
}

async function laConsole(foto) {
  const server = costruisciLaConsole({
    ponte: { collegatiPerDispositivo: () => new Map() },
    casa: { saluta: async () => ({ viva: true }) },
    dispositivi: { elenco: () => [], quanti: () => 0 },
    abbinamento: { stato: () => ({ attivo: false }), nuovo: () => ({ codice: "X" }) },
    opzioni: { portaDellApp: 8098, dispositiviMassimi: 10 },
    utenti: { amministratore: async () => false },
    plancia: new Plancia(),
    foto,
    cartellaDellaConsole: "",
    cartellaDellApp: "",
    proxyDellIngress: ["127.0.0.1"],
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  return {
    dove: `http://127.0.0.1:${server.address().port}`,
    spegni: () => new Promise((ok) => server.close(ok)),
  };
}

test("dentro Home Assistant la foto caricata si apre, come immagine e basta", async () => {
  const { cartella, foto } = unaCasa();
  const console_ = await laConsole(foto);
  try {
    const risposta = await fetch(
      `${console_.dove}/dashboardmodern_static/www/dashboardmodern/auto.png`,
      { headers: { "x-remote-user-id": "chi-abita" } },
    );
    assert.equal(risposta.status, 200);
    assert.equal(risposta.headers.get("content-type"), "image/png");
    assert.equal(risposta.headers.get("x-content-type-options"), "nosniff");
    assert.equal(risposta.headers.get("content-security-policy"), "default-src 'none'; sandbox");
    /* Il browser se la tiene, chi sta in mezzo no: e' roba di casa. */
    assert.equal(risposta.headers.get("cache-control"), "private, max-age=86400");
    assert.ok(Buffer.from(await risposta.arrayBuffer()).equals(PUNTO));

    /* Anche nella sua sottocartella, e con lo spazio nel nome com'e' scritto
     * in un indirizzo. */
    const riquadro = await fetch(
      `${console_.dove}/dashboardmodern_static/www/dashboardmodern/riquadri/cavo%20staccato.png?v=2`,
    );
    assert.equal(riquadro.status, 200);
    assert.ok(Buffer.from(await riquadro.arrayBuffer()).equals(PUNTO));
  } finally {
    await console_.spegni();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("quello che foto non e' resta fuori, e fuori dalla cartella non si esce", async () => {
  const { cartella, foto } = unaCasa();
  symlinkSync(
    join(cartella, "segreto.png"),
    join(cartella, "www", "dashboardmodern", "collegata.png"),
  );
  const console_ = await laConsole(foto);
  try {
    for (const via of [
      "/dashboardmodern_static/www/dashboardmodern/appunti.txt",
      "/dashboardmodern_static/www/dashboardmodern/manca.png",
      "/dashboardmodern_static/www/dashboardmodern/collegata.png",
      "/dashboardmodern_static/www/%2e%2e/segreto.png",
      "/dashboardmodern_static/www/dashboardmodern/..%2f..%2fsegreto.png",
      "/dashboardmodern_static/www/",
    ]) {
      const risposta = await fetch(`${console_.dove}${via}`);
      assert.equal(risposta.status, 404, via);
    }
    /* E si legge soltanto: a una foto non si scrive da qui. */
    const scritta = await fetch(
      `${console_.dove}/dashboardmodern_static/www/dashboardmodern/auto.png`,
      { method: "POST", body: "x" },
    );
    assert.equal(scritta.status, 405);
  } finally {
    await console_.spegni();
    rmSync(cartella, { recursive: true, force: true });
  }
});

test("senza magazzino delle foto la risposta e' un 404, non una rotella che gira", async () => {
  const console_ = await laConsole(null);
  try {
    const risposta = await fetch(
      `${console_.dove}/dashboardmodern_static/www/dashboardmodern/auto.png`,
    );
    assert.equal(risposta.status, 404);
  } finally {
    await console_.spegni();
  }
});

test("la porta dell'app le foto di casa non le da' a chi bussa senza nome", async () => {
  const { cartella } = unaCasa();
  const server = costruisciLaPortaDellApp({
    portiere: { accogli() {} },
    registro: { info() {}, attenzione() {}, errore() {} },
    plancia: new Plancia(),
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    const risposta = await fetch(
      `http://127.0.0.1:${server.address().port}/dashboardmodern_static/www/dashboardmodern/auto.png`,
    );
    assert.equal(risposta.status, 404);
  } finally {
    await new Promise((ok) => server.close(ok));
    rmSync(cartella, { recursive: true, force: true });
  }
});
