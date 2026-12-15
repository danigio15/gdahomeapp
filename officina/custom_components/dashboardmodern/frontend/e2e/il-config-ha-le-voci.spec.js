/* «Spacca la sezione sicurezza: crea telecamere ai lati nel menu e centrale
 * antifurto, altrimenti non si capisce nulla.» E il Mini PC uguale.
 *
 * Nel Config la Sicurezza era una pagina sola con dentro la centrale e,
 * sotto, le telecamere coi rilevamenti; il Mini PC il server, le macchine e
 * «Se cade internet». Qui si pretende il menu vero: ogni cosa ha la sua voce
 * a lato, sotto ogni voce si vedono solo i suoi pezzi, e passando da una
 * all'altra non si perde quello che si e' scritto.
 *
 * Con `DM_FOTO=<cartella>` fotografa le voci.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [
      { id: "cam-corte", name: "Cortile", entity: "camera.cortile" },
      { id: "cam-porta", name: "Ingresso", entity: "camera.ingresso" },
    ],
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
      "dm.security_centrale_allarme": "alarm_control_panel.casa",
    },
  },
  visibility: { home: true, security: true, server: true },
};

const voce = (scheda, vista = "") =>
  vista
    ? `#editor-modal .ed-tab[data-tab="${scheda}"][data-dm-vista="${vista}"]`
    : `#editor-modal .ed-tab[data-tab="${scheda}"]:not([data-dm-vista])`;

async function apriIlConfig(page, testInfo, giaConfigurato = null) {
  test.setTimeout(150_000);
  if (process.env.DM_FOTO) await page.clock.setFixedTime(new Date("2026-10-15T10:30:00"));
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60_000,
  });
  await page.evaluate(() => document.getElementById("cd-boot-overlay")?.remove());
  if (giaConfigurato)
    await page.evaluate((valori) => {
      for (const [chiave, valore] of Object.entries(valori))
        window.localStorage.setItem(chiave, JSON.stringify(valore));
    }, giaConfigurato);
  await page.evaluate(() => window.apriConfigEntita?.());
  await expect(page.locator(voce("sez4", "telecamere"))).toHaveCount(1, { timeout: 20_000 });
}

const premi = async (page, selettore) => {
  await page.locator(selettore).evaluate((bottone) => bottone.click());
  await page.waitForTimeout(350);
};

/* I pezzi del corpo che si vedono, per nome. */
const siVedono = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#ed-body > *")]
      .filter((n) => n.getClientRects().length)
      .map((n) => (n.id ? `#${n.id}` : `.${String(n.className).split(" ")[0]}`)),
  );

const accese = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#editor-modal .ed-tab.active")].map(
      (n) => `${n.dataset.tab}${n.dataset.dmVista ? `:${n.dataset.dmVista}` : ""}`,
    ),
  );

const titolo = (page) => page.locator("#ed-body .dm-alberatura-titolo-nome").innerText();

