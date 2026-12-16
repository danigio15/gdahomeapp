/* «Quando c'è una disconnessione internet devi riavviare tutta una serie di
 * dispositivi e mettere un ciclo che se il modem principale non si è
 * riavviato oppure non si è riacceso lo devi riaccendere.»
 *
 * Nel Config del Mini PC, sotto il monitoraggio del server, c'e' la scheda
 * «Se cade internet»: si sceglie la presa del modem e gli altri dispositivi,
 * si accende, si salva. La pagina Mini PC poi dice cosa sta facendo la casa.
 * Si prova sulla scheda vera, col salvataggio vero; a fare e' il ponte,
 * provato a parte (`ponte/test/internet-caduto.test.js`).
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [],
    appliances: [],
    loads: [],
    lights: [],
    climate: [],
    ev: [],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {
      "dm.server_cpu": "sensor.cpu",
      "dm.server_raggiungibilita_google": "binary_sensor.internet",
    },
  },
  visibility: { server: true },
};

const adesso = () => new Date().toISOString();
const stato = (entity_id, state, attributes = {}) => ({
  entity_id,
  state,
  last_changed: adesso(),
  attributes,
});

const STATI = {
  "sensor.cpu": stato("sensor.cpu", "12", { friendly_name: "CPU", unit_of_measurement: "%" }),
  "binary_sensor.internet": stato("binary_sensor.internet", "on", {
    friendly_name: "Internet",
    device_class: "connectivity",
  }),
  "switch.presa_modem": stato("switch.presa_modem", "on", { friendly_name: "Presa modem" }),
  "switch.presa_ripetitore": stato("switch.presa_ripetitore", "on", {
    friendly_name: "Presa ripetitore",
  }),
  "switch.presa_switch_studio": stato("switch.presa_switch_studio", "off", {
    friendly_name: "Presa switch studio",
  }),
  "switch.presa_nas": stato("switch.presa_nas", "unavailable", { friendly_name: "Presa NAS" }),
  "button.router_riavvia": stato("button.router_riavvia", "unknown", {
    friendly_name: "Router · Riavvia",
  }),
};

async function avvia(page, testInfo) {
  /* Le foto si fanno in un giorno qualunque: niente addobbi di stagione. */
  if (process.env.DM_FOTO) await page.clock.setFixedTime(new Date("2026-10-15T10:30:00"));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60_000,
  });
  await page.evaluate((stati) => {
    window.__HASS__ = { states: { ...(window.__HASS__?.states || {}), ...stati } };
    const raw = window.eval("typeof _RAW_STATES !== 'undefined' ? _RAW_STATES : null");
    if (raw) Object.assign(raw, stati);
    window.applyStates?.();
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  }, STATI);
}

/* Per la foto: la barra che galleggia in basso copre il riquadro. */
const senzaLaBarra = (page) =>
  page.evaluate(() => {
    let nodo = document.querySelector('.tab[data-tab="server"]');
    while (nodo && getComputedStyle(nodo).position !== "fixed") nodo = nodo.parentElement;
    /* Solo la barra: non un contenitore grande quanto la pagina. */
    if (nodo && nodo.getBoundingClientRect().height < 200) nodo.style.visibility = "hidden";
  });

const foto = (testInfo, nome) =>
  process.env.DM_FOTO ? `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` : null;

