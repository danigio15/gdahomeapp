/* «La foto dell'auto la devi prendere dalla sezione Auto della plancia.»
 *
 * La pagina Auto del muro mostra la foto che l'auto ha gia' nella sezione
 * Auto della plancia, ferma o col cavo attaccato, al posto del disegno. */
import assert from "node:assert/strict";
import test from "node:test";
import { indirizzoDellaFotoDellAuto } from "../src/core/foto-dell-auto.js";
import { fotoDellAutoAlMuro, fotoDelleAuto } from "../src/core/la-ricarica-al-muro.js";
import { fonteDaiValori } from "../src/core/plancia-a-muro.js";
import { paginaDellaRicarica } from "../src/sections/la-ricarica-al-muro.js";

const AUTO = [
  {
    uid: "auto-1",
    name: "Prima",
    img: "/local/auto/prima.png",
    imgPlugged: "/local/auto/prima-cavo.png",
    ov: { "dm.ev_batteria_auto": "sensor.prima_batteria" },
  },
  {
    uid: "auto-2",
    name: "Seconda",
    img: "/local/auto/seconda.png",
    ov: { "dm.ev_battery": "sensor.seconda_batteria" },
  },
  { uid: "auto-3", name: "Senza foto" },
];

test("le foto delle auto della plancia, prima quella in uso", () => {
  const foto = fotoDelleAuto(AUTO, "auto-2");
  assert.deepEqual(foto, [
    { riposo: "/local/auto/seconda.png", collegata: "", batteria: "sensor.seconda_batteria" },
    {
      riposo: "/local/auto/prima.png",
      collegata: "/local/auto/prima-cavo.png",
      batteria: "sensor.prima_batteria",
    },
  ]);
  assert.deepEqual(fotoDelleAuto([], ""), []);
  assert.deepEqual(fotoDelleAuto(null), []);
});

test("la foto troppo grande scritta nell'indirizzo non viaggia fino al tablet", () => {
  const enorme = `data:image/png;base64,${"A".repeat(500_000)}`;
  assert.deepEqual(fotoDelleAuto([{ uid: "a", img: enorme }]), []);
});

test("si sceglie l'auto con la batteria della pagina, e col cavo la foto col cavo", () => {
  const foto = fotoDelleAuto(AUTO, "");
  assert.equal(fotoDellAutoAlMuro(foto, "sensor.prima_batteria", false), "/local/auto/prima.png");
  assert.equal(
    fotoDellAutoAlMuro(foto, "sensor.prima_batteria", true),
    "/local/auto/prima-cavo.png",
  );
  // Senza la foto col cavo resta quella ferma.
  assert.equal(
    fotoDellAutoAlMuro(foto, "sensor.seconda_batteria", true),
    "/local/auto/seconda.png",
  );
  // Una batteria che nessuna auto ha: la prima, quella in uso.
  assert.equal(fotoDellAutoAlMuro(foto, "sensor.altra", false), "/local/auto/prima.png");
  assert.equal(fotoDellAutoAlMuro([], "sensor.prima_batteria", false), "");
  assert.equal(fotoDellAutoAlMuro(undefined), "");
});

test("le foto arrivano al tablet con la configurazione della plancia di origine", () => {
  const fonte = fonteDaiValori({
    cd_ev_cars: JSON.stringify(AUTO),
    cd_ev_car_active: "auto-2",
  });
  assert.equal(fonte.autoFoto.length, 2);
  assert.equal(fonte.autoFoto[0].riposo, "/local/auto/seconda.png");
  // Senza auto salvate nella casella storica valgono quelle della sezione.
  const dallaSezione = fonteDaiValori({
    dm_dashboard_state: JSON.stringify({ sections: { ev: [AUTO[0]] } }),
  });
  assert.equal(dallaSezione.autoFoto[0].riposo, "/local/auto/prima.png");
  assert.deepEqual(fonteDaiValori({}).autoFoto, []);
});

test("l'indirizzo della foto e' lo stesso della plancia", () => {
  const base = "http://casa.local:8123/api/dashboardmodern/abc/index.html";
  assert.equal(indirizzoDellaFotoDellAuto("/auto/b10.jpg", base), "/local/auto/b10.jpg");
  assert.equal(indirizzoDellaFotoDellAuto("www/auto.png", base), "/local/auto.png");
  assert.equal(indirizzoDellaFotoDellAuto("https://x.test/a.png", base), "https://x.test/a.png");
  assert.equal(indirizzoDellaFotoDellAuto("", base), "");
});

test("con la foto la pagina mostra la foto al posto del disegno", () => {
  const vista = { stato: "scollegata", batteria: 59, kw: null, energia: null };
  const conFoto = paginaDellaRicarica({ vista, foto: "/local/auto/prima.png" });
  assert.match(conFoto, /<img class="mu-ev-foto" src="\/local\/auto\/prima\.png"/);
  assert.doesNotMatch(conFoto, /mu-ev-svg/);
  const senza = paginaDellaRicarica({ vista });
  assert.match(senza, /mu-ev-svg/);
  assert.doesNotMatch(senza, /mu-ev-foto/);
});

/* Dal campo (#711): «ho provato a inserirle nei formati indicati ma non
 * vengono visualizzate». La foto caricata col tasto «Dal dispositivo» sta
 * nel ponte, sotto `/dashboardmodern_static/www/…`, e l'indirizzo diventava
 * `/local/dashboardmodern_static/www/…`: un file che Home Assistant non ha. */
test("una foto caricata dal telefono resta dov'e', nel ponte", async () => {
  const { fotoDelPonte } = await import("../src/core/foto-dell-auto.js");
  const caricata = "/dashboardmodern_static/www/dashboardmodern/auto.jpg";
  const pagina = "http://192.0.2.10:8123/api/hassio_ingress/prova/plancia/";

  assert.equal(indirizzoDellaFotoDellAuto(caricata, pagina), caricata);
  assert.equal(fotoDelPonte(caricata), caricata);

  /* Chi l'ha gia' salvata storta ritrova la sua foto senza ricaricarla. */
  const storta = `/local${caricata}`;
  assert.equal(indirizzoDellaFotoDellAuto(storta, pagina), caricata);
  assert.equal(fotoDelPonte(storta), caricata);

  /* E una foto di Home Assistant resta una foto di Home Assistant. */
  assert.equal(fotoDelPonte("/local/auto/prima.png"), "");
  assert.equal(fotoDelPonte("image.auto"), "");
  assert.equal(fotoDelPonte(""), "");
  assert.equal(
    indirizzoDellaFotoDellAuto("/local/auto/prima.png", pagina),
    "/local/auto/prima.png",
  );
  assert.equal(indirizzoDellaFotoDellAuto("/auto/prima.png", pagina), "/local/auto/prima.png");
});
