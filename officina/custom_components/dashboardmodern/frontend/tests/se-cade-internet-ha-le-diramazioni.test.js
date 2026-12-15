/* «Possiamo aggiungere anche eventuali diramazioni della rete, cioè se su uno
 * switch c'è un AP, con l'IP dell'AP e se è connesso o meno.»
 * «E mettere che IP agli switch.»
 *
 * La stella di «Se cade internet» mostrava solo quello che la casa riavvia:
 * il modem e le prese intorno. Adesso mostra anche quello che ci sta dietro —
 * l'access point collegato a uno switch — col suo indirizzo e con «Connesso»
 * o «Non connesso», e ogni dispositivo puo' avere scritto il suo indirizzo.
 * Le diramazioni la casa non le riavvia: le mostra.
 * Nel browser lo prova `e2e/se-cade-internet.spec.js`.
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  RAMI_MAX,
  ilGiro,
  impostazioniPulite,
  indirizzoNegliAttributi,
  memoriaPulita,
} from "../src/core/internet-caduto.js";
import {
  coloreDelNodo,
  connessioneDi,
  impostazioniDellaScheda,
  indirizzoDelRamo,
  nomeDelRamo,
  pianoDellaStella,
  postiDellaStella,
  riquadroMarkup,
  schedaMarkup,
  statoDelRamo,
  tipoDelRamo,
} from "../src/sections/internet-caduto-section.js";

const CASA = {
  attiva: true,
  modem: "switch.presa_modem",
  dispositivi: ["switch.presa_switch_studio", "button.router_riavvia"],
};

const RAMI = [
  {
    id: "ramo_1",
    nome: "AP del soggiorno",
    sotto: "switch.presa_switch_studio",
    ip: "192.0.2.21",
    entita: "binary_sensor.ap_soggiorno",
  },
  { id: "ramo_2", nome: "Switch della mansarda", sotto: "", ip: "192.0.2.3" },
  {
    id: "ramo_3",
    nome: "AP della mansarda",
    sotto: "ramo_2",
    entita: "device_tracker.ap_mansarda",
  },
];

test("l'indirizzo di ogni dispositivo si tiene solo se c'è ancora e se è un indirizzo", () => {
  const pulite = impostazioniPulite({
    ...CASA,
    indirizzi: {
      "switch.presa_modem": " 192.0.2.1 ",
      "switch.presa_switch_studio": "192.0.2.2",
      "button.router_riavvia": "non è un indirizzo",
      "switch.tolta_ieri": "192.0.2.9",
    },
  });
  assert.deepEqual(pulite.indirizzi, {
    "switch.presa_modem": "192.0.2.1",
    "switch.presa_switch_studio": "192.0.2.2",
  });
  /* un nome di rete e un IPv6 sono indirizzi anche loro */
  const altri = impostazioniPulite({
    ...CASA,
    indirizzi: { "switch.presa_modem": "modem.lan", "switch.presa_switch_studio": "2001:db8::2" },
  });
  assert.equal(altri.indirizzi["switch.presa_modem"], "modem.lan");
  assert.equal(altri.indirizzi["switch.presa_switch_studio"], "2001:db8::2");
  /* le case di prima non hanno ne' indirizzi ne' diramazioni */
  assert.deepEqual(impostazioniPulite(CASA).indirizzi, {});
  assert.deepEqual(impostazioniPulite(CASA).rami, []);
  assert.deepEqual(impostazioniPulite({ ...CASA, indirizzi: ["a"], rami: "no" }).rami, []);
});

test("una diramazione ha un nome, un tipo, a cosa è collegata, un indirizzo e chi dice se risponde", () => {
  const { rami } = impostazioniPulite({ ...CASA, rami: RAMI });
  assert.deepEqual(rami, [
    {
      id: "ramo_1",
      nome: "AP del soggiorno",
      tipo: "",
      sotto: "switch.presa_switch_studio",
      entita: "binary_sensor.ap_soggiorno",
      ip: "192.0.2.21",
    },
    {
      id: "ramo_2",
      nome: "Switch della mansarda",
      tipo: "",
      sotto: "",
      entita: "",
      ip: "192.0.2.3",
    },
    {
      id: "ramo_3",
      nome: "AP della mansarda",
      tipo: "",
      sotto: "ramo_2",
      entita: "device_tracker.ap_mansarda",
      ip: "",
    },
  ]);
});