test("la scheda «Se cade internet»: spenta di serie, si sceglie il modem, si salva", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await avvia(page, testInfo);
  await page.evaluate(() => window.apriConfigEntita?.());
  await page.waitForTimeout(600);
  /* «Se cade internet» ha la sua voce nel menu, sotto il Mini PC. */
  await page.evaluate(() =>
    document
      .querySelector('#editor-modal .ed-tab[data-tab="sez6"][data-dm-vista="internet"]')
      ?.click(),
  );

  const scheda = page.locator("#dm-internet-caduto");
  await expect(scheda).toHaveCount(1, { timeout: 20_000 });
  await expect(scheda.locator("[data-ic-attiva]")).not.toBeChecked();
  /* Il sensore e' la casella Internet del Mini PC, gia' scelta. */
  await expect(scheda.locator(".dm-ic-sensore code")).toHaveText("binary_sensor.internet");

  /* Accenderla senza la presa del modem non si puo'. */
  await scheda.locator("[data-ic-attiva]").click();
  await expect(scheda.locator("[data-ic-attiva]")).not.toBeChecked();
  await expect(scheda.locator("[data-ic-error]")).toContainText(/presa del modem|modem plug/);

  /* Il modem e' un campo d'entita' della plancia: il selettore lo copre, e
   * il valore lo scrive lui nel campo. */
  await scheda.locator("[data-ic-modem]").evaluate((campo) => {
    campo.value = "switch.presa_modem";
    campo.dispatchEvent(new Event("input", { bubbles: true }));
    campo.dispatchEvent(new Event("change", { bubbles: true }));
  });
  /* «Dispositivi da riavviare non è come l'inserimento entità delle altre.»
   * Niente casella di testo con le virgole: «Aggiungi dispositivo» apre il
   * selettore della plancia, e ogni scelta diventa una riga come quella del
   * modem, con «Modifica» ed «Elimina». */
  await expect(scheda.locator("textarea")).toHaveCount(0);
  const righe = scheda.locator("[data-ic-altro]");
  await expect(righe).toHaveCount(0);
  const aggiungi = async (entita) => {
    await scheda.locator("[data-ic-piu]").click();
    const selettore = page.locator("#cd-entpick");
    await expect(selettore).toBeVisible();
    await selettore.locator("#cd-ep-search").fill(entita);
    await selettore.getByText(entita).first().click();
    await expect(selettore).toHaveCount(0);
  };
  await aggiungi("switch.presa_ripetitore");
  await expect(righe).toHaveCount(1);
  await aggiungi("button.router_riavvia");
  await expect(righe).toHaveCount(2);
  /* Ogni riga è la riga d'entità delle altre schede: la pastiglia che dice
   * cosa c'è, e i due comandi scritti. */
  const prima = righe.first();
  await expect(prima.locator(".dm-slot-chip")).toContainText("switch.presa_ripetitore");
  await expect(prima.locator(".dm-chip-manual")).toBeVisible();
  await expect(prima.locator(".dm-chip-clear")).toBeVisible();
  /* Lo stesso dispositivo scelto due volte resta una riga sola. */
  await aggiungi("switch.presa_ripetitore");
  await expect(righe).toHaveCount(2);
  /* «Devi mettere i nomi non entità»: accanto a ogni entità c'è il nome che
   * la pagina Mini PC mostra, e lo scrive chi abita la casa. */
  await scheda.locator("[data-ic-nome-modem]").fill("Modem fibra");
  await prima.locator("[data-ic-nome]").fill("Ripetitore di sopra");
  /* e il tipo, che decide il disegno nella stella: di serie si legge dal nome */
  await expect(prima.locator("[data-ic-tipo]")).toHaveValue("");
  await righe.nth(1).locator("[data-ic-tipo]").selectOption("ap");
  /* «E mettere che IP agli switch»: accanto al nome c'è l'indirizzo, scritto
   * a mano — la presa non sa che indirizzo ha quello che alimenta. */
  await scheda.locator("[data-ic-ip-modem]").fill("192.0.2.1");
  await prima.locator("[data-ic-ip]").fill("192.0.2.5");
  /* «Possiamo aggiungere anche eventuali diramazioni della rete, cioè se su
   * uno switch c'è un AP, con l'IP dell'AP e se è connesso o meno.» */
  const rami = scheda.locator("[data-ic-ramo]");
  await expect(rami).toHaveCount(0);
  await scheda.locator("[data-ic-ramo-piu]").click();
  await expect(rami).toHaveCount(1);
  const ramo = rami.first();
  await ramo.locator("[data-ic-ramo-nome]").fill("AP del soggiorno");
  /* «Collegato a»: il modem e i dispositivi scritti adesso nella scheda,
   * anche quelli non ancora salvati, coi loro nomi */
  const collegato = ramo.locator("[data-ic-ramo-sotto]");
  await expect(collegato).toHaveValue("");
  await expect(collegato.locator("option")).toHaveCount(3);
  await expect(collegato.locator('option[value=""]')).toContainText("Modem fibra");
  await expect(collegato.locator('option[value="switch.presa_ripetitore"]')).toContainText(
    "Ripetitore di sopra",
  );
  await collegato.selectOption("switch.presa_ripetitore");
  await ramo.locator("[data-ic-ramo-ip]").fill("192.0.2.21");
  /* chi dice se è connesso è un campo d'entità come gli altri */
  await ramo.locator("[data-ic-ramo-entita]").evaluate((campo) => {
    campo.value = "binary_sensor.internet";
    campo.dispatchEvent(new Event("input", { bubbles: true }));
    campo.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(ramo.locator(".dm-slot-chip")).toContainText("binary_sensor.internet");
  await expect(collegato).toHaveValue("switch.presa_ripetitore");
  /* una seconda, dietro alla prima; e una terza che si toglie subito */
  await scheda.locator("[data-ic-ramo-piu]").click();
  await expect(rami).toHaveCount(2);
  await rami.nth(1).locator("[data-ic-ramo-nome]").fill("Ripetitore del giardino");
  await rami.nth(1).locator("[data-ic-ramo-nome]").blur();
  await expect(rami.nth(1).locator("[data-ic-ramo-sotto] option")).toHaveCount(4);
  await rami.nth(1).locator("[data-ic-ramo-sotto]").selectOption("ramo_1");
  await scheda.locator("[data-ic-ramo-piu]").click();
  await expect(rami).toHaveCount(3);
  await rami.nth(2).locator("[data-ic-ramo-via]").click();
  await expect(rami).toHaveCount(2);
  await scheda.locator("[data-ic-attesa]").selectOption("2");
  await scheda.locator("[data-ic-tentativi]").selectOption("3");
  /* Una luce non e' una presa da riavviare: scritta a mano, il salvataggio
   * la rifiuta. */
  await scheda.locator("[data-ic-piu]").click();
  await page.locator("#cd-entpick").evaluate((nodo) => nodo.remove());
  await expect(righe).toHaveCount(3);
  await righe
    .nth(2)
    .locator("[data-ic-dispositivo]")
    .evaluate((campo) => {
      campo.value = "light.salone";
      campo.dispatchEvent(new Event("input", { bubbles: true }));
      campo.dispatchEvent(new Event("change", { bubbles: true }));
    });
  /* Si salva dal tasto in fondo alla scheda, come fa chi usa la plancia. */
  const salvaSezione = page.locator("#ed-body [data-dm-save-all]");
  await salvaSezione.click();
  await expect(scheda.locator("[data-ic-error]")).toContainText("light.salone");
  /* «Elimina» toglie la riga, non lascia un campo vuoto. */
  await righe.nth(2).locator(".dm-chip-clear").click();
  await expect(righe).toHaveCount(2);
  /* e l'errore, che parlava della riga tolta, non resta scritto */
  await expect(scheda.locator("[data-ic-error]")).toHaveText("");
  /* Un indirizzo scritto male non sparisce in silenzio. */
  await rami.nth(1).locator("[data-ic-ramo-ip]").fill("in giardino");
  await salvaSezione.click();
  await expect(scheda.locator("[data-ic-error]")).toContainText("in giardino");
  await rami.nth(1).locator("[data-ic-ramo-ip]").fill("");
  await scheda.locator("[data-ic-attiva]").check();
  await salvaSezione.click();
  await expect(scheda.locator("[data-ic-error]")).toHaveText("");

  const salvato = await page.evaluate(() =>
    JSON.parse(window.localStorage.getItem("cd_internet_caduto") || "{}"),
  );
  expect(salvato).toMatchObject({
    attiva: true,
    modem: "switch.presa_modem",
    dispositivi: ["switch.presa_ripetitore", "button.router_riavvia"],
    /* il pulsante non ha un nome scritto: resta quello di Home Assistant */
    nomi: { "switch.presa_modem": "Modem fibra", "switch.presa_ripetitore": "Ripetitore di sopra" },
    tipi: { "button.router_riavvia": "ap" },
    indirizzi: { "switch.presa_modem": "192.0.2.1", "switch.presa_ripetitore": "192.0.2.5" },
    rami: [
      {
        id: "ramo_1",
        nome: "AP del soggiorno",
        sotto: "switch.presa_ripetitore",
        ip: "192.0.2.21",
        entita: "binary_sensor.internet",
      },
      { id: "ramo_2", nome: "Ripetitore del giardino", sotto: "ramo_1", ip: "", entita: "" },
    ],
    attesa: 2,
    spento: 30,
    prova: 5,
    tentativi: 3,
  });

  /* Salvato, le due righe restano: sono quelle scritte nella casa. */
  await expect(righe).toHaveCount(2);
  await expect(righe.locator("[data-ic-dispositivo]").nth(1)).toHaveValue("button.router_riavvia");
  await expect(scheda.locator("[data-ic-nome-modem]")).toHaveValue("Modem fibra");
  await expect(righe.locator("[data-ic-nome]").first()).toHaveValue("Ripetitore di sopra");
  await expect(righe.locator("[data-ic-nome]").nth(1)).toHaveValue("");
  await expect(righe.locator("[data-ic-tipo]").nth(1)).toHaveValue("ap");
  /* e cosi' gli indirizzi e le diramazioni, vestite come le altre righe */
  await expect(scheda.locator("[data-ic-ip-modem]")).toHaveValue("192.0.2.1");
  await expect(righe.locator("[data-ic-ip]").first()).toHaveValue("192.0.2.5");
  await expect(rami).toHaveCount(2);
  await expect(rami.first().locator("[data-ic-ramo-nome]")).toHaveValue("AP del soggiorno");
  await expect(rami.first().locator("[data-ic-ramo-sotto]")).toHaveValue("switch.presa_ripetitore");
  await expect(rami.first().locator("[data-ic-ramo-ip]")).toHaveValue("192.0.2.21");
  await expect(rami.first().locator(".dm-slot-chip")).toContainText("binary_sensor.internet");
  await expect(rami.nth(1).locator("[data-ic-ramo-sotto]")).toHaveValue("ramo_1");

  const dove = foto(testInfo, "se-cade-internet-config");
  if (dove) {
    await expect(page.locator("#ed-toast")).not.toHaveClass(/show/, { timeout: 8_000 });
    await scheda.locator("[data-ic-altri]").first().scrollIntoViewIfNeeded();
    await page.screenshot({ path: dove, animations: "disabled" });
    await scheda.locator("[data-ic-rami]").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: foto(testInfo, "se-cade-internet-config-diramazioni"),
      animations: "disabled",
    });
  }
});

