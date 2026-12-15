/* «Fai integrazioni nostre.»
 *
 * Nel Config, sotto «Centrale antifurto», accanto alla Tecnoalarm c'e' il
 * blocco delle altre marche: un tasto, l'integrazione che l'add-on mette in
 * Home Assistant, il riavvio, e poi la procedura guidata dove si sceglie la
 * marca. Qui il ponte e' finto e risponde come quello vero
 * (`ponte/antifurto/*`), e si guarda cosa vede chi abita: le marche portate,
 * la nota del riavvio, la scelta della marca, il modulo della centrale e la
 * centrale che entra nella Sicurezza.
 *
 * Con `DM_FOTO=<cartella>` fotografa i passi.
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
    entityOverrides: {},
  },
  visibility: { home: true, security: true },
};

const PANNELLO = "alarm_control_panel.elmax_video_box";
const STATI = [
  {
    entity_id: PANNELLO,
    state: "disarmed",
    attributes: { friendly_name: "Elmax Video Box", supported_features: 7 },
  },
  {
    entity_id: "binary_sensor.elmax_video_box_finestra_cucina",
    state: "off",
    attributes: { friendly_name: "Finestra cucina", device_class: "window", zona: 1 },
  },
  {
    entity_id: "binary_sensor.elmax_video_box_ir_soggiorno",
    state: "off",
    attributes: { friendly_name: "IR soggiorno", device_class: "motion", zona: 2 },
  },
];

/* Le parole della procedura, come le da' Home Assistant per l'integrazione. */
const PAROLE = {
  "step.user.title": "Che centrale d'allarme è?",
  "step.user.description": "Scegli la marca della tua centrale.",
  "step.user.data.marca": "Marca",
  "step.elmax.title": "Collega la centrale Elmax",
  "step.elmax.description":
    "Per le centrali Elmax con la scheda video IP, in rete di casa, senza cloud.",
  "step.elmax.data.host": "Indirizzo della centrale",
  "step.elmax.data.port": "Porta",
  "step.elmax.data.ssl": "Collegamento cifrato (HTTPS)",
  "step.elmax.data.codice": "PIN della centrale",
  "step.elmax.data_description.host": "L'indirizzo IP della centrale, per esempio 192.0.2.50.",
  "error.credenziali_sbagliate": "La centrale risponde, ma ha rifiutato le credenziali.",
  "selector.marca.options.elmax": "Elmax (in rete di casa, in prova)",
};

const voce = (scheda) => `#editor-modal .ed-tab[data-tab="${scheda}"]:not([data-dm-vista])`;
const ALTRE = '#ed-body .dm-tecno[data-tecno="altre"]';
const TECNO = '#ed-body .dm-tecno[data-tecno="tecnoalarm"]';