async function foto(page, testInfo, nome, famiglia) {
  if (!process.env.DM_FOTO) return;
  /* La colonna con la sola famiglia: le voci nuove si vedono senza scorrere. */
  await page
    .locator(`#editor-modal [data-dm-famiglia="${famiglia}"]:not(.active)`)
    .evaluateAll((chip) => chip[0]?.click());
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` });
}

test("nel menu a lato ogni cosa ha la sua voce, in ordine", async ({ page }, testInfo) => {
  await apriIlConfig(page, testInfo);
  const colonna = await page.evaluate(() =>
    [...document.querySelectorAll("#editor-modal .ed-tabs > .ed-tab")].map(
      (n) => `${n.dataset.tab}${n.dataset.dmVista ? `:${n.dataset.dmVista}` : ""}`,
    ),
  );
  const posto = (id) => colonna.indexOf(id);
  expect(colonna.slice(posto("sez4"), posto("sez4") + 3)).toEqual([
    "sez4",
    "sez4:telecamere",
    "varchi",
  ]);
  expect(colonna.slice(posto("sez6"))).toEqual([
    "sez6",
    "sez6:macchine",
    "sez6:internet",
    "scollegati",
  ]);
  await expect(page.locator(`${voce("sez4")} [data-dm-config-name]`)).toHaveText(
    "Centrale antifurto",
  );
  await expect(page.locator(`${voce("sez4", "telecamere")} [data-dm-config-name]`)).toHaveText(
    "Telecamere",
  );
  await expect(page.locator(`${voce("sez6", "internet")} [data-dm-config-name]`)).toHaveText(
    "Se cade internet",
  );
  /* Ogni voce col suo disegno, non due volte lo stesso. */
  const disegni = await page.evaluate(() =>
    [...document.querySelectorAll("#editor-modal .ed-tab[data-dm-vista] .dm-beta4-tab-icon")].map(
      (n) => n.dataset.dmOggetto || "",
    ),
  );
  expect(disegni).toEqual(["telecamere", "macchine", "internet"]);
});

test("la Sicurezza: la centrale da una parte, le telecamere dall'altra", async ({
  page,
}, testInfo) => {
  await apriIlConfig(page, testInfo);

  await premi(page, voce("sez4"));
  expect(await accese(page)).toEqual(["sez4"]);
  expect(await titolo(page)).toBe("Centrale antifurto");
  let pezzi = await siVedono(page);
  expect(pezzi).not.toContain("#dm-rilevamenti");
  expect(pezzi).not.toContain("#dm-cam-privata");
  await expect(page.locator("#ed-body #ed-cam-name")).toBeHidden();
  await expect(page.locator("#ed-body #dm-alarm-modes")).toBeVisible();
  await foto(page, testInfo, "config-centrale-antifurto", "sicurezza");

  await premi(page, voce("sez4", "telecamere"));
  /* Una sola accesa, e la scheda per i moduli resta `sez4`. */
  expect(await accese(page)).toEqual(["sez4:telecamere"]);
  expect(await page.evaluate(() => document.querySelector(".ed-tab.active")?.dataset.tab)).toBe(
    "sez4",
  );
  expect(await titolo(page)).toBe("Telecamere");
  pezzi = await siVedono(page);
  expect(pezzi).toEqual(
    expect.arrayContaining(["#dm-rilevamenti", "#dm-cam-privata", "#dm-cam-spenta"]),
  );
  /* La fisarmonica delle telecamere si trova gia' aperta. */
  await expect(page.locator("#ed-body #ed-cam-name")).toBeVisible();
  await expect(page.locator("#ed-body #dm-alarm-modes")).toBeHidden();
  /* Il «Salva» c'e' sotto ogni voce. */
  await expect(page.locator("#ed-body .dm-save-footer")).toBeVisible();
  await foto(page, testInfo, "config-telecamere", "sicurezza");
});

test("passando da una voce all'altra resta quello che si e' scritto", async ({
  page,
}, testInfo) => {
  await apriIlConfig(page, testInfo);
  await premi(page, voce("sez4", "telecamere"));
  await page.locator("#ed-body #ed-cam-name").fill("Vialetto");
  await premi(page, voce("sez4"));
  expect(await titolo(page)).toBe("Centrale antifurto");
  await premi(page, voce("sez4", "telecamere"));
  await expect(page.locator("#ed-body #ed-cam-name")).toHaveValue("Vialetto");
});

test("il Mini PC: il server, le macchine, e «Se cade internet»", async ({ page }, testInfo) => {
  await apriIlConfig(page, testInfo);

  await premi(page, voce("sez6"));
  expect(await accese(page)).toEqual(["sez6"]);
  let pezzi = await siVedono(page);
  expect(pezzi).not.toContain("#dm-macchine-ed");
  expect(pezzi).not.toContain("#dm-internet-caduto");
  await expect(page.locator("#ed-body [data-server-compact]")).toBeVisible();
  await foto(page, testInfo, "config-minipc", "macchine");

  await premi(page, voce("sez6", "macchine"));
  expect(await accese(page)).toEqual(["sez6:macchine"]);
  pezzi = await siVedono(page);
  expect(pezzi).toContain("#dm-macchine-ed");
  expect(pezzi).not.toContain("#dm-internet-caduto");
  await expect(page.locator("#ed-body [data-server-compact]")).toBeHidden();
  await foto(page, testInfo, "config-macchine", "macchine");

  await premi(page, voce("sez6", "internet"));
  expect(await accese(page)).toEqual(["sez6:internet"]);
  expect(await titolo(page)).toBe("Se cade internet");
  pezzi = await siVedono(page);
  expect(pezzi).toContain("#dm-internet-caduto");
  expect(pezzi).not.toContain("#dm-macchine-ed");
  await foto(page, testInfo, "config-se-cade-internet", "macchine");
});

test("da un'altra scheda si arriva dritti alla voce, e tornando si riparte dalla prima", async ({
  page,
}, testInfo) => {
  await apriIlConfig(page, testInfo);
  await premi(page, '#editor-modal .ed-tab[data-tab="sez0"]');
  await premi(page, voce("sez4", "telecamere"));
  expect(await accese(page)).toEqual(["sez4:telecamere"]);
  await expect(page.locator("#ed-body #ed-cam-name")).toBeVisible();

  /* Chi ci arriva per un'altra strada — un collegamento, la guida — trova la
   * scheda dalla sua prima voce. */
  await premi(page, '#editor-modal .ed-tab[data-tab="sez0"]');
  await page.evaluate(() => window.editorSwitch("sez4"));
  await page.waitForTimeout(400);
  expect(await accese(page)).toEqual(["sez4"]);

  /* E la ricerca, che sa solo dov'e' la casella, apre la voce che la contiene. */
  const aperta = await page.evaluate(() =>
    window.dmMostraLaVoceDi(document.querySelector("#ed-body #ed-cam-ent")),
  );
  expect(aperta).toBe(true);
  expect(await accese(page)).toEqual(["sez4:telecamere"]);
  await expect(page.locator("#ed-body #ed-cam-name")).toBeVisible();
});

/* «Mi raccomando: nel rifare il Config fa in modo che le cose gia' configurate
 * non si perdano.» Le voci cambiano solo cosa si vede: sotto ognuna si preme
 * «Salva», che salva la scheda intera coi pezzi delle altre voci nascosti, e
 * quello che la casa aveva gia' deve restare com'era — le telecamere, la
 * centrale, il sensore del Mini PC, le macchine, «Se cade internet». */
const GIA_CONFIGURATO = {
  cd_internet_caduto: {
    attiva: true,
    modem: "switch.presa_modem",
    dispositivi: ["switch.presa_ripetitore", "button.router_riavvia"],
    nomi: { "switch.presa_modem": "Modem fibra", "switch.presa_ripetitore": "Ripetitore di sopra" },
    indirizzi: { "switch.presa_modem": "192.0.2.1", "switch.presa_ripetitore": "192.0.2.5" },
    rami: [
      {
        id: "ramo_1",
        nome: "AP del soggiorno",
        sotto: "switch.presa_ripetitore",
        ip: "192.0.2.21",
      },
    ],
    attesa: 3,
    tentativi: 4,
  },
  cd_macchine: {
    integrazioni: [],
    righe: [
      { entity: "sensor.nas_stato", name: "Presa NAS", icon: "server", famiglia: "rete" },
      {
        entity: "sensor.ap_mansarda_stato",
        name: "AP della mansarda",
        icon: "router",
        famiglia: "rete",
      },
    ],
  },
};

const quelloCheCe = (page) =>
  page.evaluate(() => ({
    telecamere: (window.getCameras?.() || []).map((c) => `${c.name}|${c.entity}`),
    centrale: window.resolveEntity?.("dm.security_centrale_allarme"),
    cpu: window.resolveEntity?.("dm.server_cpu"),
    internet: JSON.parse(window.localStorage.getItem("cd_internet_caduto") || "null"),
    macchine: JSON.parse(window.localStorage.getItem("cd_macchine") || "null"),
  }));

test("premere «Salva» sotto ogni voce non perde quello che era gia' configurato", async ({
  page,
}, testInfo) => {
  await apriIlConfig(page, testInfo, GIA_CONFIGURATO);
  await page.evaluate(() => {
    window.alert = () => {};
  });
  const prima = await quelloCheCe(page);
  expect(prima.telecamere).toEqual(["Cortile|camera.cortile", "Ingresso|camera.ingresso"]);
  expect(prima.centrale).toBe("alarm_control_panel.casa");
  expect(prima.cpu).toBe("sensor.cpu");
  expect(prima.internet).toMatchObject(GIA_CONFIGURATO.cd_internet_caduto);
  expect(prima.macchine.righe.map((r) => r.entity)).toEqual([
    "sensor.nas_stato",
    "sensor.ap_mansarda_stato",
  ]);

  const salva = page.locator("#ed-body [data-dm-save-all]");
  for (const [scheda, vista] of [
    ["sez4", ""],
    ["sez4", "telecamere"],
    ["sez6", ""],
    ["sez6", "macchine"],
    ["sez6", "internet"],
  ]) {
    await premi(page, voce(scheda, vista));
    expect(await accese(page)).toEqual([vista ? `${scheda}:${vista}` : scheda]);
    await expect(salva).toBeVisible();
    await salva.click();
    await page.waitForTimeout(700);
    const dopo = await quelloCheCe(page);
    const dove = vista ? `${scheda}:${vista}` : scheda;
    expect(dopo.telecamere, `le telecamere, salvando da ${dove}`).toEqual(prima.telecamere);
    expect(dopo.centrale, `la centrale, salvando da ${dove}`).toBe(prima.centrale);
    expect(dopo.cpu, `il sensore del Mini PC, salvando da ${dove}`).toBe(prima.cpu);
    expect(dopo.internet, `«Se cade internet», salvando da ${dove}`).toMatchObject(
      GIA_CONFIGURATO.cd_internet_caduto,
    );
    expect(dopo.macchine.righe, `le macchine, salvando da ${dove}`).toEqual(prima.macchine.righe);
  }

  /* E riaprendo il Config da capo c'e' ancora tutto, sotto la sua voce. */
  await page.locator(".ed-head-close").first().click();
  await page.evaluate(() => window.apriConfigEntita?.());
  await premi(page, voce("sez4", "telecamere"));
  await expect(page.locator("#ed-body")).toContainText("camera.cortile");
  await premi(page, voce("sez6", "macchine"));
  await expect(page.locator("#dm-macchine-ed .dm-dich-riga")).toHaveCount(2);
  await premi(page, voce("sez6", "internet"));
  await expect(page.locator("#dm-internet-caduto [data-ic-attiva]")).toBeChecked();
});
