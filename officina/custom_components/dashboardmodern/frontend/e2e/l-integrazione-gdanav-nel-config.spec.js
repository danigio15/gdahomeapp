/* «Adeguiamo l'add-on incorporando anche l'integrazione GdANav: deve
 * camminare sempre tutto insieme.»
 *
 * Nel Config, in «Auto e viaggi», sotto «Collega evcc», c'e' il blocco
 * dell'integrazione GdANav: un tasto, l'integrazione che l'add-on mette in
 * Home Assistant, il riavvio, e poi la procedura guidata di GdANav. Qui il
 * ponte e' finto e risponde come quello vero (`ponte/gdanav/*`).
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
const BLOCCO = "#ed-body [data-gdanav-integ]";

async function apri(page, testInfo, partenza = {}) {
  test.setTimeout(150_000);
  if (process.env.DM_FOTO) await page.clock.setFixedTime(new Date("2026-10-16T10:30:00"));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript((partenza) => {
    const casa = {
      comandi: [],
      installata: false,
      nostra: true,
      caricata: false,
      voci: [],
      senzaPorte: false,
      ...partenza,
    };
    globalThis.__CASA__ = casa;
    const stato = () => ({
      portata: true,
      versione: "0.4.0",
      marche: [],
      installata: casa.installata,
      nostra: casa.installata && casa.nostra,
      ...(casa.siPrende ? { siPrende: true, inCarico: Boolean(casa.inCarico) } : {}),
      versioneInstallata: casa.installata ? "0.4.0" : "",
      caricata: casa.caricata,
      versioneCaricata: casa.caricata ? "0.4.0" : "",
      serveRiavvio: casa.installata && casa.nostra && !casa.caricata,
      voci: casa.voci,
      centrali: [],
      zone: [],
    });
    const gdanav = (m) => {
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
      if (tipo === "avvia")
        return {
          flow_id: "f_gdanav0001",
          handler: "gdanav",
          tipo: "form",
          step_id: "user",
          errori: {},
          segnaposti: {},
          ultimo: false,
          genere: "integrazione",
          parole: { "step.user.title": "Collega GdANav", "step.user.data.nome": "Nome dell'auto" },
          schema: [{ name: "nome", required: true, type: "string" }],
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
          else if (String(message.type).startsWith("ponte/gdanav/")) {
            casa.comandi.push(message);
            result = gdanav(message);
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
  }, partenza);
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
    (tipo) => globalThis.__CASA__.comandi.filter((c) => c.type === `ponte/gdanav/${tipo}`),
    tipo,
  );

async function foto(page, testInfo, nome) {
  if (!process.env.DM_FOTO) return;
  await page.locator(BLOCCO).evaluate((nodo) => nodo.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` });
}

test("sotto «Collega evcc» c'e' il tasto per aggiungere l'integrazione GdANav", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo);
  const blocco = page.locator(BLOCCO);
  await expect(blocco.locator(".ed-sec-title")).toContainText("Integrazione GdANav");
  await expect(blocco.locator("[data-gdanav-aggiungi]")).toContainText(
    "Aggiungi l'integrazione GdANav",
  );
  await expect(blocco).toContainText("È la stessa GdANav dell'app GdAHome");
  await foto(page, testInfo, "gdanav-1-da-aggiungere");
});

test("il tasto mette l'integrazione, chiede il riavvio, e poi apre la procedura di GdANav", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo);
  const blocco = page.locator(BLOCCO);
  await premi(blocco.locator("[data-gdanav-aggiungi]"));
  await conferma(page);
  await expect(blocco.locator(".dm-gdanav-nota")).toContainText(
    "L'integrazione GdANav è in Home Assistant",
  );
  expect((await comandi(page, "installa")).length).toBe(1);
  await foto(page, testInfo, "gdanav-2-riavvio");

  await premi(blocco.locator("[data-gdanav-riavvia]"));
  await conferma(page);
  await expect.poll(async () => (await comandi(page, "riavvia")).length).toBe(1);
  /* Al ritorno la scheda si riapre e il ponte dice che Home Assistant l'ha
   * caricata: il tasto diventa «Collega GdANav». */
  await page.locator(voce("sez2")).evaluate((bottone) => bottone.click());
  await page.evaluate(() => document.querySelector("#ed-body .dm-auto-invito")?.remove());
  await page.locator(voce("sez2")).evaluate((bottone) => bottone.click());
  await expect(blocco.locator("[data-gdanav-collega]")).toContainText("Collega GdANav", {
    timeout: 20_000,
  });
  await foto(page, testInfo, "gdanav-3-da-collegare");
  await premi(blocco.locator("[data-gdanav-collega]"));
  await expect.poll(async () => (await comandi(page, "avvia")).length).toBe(1);
  const avvia = (await comandi(page, "avvia"))[0];
  expect(avvia.handler).toBe("gdanav");
});

test("collegata: l'auto in elenco, e il tasto per collegarne un'altra", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, {
    installata: true,
    caricata: true,
    voci: [{ id: "e_gdanav01", titolo: "Auto di prova", stato: "loaded", disattivata: false }],
  });
  const blocco = page.locator(BLOCCO);
  await expect(blocco.locator(".dm-gdanav-voci li")).toHaveCount(1, { timeout: 20_000 });
  await expect(blocco.locator(".dm-gdanav-voci li strong")).toHaveText("Auto di prova");
  await expect(blocco.locator("[data-gdanav-collega]")).toContainText(
    "Collega un'altra auto a GdANav",
  );
  await foto(page, testInfo, "gdanav-4-collegata");
});

/* «Deve viaggiare nell'add-on, non aggiornamento separato.» Vale anche per
 * GdANav: quella di HACS si collega da qui, e con un tasto la prende in
 * carico l'add-on. */
test("una GdANav messa da HACS: si collega da qui, e un tasto la fa viaggiare con l'add-on", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, { installata: true, nostra: false, caricata: true, siPrende: true });
  const blocco = page.locator(BLOCCO);
  await expect(blocco).toContainText("messa da HACS o a mano, alla versione 0.4.0", {
    timeout: 20_000,
  });
  await expect(blocco.locator("[data-gdanav-collega]")).toBeVisible();
  await expect(blocco.locator("[data-gdanav-prendi]")).toContainText(
    "Falla viaggiare con l'add-on",
  );
  await foto(page, testInfo, "gdanav-5-da-hacs");
});

test("una GdANav di HACS davanti a un ponte di prima: la frase di sempre, e nessun tasto per prenderla", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, { installata: true, nostra: false, caricata: true });
  const blocco = page.locator(BLOCCO);
  await expect(blocco).toContainText("GdAHome non la tocca", { timeout: 20_000 });
  await expect(blocco.locator("[data-gdanav-prendi]")).toHaveCount(0);
  await expect(blocco.locator("[data-gdanav-collega]")).toBeVisible();
});

test("un ponte vecchio, senza le porte di GdANav: il blocco non c'e'", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, { senzaPorte: true });
  await page.waitForTimeout(800);
  await expect(page.locator(BLOCCO)).toBeHidden();
  await expect(page.locator(`${BLOCCO} button`)).toHaveCount(0);
});