test("le diramazioni scritte male si scartano o tornano sul modem", () => {
  const { rami } = impostazioniPulite({
    ...CASA,
    rami: [
      /* una riga senza niente non e' una diramazione */
      { id: "ramo_1" },
      { id: "ramo_2", nome: "   " },
      /* senza un id suo non si sa chi e' */
      { id: "qualcosa", nome: "Senza id" },
      null,
      "ramo",
      /* collegata a una presa che non c'e' piu': torna sul modem */
      { id: "ramo_3", nome: "AP orfano", sotto: "switch.tolta_ieri", tipo: "ap" },
      /* collegata al modem scritto per esteso: e' il modem */
      { id: "ramo_4", nome: "Dietro al modem", sotto: "switch.presa_modem" },
      /* una luce non dice se un access point e' connesso; un tipo inventato non e' un tipo */
      { id: "ramo_5", nome: "AP", entita: "light.salone", tipo: "astronave", ip: "non va" },
      /* lo stesso id due volte: vale la prima */
      { id: "ramo_3", nome: "Doppione" },
      /* A dietro B dietro A non e' una rete */
      { id: "ramo_6", nome: "A", sotto: "ramo_7" },
      { id: "ramo_7", nome: "B", sotto: "ramo_6" },
      /* collegata a se stessa */
      { id: "ramo_8", nome: "Narciso", sotto: "ramo_8" },
    ],
  });
  assert.deepEqual(
    rami.map((ramo) => [ramo.id, ramo.nome, ramo.sotto]),
    [
      ["ramo_3", "AP orfano", ""],
      ["ramo_4", "Dietro al modem", ""],
      ["ramo_5", "AP", ""],
      ["ramo_6", "A", ""],
      ["ramo_7", "B", "ramo_6"],
      ["ramo_8", "Narciso", ""],
    ],
  );
  assert.equal(rami[0].tipo, "ap");
  assert.deepEqual([rami[2].tipo, rami[2].entita, rami[2].ip], ["", "", ""]);
  /* e non piu' di tante: una rete di casa non ne ha cento */
  const tante = impostazioniPulite({
    ...CASA,
    rami: Array.from({ length: RAMI_MAX + 8 }, (_, i) => ({
      id: `ramo_${i + 1}`,
      nome: `AP ${i}`,
    })),
  });
  assert.equal(tante.rami.length, RAMI_MAX);
});

test("le diramazioni la casa non le riavvia: il giro non le vede", () => {
  const senza = impostazioniPulite(CASA);
  const con = impostazioniPulite({
    ...CASA,
    indirizzi: { "switch.presa_modem": "192.0.2.1" },
    rami: RAMI,
  });
  const adesso = Date.UTC(2026, 9, 15, 10, 0, 0);
  const giu = { ...memoriaPulita(null), giuDa: adesso - 10 * 60_000 };
  const giro = (impostazioni) =>
    ilGiro({ impostazioni, memoria: giu, internet: false, modem: "on", adesso });
  assert.deepEqual(giro(con), giro(senza));
});

test("connesso, non connesso, non risponde — e senza entità non si inventa niente", () => {
  const stati = {
    "binary_sensor.ap_soggiorno": { state: "on" },
    "binary_sensor.ap_camera": { state: "off" },
    "device_tracker.ap_mansarda": { state: "home" },
    "device_tracker.ap_garage": { state: "not_home" },
    "binary_sensor.ap_cantina": { state: "unavailable" },
  };
  const di = (entita) => statoDelRamo({ entita }, stati).tipo;
  assert.equal(di("binary_sensor.ap_soggiorno"), "su");
  assert.equal(di("binary_sensor.ap_camera"), "giu");
  assert.equal(di("device_tracker.ap_mansarda"), "su");
  assert.equal(di("device_tracker.ap_garage"), "giu");
  assert.equal(di("binary_sensor.ap_cantina"), "assente");
  /* un'entita' che Home Assistant non ha: non risponde */
  assert.equal(di("binary_sensor.mai_esistita"), "assente");
  assert.deepEqual(statoDelRamo({ entita: "" }, stati), { tipo: "muto", detto: "" });
  assert.match(
    statoDelRamo({ entita: "binary_sensor.ap_soggiorno" }, stati).detto,
    /Conness|Connected/,
  );
  assert.match(
    statoDelRamo({ entita: "binary_sensor.ap_camera" }, stati).detto,
    /Non conness|Not connected/,
  );
});

