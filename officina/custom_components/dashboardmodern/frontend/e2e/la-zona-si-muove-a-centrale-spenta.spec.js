/* «Se non e' inserito l'antifurto non scrivere in allarme, che non e'
 * coerente: se c'e' movimento davanti a un sensore cambia nome. Inoltre nel
 * Config mostra tutti i rivelatori trovati e dai la possibilita' di cambiare
 * nome, e lo stesso nome cambiato poi lo inserisci nella sezione.»
 *
 * Una centrale finta con cinque zone, due attive: disinserita le due zone
 * dicono «Movimento» e «Aperta» in azzurro, inserita dicono «In allarme» in
 * rosso. Nel Config, sotto le zone, una casella per rivelatore: il nome
 * scritto li' e' quello che si legge nella Sicurezza.
 *
 * Con `DM_FOTO=<cartella>` fotografa i passi.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const CENTRALE = "alarm_control_panel.centrale_di_prova";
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
    entityOverrides: { "dm.security_centrale_allarme": CENTRALE },
  },
  visibility: { home: true, security: true },
};

const zona = (id, nome, acceso, numero) => ({
  entity_id: `binary_sensor.centrale_di_prova_${id}`,
  state: acceso ? "on" : "off",
  attributes: { friendly_name: `Centrale di prova ${nome}`, device_class: "safety", zona: numero },
  last_changed: "2026-10-14T18:20:00Z",
});
const ZONE = [
  zona("ir_soggiorno", "IR soggiorno", true, 3),
  zona("porta_ingresso", "Porta ingresso", true, 1),
  zona("finestra_cucina", "Finestra cucina", false, 2),
  zona("ir_corridoio", "IR corridoio", false, 4),
  zona("ir_taverna", "IR taverna", false, 5),
];
const PORTA = "binary_sensor.centrale_di_prova_porta_ingresso";

const pannello = (stato) => ({
  entity_id: CENTRALE,
  state: stato,
  attributes: { friendly_name: "Centrale di prova", supported_features: 7 },
});

const CENTRALI = [
  {
    id: "centrale",
    nome: "",
    caselle: { "dm.security_centrale_allarme": CENTRALE },
    zone: ZONE.map((z) => z.entity_id),
  },
];

const ADESSO_DELLE_FOTO = "2026-10-14T18:22:00";

async function boot(page, testInfo, stato = "disarmed", caselle = {}) {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 200_000 : 150_000);
  if (process.env.DM_FOTO) await page.clock.setFixedTime(new Date(ADESSO_DELLE_FOTO));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript(
    (stati) => {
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
          if (message.type === "get_states") result = stati;
          if (message.type === "frontend/get_user_data") result = { value: null };
          queueMicrotask(() =>
            this.onmessage?.({
              data: JSON.stringify({ id: message.id, type: "result", success: true, result }),
            }),
          );
        }
        close() {}
      }
      window.WebSocket = MockBridgeSocket;
    },
    [pannello(stato), ...ZONE],
  );
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.waitForFunction((id) => Boolean(eval("_RAW_STATES")[id]), CENTRALE);
  await page.evaluate(
    ({ centrali, caselle }) => {
      localStorage.setItem("cd_centrali", JSON.stringify(centrali));
      for (const [chiave, valore] of Object.entries(caselle))
        localStorage.setItem(chiave, JSON.stringify(valore));
    },
    { centrali: CENTRALI, caselle },
  );
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.evaluate(() => document.getElementById("cd-boot-overlay")?.remove());
}

async function apriLaSicurezza(page) {
  await page.evaluate(() => {
    document.querySelectorAll(".page").forEach((node) => node.classList.remove("active"));
    document.getElementById("page-security")?.classList.add("active");
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
    try {
      render();
    } catch (_errore) {}
  });
  await expect(page.locator("[data-dm-sec-zone]")).toBeVisible({ timeout: 30_000 });
}

const tessera = (page, entity) => page.locator(`.dm-sec-zona[title="${entity}"]`);

async function foto(page, testInfo, nome, selettore) {
  if (!process.env.DM_FOTO) return;
  await page
    .locator(selettore)
    .first()
    .evaluate((nodo) => nodo.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` });
}

test("antifurto disinserito: le zone attive dicono movimento, non allarme", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo, "disarmed");
  await apriLaSicurezza(page);
  const riquadro = page.locator("[data-dm-sec-zone]");
  await expect(riquadro.locator(".dm-sec-zone-head")).toHaveAttribute("data-stato", "movimento");
  await expect(riquadro.locator(".dm-sec-zone-giudizio")).toHaveText(
    /2 in movimento|2 with motion/,
  );
  await expect(tessera(page, "binary_sensor.centrale_di_prova_ir_soggiorno")).toHaveAttribute(
    "data-stato",
    "movimento",
  );
  await expect(tessera(page, "binary_sensor.centrale_di_prova_ir_soggiorno")).toContainText(
    /Movimento|Motion/,
  );
  await expect(riquadro).not.toContainText(/In allarme|Triggered|da guardare|to check/);
  await expect(riquadro.locator(".dm-sec-zona-led")).toHaveCount(0);
  /* La linguetta «Centrale antifurto» non accende il numero rosso. */
  await expect(page.locator('.dm-sec-scheda-conto[data-stato="allarme"]')).toHaveCount(0);
  await foto(page, testInfo, "zone-disinserita", "[data-dm-sec-zone]");
});