test("la pagina Mini PC dice cosa sta facendo la casa", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await avvia(page, testInfo);
  await page.evaluate(() => {
    window.localStorage.setItem(
      "cd_internet_caduto",
      JSON.stringify({
        attiva: true,
        modem: "switch.presa_modem",
        dispositivi: [
          "switch.presa_ripetitore",
          "switch.presa_switch_studio",
          "switch.presa_nas",
          "button.router_riavvia",
        ],
        /* I nomi li ha scritti la casa; la presa del NAS non ne ha uno. */
        nomi: {
          "switch.presa_modem": "Modem fibra",
          "switch.presa_ripetitore": "Ripetitore di sopra",
          "switch.presa_switch_studio": "Switch dello studio",
          "button.router_riavvia": "Router",
        },
        attesa: 3,
        tentativi: 3,
      }),
    );
    const ieri = new Date(Date.now() - 24 * 3600_000);
    ieri.setHours(3, 14, 0, 0);
    window.__DASHBOARDMODERN_INTERNET_CADUTO__.ponte = {
      attiva: true,
      sensore: "binary_sensor.internet",
      internet: true,
      modem: "on",
      fase: "calma",
      giri: 0,
      riaccensioni: 0,
      esito: {
        alle: ieri.getTime(),
        tornato: true,
        caduto: ieri.getTime() - 7 * 60_000,
        giri: 1,
        riaccensioni: 2,
      },
    };
    /* La casa che risponde gia': senza ponte nella prova non si chiede. */
    window.__DASHBOARDMODERN_INTERNET_CADUTO__.chiestoIl = Date.now() + 3600_000;
  });
  await page.evaluate(() => document.querySelector('.tab[data-tab="server"]')?.click());
  const riquadro = page.locator("#page-server [data-dm-internet-caduto]");
  await expect(riquadro).toHaveCount(1, { timeout: 20_000 });
  await expect(riquadro.locator(".dm-ic-testa strong")).toHaveText(/Internet c'è|Internet is up/);
  await expect(riquadro.locator(".dm-ic-pill")).toHaveText(/Online/i);
  await expect(riquadro).toHaveAttribute("data-ic-rete", "su");
  /* il modem è il centro della stella */
  await expect(riquadro.locator(".dm-ic-nodo-modem")).toHaveCount(1);
  await expect(riquadro).toContainText(/tornato dopo 7 min|back after 7 min/);
  /* «Mostrami nella sezione lo stato di tutti i dispositivi inseriti»: una
   * riga per ognuno, col suo stato scritto. */
  const riga = (entita) => riquadro.locator(`.dm-ic-nodo[data-ic-entita="${entita}"]`);
  /* cinque dispositivi e internet, in cima alla stella */
  await expect(riquadro.locator(".dm-ic-nodo")).toHaveCount(6);
  await expect(riquadro.locator(".dm-ic-nodo-internet")).toHaveAttribute("data-ic-stato", "su");
  for (const [entita, come, nome, detto] of [
    ["switch.presa_modem", "su", "Modem fibra", /Acceso|On/],
    ["switch.presa_ripetitore", "su", "Ripetitore di sopra", /Acceso|On/],
    ["switch.presa_switch_studio", "giu", "Switch dello studio", /Spento|Off/],
    /* senza un nome scritto resta quello che l'entità ha in Home Assistant */
    ["switch.presa_nas", "assente", "Presa NAS", /Non risponde|Not responding/],
    ["button.router_riavvia", "muto", "Router", /Si preme|Gets pressed/],
  ]) {
    await expect(riga(entita)).toHaveAttribute("data-ic-stato", come);
    await expect(riga(entita).locator(".dm-ic-nome")).toHaveText(nome);
    await expect(riga(entita).locator("i")).toHaveText(detto);
  }
  /* «Con immagini e tipologia del dispositivo»: il tipo si legge nel nome, e
   * ognuno ha il disegno del suo tipo. */
  for (const [entita, tipo, disegno] of [
    ["switch.presa_modem", "modem", "modem"],
    ["switch.presa_ripetitore", "ripetitore", "repeater"],
    ["switch.presa_switch_studio", "switch", "network-switch"],
    ["switch.presa_nas", "nas", "nas"],
    ["button.router_riavvia", "router", "router"],
  ]) {
    await expect(riga(entita)).toHaveAttribute("data-ic-tipo", tipo);
    await expect(riga(entita).locator("[data-dm-art]")).toHaveAttribute("data-dm-art", disegno);
  }
  /* È una stella: il modem al centro, gli altri tutto intorno, e nessuno
   * esce dal riquadro né finisce sopra un altro. */
  const scatole = await riquadro.locator(".dm-ic-nodo").evaluateAll((nodi) =>
    nodi.map((nodo) => {
      const r = nodo.getBoundingClientRect();
      const c = nodo.querySelector(".dm-ic-cerchio").getBoundingClientRect();
      return {
        modem: nodo.classList.contains("dm-ic-nodo-modem"),
        s: r.left,
        d: r.right,
        a: r.top,
        b: r.bottom,
        cx: c.left + c.width / 2,
        cy: c.top + c.height / 2,
      };
    }),
  );
  const dentro = await riquadro.evaluate((nodo) => {
    const r = nodo.getBoundingClientRect();
    return { s: r.left, d: r.right, a: r.top, b: r.bottom };
  });
  const centro = scatole.find((n) => n.modem);
  for (const n of scatole) {
    expect(n.s).toBeGreaterThanOrEqual(dentro.s - 1);
    expect(n.d).toBeLessThanOrEqual(dentro.d + 1);
    expect(n.a).toBeGreaterThanOrEqual(dentro.a - 1);
    expect(n.b).toBeLessThanOrEqual(dentro.b + 1);
    if (!n.modem) expect(Math.hypot(n.cx - centro.cx, n.cy - centro.cy)).toBeGreaterThan(90);
  }
  for (let i = 0; i < scatole.length; i += 1)
    for (let j = i + 1; j < scatole.length; j += 1) {
      const a = scatole[i];
      const b = scatole[j];
      const sopra = a.s < b.d - 1 && b.s < a.d - 1 && a.a < b.b - 1 && b.a < a.b - 1;
      expect(sopra, `i nodi ${i} e ${j} si coprono`).toBe(false);
    }
  /* E lo stato segue la casa: la presa che si spegne diventa «Spento». */
  await page.evaluate(() => {
    const raw = window.eval("typeof _RAW_STATES !== 'undefined' ? _RAW_STATES : null");
    const nuovo = { ...raw["switch.presa_ripetitore"], state: "off" };
    raw["switch.presa_ripetitore"] = nuovo;
    window.__HASS__.states["switch.presa_ripetitore"] = nuovo;
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
  });
  await expect(riga("switch.presa_ripetitore")).toHaveAttribute("data-ic-stato", "giu");
  await page.evaluate(() => {
    const raw = window.eval("typeof _RAW_STATES !== 'undefined' ? _RAW_STATES : null");
    const nuovo = { ...raw["switch.presa_ripetitore"], state: "on" };
    raw["switch.presa_ripetitore"] = nuovo;
    window.__HASS__.states["switch.presa_ripetitore"] = nuovo;
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
  });
  await expect(riga("switch.presa_ripetitore")).toHaveAttribute("data-ic-stato", "su");

  const dove = foto(testInfo, "se-cade-internet-pagina");
  if (dove) {
    await senzaLaBarra(page);
    await riquadro.scrollIntoViewIfNeeded();
    /* Il passaggio di pagina finisce prima della foto. */
    await page.waitForTimeout(1500);
    await riquadro.screenshot({ path: dove, animations: "disabled" });
    /* E mentre lavora: il modem riacceso che aspetta internet. */
    await page.evaluate(() => {
      const s = window.__DASHBOARDMODERN_INTERNET_CADUTO__;
      s.ponte = { ...s.ponte, internet: false, fase: "riacceso", giri: 2, modem: "on" };
      document.querySelector('.tab[data-tab="server"]')?.click();
      window.dispatchEvent(new CustomEvent("dashboardmodern:runtime-ready", { detail: {} }));
    });
    await expect(riquadro).toContainText(/riavvio 2 di 3|restart 2 of 3/i);
    await expect(riquadro).toHaveAttribute("data-ic-rete", "lavoro");
    await riquadro.screenshot({
      path: foto(testInfo, "se-cade-internet-al-lavoro"),
      animations: "disabled",
    });
  }
});