/* «Riesci a fornire la connessione del dispositivo da IP? Non ho entità che
 * mi dicono la connessione.» La casa guarda gli indirizzi e dice chi
 * risponde (`ponte/src/chi-risponde.js`): alla plancia arriva un elenco,
 * indirizzo per indirizzo. */
test("connesso lo si vede dall'indirizzo: lo dice la casa, senza nessuna entità", () => {
  const visti = { "192.0.2.21": true, "192.0.2.22": false };
  assert.deepEqual(connessioneDi("192.0.2.21", visti).tipo, "su");
  assert.match(connessioneDi("192.0.2.21", visti).detto, /Conness|Connected/);
  assert.deepEqual(connessioneDi("192.0.2.22", visti).tipo, "giu");
  assert.match(connessioneDi("192.0.2.22", visti).detto, /Non conness|Not connected/);
  /* non ancora guardato, senza indirizzo, o un add-on che non lo sa fare:
   * non si dice niente */
  assert.equal(connessioneDi("192.0.2.99", visti), null);
  assert.equal(connessioneDi("", visti), null);
  assert.equal(connessioneDi("192.0.2.21", null), null);
  assert.equal(connessioneDi("192.0.2.21", undefined), null);
  /* una diramazione senza entita' */
  const ap = { id: "ramo_1", nome: "AP", sotto: "", entita: "", ip: "192.0.2.21" };
  assert.equal(statoDelRamo(ap, {}, visti).tipo, "su");
  assert.equal(statoDelRamo({ ...ap, ip: "192.0.2.22" }, {}, visti).tipo, "giu");
  assert.equal(statoDelRamo({ ...ap, ip: "192.0.2.99" }, {}, visti).tipo, "muto");
  /* con l'entita' e con l'indirizzo: vale quello che ha visto la casa */
  const stati = { "binary_sensor.ap": { state: "on" } };
  const doppia = { ...ap, entita: "binary_sensor.ap", ip: "192.0.2.22" };
  assert.equal(statoDelRamo(doppia, stati, visti).tipo, "giu");
  /* e finche' la casa non ha guardato, vale l'entita' */
  assert.equal(statoDelRamo(doppia, stati, {}).tipo, "su");
  assert.equal(statoDelRamo(doppia, stati).tipo, "su");
  /* l'indirizzo che l'entita' porta con se' si guarda come quello scritto */
  const conAttributi = {
    "device_tracker.ap": { state: "home", attributes: { ip: "192.0.2.22" } },
  };
  assert.equal(
    statoDelRamo({ ...ap, ip: "", entita: "device_tracker.ap" }, conAttributi, visti).tipo,
    "giu",
  );
});

test("il colore del cerchio: la presa, e la rete quando manca", () => {
  const su = { tipo: "su" };
  const giu = { tipo: "giu" };
  /* senza un indirizzo guardato resta il colore della presa */
  for (const presa of ["su", "giu", "assente", "muto"])
    assert.equal(coloreDelNodo(presa, null), presa);
  /* acceso ma fuori dalla rete: rosso */
  assert.equal(coloreDelNodo("su", giu), "giu");
  assert.equal(coloreDelNodo("muto", giu), "giu");
  /* acceso e in rete: verde; un pulsante, che non ha uno stato, anche */
  assert.equal(coloreDelNodo("su", su), "su");
  assert.equal(coloreDelNodo("muto", su), "su");
  /* la presa che non risponde resta un avviso anche se il dispositivo c'e' */
  assert.equal(coloreDelNodo("assente", su), "assente");
  assert.equal(coloreDelNodo("giu", su), "giu");
});