test("antifurto inserito: le stesse zone sono in allarme", async ({ page }, testInfo) => {
  await boot(page, testInfo, "armed_away");
  await apriLaSicurezza(page);
  const riquadro = page.locator("[data-dm-sec-zone]");
  await expect(riquadro.locator(".dm-sec-zone-head")).toHaveAttribute("data-stato", "allarme");
  await expect(tessera(page, "binary_sensor.centrale_di_prova_ir_soggiorno")).toHaveAttribute(
    "data-stato",
    "allarme",
  );
  await expect(riquadro).toContainText(/In allarme|Triggered/);
  await foto(page, testInfo, "zone-inserita", "[data-dm-sec-zone]");
});

test("nel Config ogni rivelatore ha il suo nome, e la Sicurezza lo usa", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo, "disarmed");
  page.on("dialog", (finestra) => finestra.accept());
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60_000,
  });
  await page.evaluate(() => window.apriConfigEntita?.());
  const voce = '#editor-modal .ed-tab[data-tab="sez4"]:not([data-dm-vista])';
  await expect(page.locator(voce)).toHaveCount(1, { timeout: 20_000 });
  await page.locator(voce).evaluate((bottone) => bottone.click());
  const nomi = page.locator("#ed-body .dm-area-nomi");
  await expect(nomi).toBeVisible({ timeout: 20_000 });
  /* Tutti i rivelatori della centrale, anche quelli che la Presenza non ha. */
  await expect(nomi.locator("[data-nome-rivelatore]")).toHaveCount(ZONE.length);
  const casella = nomi.locator(`[data-nome-rivelatore="${PORTA}"]`);
  await expect(casella).toHaveAttribute("placeholder", "Centrale di prova Porta ingresso");
  await casella.fill("Portone di casa");
  await foto(page, testInfo, "config-nomi-rivelatori", "#ed-body .dm-area-nomi");
  /* Nel Config si salva col tasto in fondo, «Salva sezione», che preme lui
   * i salvataggi dei blocchi. */
  await page
    .locator("#ed-body .dm-save-footer-btn")
    .first()
    .evaluate((b) => b.click());
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("cd_nomi_rivelatori") || "{}")))
    .toEqual({ [PORTA]: "Portone di casa" });

  await page.locator("#editor-modal .ed-head-close").first().click();
  await expect(page.locator("#editor-modal")).toBeHidden();
  await apriLaSicurezza(page);
  await expect(tessera(page, PORTA)).toContainText("Portone di casa");
  /* Le altre zone restano senza il pezzo comune, anche ora che una non lo ha. */
  await expect(
    tessera(page, "binary_sensor.centrale_di_prova_ir_soggiorno").locator("b"),
  ).toHaveText("IR soggiorno");
  await expect(page.locator(".dm-sec-zone-tit > span")).toContainText("Centrale di prova");
  await expect(tessera(page, PORTA)).toContainText(/Movimento|Motion/);
  await foto(page, testInfo, "zone-col-nome-scelto", "[data-dm-sec-zone]");
});