/* «Possiamo aggiungere anche eventuali diramazioni della rete, cioè se su uno
 * switch c'è un AP, con l'IP dell'AP e se è connesso o meno.» «E mettere che
 * IP agli switch.» Dietro allo switch dello studio ci sono due access point,
 * uno connesso e uno no; al modem e' collegato un altro switch, senza presa
 * comandata, e dietro a lui un terzo access point.
 *
 * «Riesci a fornire la connessione del dispositivo da IP? Non ho entità che
 * mi dicono la connessione. Ho entità che dicono acceso, non connesso:
 * quelle che danno acceso sono quelle che comandi tu per riavviare; connesso
 * lo devi vedere da IP.» I due access point dello studio non hanno nessuna
 * entita': se rispondono lo dice la casa, che ha guardato il loro indirizzo. */
const CASA_CON_DIRAMAZIONI = {
  attiva: true,
  modem: "switch.presa_modem",
  dispositivi: [
    "switch.presa_ripetitore",
    "switch.presa_switch_studio",
    "switch.presa_nas",
    "button.router_riavvia",
  ],
  nomi: {
    "switch.presa_modem": "Modem fibra",
    "switch.presa_ripetitore": "Ripetitore di sopra",
    "switch.presa_switch_studio": "Switch dello studio",
    "button.router_riavvia": "Router",
  },
  indirizzi: {
    "switch.presa_modem": "192.0.2.1",
    "switch.presa_switch_studio": "192.0.2.2",
    "button.router_riavvia": "192.0.2.254",
  },
  rami: [
    {
      id: "ramo_1",
      nome: "AP del soggiorno",
      sotto: "switch.presa_switch_studio",
      ip: "192.0.2.21",
    },
    {
      id: "ramo_2",
      nome: "AP della camera",
      sotto: "switch.presa_switch_studio",
      ip: "192.0.2.22",
    },
    /* un indirizzo che la casa non ha ancora guardato */
    { id: "ramo_3", nome: "Switch della mansarda", sotto: "", ip: "192.0.2.3" },
    /* senza un indirizzo scritto: lo porta con se' l'entita', e chi dice se
     * e' connesso, finche' la casa non lo guarda, e' lei */
    {
      id: "ramo_4",
      nome: "AP della mansarda",
      sotto: "ramo_3",
      entita: "device_tracker.ap_mansarda",
    },
  ],
};

