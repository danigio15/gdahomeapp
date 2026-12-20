/* Il clima del muro, acceso o spento come lo vede il telefono.
 *
 * «Ho attivato i termosifoni, poi li ho disattivati dallo smartphone, e sul
 * pannello risultavano ancora attivi.» Il muro guardava solo la modalita'.
 * Un termostato senza lo spento (un Netatmo, certe valvole) la plancia lo
 * spegne in antigelo, e la modalita' resta «heat»; un'unita' con la presa e
 * la soglia la dicono i watt. Il telefono la vedeva spenta, il muro accesa.
 */
import { expect, test } from "@playwright/test";
import { SEME_A_MURO, STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

const muro = (page) => page.locator("#dm-muro");
const servizi = (page) => page.evaluate(() => window.__SERVIZI__.slice());

/* Senza «off» fra le modalita': si spegne in antigelo, come fa la sua app. */
const senzaSpento = (preset) => ({
  state: "heat",
  attributes: {
    friendly_name: "Termosifone camera",
    current_temperature: 19.5,
    temperature: preset === "frost_guard" ? 7 : 21,
    hvac_modes: ["auto", "heat"],
    preset_modes: ["away", "frost_guard", "schedule"],
    preset_mode: preset,
    hvac_action: preset === "frost_guard" ? "idle" : "heating",
    target_temp_step: 0.5,
    min_temp: 7,
    max_temp: 30,
  },
});

const SEME = structuredClone(SEME_A_MURO);
SEME.sections.rooms.push({ id: "camera", name: "Camera" });
SEME.sections.climate.push(
  {
    id: "t9",
    name: "Termosifone camera",
    entity: "climate.termo_camera",
    type: "termo",
    room_id: "camera",
    room: "Camera",
  },
  {
    id: "t10",
    name: "Stufa studio",
    entity: "climate.stufa_studio",
    type: "termo",
    consumo: "sensor.presa_stufa_potenza",
    soglia_consumo: 20,
  },
);

const MURO = {
  attiva: true,
  pagine: [
    {
      id: "p1",
      modello: "personale",
      titolo: "Clima",
      comandi: [
        { tipo: "clima", entita: "climate.termo_camera" },
        { tipo: "clima", entita: "climate.stufa_studio" },
      ],
    },
  ],
};

const STATI = {
  ...STATI_A_MURO,
  "climate.termo_camera": senzaSpento("schedule"),
  "climate.stufa_studio": {
    state: "heat",
    attributes: {
      friendly_name: "Stufa studio",
      current_temperature: 18,
      temperature: 20,
      hvac_modes: ["off", "heat"],
      hvac_action: "heating",
    },
  },
  "sensor.presa_stufa_potenza": {
    state: "640",
    attributes: { unit_of_measurement: "W", device_class: "power" },
  },
};

const carta = (page, id) => muro(page).locator(`.mu-card[data-mu-entita="${id}"]`).first();
const daFuori = (page, stato) =>
  page.evaluate((s) => window.DashboardModernEnergyService.broker.ingestState(s), stato);

test("spento in antigelo dal telefono, sul muro risulta spento", async ({ page }, testInfo) => {
  await apriLaCasaAMuro(page, testInfo, { muro: MURO, stati: STATI, seme: SEME });
  const termo = carta(page, "climate.termo_camera");
  await expect(termo).toHaveClass(/mu-accesa/);
  await daFuori(page, { entity_id: "climate.termo_camera", ...senzaSpento("frost_guard") });
  await expect(termo).not.toHaveClass(/mu-accesa/, { timeout: 3000 });
});

test("dal muro si spegne in antigelo e si riaccende col programma", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name === "mobile",
    "sul pannello piccolo l'accensione e' nella finestra",
  );
  await apriLaCasaAMuro(page, testInfo, { muro: MURO, stati: STATI, seme: SEME });
  const termo = carta(page, "climate.termo_camera");
  await termo.locator('[data-mu-fa="clima-acceso"]').first().click();
  await expect
    .poll(async () => (await servizi(page)).at(-1))
    .toEqual({
      domain: "climate",
      service: "set_preset_mode",
      data: { entity_id: "climate.termo_camera", preset_mode: "frost_guard" },
    });
  await daFuori(page, { entity_id: "climate.termo_camera", ...senzaSpento("frost_guard") });
  await expect(termo).not.toHaveClass(/mu-accesa/, { timeout: 6000 });
  await termo.locator('[data-mu-fa="clima-acceso"]').first().click();
  await expect
    .poll(async () => (await servizi(page)).at(-1))
    .toEqual({
      domain: "climate",
      service: "set_preset_mode",
      data: { entity_id: "climate.termo_camera", preset_mode: "schedule" },
    });
});

test("con la presa e la soglia decidono i watt, come sul telefono", async ({ page }, testInfo) => {
  await apriLaCasaAMuro(page, testInfo, { muro: MURO, stati: STATI, seme: SEME });
  const stufa = carta(page, "climate.stufa_studio");
  await expect(stufa).toHaveClass(/mu-accesa/);
  await daFuori(page, {
    entity_id: "sensor.presa_stufa_potenza",
    state: "3",
    attributes: { unit_of_measurement: "W", device_class: "power" },
  });
  await expect(stufa).not.toHaveClass(/mu-accesa/, { timeout: 3000 });
});
