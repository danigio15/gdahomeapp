/* «Pensa di integrare GdAAuto direttamente in GdAHome, come abbiamo fatto con
 * l'antifurto e il resto.»
 *
 * Nel Config, in «Auto e viaggi», sotto «Collega evcc», c'e' il blocco
 * dell'integrazione GdAAuto, sopra quello di GdANav: un tasto, l'integrazione
 * che l'add-on mette in Home Assistant, il riavvio, e poi la procedura
 * guidata di GdAAuto — la marca, e per chi entra dal sito del costruttore il
 * link che si apre con un tasto. Qui il ponte e' finto e risponde come quello
 * vero (`ponte/gdaauto/*`).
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
  visibility: { home: true, ev: true },
};

const voce = (scheda) => `#editor-modal .ed-tab[data-tab="${scheda}"]:not([data-dm-vista])`;
const BLOCCO = "#ed-body [data-gdaauto-integ]";
const LINK = "https://login.esempio.it/entra?client_id=abc&redirect_uri=app%3A%2F%2Fritorno";

async function apri(page, testInfo, partenza = {}) {
  test.setTimeout(150_000);
  if (process.env.DM_FOTO) await page.clock.setFixedTime(new Date("2026-10-16T10:30:00"));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(
    ({ partenza, LINK }) => {
      /* Le finestre aperte dal foglio: si contano, non si aprono. */
      globalThis.__APERTE__ = [];
      window.open = (url) => {
        globalThis.__APERTE__.push(String(url));
        return null;
      };
      const casa = {
        comandi: [],
        installata: false,
        nostra: true,
        caricata: false,
        voci: [],
        senzaPorte: false,
        /* Un ponte di prima non sa prendere in carico quella di HACS. */
        siPrende: true,
        inCarico: false,
        ...partenza,
      };
      globalThis.__CASA__ = casa;
      const stato = () => ({
        portata: true,
        versione: "0.7.1",
        marche: [],
        installata: casa.installata,
        nostra: casa.installata && casa.nostra,
        ...(casa.siPrende ? { siPrende: true, inCarico: casa.inCarico } : {}),
        versioneInstallata: casa.installata ? (casa.nostra ? "0.7.1" : "0.6.0") : "",
        caricata: casa.caricata,
        versioneCaricata: casa.caricata ? "0.7.1" : "",
        serveRiavvio: casa.installata && casa.nostra && !casa.caricata,
        voci: casa.voci,
        centrali: [],
        zone: [],
      });
      const gdaauto = (m) => {
        if (casa.senzaPorte) throw { code: "unknown_command", message: "non conosco" };
        const tipo = m.type.split("/")[2];
        if (tipo === "stato") return stato();
        if (tipo === "installa") {
          casa.installata = true;
          return stato();
        }
        if (tipo === "prendi") {
          casa.nostra = true;
          casa.inCarico = true;
          casa.caricata = false;
          return stato();
        }
        if (tipo === "riavvia") {
          casa.caricata = true;
          return { fatto: true };
        }
        /* La procedura di GdAAuto comincia dalla marca; poi, per una marca
         * che entra dal sito del costruttore, il passo col link. */
        if (tipo === "avvia")
          return {
            flow_id: "f_gdaauto001",
            handler: "gdaauto",
            tipo: "form",
            step_id: "user",
            errori: {},
            segnaposti: {},
            ultimo: false,
            genere: "integrazione",
            parole: {
              "step.user.title": "GdAAuto",
              "step.user.description": "Di che marca è il tuo veicolo?",
              "step.user.data.marchio_scelto": "Marca",
              "selector.marchio.options.marca_di_prova": "Marca di prova",
              "selector.marchio.options.altro": "Un'altra marca",
            },
            schema: [
              {
                name: "marchio_scelto",
                required: true,
                selector: {
                  select: { options: ["marca_di_prova", "altro"], translation_key: "marchio" },
                },
              },
            ],
          };
        if (tipo === "passo")
          return {
            flow_id: "f_gdaauto001",
            handler: "gdaauto",
            tipo: "form",
            step_id: "browser",
            errori: {},
            segnaposti: { link: LINK, marchio: "Marca di prova", motivo: "", nota: "" },
            ultimo: true,
            genere: "integrazione",
            parole: {
              "step.browser.title": "Entra nel tuo account {marchio}",
              "step.browser.description":
                "{motivo}**👉 [Apri questo link per entrare]({link})**\n\nApri [questo link]({link}) ed entra col tuo account {marchio}. Poi incolla qui il codice.",
              "step.browser.data.codice": "Il codice",
              "step.browser.data.cert_app_file": "Il certificato (file)",
            },
            schema: [
              { name: "codice", required: true, selector: { text: {} } },
              { name: "cert_app_file", required: false, selector: { file: { accept: ".pem" } } },
            ],
          };
        if (tipo === "annulla") return { fatto: true };
        return null;
      };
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
            if (message.type === "get_states") result = [];
            else if (message.type === "frontend/get_user_data") result = { value: null };
            else if (String(message.type).startsWith("ponte/gdaauto/")) {
              casa.comandi.push(message);
              result = gdaauto(message);
            }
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
    { partenza, LINK },
  );
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60_000,
  });
  await page.evaluate(() => document.getElementById("cd-boot-overlay")?.remove());
  page.on("dialog", (finestra) => finestra.accept());
  await page.evaluate(() => window.apriConfigEntita?.());
  await expect(page.locator(voce("sez2"))).toHaveCount(1, { timeout: 20_000 });
  await page.locator(voce("sez2")).evaluate((bottone) => bottone.click());
  await expect(page.locator("#ed-body [data-wallbox-integ='evcc']")).toBeVisible({
    timeout: 20_000,
  });
  await page.waitForTimeout(400);
}