async function apri(page, testInfo, partenza = {}) {
  test.setTimeout(150_000);
  if (process.env.DM_FOTO) await page.clock.setFixedTime(new Date("2026-10-16T10:30:00"));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(
    ({ stati, parole, partenza }) => {
      /* Il ponte finto: l'integrazione delle altre marche, passo per passo. */
      const casa = {
        comandi: [],
        installata: false,
        caricata: false,
        voci: [],
        tentativi: 0,
        senzaPorte: false,
        ...partenza,
      };
      globalThis.__CASA__ = casa;
      const stato = () => ({
        portata: true,
        versione: "0.1.0",
        marche: ["Elmax (in rete di casa, in prova)"],
        installata: casa.installata,
        nostra: casa.installata,
        versioneInstallata: casa.installata ? "0.1.0" : "",
        caricata: casa.caricata,
        versioneCaricata: casa.caricata ? "0.1.0" : "",
        serveRiavvio: casa.installata && !casa.caricata,
        voci: casa.voci,
        centrali: casa.voci.map((v) => ({ voce: v.id, entity_id: stati[0].entity_id })),
        zone: casa.voci.flatMap((v) => [
          { voce: v.id, entity_id: stati[1].entity_id, classe: "window", genere: "ingresso" },
          { voce: v.id, entity_id: stati[2].entity_id, classe: "motion", genere: "zona" },
        ]),
      });
      const passo = (extra) => ({
        flow_id: "f_antifurto1",
        handler: "gdahome_antifurto",
        tipo: "form",
        errori: {},
        segnaposti: {},
        ultimo: false,
        genere: "integrazione",
        parole,
        ...extra,
      });
      const marca = () =>
        passo({
          step_id: "user",
          schema: [
            {
              name: "marca",
              required: true,
              selector: { select: { options: ["elmax"], mode: "list", translation_key: "marca" } },
            },
          ],
        });
      const elmax = (errori = {}) =>
        passo({
          step_id: "elmax",
          errori,
          schema: [
            { name: "host", required: true, type: "string" },
            { name: "port", required: true, type: "integer", default: 443 },
            { name: "ssl", required: true, type: "boolean", default: true },
            { name: "codice", required: true, selector: { text: { type: "password" } } },
          ],
        });
      const altre = (m) => {
        if (casa.senzaPorte) throw { code: "unknown_command", message: "non conosco" };
        const tipo = m.type.split("/")[2];
        if (tipo === "stato") return stato();
        if (tipo === "installa") {
          casa.installata = true;
          return stato();
        }
        if (tipo === "riavvia") {
          casa.caricata = true;
          return { fatto: true };
        }
        if (tipo === "avvia") return marca();
        if (tipo === "annulla") return { fatto: true };
        if (tipo === "passo") {
          if (m.dati?.marca) return elmax();
          casa.tentativi += 1;
          if (casa.tentativi === 1) return elmax({ base: "credenziali_sbagliate" });
          casa.voci = [
            { id: "e_elmax0001", titolo: "Elmax Video Box", stato: "loaded", disattivata: false },
          ];
          return passo({ tipo: "create_entry", voce: "e_elmax0001", titolo: "Elmax Video Box" });
        }
        return null;
      };
      /* La Tecnoalarm l'add-on la porta, ma qui nessuno l'ha messa. */
      const tecnoalarm = () => ({
        portata: true,
        versione: "0.3.0",
        marche: [],
        installata: false,
        nostra: false,
        caricata: false,
        serveRiavvio: false,
        voci: [],
        centrali: [],
        zone: [],
      });
      class MockBridgeSocket extends EventTarget {
        static OPEN = 1;
        readyState = 1;
        onopen = null;
        onmessage = null;
        onclose = null;
        constructor() {
          super();
          queueMicrotask(() => {
            this.onopen?.({});
            this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) });
          });
        }
        send(raw) {
          const message = JSON.parse(raw);
          if (message.type === "auth") return;
          let result = null;
          let error = null;
          try {
            if (message.type === "get_states") result = stati;
            else if (message.type === "frontend/get_user_data") result = { value: null };
            else if (String(message.type).startsWith("ponte/antifurto/")) {
              casa.comandi.push(message);
              result = altre(message);
            } else if (message.type === "ponte/tecnoalarm/stato") result = tecnoalarm();
          } catch (errore) {
            error = errore;
          }
          queueMicrotask(() =>
            this.onmessage?.({
              data: JSON.stringify(
                error
                  ? { id: message.id, type: "result", success: false, error }
                  : { id: message.id, type: "result", success: true, result },
              ),
            }),
          );
        }
        close() {}
      }
      window.WebSocket = MockBridgeSocket;
    },
    { stati: STATI, parole: PAROLE, partenza },
  );
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60_000,
  });
  await page.evaluate(() => document.getElementById("cd-boot-overlay")?.remove());
  page.on("dialog", (finestra) => finestra.accept());
  await page.evaluate(() => window.apriConfigEntita?.());
  await expect(page.locator(voce("sez4"))).toHaveCount(1, { timeout: 20_000 });
  await page.locator(voce("sez4")).evaluate((bottone) => bottone.click());
  await expect(page.locator(TECNO)).toBeVisible({ timeout: 20_000 });
  /* Il ponte ha risposto e la scheda ha finito di ridisegnarsi: i tasti che si
   * premono dopo sono quelli che restano. */
  if (!partenza.senzaPorte)
    await expect(page.locator(`${ALTRE} [data-tecno-marche]`)).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(400);
}