test("nel riquadro: «Acceso» dalla presa e «Connesso» dall'indirizzo, due righe", () => {
  const markup = riquadroMarkup(
    impostazioniPulite({
      ...CASA,
      indirizzi: {
        "switch.presa_modem": "192.0.2.1",
        "switch.presa_switch_studio": "192.0.2.2",
        "button.router_riavvia": "192.0.2.254",
      },
      rami: [{ id: "ramo_1", nome: "AP del soggiorno", sotto: "", ip: "192.0.2.21" }],
    }),
    {
      internet: true,
      fase: "calma",
      giri: 0,
      modem: "on",
      raggiungibili: { "192.0.2.1": true, "192.0.2.254": false, "192.0.2.21": true },
    },
  );
  const nodo = (attributo) =>
    markup.match(new RegExp(`<div class="dm-ic-nodo[^>]*${attributo}[\\s\\S]*?</div>`))[0];
  /* il modem: acceso (lo dice la casa che lo comanda) e connesso */
  const modem = nodo('data-ic-entita="switch.presa_modem"');
  assert.match(modem, /<i data-ic-detto="su">[^<]+<\/i><b class="dm-ic-rete" data-ic-detto="su">/);
  assert.match(modem, /data-ic-stato="su"/);
  /* il router: un pulsante, e il suo indirizzo non risponde */
  const router = nodo('data-ic-entita="button.router_riavvia"');
  assert.match(router, /<i data-ic-detto="muto">/);
  assert.match(router, /<b class="dm-ic-rete" data-ic-detto="giu">/);
  assert.match(router, /data-ic-stato="giu"/);
  /* lo switch dello studio: la casa non ha ancora guardato, c'e' solo la presa */
  const studio = nodo('data-ic-entita="switch.presa_switch_studio"');
  assert.doesNotMatch(studio, /dm-ic-rete/);
  /* la diramazione senza entita': connessa, lo dice l'indirizzo */
  const ap = nodo('data-ic-ramo="ramo_1"');
  assert.match(ap, /data-ic-stato="su"/);
  assert.match(ap, /<i data-ic-detto="su">/);
  /* e senza la casa che guarda, il riquadro e' quello di prima */
  const senza = riquadroMarkup(
    impostazioniPulite({ ...CASA, indirizzi: { "switch.presa_modem": "192.0.2.1" } }),
    { internet: true, fase: "calma", giri: 0, modem: "on" },
  );
  assert.ok(!senza.includes("dm-ic-rete"));
});

test("il nome, il tipo e l'indirizzo: scritti, o letti dall'entità", () => {
  const stati = {
    "device_tracker.ap_mansarda": {
      state: "home",
      attributes: { friendly_name: "Access point mansarda", ip: "192.0.2.31" },
    },
  };
  const solo = {
    id: "ramo_1",
    nome: "",
    tipo: "",
    sotto: "",
    entita: "device_tracker.ap_mansarda",
    ip: "",
  };
  assert.equal(nomeDelRamo(solo, stati), "Access point mansarda");
  assert.equal(tipoDelRamo(solo, stati), "ap");
  assert.equal(indirizzoDelRamo(solo, stati), "192.0.2.31");
  /* quello scritto vince */
  const scritto = { ...solo, nome: "Switch del garage", ip: "192.0.2.40" };
  assert.equal(nomeDelRamo(scritto, stati), "Switch del garage");
  assert.equal(tipoDelRamo(scritto, stati), "switch");
  assert.equal(tipoDelRamo({ ...scritto, tipo: "nas" }, stati), "nas");
  assert.equal(indirizzoDelRamo(scritto, stati), "192.0.2.40");
  /* senza nome e senza entita' resta almeno il tipo */
  assert.match(
    nomeDelRamo({ ...solo, entita: "", tipo: "ap", ip: "192.0.2.50" }, {}),
    /Access point/,
  );
  /* gli attributi dove un'entita' tiene il suo indirizzo */
  assert.equal(indirizzoNegliAttributi({ ip_address: "192.0.2.7" }), "192.0.2.7");
  assert.equal(indirizzoNegliAttributi({ ip: "non lo è" }), "");
  assert.equal(indirizzoNegliAttributi(null), "");
});

/* Quanto e' grande un nodo, in centesimi del riquadro del telefono: se due
 * nodi stanno piu' vicini di cosi' le loro scritte si pestano. */
const siPestano = (a, b) => Math.abs(a.x - b.x) < 32 && Math.abs(a.y - b.y) < 30;