const STATI_DELLE_DIRAMAZIONI = {
  "switch.presa_switch_studio": stato("switch.presa_switch_studio", "on", {
    friendly_name: "Presa switch studio",
  }),
  "device_tracker.ap_mansarda": stato("device_tracker.ap_mansarda", "home", {
    friendly_name: "AP mansarda",
    ip: "192.0.2.31",
  }),
};

/* Nessun nodo esce dal riquadro ne' finisce sopra un altro. */
async function nessunoSiCopre(riquadro) {
  const scatole = await riquadro.locator(".dm-ic-nodo").evaluateAll((nodi) =>
    nodi.map((nodo) => {
      const r = nodo.getBoundingClientRect();
      return {
        chi: nodo.textContent.trim().slice(0, 40),
        s: r.left,
        d: r.right,
        a: r.top,
        b: r.bottom,
      };
    }),
  );
  const dentro = await riquadro.evaluate((nodo) => {
    const r = nodo.getBoundingClientRect();
    return { s: r.left, d: r.right, a: r.top, b: r.bottom };
  });
  for (const n of scatole) {
    expect(n.s, `${n.chi} esce a sinistra`).toBeGreaterThanOrEqual(dentro.s - 1);
    expect(n.d, `${n.chi} esce a destra`).toBeLessThanOrEqual(dentro.d + 1);
    expect(n.a, `${n.chi} esce in alto`).toBeGreaterThanOrEqual(dentro.a - 1);
    expect(n.b, `${n.chi} esce in basso`).toBeLessThanOrEqual(dentro.b + 1);
  }
  for (let i = 0; i < scatole.length; i += 1)
    for (let j = i + 1; j < scatole.length; j += 1) {
      const a = scatole[i];
      const b = scatole[j];
      const sopra = a.s < b.d - 1 && b.s < a.d - 1 && a.a < b.b - 1 && b.a < a.b - 1;
      expect(sopra, `«${a.chi}» e «${b.chi}» si coprono`).toBe(false);
    }
  return scatole;
}

