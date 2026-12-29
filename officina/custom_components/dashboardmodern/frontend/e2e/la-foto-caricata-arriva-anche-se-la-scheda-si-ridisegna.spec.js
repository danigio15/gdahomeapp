/* La foto caricata arriva anche se la scheda si ridisegna (#711).
 *
 * «Carico la foto dell'auto dal blocco Immagine, scelgo il file e non succede
 * nulla.» La scheda dell'auto si ridisegna da sola — arriva una
 * configurazione, la pagina torna in primo piano — e il blocco «Immagine» di
 * prima resta staccato dalla pagina. Se succede mentre la finestra dei file e'
 * aperta, la scelta non risale fino a chi la ascolta; se succede mentre la
 * foto si riduce e parte, l'annuncio «ho scelto» lo riceve un blocco che non
 * c'e' piu'. In tutti e due i casi la foto non finiva su niente, in silenzio.
 *
 * L'auto qui sotto e' finta.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const seme = {
  schema_version: 4,
  sections: { rooms: [], lights: [], appliances: [], loads: [], covers: [], ev: [] },
  visibility: { home: true, ev: true },
};

/* Un punto solo, ma un PNG vero: il blocco lo apre e lo riduce davvero. */
const FOTO = {
  name: "elettrica.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64",
  ),
};

/* Home Assistant finto: prende la foto e, dopo un momento come una rete vera,
 * risponde con l'indirizzo dove l'ha messa. */
async function fingiHomeAssistant(page, attesa) {
  await page.addInitScript((attesa) => {
    class PresaFinta extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      constructor() {
        super();
        queueMicrotask(() => {
          this.dispatchEvent(new Event("open"));
          this.onopen?.();
          this.manda({ type: "auth_required", ha_version: "test" });
        });
      }
      manda(valore) {
        const evento = new MessageEvent("message", { data: JSON.stringify(valore) });
        this.dispatchEvent(evento);
        this.onmessage?.(evento);
      }
      send(payload) {
        const messaggio = JSON.parse(payload);
        if (messaggio.type === "auth") return this.manda({ type: "auth_ok", ha_version: "test" });
        if (messaggio.type === "dashboardmodern/www/upload") {
          setTimeout(
            () =>
              this.manda({
                id: messaggio.id,
                type: "result",
                success: true,
                result: { path: `/local/dashboardmodern/riquadri/${messaggio.filename}` },
              }),
            attesa,
          );
          return undefined;
        }
        return this.manda({ id: messaggio.id, type: "result", success: true, result: [] });
      }
      close() {}
    }
    window.WebSocket = PresaFinta;
  }, attesa);
}

async function apriLaSchedaDellAuto(page, testInfo, { attesa = 50 } = {}) {
  await page.route("https://**", (r) => r.fulfill({ status: 200, body: "" }));
  await page.route("**/local/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: FOTO.buffer }),
  );
  await fingiHomeAssistant(page, attesa);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((nodo) => nodo.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true);
  await page.evaluate(() => {
    localStorage.setItem(
      "cd_ev_cars",
      JSON.stringify([{ name: "Elettrica", uid: "ev-uno", entities: {} }]),
    );
    localStorage.setItem("cd_ev_car_active", "0");
    window.apriConfigEntita();
    window.editorSwitch("sez2");
  });
  /* Coi veicoli salvati il modulo e' chiuso: si apre con la matita. */
  await page.locator("#ed-body [data-ev-edit]").first().click();
  await expect(page.locator("[data-ev-photos] label.dm-rqi-big")).toBeVisible({ timeout: 20000 });
}

/* La scheda si ridisegna: il campo dei file di prima non sta piu' in pagina. */
async function ridisegnaLaScheda(page) {
  const staccato = await page.evaluate(() => {
    const prima = document.querySelector("[data-ev-photos] [data-dm-rqi-carica]");
    window.dispatchEvent(new Event("pageshow"));
    return !prima.isConnected;
  });
  expect(staccato, "la scheda non si e' ridisegnata: la prova non prova nulla").toBe(true);
  await expect(page.locator("[data-ev-photos] [data-dm-rqi-carica]")).toHaveCount(1);
}

const fotoDellAuto = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("cd_ev_cars") || "[]")[0]?.img || "");

test("la scheda si ridisegna con la finestra dei file aperta: la foto arriva lo stesso", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await apriLaSchedaDellAuto(page, testInfo);
  const [finestra] = await Promise.all([
    page.waitForEvent("filechooser"),
    page.locator("[data-ev-photos] label.dm-rqi-big").click(),
  ]);
  await ridisegnaLaScheda(page);
  await finestra.setFiles(FOTO);
  await expect
    .poll(() => fotoDellAuto(page), { timeout: 20000 })
    .toMatch(/riquadri\/elettrica\.(webp|jpg)$/);
  await expect(page.locator('[data-ev-photo="idle"] [data-ev-photo-input]')).toHaveValue(
    /riquadri\/elettrica\.(webp|jpg)$/,
  );
});

test("la scheda si ridisegna mentre la foto parte: la foto arriva lo stesso", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await apriLaSchedaDellAuto(page, testInfo, { attesa: 1500 });
  await page.locator("[data-ev-photos] [data-dm-rqi-carica]").setInputFiles(FOTO);
  await page.waitForTimeout(400);
  await ridisegnaLaScheda(page);
  await expect
    .poll(() => fotoDellAuto(page), { timeout: 20000 })
    .toMatch(/riquadri\/elettrica\.(webp|jpg)$/);
  await expect(page.locator('[data-ev-photo="idle"] [data-ev-photo-input]')).toHaveValue(
    /riquadri\/elettrica\.(webp|jpg)$/,
  );
  /* Il messaggio «carico…» non resta appeso al blocco nuovo. */
  await expect(page.locator("[data-ev-photos] [data-dm-rqi-stato]")).toHaveText("");
});

test("se allo stesso posto intanto c'e' un altro, la foto non finisce su di lui", async ({
  page,
}, testInfo) => {
  /* Le chiavi dei dispositivi sono il posto nell'elenco: riordinato l'elenco
   * mentre la foto parte, la stessa chiave e' di un altro. Il blocco porta il
   * nome di chi e', e se non combacia la foto non si mette su nessuno. */
  test.setTimeout(120_000);
  await apriLaSchedaDellAuto(page, testInfo, { attesa: 1500 });
  await page.locator("[data-ev-photos] [data-dm-rqi-carica]").setInputFiles(FOTO);
  await page.waitForTimeout(400);
  await ridisegnaLaScheda(page);
  await page.evaluate(() => {
    document.querySelector("[data-ev-photos] [data-dm-rqi]").dataset.dmRqiNome = "Un'altra";
  });
  await page.waitForTimeout(4000);
  expect(await fotoDellAuto(page), "la foto e' finita sul blocco di un altro").toBe("");
});