test("senza diramazioni il piano è la stella di prima", () => {
  for (const quanti of [0, 1, 4, 9]) {
    const anello = Array.from({ length: quanti }, (_, i) => `d${i}`);
    const piano = pianoDellaStella(anello);
    const stella = postiDellaStella(quanti);
    assert.equal(piano.alto, 1);
    assert.equal(piano.folla, stella.folla);
    assert.deepEqual(piano.centro, stella.centro);
    assert.deepEqual(piano.internet, stella.internet);
    assert.deepEqual(
      anello.map((chiave) => piano.posti[chiave]),
      stella.dispositivi,
    );
    assert.deepEqual(piano.staffe, []);
  }
});

test("chi sta dietro a un dispositivo sta in colonna oltre lui, e il riquadro si allunga", () => {
  /* quattro dispositivi: due in alto, due in basso */
  const anello = ["a", "b", "c", "d"];
  const stella = postiDellaStella(4);
  const piano = pianoDellaStella(anello, { b: ["b1", "b2"], a: ["a1"] });
  assert.ok(piano.alto > 1, "il riquadro cresce");
  /* «b» sta in basso a destra: i suoi stanno sotto di lui, uno sotto l'altro */
  assert.ok(stella.dispositivi[1].y > stella.centro.y);
  assert.ok(piano.posti.b1.y > piano.posti.b.y);
  assert.ok(piano.posti.b2.y > piano.posti.b1.y);
  assert.equal(piano.posti.b1.x, piano.posti.b2.x);
  /* «a» sta in alto a destra: il suo sta sopra di lui */
  assert.ok(stella.dispositivi[0].y < stella.centro.y);
  assert.ok(piano.posti.a1.y < piano.posti.a.y);
  /* e nessuno esce dal riquadro: tutti fra zero e cento */
  for (const p of [piano.centro, piano.internet, ...Object.values(piano.posti)]) {
    assert.ok(p.y > 3 && p.y < 97, `fuori dal riquadro: ${p.y}`);
    assert.ok(p.x >= 10 && p.x <= 90);
  }
  /* una staffa per chi ha qualcuno dietro, con una stanga per ognuno */
  assert.equal(piano.staffe.length, 2);
  const diB = piano.staffe.find((staffa) => staffa.da.chiave === "b");
  assert.deepEqual(
    diB.a.map((nodo) => nodo.chiave),
    ["b1", "b2"],
  );
  assert.equal(diB.lato, 1, "sul lato esterno, a destra");
  assert.equal(diB.y1, piano.posti.b.y);
  assert.equal(diB.y2, piano.posti.b2.y);
});

test("una diramazione dietro a una diramazione: due staffe, su due corsie", () => {
  const piano = pianoDellaStella(["a", "b"], { b: ["b1", "b2"], b1: ["b1a"] });
  /* ognuno e' subito seguito dai suoi: b1, il suo, poi b2 */
  const y = (chiave) => piano.posti[chiave].y;
  assert.ok(y("b1") < y("b1a") && y("b1a") < y("b2"));
  const grande = piano.staffe.find((staffa) => staffa.da.chiave === "b");
  const piccola = piano.staffe.find((staffa) => staffa.da.chiave === "b1");
  assert.deepEqual(
    piccola.a.map((nodo) => nodo.chiave),
    ["b1a"],
  );
  /* la piccola sta dentro la grande: non sulla stessa riga */
  assert.ok(piccola.y1 >= grande.y1 && piccola.y2 <= grande.y2);
  assert.equal(piccola.corsia, 0);
  assert.equal(grande.corsia, 1);
});