test("le diramazioni: l'AP dietro lo switch, col suo indirizzo e se è connesso", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await avvia(page, testInfo);
  await page.evaluate(
    ([casa, stati]) => {
      window.localStorage.setItem("cd_internet_caduto", JSON.stringify(casa));
      const raw = window.eval("typeof _RAW_STATES !== 'undefined' ? _RAW_STATES : null");
      Object.assign(raw, stati);
      Object.assign(window.__HASS__.states, stati);
      window.__DASHBOARDMODERN_INTERNET_CADUTO__.ponte = {
        attiva: true,
        sensore: "binary_sensor.internet",
        internet: true,
        modem: "on",
        fase: "calma",
        giri: 0,
        riaccensioni: 0,
        esito: null,
        /* Chi risponde, secondo la casa: il modem, lo switch dello studio e
         * un access point si'; il router e l'altro access point no. */
        raggiungibili: {
          "192.0.2.1": true,
          "192.0.2.2": true,
          "192.0.2.254": false,
          "192.0.2.21": true,
          "192.0.2.22": false,
        },
      };
      window.__DASHBOARDMODERN_INTERNET_CADUTO__.chiestoIl = Date.now() + 3600_000;
    },
    [CASA_CON_DIRAMAZIONI, STATI_DELLE_DIRAMAZIONI],
  );
  await page.evaluate(() => document.querySelector('.tab[data-tab="server"]')?.click());
  const riquadro = page.locator("#page-server [data-dm-internet-caduto]");
  await expect(riquadro).toHaveCount(1, { timeout: 20_000 });
  /* internet, il modem, quattro dispositivi e quattro diramazioni */
  await expect(riquadro.locator(".dm-ic-nodo")).toHaveCount(10);
  const ramo = (id) => riquadro.locator(`.dm-ic-nodo[data-ic-ramo="${id}"]`);
  for (const [id, come, nome, ip, detto, tipo] of [
    ["ramo_1", "su", "AP del soggiorno", "192.0.2.21", /Connesso|Connected/, "ap"],
    ["ramo_2", "giu", "AP della camera", "192.0.2.22", /Non connesso|Not connected/, "ap"],
    /* la casa non l'ha ancora guardato e un'entita' non c'e': non si dice
     * se e' connesso, perche' non lo si sa */
    ["ramo_3", "muto", "Switch della mansarda", "192.0.2.3", null, "switch"],
    /* l'indirizzo non scritto e' quello che l'entita' porta con se' */
    ["ramo_4", "su", "AP della mansarda", "192.0.2.31", /Connesso|Connected/, "ap"],
  ]) {
    await expect(ramo(id)).toHaveAttribute("data-ic-stato", come);
    await expect(ramo(id)).toHaveAttribute("data-ic-tipo", tipo);
    await expect(ramo(id).locator(".dm-ic-nome")).toHaveText(nome);
    await expect(ramo(id).locator(".dm-ic-ip")).toHaveText(ip);
    if (detto) await expect(ramo(id).locator("i")).toHaveText(detto);
    else await expect(ramo(id).locator("i")).toHaveCount(0);
  }
  /* «E mettere che IP agli switch»: anche i dispositivi da riavviare e il
   * modem mostrano l'indirizzo scritto; chi non ne ha non mostra niente. */
  const riga = (entita) => riquadro.locator(`.dm-ic-nodo[data-ic-entita="${entita}"]`);
  await expect(riga("switch.presa_modem").locator(".dm-ic-ip")).toHaveText("192.0.2.1");
  await expect(riga("switch.presa_switch_studio").locator(".dm-ic-ip")).toHaveText("192.0.2.2");
  await expect(riga("switch.presa_nas").locator(".dm-ic-ip")).toHaveCount(0);
  /* «Quelle che danno acceso sono quelle che comandi tu per riavviare;
   * connesso lo devi vedere da IP»: la presa dice «Acceso», l'indirizzo dice
   * «Connesso». Due righe, ognuna col suo colore. */
  const studio = riga("switch.presa_switch_studio");
  await expect(studio.locator("i")).toHaveText(/Acceso|On/);
  await expect(studio.locator(".dm-ic-rete")).toHaveText(/Connesso|Connected/);
  await expect(studio.locator(".dm-ic-rete")).toHaveAttribute("data-ic-detto", "su");
  await expect(studio).toHaveAttribute("data-ic-stato", "su");
  await expect(riga("switch.presa_modem").locator(".dm-ic-rete")).toHaveText(/Connesso|Connected/);
  /* il router si riavvia con un pulsante, che non ha uno stato: ma il suo
   * indirizzo non risponde, e il cerchio diventa rosso */
  const router = riga("button.router_riavvia");
  await expect(router.locator("i")).toHaveText(/Si preme|Gets pressed/);
  await expect(router.locator(".dm-ic-rete")).toHaveText(/Non connesso|Not connected/);
  await expect(router.locator(".dm-ic-rete")).toHaveAttribute("data-ic-detto", "giu");
  await expect(router).toHaveAttribute("data-ic-stato", "giu");
  /* chi non ha un indirizzo ha solo la riga della presa */
  await expect(riga("switch.presa_ripetitore").locator(".dm-ic-rete")).toHaveCount(0);
  /* Chi e' collegato al modem sta sulla stella, con un raggio suo; chi sta
   * dietro a un dispositivo sta in colonna oltre lui, legato da una staffa:
   * due staffe, una per lo switch dello studio e una per quello della mansarda. */
  await expect(riquadro.locator(".dm-ic-raggio")).toHaveCount(6);
  await expect(riquadro.locator(".dm-ic-tronco")).toHaveCount(2);
  /* una stanga per ogni capo e una per ogni diramazione appesa */
  await expect(riquadro.locator(".dm-ic-stanga")).toHaveCount(5);
  /* «Se su switch manca il ma ap collegato a lui e connessi metti la linea
   * verde con animazione non lasciare grigia»: dove dietro allo switch c'e'
   * almeno una diramazione connessa, anche il tronco e la stanga dello
   * switch sono verdi coi puntini — tutte e due le staffe, qui. Le stanghe
   * verdi sono quelle dei due access point connessi e quelle dei due capi. */
  await expect(riquadro.locator('.dm-ic-stanga[data-ic-stato="su"]')).toHaveCount(4);
  await expect(riquadro.locator('.dm-ic-stanga[data-ic-stato="giu"]')).toHaveCount(1);
  await expect(riquadro.locator('.dm-ic-tronco[data-ic-stato="su"]')).toHaveCount(2);
  /* Lo switch della mansarda non dice se e' connesso, ma l'access point dietro
   * di lui si': anche il raggio dal modem a lui e' verde (con internet, lo
   * switch dello studio e il ripetitore), il suo cerchio resta neutro. */
  await expect(riquadro.locator('.dm-ic-raggio[data-ic-stato="su"]')).toHaveCount(4);
  await expect(ramo("ramo_3")).toHaveAttribute("data-ic-stato", "muto");
  const verde = await riquadro
    .locator('.dm-ic-tronco[data-ic-stato="su"]')
    .first()
    .evaluate((n) => ({
      fondo: getComputedStyle(n).backgroundColor,
      corre: getComputedStyle(n, "::after").animationName,
    }));
  /* Verde: quello della plancia, o quello piu' acceso dello schermo scuro. */
  expect(verde.fondo).toMatch(
    /22, 163, 74|srgb 0\.08\d* 0\.63\d* 0\.29|34, 197, 94|srgb 0\.13\d* 0\.77\d* 0\.36/,
  );
  expect(verde.corre).toBe("dm-ic-sale");
  await nessunoSiCopre(riquadro);
  /* Ogni stanga arriva al suo tronco: un capo sul tronco, l'altro verso il nodo. */
  const staffe = await riquadro.locator(".dm-ic-staffe").evaluate((nodo) => {
    const scatola = (n) => {
      const r = n.getBoundingClientRect();
      return { s: r.left, d: r.right, a: r.top, b: r.bottom };
    };
    return {
      tronchi: [...nodo.querySelectorAll(".dm-ic-tronco")].map(scatola),
      stanghe: [...nodo.querySelectorAll(".dm-ic-stanga")].map(scatola),
    };
  });
  for (const stanga of staffe.stanghe) {
    const y = (stanga.a + stanga.b) / 2;
    const attaccata = staffe.tronchi.some(
      (tronco) =>
        y >= tronco.a - 2 &&
        y <= tronco.b + 2 &&
        (Math.abs(stanga.s - tronco.s) < 3 || Math.abs(stanga.d - tronco.d) < 3),
    );
    expect(attaccata, "una stanga non tocca il suo tronco").toBe(true);
    expect(stanga.d - stanga.s).toBeGreaterThan(8);
  }
  /* L'access point che smette di rispondere diventa «Non connesso»: lo dice
   * la casa alla domanda dopo. */
  const laCasaDice = (indirizzo, risponde) =>
    page.evaluate(
      ([indirizzo, risponde]) => {
        const s = window.__DASHBOARDMODERN_INTERNET_CADUTO__;
        s.ponte = {
          ...s.ponte,
          raggiungibili: { ...s.ponte.raggiungibili, [indirizzo]: risponde },
        };
        window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
      },
      [indirizzo, risponde],
    );
  await laCasaDice("192.0.2.21", false);
  await expect(ramo("ramo_1")).toHaveAttribute("data-ic-stato", "giu");
  await expect(ramo("ramo_1").locator("i")).toHaveText(/Non connesso|Not connected/);
  /* Dietro allo switch dello studio non risponde piu' nessuno: il suo tronco
   * torna neutro, quello della mansarda resta verde. */
  await expect(riquadro.locator('.dm-ic-tronco[data-ic-stato="su"]')).toHaveCount(1);
  await laCasaDice("192.0.2.21", true);
  await expect(ramo("ramo_1")).toHaveAttribute("data-ic-stato", "su");
  /* Quando la casa guarda anche l'indirizzo che l'entita' porta con se',
   * vale quello che ha visto lei. */
  await laCasaDice("192.0.2.31", false);
  await expect(ramo("ramo_4")).toHaveAttribute("data-ic-stato", "giu");
  /* Dietro allo switch della mansarda non risponde piu' nessuno: il raggio
   * verso di lui torna neutro. */
  await expect(riquadro.locator('.dm-ic-raggio[data-ic-stato="su"]')).toHaveCount(3);
  await laCasaDice("192.0.2.31", true);
  await expect(ramo("ramo_4")).toHaveAttribute("data-ic-stato", "su");

  const dove = foto(testInfo, "se-cade-internet-diramazioni");
  if (dove) {
    await senzaLaBarra(page);
    /* Il riquadro con le diramazioni e' piu' alto dello schermo: per la foto
     * intera lo schermo si allunga. */
    const schermo = page.viewportSize();
    await page.setViewportSize({ width: schermo.width, height: 1900 });
    await riquadro.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    await riquadro.screenshot({ path: dove, animations: "disabled" });
  }
});