/* «Dai la possibilita' di mettere il nome anziche' Tecnoalarm TP42.» Il nome
 * scritto nel Config, alla voce «Nome» della centrale, prende il posto di
 * quello che Home Assistant mette davanti a tutti i sensori. */
test("sopra le zone si legge il nome dato alla centrale nel Config", async ({ page }, testInfo) => {
  await boot(page, testInfo, "disarmed");
  await apriLaSicurezza(page);
  const sotto = page.locator(".dm-sec-zone-tit > span");
  await expect(sotto).toContainText("Centrale di prova");
  await foto(page, testInfo, "zone-nome-di-ha", "[data-dm-sec-zone]");

  await page.evaluate((centrali) => {
    localStorage.setItem(
      "cd_centrali",
      JSON.stringify(centrali.map((c) => ({ ...c, nome: "Antifurto di casa" }))),
    );
  }, CENTRALI);
  await apriLaSicurezza(page);
  await expect(sotto).toContainText(/Antifurto di casa · 5 (sensori|sensors)/);
  await expect(sotto).not.toContainText("Centrale di prova");
  await foto(page, testInfo, "zone-nome-scelto", "[data-dm-sec-zone]");
});

/* «Ho modificato i nomi ma nella plancia vedo sempre uguale.» Con una centrale
 * sola il nome era quello scritto al collegamento, e nel Config non c'era un
 * posto per cambiarlo: la casella «Nome» sta sopra le zone, il suggerimento e'
 * il pezzo comune dei nomi di Home Assistant, e vuota vuol dire quello. */
test("con una centrale sola il nome si cambia sopra le zone del Config", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo, "disarmed");
  await page.evaluate((centrali) => {
    localStorage.setItem(
      "cd_centrali",
      JSON.stringify(centrali.map((c) => ({ ...c, nome: "Nome del collegamento" }))),
    );
  }, CENTRALI);
  page.on("dialog", (finestra) => finestra.accept());
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60_000,
  });
  await page.evaluate(() => window.apriConfigEntita?.());
  const voce = '#editor-modal .ed-tab[data-tab="sez4"]:not([data-dm-vista])';
  await expect(page.locator(voce)).toHaveCount(1, { timeout: 20_000 });
  await page.locator(voce).evaluate((bottone) => bottone.click());
  const casella = page.locator("#ed-body .dm-area-sola [data-area-nome]");
  await expect(casella).toBeVisible({ timeout: 20_000 });
  await expect(casella).toHaveValue("Nome del collegamento");
  await expect(casella).toHaveAttribute("placeholder", "Centrale di prova");
  await casella.fill("Antifurto di casa");
  await foto(page, testInfo, "config-nome-centrale-sola", "#ed-body .dm-area-sola");
  await page.locator("#ed-body .dm-area-sola [data-area-save]").evaluate((b) => b.click());
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem("cd_centrali") || "[]")[0]?.nome),
    )
    .toBe("Antifurto di casa");

  await page.locator("#editor-modal .ed-head-close").first().click();
  await expect(page.locator("#editor-modal")).toBeHidden();
  await apriLaSicurezza(page);
  const sotto = page.locator(".dm-sec-zone-tit > span");
  await expect(sotto).toContainText("Antifurto di casa");
  await expect(sotto).not.toContainText("Nome del collegamento");

  /* Vuota: torna il pezzo comune di Home Assistant. */
  await page.evaluate(() => window.apriConfigEntita?.());
  await page.locator(voce).evaluate((bottone) => bottone.click());
  await expect(casella).toHaveValue("Antifurto di casa", { timeout: 20_000 });
  await casella.fill("");
  await page.locator("#ed-body .dm-area-sola [data-area-save]").evaluate((b) => b.click());
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem("cd_centrali") || "[]")[0]?.nome),
    )
    .toBe("");
  await page.locator("#editor-modal .ed-head-close").first().click();
  await apriLaSicurezza(page);
  await expect(sotto).toContainText("Centrale di prova");
});
