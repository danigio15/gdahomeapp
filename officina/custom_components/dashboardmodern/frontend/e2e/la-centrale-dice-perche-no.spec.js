/* «Se imposto la centrale Tecnoalarm non mi fa inserire l'antifurto.»
 *
 * Si premeva «Fuori» e non succedeva niente: la centrale aveva detto di no —
 * una zona aperta — e quel no restava dentro Home Assistant. Qui la centrale
 * finta risponde come risponde quella vera, e si guarda cosa vede chi ha
 * premuto: il motivo, e per le zone aperte il tasto che inserisce lo stesso,
 * escludendole.
 *
 * Con `DM_FOTO=<cartella>` fotografa le due finestre.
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

/* Come la pubblica l'integrazione: Fuori e Notte, nessun codice. */
const PANNELLO = {
  entity_id: CENTRALE,
  state: "disarmed",
  attributes: { friendly_name: "Centrale di prova", supported_features: 6 },
};

const ADESSO_DELLE_FOTO = "2026-10-14T18:22:00";

/* Il no di Home Assistant, come arriva sulla presa. */
const no = (chiave, pezzi, parole) => ({
  code: "home_assistant_error",
  message: parole,
  translation_domain: "tecnoalarm",
  translation_key: chiave,
  translation_placeholders: pezzi,
});
const ZONE_APERTE = no(
  "zone_aperte",
  { programma: "Totale", zone: "Finestra cucina, IR soggiorno" },
  "“Totale” not armed: some zones are open (Finestra cucina, IR soggiorno). Close them, or arm bypassing them.",
);
const RIFIUTATO = no(
  "comando_rifiutato",
  { errore: "il codice non comanda il programma 2" },
  "The panel rejected the command: il codice non comanda il programma 2",
);
const SENZA_SERVIZIO = {
  code: "not_found",
  message: "Action tecnoalarm.inserisci not found",
  translation_domain: "homeassistant",
  translation_key: "service_not_found",
  translation_placeholders: { domain: "tecnoalarm", service: "inserisci" },
};

async function boot(page, testInfo) {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 200_000 : 150_000);
  if (process.env.DM_FOTO) await page.clock.setFixedTime(new Date(ADESSO_DELLE_FOTO));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.addInitScript((pannello) => {
    /* Cosa risponde la centrale al prossimo comando: `null` vuol dire di si'. */
    globalThis.__DM_RISPOSTE__ = [];
    globalThis.__DM_SERVICE_CALLS__ = [];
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
        if (message.type === "get_states") result = [pannello];
        if (message.type === "frontend/get_user_data") result = { value: null };
        if (message.type === "call_service") {
          globalThis.__DM_SERVICE_CALLS__.push(message);
          error = globalThis.__DM_RISPOSTE__.shift() || null;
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
  }, PANNELLO);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.waitForFunction((id) => Boolean(eval("_RAW_STATES")[id]), CENTRALE);
  await page.evaluate(() => {
    document.querySelectorAll(".page").forEach((node) => node.classList.remove("active"));
    document.getElementById("page-security")?.classList.add("active");
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
    try {
      render();
    } catch (_errore) {}
  });
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await expect(page.locator('#alarm-stage .alarm-mode-btn[data-mode="away"]')).toBeVisible();
  await page.waitForFunction(() => Boolean(window.callAlarmService?.__dmIlNoDellaCentrale));
}

const risponde = (page, ...risposte) =>
  page.evaluate((risposte) => {
    globalThis.__DM_RISPOSTE__ = risposte;
    globalThis.__DM_SERVICE_CALLS__ = [];
  }, risposte);

const chiamate = (page) =>
  page.evaluate(() =>
    (globalThis.__DM_SERVICE_CALLS__ || []).map((c) => ({
      servizio: `${c.domain}.${c.service}`,
      dati: c.service_data,
    })),
  );

const finestra = (page) => page.locator("#confirm-modal");

async function fotografa(page, nome, testInfo) {
  const cartella = process.env.DM_FOTO;
  if (!cartella) return;
  await page.locator("#cd-boot-overlay").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForTimeout(400);
  await page.screenshot({
    path: `${cartella}/${nome}-${testInfo.project.name}.png`,
    animations: "disabled",
  });
}