/* «Continuo a vedere male i dati dei modem da riavviare»: sul computer la
 * presa del modem e i dispositivi restavano caselle nude con l'id dentro.
 * La scheda si ridisegna da sola — arrivano le impostazioni salvate, cambia
 * il sensore — e a vestirla era solo il giro dei campi d'entita', che passa
 * quando si tocca qualcosa. Qui si ridisegna senza toccare niente. */
test("la scheda che si ridisegna da sola resta vestita, senza toccare niente", async ({
  page,
}, testInfo) => {
  test.setTimeout(150_000);
  await avvia(page, testInfo);
  await page.evaluate(() => {
    window.localStorage.setItem(
      "cd_internet_caduto",
      JSON.stringify({
        attiva: true,
        modem: "switch.presa_modem",
        dispositivi: [
          "switch.presa_ripetitore",
          "switch.presa_switch_studio",
          "switch.presa_nas",
          "button.router_riavvia",
        ],
      }),
    );
  });
  await page.evaluate(() => window.apriConfigEntita?.());
  await page.waitForTimeout(600);
  await page.evaluate(() =>
    document.querySelector('#editor-modal .ed-tab[data-tab="sez6"]')?.click(),
  );
  const scheda = page.locator("#dm-internet-caduto");
  await expect(scheda).toHaveCount(1, { timeout: 20_000 });
  const vestita = async () => {
    await expect(scheda.locator(".dm-slot-chip")).toHaveCount(5);
    await expect(scheda.locator(".dm-chip-manual")).toHaveCount(5);
    await expect(scheda.locator(".dm-chip-clear")).toHaveCount(5);
    /* la casella nuda non si vede: c'e' la riga che dice cosa e' scelto */
    for (const campo of await scheda.locator('input[data-entity-input="true"]').all())
      await expect(campo).toBeHidden();
  };
  await vestita();
  /* La casa che cambia le impostazioni da un altro dispositivo: la scheda si
   * riscrive da capo, e nessuno ha toccato niente. */
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    window.localStorage.setItem(
      "cd_internet_caduto",
      JSON.stringify({
        attiva: true,
        modem: "switch.presa_modem",
        dispositivi: ["switch.presa_ripetitore", "switch.presa_switch_studio", "switch.presa_nas"],
      }),
    );
    const corpo = document.getElementById("ed-body");
    const sasso = document.createElement("i");
    corpo.append(sasso);
    sasso.remove();
  });
  await expect(scheda.locator("[data-ic-altro]")).toHaveCount(3);
  /* subito, nello stesso giro: non «al prossimo tocco» */
  const nude = await scheda.locator('input[data-entity-input="true"]:not(.dm-chip-raw)').count();
  expect(nude).toBe(0);
  await expect(scheda.locator(".dm-slot-chip")).toHaveCount(4);

  const dove = foto(testInfo, "se-cade-internet-campi");
  if (dove) {
    await page.evaluate(() => {
      window.localStorage.setItem(
        "cd_internet_caduto",
        JSON.stringify({
          attiva: true,
          modem: "switch.presa_modem",
          dispositivi: [
            "switch.presa_ripetitore",
            "switch.presa_switch_studio",
            "switch.presa_nas",
            "button.router_riavvia",
          ],
        }),
      );
      const corpo = document.getElementById("ed-body");
      const sasso = document.createElement("i");
      corpo.append(sasso);
      sasso.remove();
    });
    await vestita();
    /* Con l'orologio fermo della foto la schermata d'avvio non se ne va. */
    await page.locator("#cd-boot-overlay").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
    await scheda.locator(".dm-ic-sensore").scrollIntoViewIfNeeded();
    await page.screenshot({ path: dove, animations: "disabled" });
  }
});

