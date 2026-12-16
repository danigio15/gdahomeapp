/* Sull'iPhone la X che chiude il video a schermo intero si vede.
 *
 * Dal campo, con la foto: aperto il video di una telecamera e premuto
 * «Schermo intero», sull'iPhone la X per tornare indietro non si vedeva. Li'
 * lo schermo intero e' finto — il riquadro del video diventa fisso e prende
 * tutto il vetro — e la X stava a 16 pixel dal bordo di sopra, sotto l'ora e
 * la fascia che l'app tiene per se'. Ora scende sotto la fascia.
 *
 * La fascia si scrive come la scrive l'app, e il riquadro e' quello vero del
 * guscio: la X e la funzione che lo manda a schermo intero sono le sue.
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
  visibility: { home: true },
};

const FASCIA = 59;

test.use({
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
});

async function aSchermoIntero(page, testInfo, alto, primaDiPartire = async () => {}) {
  await page.setViewportSize({ width: 393, height: 852 });
  await primaDiPartire();
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  // Il velo dell'avvio se ne va da se' quando la casa risponde; qui la casa
  // e' finta, e per la foto lo si toglie a mano.
  await page.evaluate(() => document.getElementById("cd-boot-overlay")?.remove());
  await page.evaluate((fascia) => {
    if (fascia) {
      const foglio = document.createElement("style");
      foglio.id = "gdahome-misure";
      foglio.textContent = `:root{--gdahome-alto:${fascia}px;--gdahome-basso:0px}`;
      document.body.appendChild(foglio);
    }
    // Il riquadro del video come lo scrive il guscio, con la sua X.
    const posto = document.createElement("div");
    posto.id = "prova-del-video";
    // eslint-disable-next-line no-undef
    posto.innerHTML = `<div id="video-iframe-container" class="cam-zoom-container" style="position:relative;padding-top:56.25%">${_DM_FS_BTNS}</div>`;
    document.body.appendChild(posto);
    window.toggleFullScreenCam();
  }, alto);
  const x = page.locator("#close-fullscreen-btn");
  await expect(x).toBeVisible();
  return x;
}

test("la X del video a schermo intero sta sotto la fascia dell'app", async ({ page }, testInfo) => {
  const x = await aSchermoIntero(page, testInfo, FASCIA);
  const riquadro = await x.boundingBox();
  expect(riquadro.y).toBeGreaterThanOrEqual(FASCIA);
  expect(riquadro.x + riquadro.width).toBeLessThanOrEqual(393);
  // Ed e' lei quella che il dito prende, non qualcosa sopra.
  const preso = await page.evaluate(({ cx, cy }) => document.elementFromPoint(cx, cy)?.id || "", {
    cx: riquadro.x + riquadro.width / 2,
    cy: riquadro.y + riquadro.height / 2,
  });
  expect(preso).toBe("close-fullscreen-btn");
  if (process.env.DM_FOTO) {
    await page.screenshot({ path: `${process.env.DM_FOTO}/x-del-video-iphone.png` });
  }
  await x.click();
  await expect(x).toBeHidden();
  const fisso = await page.evaluate(
    () => getComputedStyle(document.getElementById("video-iframe-container")).position,
  );
  expect(fisso).not.toBe("fixed");
});

test("senza fascia la X resta a 16 pixel, come prima", async ({ page }, testInfo) => {
  const x = await aSchermoIntero(page, testInfo, 0);
  const riquadro = await x.boundingBox();
  expect(Math.round(riquadro.y)).toBe(16);
});

/* Nell'app di Home Assistant, col chiosco, la fascia non la scrive nessuno:
 * la misura la plancia dalla zona sicura del telefono. La X deve scendere
 * anche li'. */
test("nell'app di Home Assistant la X scende sotto la fascia misurata", async ({
  page,
  browserName,
}, testInfo) => {
  test.skip(browserName !== "chromium", "la fascia si finge con il protocollo di Chromium");
  const x = await aSchermoIntero(page, testInfo, 0, async () => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: FASCIA, bottom: 34 } });
  });
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));
  await expect
    .poll(async () => Math.round((await x.boundingBox()).y))
    .toBeGreaterThanOrEqual(FASCIA);
  const riquadro = await x.boundingBox();
  const preso = await page.evaluate(({ cx, cy }) => document.elementFromPoint(cx, cy)?.id || "", {
    cx: riquadro.x + riquadro.width / 2,
    cy: riquadro.y + riquadro.height / 2,
  });
  expect(preso).toBe("close-fullscreen-btn");
  if (process.env.DM_FOTO) {
    await page.screenshot({ path: `${process.env.DM_FOTO}/x-del-video-home-assistant.png` });
  }
});