/* Un tasto si preme quando e' pronto: mentre il blocco aspetta il ponte e'
 * spento, e un tocco li' non conta. */
async function premi(tasto) {
  await expect(tasto).toBeEnabled();
  await tasto.evaluate((b) => b.click());
}

const comandi = (page, tipo) =>
  page.evaluate(
    (tipo) => globalThis.__CASA__.comandi.filter((c) => c.type === `ponte/antifurto/${tipo}`),
    tipo,
  );

async function foto(page, testInfo, nome, selettore = ALTRE) {
  if (!process.env.DM_FOTO) return;
  await page
    .locator(selettore)
    .first()
    .evaluate((nodo) => nodo.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` });
}

test("sotto la Tecnoalarm c'e' il blocco delle altre marche, con le marche che l'add-on porta", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo);
  const blocco = page.locator(ALTRE);
  await expect(blocco).toBeVisible();
  await expect(blocco.locator(".ed-sec-title")).toContainText("Centrale di un'altra marca");
  await expect(blocco.locator("[data-tecno-aggiungi]")).toContainText(
    "Aggiungi centrale di un'altra marca",
  );
  await expect(blocco.locator("[data-tecno-marche]")).toHaveText(
    "Marche: Elmax (in rete di casa, in prova).",
  );
  /* La Tecnoalarm resta la sua, col suo tasto, e senza elenco di marche. */
  await expect(page.locator(`${TECNO} [data-tecno-aggiungi]`)).toContainText(
    "Aggiungi centrale Tecnoalarm",
  );
  await expect(page.locator(`${TECNO} [data-tecno-marche]`)).toHaveCount(0);
  /* E viene prima. */
  const ordine = await page.evaluate(() =>
    [...document.querySelectorAll("#ed-body .dm-tecno")].map((n) => n.dataset.tecno),
  );
  expect(ordine).toEqual(["tecnoalarm", "altre"]);
  await foto(page, testInfo, "altre-marche-1-blocco");
});

test("il tasto mette l'integrazione, dice del riavvio, e poi apre la scelta della marca", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo);
  const blocco = page.locator(ALTRE);
  await premi(blocco.locator("[data-tecno-aggiungi]"));
  await expect(blocco.locator(".dm-tecno-nota")).toContainText(
    "L'integrazione delle centrali è in Home Assistant",
  );
  expect((await comandi(page, "installa")).length).toBe(1);
  expect(await comandi(page, "avvia")).toEqual([]);
  /* Il blocco della Tecnoalarm non c'entra: niente nota li'. */
  await expect(page.locator(`${TECNO} .dm-tecno-nota`)).toHaveCount(0);
  await foto(page, testInfo, "altre-marche-2-riavvio");

  await premi(blocco.locator("[data-tecno-riavvia]"));
  await expect.poll(async () => (await comandi(page, "riavvia")).length).toBe(1);
  await expect(blocco.locator("[data-tecno-msg]")).toContainText("si sta riavviando");

  /* Tornati dopo il riavvio: lo stesso tasto apre la procedura guidata. */
  await premi(blocco.locator("[data-tecno-aggiungi]"));
  const foglio = page.locator(".ad-foglio.pg");
  await expect(foglio.locator("h4")).toHaveText("Che centrale d'allarme è?");
  await expect(foglio).toContainText("Elmax (in rete di casa, in prova)");
  const avvii = await comandi(page, "avvia");
  expect(avvii.length).toBe(1);
  expect(avvii[0].handler).toBe("gdahome_antifurto");
  await foto(page, testInfo, "altre-marche-3-marca", ".ad-foglio.pg");
});

test("scelta la marca si scrive la centrale, e quella entra nella Sicurezza con le sue zone", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, { installata: true, caricata: true });
  const blocco = page.locator(ALTRE);
  await premi(blocco.locator("[data-tecno-aggiungi]"));
  const foglio = page.locator(".ad-foglio.pg");
  await expect(foglio.locator("h4")).toHaveText("Che centrale d'allarme è?");
  /* La marca: una sola, la si sceglie e si va avanti. */
  await foglio.locator('[data-pg-campo="marca"]').selectOption("elmax");
  await foglio.locator("[data-pg-invia]").evaluate((b) => b.click());
  await expect(foglio.locator("h4")).toHaveText("Collega la centrale Elmax");
  await foglio.locator('[data-pg-campo="host"]').fill("192.0.2.50");
  await foglio.locator('[data-pg-campo="codice"]').fill("135790");
  await foto(page, testInfo, "altre-marche-4-elmax", ".ad-foglio.pg");
  await foglio.locator("[data-pg-invia]").evaluate((b) => b.click());
  /* Il PIN sbagliato lo dice la centrale, con le sue parole. */
  await expect(foglio).toContainText("ha rifiutato le credenziali");
  await expect(foglio.locator('[data-pg-campo="host"]')).toHaveValue("192.0.2.50");
  await foglio.locator('[data-pg-campo="codice"]').fill("246810");
  await foglio.locator("[data-pg-invia]").evaluate((b) => b.click());
  await expect(foglio.locator(".pg-fatto")).toContainText("Elmax Video Box");
  const passi = await comandi(page, "passo");
  expect(passi[0].dati).toEqual({ marca: "elmax" });
  expect(passi.at(-1).dati).toMatchObject({ host: "192.0.2.50", port: 443, ssl: true });
  await foglio
    .locator("[data-pg-chiudi]")
    .first()
    .evaluate((b) => b.click());

  /* La centrale e' nella Sicurezza, e il blocco la elenca. */
  await expect(blocco.locator("[data-tecno-msg]")).toContainText(
    "«Elmax Video Box» è la centrale della Sicurezza.",
    { timeout: 30_000 },
  );
  await expect(blocco.locator('.dm-tecno-voci li[data-stato="collegata"]')).toContainText(
    "Elmax Video Box",
  );
  await expect(blocco.locator("[data-tecno-aggiungi]")).toContainText("Aggiungi un'altra centrale");
  await expect(blocco.locator("[data-tecno-zone]")).toHaveCount(1);
  /* La Tecnoalarm non ha preso niente. */
  await expect(page.locator(`${TECNO} .dm-tecno-voci`)).toHaveCount(0);
  await foto(page, testInfo, "altre-marche-5-collegata");
});

test("un ponte che queste porte non le ha non mostra il blocco", async ({ page }, testInfo) => {
  await apri(page, testInfo, { senzaPorte: true });
  await expect(page.locator(TECNO)).toBeVisible();
  await expect(page.locator(ALTRE)).toHaveCount(0);
});

/* «Sistema questo popup al centro … da smartphone non viene centrato bene e
 * la tastiera copre i dati.» */
async function finoAlModulo(page, testInfo) {
  await apri(page, testInfo, { installata: true, caricata: true });
  await premi(page.locator(`${ALTRE} [data-tecno-aggiungi]`));
  const foglio = page.locator("#pg-foglio .ad-foglio.pg");
  await expect(foglio.locator("h4")).toHaveText("Che centrale d'allarme è?");
  return foglio;
}

const posto = (page, selettore) =>
  page.evaluate((selettore) => {
    const r = document.querySelector(selettore).getBoundingClientRect();
    return {
      su: r.top,
      giu: r.bottom,
      centroX: (r.left + r.right) / 2,
      centroY: (r.top + r.bottom) / 2,
      schermoX: window.innerWidth,
      schermoY: window.innerHeight,
    };
  }, selettore);

test("il foglio della procedura sta al centro dello schermo, anche sul telefono", async ({
  page,
}, testInfo) => {
  await finoAlModulo(page, testInfo);
  const p = await posto(page, "#pg-foglio .ad-foglio.pg");
  expect(Math.abs(p.centroY - p.schermoY / 2)).toBeLessThanOrEqual(2);
  expect(Math.abs(p.centroX - p.schermoX / 2)).toBeLessThanOrEqual(2);
  /* Staccato dai bordi, con tutti e quattro gli angoli tondi. */
  expect(p.su).toBeGreaterThanOrEqual(12);
  expect(p.giu).toBeLessThanOrEqual(p.schermoY - 12);
  const angoli = await page
    .locator("#pg-foglio .ad-foglio.pg")
    .evaluate((n) => getComputedStyle(n).borderRadius);
  expect(angoli).toBe("28px");
  await foto(page, testInfo, "altre-marche-6-al-centro", "#pg-foglio .ad-foglio.pg");
});

test("con la tastiera il campo in cui si scrive resta in vista", async ({ page }, testInfo) => {
  const foglio = await finoAlModulo(page, testInfo);
  await foglio.locator('[data-pg-campo="marca"]').selectOption("elmax");
  await foglio.locator("[data-pg-invia]").evaluate((b) => b.click());
  await expect(foglio.locator("h4")).toHaveText("Collega la centrale Elmax");
  const pin = '#pg-foglio [data-pg-campo="codice"]';
  const conLeDita = await page.evaluate(() => matchMedia("(pointer:coarse)").matches);
  const intero = page.viewportSize();

  /* La tastiera che sale sopra la pagina senza stringerla: con le dita il
   * foglio va nella meta' alta, e il campo e' li'. */
  await page.locator(pin).focus();
  if (conLeDita) {
    await expect(page.locator("#pg-foglio")).toHaveClass(/pg-tastiera/);
    const meta = intero.height * 0.55;
    await expect
      .poll(async () => (await posto(page, "#pg-foglio .ad-foglio.pg")).giu)
      .toBeLessThanOrEqual(meta);
    await expect.poll(async () => (await posto(page, pin)).giu).toBeLessThanOrEqual(meta);
    expect((await posto(page, pin)).su).toBeGreaterThanOrEqual(0);
    await foto(page, testInfo, "altre-marche-7-tastiera", "#pg-foglio .ad-foglio.pg");
  } else {
    await page.waitForTimeout(600);
    await expect(page.locator("#pg-foglio")).not.toHaveClass(/pg-tastiera/);
  }

  /* La tastiera che stringe la pagina: il foglio sta tutto in quello che
   * resta, e il campo si vede. */
  const stretto = Math.round(intero.height * 0.55);
  await page.setViewportSize({ width: intero.width, height: stretto });
  await expect
    .poll(async () => (await posto(page, "#pg-foglio .ad-foglio.pg")).giu)
    .toBeLessThanOrEqual(stretto);
  const f = await posto(page, "#pg-foglio .ad-foglio.pg");
  expect(f.su).toBeGreaterThanOrEqual(0);
  await expect.poll(async () => (await posto(page, pin)).giu).toBeLessThanOrEqual(f.giu);
  expect((await posto(page, pin)).su).toBeGreaterThanOrEqual(f.su);
  await expect(page.locator(pin)).toBeFocused();

  /* Finito di scrivere, il foglio torna al centro. */
  await page.setViewportSize(intero);
  await page.locator(pin).evaluate((n) => n.blur());
  await page.waitForTimeout(400);
  await expect(page.locator("#pg-foglio")).not.toHaveClass(/pg-tastiera/);
  const dopo = await posto(page, "#pg-foglio .ad-foglio.pg");
  expect(Math.abs(dopo.centroY - dopo.schermoY / 2)).toBeLessThanOrEqual(2);
});