/* «Prevedi un tasto per far partire automazione su riavvio modem.» In fondo
 * al riquadro c'e' «Riavvia ora»: chiede conferma con la finestra della
 * plancia, e solo dopo il «Riavvia» manda alla casa il comando. Con un giro
 * in corso il tasto resta spento. */
test("«Riavvia ora» chiede conferma e fa partire il giro", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await avvia(page, testInfo);
  await page.evaluate(() => {
    window.localStorage.setItem(
      "cd_internet_caduto",
      JSON.stringify({
        attiva: true,
        modem: "switch.presa_modem",
        dispositivi: ["switch.presa_ripetitore", "button.router_riavvia"],
        nomi: {
          "switch.presa_modem": "Modem fibra",
          "switch.presa_ripetitore": "Ripetitore di sopra",
          "button.router_riavvia": "Router",
        },
        attesa: 3,
        spento: 30,
        tentativi: 3,
      }),
    );
    const calma = {
      attiva: true,
      sensore: "binary_sensor.internet",
      internet: true,
      modem: "on",
      fase: "calma",
      giri: 0,
      riaccensioni: 0,
      esito: null,
    };
    window.__DASHBOARDMODERN_INTERNET_CADUTO__.ponte = calma;
    window.__DASHBOARDMODERN_INTERNET_CADUTO__.chiestoIl = Date.now() + 3600_000;
    /* La casa finta: al «riavvia» risponde che il giro e' partito. */
    window.__CHIESTE__ = [];
    const vero = window.eval("ws");
    window.__FINTO__ = {
      readyState: 1,
      send(grezzo) {
        const m = JSON.parse(grezzo);
        if (!String(m.type).startsWith("ponte/internet-caduto/")) return vero?.send?.(grezzo);
        window.__CHIESTE__.push(m.type);
        const result =
          m.type === "ponte/internet-caduto/riavvia"
            ? { ...calma, internet: true, fase: "spento", giri: 1, aMano: true }
            : calma;
        setTimeout(() => {
          const attese = window.eval("pendingWsCallbacks");
          const torna = attese[m.id];
          delete attese[m.id];
          torna?.({ id: m.id, type: "result", success: true, result });
        }, 15);
      },
    };
    window.eval("ws = window.__FINTO__");
  });
  await page.evaluate(() => document.querySelector('.tab[data-tab="server"]')?.click());
  const riquadro = page.locator("#page-server [data-dm-internet-caduto]");
  await expect(riquadro).toHaveCount(1, { timeout: 20_000 });
  const tasto = riquadro.locator("[data-ic-riavvia]");
  await expect(tasto).toHaveText(/Riavvia ora|Restart now/);
  await expect(tasto).toBeEnabled();

  const dove = foto(testInfo, "se-cade-internet-riavvia-ora");
  if (dove) {
    /* Col tempo fermo delle foto il velo dell'avvio non se ne va da solo. */
    await page.locator("#cd-boot-overlay").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
    await senzaLaBarra(page);
    await riquadro.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    await riquadro.screenshot({ path: dove, animations: "disabled" });
  }

  const tocca = (chi) => chi.evaluate((nodo) => nodo.click());
  await tocca(tasto);
  /* La finestra della plancia, non quella del browser: si puo' annullare. */
  const finestra = page.locator("#confirm-modal");
  await expect(finestra).toHaveClass(/show/);
  await expect(finestra.locator("#confirm-title")).toHaveText(
    /Riavviare la rete\?|Restart the network\?/,
  );
  await expect(finestra.locator("#confirm-message")).toContainText("Modem fibra");
  await expect(finestra.locator("#confirm-message")).toContainText(/30/);
  const domanda = foto(testInfo, "se-cade-internet-riavvia-conferma");
  if (domanda) await page.screenshot({ path: domanda, animations: "disabled" });
  await tocca(finestra.locator(".confirm-btn-cancel"));
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__CHIESTE__)).not.toContain(
    "ponte/internet-caduto/riavvia",
  );

  await tocca(tasto);
  await expect(finestra).toHaveClass(/show/);
  await tocca(finestra.locator("#confirm-ok-btn"));
  await expect
    .poll(() => page.evaluate(() => window.__CHIESTE__))
    .toContain("ponte/internet-caduto/riavvia");
  /* Partito: la testa dice che la casa riavvia la rete, e il tasto aspetta. */
  await expect(riquadro).toHaveAttribute("data-ic-rete", "lavoro");
  await expect(riquadro.locator("[data-ic-riavvia]")).toBeDisabled();
  await expect(riquadro.locator("[data-ic-riavvia]")).toHaveText(
    /Riavvio in corso|Restart in progress/,
  );
  const partito = foto(testInfo, "se-cade-internet-riavvio-partito");
  if (partito) {
    await page.waitForTimeout(800);
    await riquadro.screenshot({ path: partito, animations: "disabled" });
  }
});