async function premi(tasto) {
  await expect(tasto).toBeEnabled();
  await tasto.evaluate((b) => b.click());
}

/* La conferma: la finestra della plancia, quando c'e'. */
async function conferma(page) {
  const ok = page.locator("#confirm-modal #confirm-ok-btn");
  if (await ok.isVisible().catch(() => false)) await ok.click();
}

const comandi = (page, tipo) =>
  page.evaluate(
    (tipo) => globalThis.__CASA__.comandi.filter((c) => c.type === `ponte/gdaauto/${tipo}`),
    tipo,
  );

async function foto(page, testInfo, nome) {
  if (!process.env.DM_FOTO) return;
  await page.locator(BLOCCO).evaluate((nodo) => nodo.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` });
}

test("sotto «Collega evcc» c'e' il tasto per aggiungere l'integrazione GdAAuto", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo);
  const blocco = page.locator(BLOCCO);
  await expect(blocco.locator(".ed-sec-title")).toContainText("Integrazione GdAAuto");
  await expect(blocco.locator("[data-gdaauto-aggiungi]")).toContainText(
    "Aggiungi l'integrazione GdAAuto",
  );
  await expect(blocco).toContainText("dall'account del costruttore");
  /* E' un blocco suo: i tasti di GdANav non sono qui dentro. */
  await expect(blocco.locator("[data-gdanav-aggiungi]")).toHaveCount(0);
  await foto(page, testInfo, "gdaauto-1-da-aggiungere");
});

test("il tasto la mette, chiede il riavvio, e poi la procedura passa dalla marca al link del costruttore", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo);
  const blocco = page.locator(BLOCCO);
  await premi(blocco.locator("[data-gdaauto-aggiungi]"));
  await conferma(page);
  await expect(blocco.locator(".dm-gdanav-nota")).toContainText(
    "L'integrazione GdAAuto è in Home Assistant",
  );
  expect((await comandi(page, "installa")).length).toBe(1);
  await foto(page, testInfo, "gdaauto-2-riavvio");

  await premi(blocco.locator("[data-gdaauto-riavvia]"));
  await conferma(page);
  await expect.poll(async () => (await comandi(page, "riavvia")).length).toBe(1);
  await page.locator(voce("sez2")).evaluate((bottone) => bottone.click());
  await page.evaluate(() => document.querySelector("#ed-body .dm-auto-invito")?.remove());
  await page.locator(voce("sez2")).evaluate((bottone) => bottone.click());
  await expect(blocco.locator("[data-gdaauto-collega]")).toContainText("Collega la tua auto", {
    timeout: 20_000,
  });
  await foto(page, testInfo, "gdaauto-3-da-collegare");

  await premi(blocco.locator("[data-gdaauto-collega]"));
  await expect.poll(async () => (await comandi(page, "avvia")).length).toBe(1);
  expect((await comandi(page, "avvia"))[0].handler).toBe("gdaauto");
  const foglio = page.locator("#pg-foglio");
  await expect(foglio).toContainText("Di che marca è il tuo veicolo?");
  await expect(foglio.locator("select option")).toContainText(["Marca di prova"]);
  if (process.env.DM_FOTO)
    await page.screenshot({
      path: `${process.env.DM_FOTO}/gdaauto-4-la-marca-${testInfo.project.name}.png`,
    });
  await foglio.locator("select").selectOption("marca_di_prova");
  await foglio.locator("[data-pg-invia]").evaluate((b) => b.click());
  await expect.poll(async () => (await comandi(page, "passo")).length).toBe(1);

  /* Il passo del costruttore: il link e' un tasto, uno solo per lo stesso
   * indirizzo, e l'indirizzo non sta scritto in mezzo al testo. */
  const tasti = foglio.locator("[data-pg-apri]");
  await expect(tasti).toHaveCount(1);
  await expect(tasti).toContainText("Apri questo link per entrare");
  await expect(foglio.locator(".pg-testo")).not.toContainText("login.esempio.it");
  /* Il file facoltativo non si chiede: resta il campo del codice. */
  await expect(foglio.locator("[data-pg-modulo] :is(input,textarea,select)")).toHaveCount(1);
  await tasti.evaluate((b) => b.click());
  expect(await page.evaluate(() => globalThis.__APERTE__)).toEqual([LINK]);
  if (process.env.DM_FOTO)
    await page.screenshot({
      path: `${process.env.DM_FOTO}/gdaauto-5-il-link-${testInfo.project.name}.png`,
    });
});

test("collegata: il veicolo in elenco, e il tasto per collegarne un altro", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, {
    installata: true,
    caricata: true,
    voci: [{ id: "e_gdaauto01", titolo: "Auto di casa", stato: "loaded", disattivata: false }],
  });
  const blocco = page.locator(BLOCCO);
  await expect(blocco.locator(".dm-gdanav-voci li")).toHaveCount(1, { timeout: 20_000 });
  await expect(blocco.locator(".dm-gdanav-voci li strong")).toHaveText("Auto di casa");
  await expect(blocco.locator("[data-gdaauto-collega]")).toContainText("Collega un altro veicolo");
  await foto(page, testInfo, "gdaauto-6-collegata");
});

/* «Deve viaggiare nell'add-on, non aggiornamento separato.» «Devi dare la
 * possibilita' di aggiungere l'integrazione di GdAAuto senza farlo da
 * dispositivi.» Una GdAAuto messa da HACS: il veicolo si collega da qui, e
 * con un tasto la prende in carico l'add-on. */
test("una GdAAuto messa da HACS: il veicolo si collega da qui, e un tasto la fa viaggiare con l'add-on", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, {
    installata: true,
    nostra: false,
    caricata: true,
    voci: [{ id: "e_gdaauto01", titolo: "Auto di casa", stato: "loaded", disattivata: false }],
  });
  const blocco = page.locator(BLOCCO);
  await expect(blocco).toContainText("messa da HACS o a mano, alla versione 0.6.0", {
    timeout: 20_000,
  });
  await expect(blocco).toContainText("l'add-on porta la 0.7.1");
  await expect(blocco.locator(".dm-gdanav-voci li strong")).toHaveText("Auto di casa");
  await expect(blocco.locator("[data-gdaauto-prendi]")).toContainText(
    "Falla viaggiare con l'add-on",
  );
  await foto(page, testInfo, "gdaauto-7-di-hacs");

  /* Il veicolo si collega da qui anche cosi': parte la procedura di GdAAuto. */
  await premi(blocco.locator("[data-gdaauto-collega]"));
  await expect.poll(async () => (await comandi(page, "avvia")).length).toBe(1);
  const foglio = page.locator("#pg-foglio");
  await expect(foglio).toContainText("Di che marca è il tuo veicolo?");
  await page.keyboard.press("Escape");
  await page.evaluate(() => document.getElementById("pg-foglio")?.closest(".ad-velo")?.remove());

  /* E il tasto: si chiede conferma, il ponte la prende, e serve il riavvio. */
  await premi(blocco.locator("[data-gdaauto-prendi]"));
  await conferma(page);
  await expect.poll(async () => (await comandi(page, "prendi")).length).toBe(1);
  await expect(blocco.locator(".dm-gdanav-nota")).toContainText(
    "La versione nuova di GdAAuto è in Home Assistant, ma parte solo dopo un riavvio",
  );
  await expect(blocco.locator("[data-gdaauto-riavvia]")).toBeVisible();
  await expect(blocco.locator("[data-portata-hacs]")).toContainText("In HACS resta in elenco");
  await expect(blocco.locator("[data-gdaauto-prendi]")).toHaveCount(0);
  await foto(page, testInfo, "gdaauto-8-presa-in-carico");
});

test("una GdAAuto di HACS davanti a un ponte di prima: la frase di sempre, e nessun tasto per prenderla", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, { installata: true, nostra: false, caricata: true, siPrende: false });
  const blocco = page.locator(BLOCCO);
  await expect(blocco).toContainText("GdAHome non la tocca", { timeout: 20_000 });
  await expect(blocco.locator("[data-gdaauto-prendi]")).toHaveCount(0);
  await expect(blocco.locator("[data-gdaauto-collega]")).toContainText("Collega la tua auto");
});

test("un ponte vecchio, senza le porte di GdAAuto: il blocco non c'e'", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, { senzaPorte: true });
  await page.waitForTimeout(800);
  await expect(page.locator(BLOCCO)).toBeHidden();
  await expect(page.locator(`${BLOCCO} button`)).toHaveCount(0);
});