test("comunque sia fatta la rete, nessun nodo finisce sopra un altro", () => {
  /* un generatore di numeri sempre uguale: la prova non cambia da un giorno all'altro */
  let seme = 7;
  const caso = () => {
    seme = (seme * 1103515245 + 12345) % 2147483648;
    return seme / 2147483648;
  };
  for (let giro = 0; giro < 300; giro += 1) {
    const quanti = 1 + Math.floor(caso() * 8);
    const anello = Array.from({ length: quanti }, (_, i) => `d${i}`);
    const figli = {};
    const tutti = [...anello];
    const rami = Math.floor(caso() * 9);
    for (let i = 0; i < rami; i += 1) {
      const sotto = tutti[Math.floor(caso() * tutti.length)];
      (figli[sotto] ||= []).push(`r${i}`);
      tutti.push(`r${i}`);
    }
    const piano = pianoDellaStella(anello, figli);
    /* tutti hanno un posto */
    assert.equal(Object.keys(piano.posti).length, tutti.length);
    /* in centesimi del riquadro di base: le altezze contano `alto` volte */
    const veri = Object.fromEntries(
      Object.entries({ ...piano.posti, internet: piano.internet }).map(([chiave, p]) => [
        chiave,
        { x: p.x, y: p.y * piano.alto },
      ]),
    );
    const stella = postiDellaStella(quanti);
    const sullAnello = new Set([...anello, "internet"]);
    const chiavi = Object.keys(veri);
    for (let i = 0; i < chiavi.length; i += 1)
      for (let j = i + 1; j < chiavi.length; j += 1) {
        /* i posti sull'anello sono quelli della stella di prima */
        if (sullAnello.has(chiavi[i]) && sullAnello.has(chiavi[j])) continue;
        assert.equal(
          siPestano(veri[chiavi[i]], veri[chiavi[j]]),
          false,
          `giro ${giro}: ${chiavi[i]} e ${chiavi[j]} si pestano`,
        );
      }
    /* e il modem, che e' piu' grande, non ha nessuno addosso */
    const centro = { x: piano.centro.x, y: piano.centro.y * piano.alto };
    for (const chiave of chiavi) {
      if (sullAnello.has(chiave)) continue;
      const p = veri[chiave];
      assert.ok(
        Math.abs(p.x - centro.x) >= 34 || Math.abs(p.y - centro.y) >= 33,
        `giro ${giro}: ${chiave} sta addosso al modem`,
      );
    }
    /* due tronchi non stanno mai sulla stessa riga */
    for (let i = 0; i < piano.staffe.length; i += 1)
      for (let j = i + 1; j < piano.staffe.length; j += 1) {
        const a = piano.staffe[i];
        const b = piano.staffe[j];
        const stessa = a.lato === b.lato && a.x === b.x && a.corsia === b.corsia;
        assert.ok(
          !stessa || a.y2 <= b.y1 || b.y2 <= a.y1,
          `giro ${giro}: due tronchi sulla stessa riga`,
        );
      }
    assert.equal(stella.folla, piano.folla);
  }
});

