/* Il citofono fra i pannelli.
 *
 * «Dal pannello della cucina chiamo quello della camera.» Col «Citofono fra i
 * pannelli» acceso in testa c'e' il tasto 📞: apre l'elenco degli altri
 * pannelli accesi, e il tocco su uno lo chiama. Una chiamata in arrivo sveglia
 * il pannello dal riposo e prende lo schermo: Rifiuta e Rispondi.
 *
 * Il centralino (il ponte) qui e' la presa del guscio, che risponde da sola;
 * WebRTC e il microfono sono finti: la voce vera fra due tablet la provano i
 * test del ponte. */
import { expect, test } from "@playwright/test";
import { MURO_DI_PROVA, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

const muro = (page) => page.locator("#dm-muro");
const MURO = { ...MURO_DI_PROVA, tema: "scuro" };
const RENDER = process.env.DM_RENDER_DIR || "";
/* Il render, a finestra aperta del tutto: l'apertura e' un cerchio che si
 * allarga. */
async function scatta(page, nome) {
  if (!RENDER) return;
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${RENDER}/${nome}.png` });
}

/* Un RTCPeerConnection che fa finta: l'offerta, la risposta e le strade
 * raccolte subito. E un microfono con una traccia. */
async function finteDelBrowser(page) {
  await page.addInitScript(() => {
    class Finta {
      constructor() {
        this.iceGatheringState = "complete";
        this.connectionState = "new";
        this.localDescription = null;
      }
      addTrack() {}
      addEventListener() {}
      removeEventListener() {}
      async createOffer() {
        return { type: "offer", sdp: "v=0 offerta" };
      }
      async createAnswer() {
        return { type: "answer", sdp: "v=0 risposta" };
      }
      async setLocalDescription(d) {
        this.localDescription = d;
      }
      async setRemoteDescription(d) {
        this.remoteDescription = d;
        this.connectionState = "connected";
      }
      close() {
        this.connectionState = "closed";
      }
    }
    window.RTCPeerConnection = Finta;
    const traccia = { enabled: true, stop() {} };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => ({ getTracks: () => [traccia], getAudioTracks: () => [traccia] }),
      },
    });
  });
}

/* La presa del guscio fa da centralino: risponde all'ascolto con gli altri
 * pannelli, annota i biglietti, e tiene l'ascolto per mandare gli eventi. */
async function ilCentralino(page) {
  await page.evaluate(() => {
    window.__BIGLIETTI__ = [];
    window.__ASCOLTO__ = 0;
    window.eval(`
      ws = {
        readyState: 1,
        send(grezzo) {
          const m = JSON.parse(grezzo);
          if (m.type === "ponte/citofono/ascolta") {
            window.__ASCOLTO__ = m.id;
            setTimeout(() => pendingWsCallbacks[m.id]?.({
              id: m.id, type: "result", success: true,
              result: { io: "p-1", nome: "Cucina", altri: [
                { chi: "p-2", nome: "Camera" }, { chi: "p-3", nome: "Studio" },
              ] },
            }), 10);
            return;
          }
          if (m.type === "ponte/citofono/manda") {
            window.__BIGLIETTI__.push(m);
            setTimeout(() => {
              const torna = pendingWsCallbacks[m.id];
              delete pendingWsCallbacks[m.id];
              torna?.({ id: m.id, type: "result", success: true, result: {} });
            }, 10);
          }
        },
      };
    `);
    window.__dalCentralino = (data) =>
      window.eval("pendingWsCallbacks")[window.__ASCOLTO__]?.({
        id: window.__ASCOLTO__,
        type: "event",
        event: { event_type: "gdahome_citofono", data },
      });
  });
}

/* Il pannello col citofono acceso: si accende dopo che la presa e' pronta. */
async function apriColCitofono(page, testInfo, { acceso = true } = {}) {
  await finteDelBrowser(page);
  await apriLaCasaAMuro(page, testInfo, { muro: MURO });
  await ilCentralino(page);
  await page.evaluate((acceso) => {
    const m = JSON.parse(localStorage.getItem("cd_muro"));
    localStorage.setItem("cd_muro", JSON.stringify({ ...m, citofonoFraIPannelli: acceso }));
    window.dispatchEvent(new CustomEvent("dashboardmodern:muro"));
  }, acceso);
  await expect(muro(page).locator(".mu-testa")).toBeVisible();
}

const biglietti = (page) => page.evaluate(() => window.__BIGLIETTI__);

test.describe("il citofono fra i pannelli", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  test("spento di serie: niente tasto, niente ascolto", async ({ page }, testInfo) => {
    await apriColCitofono(page, testInfo, { acceso: false });
    await page.waitForTimeout(400);
    await expect(muro(page).locator('[data-mu-fa="citofono-pannelli"]')).toHaveCount(0);
    expect(await page.evaluate(() => window.__ASCOLTO__)).toBe(0);
  });

  test("il 📞 in testa chiama un altro pannello, e la chiamata si chiude", async ({
    page,
  }, testInfo) => {
    await apriColCitofono(page, testInfo);
    const tasto = muro(page).locator('[data-mu-fa="citofono-pannelli"]');
    await expect(tasto).toBeVisible({ timeout: 3000 });
    await tasto.click();
    const elenco = muro(page).locator(".mu-pannelli-elenco");
    await expect(elenco.locator(".mu-pannello-riga")).toHaveCount(2);
    await expect(elenco).toContainText("Camera");
    await expect(elenco).toContainText("Studio");
    await scatta(page, "citofono-pannelli-elenco");

    await elenco.locator('[data-mu-chi="p-2"]').click();
    const chiamata = muro(page).locator(".mu-chiamata");
    await expect(chiamata).toHaveClass(/chiamo/);
    await expect(chiamata).toContainText("Camera");
    await expect(chiamata).toContainText("Sto chiamando");
    await expect.poll(async () => (await biglietti(page)).length).toBe(1);
    const [primo] = await biglietti(page);
    expect(primo).toMatchObject({ a: "p-2", cosa: "chiama", sdp: "v=0 offerta" });
    await scatta(page, "citofono-pannelli-chiamo");

    /* Fuori dalla chiamata non si chiude: si chiude riagganciando. */
    await page.mouse.click(30, 780);
    await expect(chiamata).toBeVisible();

    await page.evaluate(
      (segno) => window.__dalCentralino({ cosa: "risponde", chiamata: segno, sdp: "v=0 risposta" }),
      primo.chiamata,
    );
    await expect(chiamata).toHaveClass(/in-linea/);
    await expect(chiamata.locator("[data-mu-chiamata-tempo]")).toHaveText(/^0:0\d$/);
    await chiamata.locator('[data-mu-fa="chiamata-muto"]').click();
    await expect(chiamata.locator('[data-mu-fa="chiamata-muto"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await scatta(page, "citofono-pannelli-in-linea");

    await chiamata.locator('[data-mu-fa="chiamata-riaggancia"]').click();
    await expect(chiamata).toHaveClass(/finita/);
    await expect(chiamata).toContainText("Chiamata finita");
    await expect
      .poll(async () => (await biglietti(page)).at(-1))
      .toMatchObject({
        a: "p-2",
        cosa: "chiude",
        perche: "riaggancia",
      });
    await expect(chiamata).toHaveCount(0, { timeout: 5000 });
  });

  test("una chiamata in arrivo sveglia il pannello dal riposo, e si risponde", async ({
    page,
  }, testInfo) => {
    await apriColCitofono(page, testInfo);
    await expect(muro(page).locator('[data-mu-fa="citofono-pannelli"]')).toBeVisible({
      timeout: 3000,
    });
    await page.evaluate(() => window.dmMuro.riposa());
    await expect(muro(page).locator(".mu-riposo")).toBeVisible();

    await page.evaluate(() =>
      window.__dalCentralino({
        cosa: "chiama",
        chiamata: "segno-della-camera",
        dal: { chi: "p-2", nome: "Camera" },
        sdp: "v=0 offerta",
      }),
    );
    const chiamata = muro(page).locator(".mu-chiamata");
    await expect(chiamata).toHaveClass(/squilla/);
    await expect(chiamata).toContainText("Camera");
    await expect(chiamata).toContainText("Ti sta chiamando");
    await expect(muro(page).locator(".mu-riposo")).toHaveCount(0);
    await scatta(page, "citofono-pannelli-squilla");

    await chiamata.locator('[data-mu-fa="chiamata-rispondi"]').click();
    await expect(chiamata).toHaveClass(/in-linea/);
    await expect
      .poll(async () => (await biglietti(page)).at(-1))
      .toMatchObject({
        a: "p-2",
        cosa: "risponde",
        chiamata: "segno-della-camera",
        sdp: "v=0 risposta",
      });

    /* L'altro riaggancia. */
    await page.evaluate(() =>
      window.__dalCentralino({
        cosa: "chiude",
        chiamata: "segno-della-camera",
        perche: "riaggancia",
      }),
    );
    await expect(chiamata).toHaveClass(/finita/);
    await expect(chiamata).toHaveCount(0, { timeout: 5000 });
  });

  test("Rifiuta dice all'altro che non si puo' rispondere", async ({ page }, testInfo) => {
    await apriColCitofono(page, testInfo);
    await expect(muro(page).locator('[data-mu-fa="citofono-pannelli"]')).toBeVisible({
      timeout: 3000,
    });
    await page.evaluate(() =>
      window.__dalCentralino({
        cosa: "chiama",
        chiamata: "segno-dello-studio",
        dal: { chi: "p-3", nome: "Studio" },
        sdp: "v=0 offerta",
      }),
    );
    const chiamata = muro(page).locator(".mu-chiamata");
    await chiamata.locator('[data-mu-fa="chiamata-rifiuta"]').click();
    await expect(chiamata).toContainText("Chiamata rifiutata");
    await expect
      .poll(async () => (await biglietti(page)).at(-1))
      .toMatchObject({
        a: "p-3",
        cosa: "chiude",
        perche: "rifiutata",
      });
  });

  test("il pannello piccolo: la chiamata in arrivo ci sta", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 800, height: 480 });
    await apriColCitofono(page, testInfo);
    await expect(muro(page).locator('[data-mu-fa="citofono-pannelli"]')).toBeVisible({
      timeout: 3000,
    });
    await page.evaluate(() =>
      window.__dalCentralino({
        cosa: "chiama",
        chiamata: "segno-della-camera",
        dal: { chi: "p-2", nome: "Camera" },
        sdp: "v=0 offerta",
      }),
    );
    const chiamata = muro(page).locator(".mu-chiamata");
    await expect(chiamata).toHaveClass(/squilla/);
    for (const fa of ["chiamata-rifiuta", "chiamata-rispondi"]) {
      const box = await chiamata.locator(`[data-mu-fa="${fa}"]`).boundingBox();
      expect(box.y + box.height).toBeLessThanOrEqual(480);
    }
    await scatta(page, "citofono-pannelli-squilla-7");
  });
});