test.describe("la centrale che dice di no", () => {
  test("zone aperte: dice quali, e inserisce lo stesso escludendole", async ({
    page,
  }, testInfo) => {
    await boot(page, testInfo);
    await risponde(page, ZONE_APERTE, null);
    await page.locator('#alarm-stage .alarm-mode-btn[data-mode="away"]').click();

    await expect(finestra(page)).toHaveClass(/show/);
    await expect(page.locator("#confirm-title")).toHaveText(
      /Ci sono zone aperte|Some zones are open/,
    );
    await expect(page.locator("#confirm-message")).toContainText("Finestra cucina, IR soggiorno");
    await expect(page.locator("#confirm-ok-btn")).toHaveText(
      /Inserisci escludendole|Arm and bypass them/,
    );
    expect(await chiamate(page)).toEqual([
      { servizio: "alarm_control_panel.alarm_arm_away", dati: { entity_id: CENTRALE } },
    ]);
    await fotografa(page, "centrale-zone-aperte", testInfo);

    /* «Inserisci escludendole»: parte il servizio dell'integrazione, sullo
     * stesso modo che si era premuto. */
    await page.locator("#confirm-ok-btn").click();
    await expect
      .poll(async () => (await chiamate(page)).map((c) => c.servizio))
      .toEqual(["alarm_control_panel.alarm_arm_away", "tecnoalarm.inserisci"]);
    expect((await chiamate(page))[1].dati).toEqual({
      entity_id: CENTRALE,
      modo: "fuori",
      escludi_aperte: true,
    });
    /* Ha detto di si': nessun'altra finestra. */
    await page.waitForTimeout(400);
    await expect(finestra(page)).not.toHaveClass(/show/);
  });

  test("annullare non inserisce niente", async ({ page }, testInfo) => {
    await boot(page, testInfo);
    await risponde(page, ZONE_APERTE);
    await page.locator('#alarm-stage .alarm-mode-btn[data-mode="night"]').click();
    await expect(finestra(page)).toHaveClass(/show/);
    await page.locator("#confirm-modal .confirm-btn-cancel").click();
    await expect(finestra(page)).not.toHaveClass(/show/);
    await page.waitForTimeout(300);
    expect((await chiamate(page)).map((c) => c.servizio)).toEqual([
      "alarm_control_panel.alarm_arm_night",
    ]);
  });

  test("un altro no: dice cosa ha detto la centrale, e «Riprova» rimanda il comando", async ({
    page,
  }, testInfo) => {
    await boot(page, testInfo);
    await risponde(page, RIFIUTATO, null);
    await page.locator('#alarm-stage .alarm-mode-btn[data-mode="night"]').click();

    await expect(finestra(page)).toHaveClass(/show/);
    await expect(page.locator("#confirm-title")).toHaveText(
      /L'antifurto non si è inserito|The alarm did not arm/,
    );
    await expect(page.locator("#confirm-message")).toContainText(
      "il codice non comanda il programma 2",
    );
    await expect(page.locator("#confirm-ok-btn")).toHaveText(/Riprova|Try again/);
    await fotografa(page, "centrale-rifiuto", testInfo);

    await page.locator("#confirm-ok-btn").click();
    await expect
      .poll(async () => (await chiamate(page)).map((c) => c.servizio))
      .toEqual(["alarm_control_panel.alarm_arm_night", "alarm_control_panel.alarm_arm_night"]);
    await page.waitForTimeout(400);
    await expect(finestra(page)).not.toHaveClass(/show/);
  });

  test("l'integrazione non ancora riavviata: lo dice, invece di tacere", async ({
    page,
  }, testInfo) => {
    await boot(page, testInfo);
    await risponde(page, ZONE_APERTE, SENZA_SERVIZIO);
    await page.locator('#alarm-stage .alarm-mode-btn[data-mode="away"]').click();
    await expect(finestra(page)).toHaveClass(/show/);
    await page.locator("#confirm-ok-btn").click();
    await expect(page.locator("#confirm-message")).toContainText(
      /riavviare Home Assistant|Home Assistant has to be restarted/,
    );
    await expect(finestra(page)).toHaveClass(/show/);
  });

  test("quando dice di sì non si apre nessuna finestra", async ({ page }, testInfo) => {
    await boot(page, testInfo);
    await risponde(page);
    await page.locator('#alarm-stage .alarm-mode-btn[data-mode="away"]').click();
    await expect
      .poll(async () => (await chiamate(page)).map((c) => c.servizio))
      .toEqual(["alarm_control_panel.alarm_arm_away"]);
    await page.waitForTimeout(400);
    await expect(finestra(page)).not.toHaveClass(/show/);
  });
});