test("nel riquadro: l'access point dietro lo switch, col suo indirizzo e se è connesso", () => {
  const markup = riquadroMarkup(
    impostazioniPulite({
      ...CASA,
      nomi: { "switch.presa_switch_studio": "Switch dello studio" },
      indirizzi: { "switch.presa_modem": "192.0.2.1", "switch.presa_switch_studio": "192.0.2.2" },
      rami: [
        ...RAMI,
        { id: "ramo_4", nome: "AP <della> camera", sotto: "switch.presa_switch_studio" },
      ],
    }),
    { internet: true, fase: "calma", giri: 0, modem: "on" },
  );
  /* internet, il modem, due dispositivi e quattro diramazioni */
  assert.equal(markup.match(/class="dm-ic-nodo[ "]/g).length, 8);
  assert.equal(markup.match(/data-ic-ramo="/g).length, 4);
  /* l'indirizzo scritto si legge sotto il nome, anche sugli switch e sul modem */
  for (const ip of ["192.0.2.1", "192.0.2.2", "192.0.2.21", "192.0.2.3"])
    assert.ok(markup.includes(`<em class="dm-ic-ip">${ip}</em>`), `manca ${ip}`);
  /* chi non ha un indirizzo non ha una riga vuota */
  assert.equal(markup.match(/class="dm-ic-ip"/g).length, 4);
  /* il nome scritto non diventa codice */
  assert.ok(markup.includes("AP &lt;della&gt; camera"));
  assert.ok(!markup.includes("<della>"));
  /* il disegno viene dal tipo letto nel nome */
  const nodo = (id) =>
    markup.match(new RegExp(`<div class="dm-ic-nodo[^>]*data-ic-ramo="${id}"[\\s\\S]*?</div>`))[0];
  assert.match(nodo("ramo_1"), /data-ic-tipo="ap"/);
  assert.match(nodo("ramo_1"), /data-dm-art="access-point"/);
  assert.match(nodo("ramo_2"), /data-ic-tipo="switch"/);
  assert.match(nodo("ramo_2"), /data-dm-art="network-switch"/);
  /* senza un'entita' non c'e' scritto se e' connesso */
  assert.doesNotMatch(nodo("ramo_2"), /<i[ >]/);
  assert.match(nodo("ramo_2"), /data-ic-stato="muto"/);
  /* con un'entita' che Home Assistant qui non ha: non risponde */
  assert.match(nodo("ramo_1"), /data-ic-stato="assente"/);
  /* collegata al modem: un raggio in piu'; dietro a un dispositivo: una staffa */
  assert.equal(markup.match(/class="dm-ic-raggio"/g).length, 4);
  assert.equal(markup.match(/class="dm-ic-tronco"/g).length, 2);
  /* una stanga per ogni capo (2) e una per ogni diramazione appesa (3) */
  assert.equal(markup.match(/class="dm-ic-stanga"/g).length, 5);
  /* e il riquadro si allunga */
  const alto = Number(markup.match(/--alto:([\d.]+)/)[1]);
  assert.ok(alto > 1.2, `alto ${alto}`);
});

test("senza diramazioni e senza indirizzi il riquadro resta quello di prima", () => {
  const markup = riquadroMarkup(impostazioniPulite(CASA), {
    internet: true,
    fase: "calma",
    giri: 0,
    modem: "on",
  });
  assert.match(markup, /--alto:1"/);
  assert.ok(!markup.includes("dm-ic-staffe"));
  assert.ok(!markup.includes("dm-ic-ip"));
  assert.ok(!markup.includes("data-ic-ramo"));
});

test("con gli indirizzi scritti l'anello fitto si allarga, quello rado no", () => {
  const casa = (quanti) => {
    const dispositivi = Array.from({ length: quanti }, (_, i) => `switch.presa_${i + 1}`);
    return {
      attiva: true,
      modem: "switch.presa_modem",
      dispositivi,
      indirizzi: Object.fromEntries(dispositivi.map((id, i) => [id, `192.0.2.${10 + i}`])),
    };
  };
  const alto = (dati) =>
    Number(
      riquadroMarkup(impostazioniPulite(dati), {
        internet: true,
        fase: "calma",
        giri: 0,
        modem: "on",
      }).match(/--alto:([\d.]+)/)[1],
    );
  /* quattro switch intorno al modem: c'e' posto, basta un filo in piu' in fondo */
  assert.ok(alto(casa(4)) < 1.06);
  /* sette: una riga in piu' sotto ogni nome finirebbe sul cerchio di sotto */
  assert.ok(alto(casa(7)) > 1.13);
  /* e senza indirizzi sette switch stanno come prima */
  assert.equal(alto({ ...casa(7), indirizzi: {} }), 1);
});

test("nel Config: l'indirizzo accanto a ogni dispositivo e le diramazioni con «Collegato a»", () => {
  const markup = schedaMarkup(
    impostazioniPulite({
      ...CASA,
      nomi: {
        "switch.presa_modem": "Modem fibra",
        "switch.presa_switch_studio": "Switch dello studio",
      },
      indirizzi: { "switch.presa_modem": "192.0.2.1", "switch.presa_switch_studio": "192.0.2.2" },
      rami: RAMI,
    }),
  );
  assert.match(markup, /data-ic-ip-modem value="192\.0\.2\.1"/);
  assert.match(markup, /data-ic-ip value="192\.0\.2\.2"/);
  /* un campo per riga, anche per chi non ha un indirizzo */
  assert.equal(markup.match(/data-ic-ip value="/g).length, 2);
  /* le diramazioni: una riga per ognuna */
  assert.equal(markup.match(/data-ic-ramo="ramo_\d"/g).length, 3);
  assert.match(markup, /data-ic-ramo-nome value="AP del soggiorno"/);
  assert.match(markup, /data-ic-ramo-ip value="192\.0\.2\.21"/);
  assert.match(
    markup,
    /data-ic-ramo-entita data-entity-input="true"[^>]*value="binary_sensor\.ap_soggiorno"/,
  );
  /* chi dice se e' connessa: sensori, presenze, non luci */
  assert.match(
    markup,
    /data-ic-ramo-entita[^>]*data-domain="binary_sensor device_tracker sensor switch"/,
  );
  /* «Collegato a»: il modem, i dispositivi e le altre diramazioni, coi nomi
   * scritti — mai se stessa */
  const riga = (id) =>
    markup.match(new RegExp(`data-ic-ramo="${id}"[\\s\\S]*?data-ic-ramo-via`))[0];
  const tendina = (id) => riga(id).match(/<select[^>]*data-ic-ramo-sotto[\s\S]*?<\/select>/)[0];
  assert.match(
    tendina("ramo_1"),
    /<option value="switch\.presa_switch_studio" selected>[^<]*Switch dello studio</,
  );
  assert.match(tendina("ramo_1"), /<option value="">[^<]*Modem fibra</);
  assert.match(tendina("ramo_1"), /<option value="ramo_2">[^<]*Switch della mansarda</);
  assert.doesNotMatch(tendina("ramo_1"), /value="ramo_1"/);
  assert.match(tendina("ramo_3"), /<option value="ramo_2" selected>/);
  assert.match(tendina("ramo_2"), /<option value="" selected>/);
  /* e i due tasti: aggiungere e togliere */
  assert.match(markup, /data-ic-ramo-piu/);
  assert.equal(markup.match(/data-ic-ramo-via/g).length, 3);
});

/* Un finto blocco con le righe: quello che serve a `impostazioniDellaScheda`. */
function blocco({ ipDelModem = "", righe = [], rami = [] } = {}) {
  const uno = {
    "[data-ic-modem]": { value: "switch.presa_modem" },
    "[data-ic-nome-modem]": { value: "" },
    "[data-ic-ip-modem]": { value: ipDelModem },
    "[data-ic-attiva]": { checked: true },
    "[data-ic-attesa]": { value: "3" },
    "[data-ic-spento]": { value: "30" },
    "[data-ic-prova]": { value: "5" },
    "[data-ic-tentativi]": { value: "3" },
  };
  const campi = righe.map(([value, ip]) => ({
    value,
    closest: () => ({
      querySelector: (q) => ({ value: q === "[data-ic-ip]" ? ip : "" }),
    }),
  }));
  const righeDeiRami = rami.map((ramo) => ({
    getAttribute: () => ramo.id,
    querySelector: (q) => ({ value: ramo[q.replace("[data-ic-ramo-", "").replace("]", "")] || "" }),
  }));
  return {
    querySelector: (q) => uno[q] || null,
    querySelectorAll: (q) =>
      q === "[data-ic-dispositivo]" ? campi : q === "[data-ic-ramo]" ? righeDeiRami : [],
  };
}

test("si salvano gli indirizzi e le diramazioni scritti nella scheda", () => {
  const { impostazioni, errore } = impostazioniDellaScheda(
    blocco({
      ipDelModem: " 192.0.2.1 ",
      righe: [
        ["switch.presa_switch_studio", "192.0.2.2"],
        ["button.router_riavvia", ""],
      ],
      rami: [
        ...RAMI,
        /* una riga aggiunta e lasciata vuota non si salva */
        { id: "ramo_9", nome: "", sotto: "", ip: "", entita: "" },
      ],
    }),
  );
  assert.equal(errore, undefined);
  assert.deepEqual(impostazioni.indirizzi, {
    "switch.presa_modem": "192.0.2.1",
    "switch.presa_switch_studio": "192.0.2.2",
  });
  assert.deepEqual(
    impostazioni.rami.map((ramo) => [ramo.id, ramo.sotto, ramo.ip, ramo.entita]),
    [
      ["ramo_1", "switch.presa_switch_studio", "192.0.2.21", "binary_sensor.ap_soggiorno"],
      ["ramo_2", "", "192.0.2.3", ""],
      ["ramo_3", "ramo_2", "", "device_tracker.ap_mansarda"],
    ],
  );
});

test("un indirizzo scritto male non sparisce in silenzio: si dice", () => {
  const delDispositivo = impostazioniDellaScheda(
    blocco({ righe: [["switch.presa_switch_studio", "192.0.2.2 circa"]] }),
  );
  assert.match(delDispositivo.errore, /192\.0\.2\.2 circa/);
  assert.equal(delDispositivo.impostazioni, undefined);
  const delRamo = impostazioniDellaScheda(
    blocco({ rami: [{ id: "ramo_1", nome: "AP", ip: "a casa mia" }] }),
  );
  assert.match(delRamo.errore, /a casa mia/);
});
