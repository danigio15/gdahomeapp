/* «Nella sezione clima quando è in raffrescamento il colore è giusto: se
 * possibile durante il riscaldamento un colore più "caldo" tipo ambra o rosso.
 * Idem nella barra. Migliorare la dicitura e l'icona in base a ciò che è»
 * (#618).
 *
 * Un condizionatore sta sempre fra i freddi, e la sua card era azzurra col
 * fiocco anche mentre scaldava. Adesso il colore, l'icona, la barra e la
 * parola dicono cosa fa l'unità: scalda, raffresca, o va in automatico. */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";
import { clickBottomTab } from "./helpers/navigation.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [],
    appliances: [],
    loads: [],
    lights: [],
    climate: [
      { id: "cl-salone", type: "clima", name: "Salone", entity: "climate.salone" },
      { id: "cl-camera", type: "clima", name: "Camera", entity: "climate.camera" },
      { id: "cl-studio", type: "clima", name: "Studio", entity: "climate.studio" },
    ],
    ev: [],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {},
  },
  visibility: { home: true, clima: true },
};

const STATI = [
  {
    entity_id: "climate.salone",
    state: "heat",
    attributes: {
      friendly_name: "Salone",
      hvac_action: "heating",
      temperature: 22,
      current_temperature: 19.6,
      hvac_modes: ["off", "heat", "cool", "heat_cool", "dry", "fan_only"],
    },
  },
  {
    entity_id: "climate.camera",
    state: "cool",
    attributes: {
      friendly_name: "Camera",
      hvac_action: "cooling",
      temperature: 24,
      current_temperature: 26.8,
      hvac_modes: ["off", "heat", "cool", "heat_cool", "dry", "fan_only"],
    },
  },
  {
    entity_id: "climate.studio",
    state: "heat_cool",
    attributes: {
      friendly_name: "Studio",
      hvac_action: "heating",
      temperature: 21,
      current_temperature: 18.9,
      hvac_modes: ["off", "heat", "cool", "heat_cool", "dry", "fan_only"],
    },
  },
];

for (const tema of ["light", "dark"]) {
  test(`chi scalda è ambra col fuoco, chi raffresca è azzurro col fiocco (${tema})`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: tema });
    await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
    await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
    await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
    await page.evaluate((stati) => {
      for (const voce of stati) {
        _RAW_STATES[voce.entity_id] = structuredClone(voce);
        STATES[voce.entity_id] = structuredClone(voce);
      }
    }, STATI);
    await clickBottomTab(page, "clima", testInfo);
    await page.waitForSelector("#page-clima .dm-cl-card");

    const salone = page.locator("#card-climate-salone");
    const camera = page.locator("#card-climate-camera");
    const studio = page.locator("#card-climate-studio");
    await expect(salone).toHaveAttribute("data-dm-cl-verso", "caldo");
    await expect(camera).toHaveAttribute("data-dm-cl-verso", "freddo");
    await expect(studio).toHaveAttribute("data-dm-cl-verso", "caldo");

    /* La parola: chi scalda dice «Riscalda», anche in automatico. */
    await expect(salone.locator("[data-dm-cl-state]")).toHaveText(/Riscalda/);
    await expect(camera.locator("[data-dm-cl-state]")).toHaveText(/Raffresca/);
    await expect(studio.locator("[data-dm-cl-state]")).toHaveText(/Riscalda/);

    /* Il colore, nel numero e nella barra: l'ambra del caldo, l'azzurro del
     * freddo. */
    const colore = (card, dove) => card.locator(dove).evaluate((el) => getComputedStyle(el).color);
    const barra = (card) =>
      card.locator("[data-dm-cl-fill]").evaluate((el) => getComputedStyle(el).backgroundImage);
    expect(await colore(salone, "[data-dm-cl-target]")).toBe("rgb(234, 88, 12)");
    expect(await colore(camera, "[data-dm-cl-target]")).toBe("rgb(14, 165, 233)");
    expect(await barra(salone)).toContain("rgb(234, 88, 12)");
    expect(await barra(camera)).toContain("rgb(14, 165, 233)");

    /* E l'icona: la fiamma di chi scalda non è il fiocco di chi raffresca. */
    const icona = (card) => card.locator(".dm-cl-head > .dm-cl-ic").innerHTML();
    expect(await icona(salone)).not.toBe(await icona(camera));
    expect(await icona(salone)).toBe(await icona(studio));

    /* Quando il Salone passa a raffrescare, torna azzurro. */
    await page.evaluate(() => {
      const voce = structuredClone(_RAW_STATES["climate.salone"]);
      voce.state = "cool";
      voce.attributes.hvac_action = "cooling";
      _RAW_STATES["climate.salone"] = voce;
      STATES["climate.salone"] = structuredClone(voce);
      window.applyStates?.();
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
      window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
    });
    await expect(salone).toHaveAttribute("data-dm-cl-verso", "freddo", { timeout: 10_000 });
    await expect(salone.locator("[data-dm-cl-state]")).toHaveText(/Raffresca/);
    await page.evaluate(() => {
      const voce = structuredClone(_RAW_STATES["climate.salone"]);
      voce.state = "heat";
      voce.attributes.hvac_action = "heating";
      _RAW_STATES["climate.salone"] = voce;
      STATES["climate.salone"] = structuredClone(voce);
      window.applyStates?.();
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
      window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
    });
    await expect(salone).toHaveAttribute("data-dm-cl-verso", "caldo", { timeout: 10_000 });

    /* La linguetta in alto: un po' scaldano e un po' raffrescano. */
    const linguetta = page.locator("#clima-page-mode-freddo");
    await expect(linguetta).toHaveAttribute("data-dm-cl-verso", "misto");
    await expect(linguetta).toContainText("Caldo e freddo");
    const fotografa = async (nome) => {
      await testInfo.attach(`${nome}.png`, {
        body: await page.screenshot({ fullPage: false }),
        contentType: "image/png",
      });
      if (process.env.DM_FOTO)
        await page.screenshot({
          path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}-${tema}.png`,
        });
    };
    await page.locator("#page-clima .dm-cl-shell").evaluate((el) => el.scrollIntoView());
    await fotografa("clima-misto");

    /* E quando scaldano tutti, la linguetta dice «Riscaldamento» col fuoco. */
    await page.evaluate(() => {
      const voce = structuredClone(_RAW_STATES["climate.camera"]);
      voce.state = "heat";
      voce.attributes.hvac_action = "heating";
      voce.attributes.temperature = 21;
      voce.attributes.current_temperature = 18.2;
      _RAW_STATES["climate.camera"] = voce;
      STATES["climate.camera"] = structuredClone(voce);
      window.applyStates?.();
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
      window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed", { detail: {} }));
    });
    await expect(linguetta).toHaveAttribute("data-dm-cl-verso", "caldo", { timeout: 10_000 });
    await expect(linguetta).toContainText("Riscaldamento");
    /* L'ambra del caldo del tema (nello scuro e' piu' chiara). */
    const { sfondo, caldo } = await linguetta.evaluate((el) => ({
      sfondo: getComputedStyle(el).backgroundImage,
      caldo: getComputedStyle(el).getPropertyValue("--dm-cl-warm").trim().replace(/\s+/g, ""),
    }));
    expect(sfondo.replace(/\s+/g, "")).toContain(`rgb(${caldo})`);
    await fotografa("clima-tutti-scaldano");
  });
}
