/* «Ho bisogno di attivare su una telecamera anche la possibilità di parlare.»
 *
 * Nella scheda delle telecamere c'è «Si può parlare», sotto «dal vivo»; nel
 * popup di una telecamera che ce l'ha accesa c'è il tasto «Parla», fuori dal
 * corpo che le strade del video riscrivono. Senza la scelta il tasto non c'è,
 * e chiudere il popup lo toglie.
 *
 * Con `FOTO_PARLA=<cartella>` fotografa la scheda e il popup.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const seme = (parla) => ({
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [
      { id: "cam1", name: "Salotto", entity: "camera.salotto", ...(parla ? { parla: true } : {}) },
      { id: "cam2", name: "Cortile", entity: "camera.cortile" },
    ],
    appliances: [],
    loads: [],
    climate: [],
    ev: [],
    covers: [],
    lights: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {},
  },
  visibility: { home: true, security: true },
});

/* Un ponte finto che di ogni telecamera dice «sa fare il WebRTC»: così la
 * strada si sceglie subito, senza passare dalla fila del guscio. */
function ponteCheSaIlWebRtc() {
  class PonteFinto extends EventTarget {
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
    send(grezzo) {
      const messaggio = JSON.parse(grezzo);
      if (messaggio.type === "auth") return;
      let risultato = null;
      if (messaggio.type === "get_states") risultato = [];
      else if (messaggio.type === "frontend/get_user_data") risultato = { value: null };
      else if (messaggio.type === "camera/capabilities")
        risultato = { frontend_stream_types: ["web_rtc"] };
      else if (messaggio.type === "camera/webrtc/get_client_config")
        risultato = { configuration: { iceServers: [] } };
      else if (messaggio.type === "call_service") risultato = {};
      queueMicrotask(() =>
        this.onmessage?.({
          data: JSON.stringify({
            id: messaggio.id,
            type: "result",
            success: true,
            result: risultato,
          }),
        }),
      );
    }
    close() {
      this.readyState = 3;
      this.onclose?.({});
    }
  }
  window.__DASHBOARDMODERN_BRIDGE_WS__ = PonteFinto;
  window.WebSocket = PonteFinto;
}

async function avvia(page, testInfo, parla, { colPonte = false } = {}) {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 200_000 : 150_000);
  await page.route("https://**", (r) => r.fulfill({ status: 200, body: "" }));
  if (colPonte) await page.addInitScript(ponteCheSaIlWebRtc);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme(parla));
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60000,
  });
  await page.evaluate(() => {
    const stati = eval("_RAW_STATES");
    for (const [id, nome] of [
      ["camera.salotto", "Salotto"],
      ["camera.cortile", "Cortile"],
    ])
      stati[id] = { entity_id: id, state: "idle", attributes: { friendly_name: nome } };
    window.applyStates?.();
  });
}

async function fotografa(locator, nome, testInfo) {
  const cartella = process.env.FOTO_PARLA;
  if (!cartella) return;
  await locator.page().waitForTimeout(600);
  await locator.screenshot({
    path: `${cartella}/${nome}-${testInfo.project.name}.png`,
    animations: "disabled",
  });
}

test("nella scheda delle telecamere c'è «Si può parlare», spento di serie", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, false);
  await page.evaluate(() => window.apriConfigEntita());
  await page.locator('.ed-tab[data-tab="sez4"][data-dm-vista="telecamere"]').dispatchEvent("click");
  const casella = page.locator("#dm-cam-parla");
  await expect(casella).toHaveCount(1, { timeout: 20_000 });
  await expect(casella).not.toBeChecked();
  /* Sotto «dal vivo»: le righe che parlano della stessa telecamera stanno insieme. */
  const ordine = await page.evaluate(() => {
    const vivo = document.getElementById("dm-cam-vivo")?.closest(".dm-vivo-casella");
    const parla = document.getElementById("dm-cam-parla")?.closest(".dm-parla-casella");
    return Boolean(vivo && parla && vivo.nextElementSibling === parla);
  });
  expect(ordine).toBe(true);
  await casella.evaluate((nodo) => {
    const fisarmonica = nodo.closest("details");
    if (fisarmonica) fisarmonica.open = true;
    nodo.scrollIntoView({ block: "center" });
  });
  await fotografa(
    page.locator("#dm-cam-parla").locator("xpath=ancestor::div[contains(@class,'ed-form')][1]"),
    "parla-scheda",
    testInfo,
  );
});

test("il popup della telecamera che parla ha il tasto, e chiuderlo lo toglie", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, true);
  /* Il microfono che dice di no: il tasto spiega perché. */
  await page.evaluate(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: () =>
          Promise.reject(Object.assign(new Error("negato"), { name: "NotAllowedError" })),
      },
    });
    window.apriCamera("cam-salotto", "Salotto");
  });
  const tasto = page.locator("#details-modal #dm-cam-parla-tasto [data-dm-parla]");
  await expect(tasto).toBeVisible({ timeout: 20_000 });
  await expect(tasto).toContainText(/Parla|Talk/);
  await fotografa(
    page.locator("#details-modal .modal-content, #details-modal").first(),
    "parla-popup",
    testInfo,
  );
  await tasto.click();
  const perche = page.locator("#dm-cam-parla-tasto .dm-parla-perche");
  await expect(perche).toContainText(/microfono non è permesso|microphone is not allowed/);
  await fotografa(
    page.locator("#details-modal .modal-content, #details-modal").first(),
    "parla-negato",
    testInfo,
  );
  await page.evaluate(() => window.forceClose("details-modal"));
  await expect(page.locator("#dm-cam-parla-tasto")).toHaveCount(0);
});

/* «Ora è collegato in WebRTC ma non vedo il Parla.» Quando la strada si sa già
 * (Home Assistant ha detto che la telecamera sa fare il WebRTC, o la si ricorda
 * dalla volta prima) il popup si apre dalla scorciatoia, e la fila del guscio
 * non viene chiamata: il tasto era appeso lì, e spariva proprio quando il video
 * andava bene. */
test("il tasto c'è anche quando il video parte subito dalla strada già nota", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, true, { colPonte: true });
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
    /* La strada del WebRTC che riesce al primo colpo. */
    window.dmCamWebRTC = async () => {
      window.__SCORCIATOIA__ = (window.__SCORCIATOIA__ || 0) + 1;
    };
    window.apriCamera("cam-salotto", "Salotto");
  });
  await expect.poll(() => page.evaluate(() => window.__SCORCIATOIA__ || 0)).toBe(1);
  const tasto = page.locator("#details-modal #dm-cam-parla-tasto [data-dm-parla]");
  await expect(tasto).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("#dm-cam-parla-tasto")).toHaveCount(1);
  /* Un'altra telecamera, senza la scelta: il tasto della prima non resta. */
  await page.evaluate(() => window.apriCamera("cam-cortile", "Cortile"));
  await expect.poll(() => page.evaluate(() => window.__SCORCIATOIA__ || 0)).toBe(2);
  await expect(page.locator("#dm-cam-parla-tasto")).toHaveCount(0);
  await page.evaluate(() => window.forceClose("details-modal"));
});

test("senza «Si può parlare» il popup non ha il tasto", async ({ page }, testInfo) => {
  await avvia(page, testInfo, true);
  await page.evaluate(() => window.apriCamera("cam-cortile", "Cortile"));
  await expect(page.locator("#details-modal")).toHaveClass(/show/, { timeout: 20_000 });
  await page.waitForTimeout(800);
  await expect(page.locator("#dm-cam-parla-tasto")).toHaveCount(0);
});
