import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

/* La foto dell'auto si sceglie, non si scrive.
 *
 * Il campo chiedeva un percorso come "/local/auto.png": bisognava sapere che
 * /config/www si chiama /local, come si chiama il file e come si scrive. Il
 * tasto 📁 apre le cartelle che Home Assistant gia' elenca, e la foto scelta
 * viene copiata nel suo archivio immagini — che la serve a un indirizzo che
 * non scade, al contrario di quello firmato con cui si legge il file. */
const seed = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [],
    appliances: [],
    loads: [],
    lights: [],
    climate: [],
    ev: [{ id: "ev-uno", name: "Prima", brand: "Leapmotor", icon: "mdi:car-electric" }],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {},
  },
  visibility: { home: true, ev: true },
};

/* Un Home Assistant finto che risponde come quello vero: la radice ha una
 * cartella, la cartella ha una foto, e la foto si risolve in un indirizzo
 * firmato. */
async function fingiHomeAssistant(page) {
  await page.addInitScript(() => {
    const cartelle = {
      "": {
        media_content_id: "media-source://media_source",
        title: "Media",
        children: [
          {
            media_content_id: "media-source://media_source/local/auto",
            title: "Auto",
            can_expand: true,
          },
          {
            media_content_id: "media-source://media_source/local/nota.txt",
            title: "nota.txt",
            media_class: "document",
          },
        ],
      },
      "media-source://media_source/local/auto": {
        media_content_id: "media-source://media_source/local/auto",
        title: "Auto",
        children: [
          {
            media_content_id: "media-source://media_source/local/auto/mia.png",
            title: "mia.png",
            media_class: "image",
            can_play: true,
          },
        ],
      },
    };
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
        if (messaggio.type === "dashboardmodern/www/list") {
          const cartelleWww = {
            "": {
              path: "",
              folders: [{ name: "auto", path: "auto" }],
              images: [{ name: "sfondo.jpg", path: "sfondo.jpg", url: "/local/sfondo.jpg" }],
              available: true,
              truncated: false,
            },
            auto: {
              path: "auto",
              folders: [],
              images: [{ name: "mia.png", path: "auto/mia.png", url: "/local/auto/mia.png" }],
              available: true,
              truncated: false,
            },
          };
          return this.manda({
            id: messaggio.id,
            type: "result",
            success: true,
            result: cartelleWww[messaggio.path || ""],
          });
        }
        if (messaggio.type === "media_source/browse_media")
          return this.manda({
            id: messaggio.id,
            type: "result",
            success: true,
            result: cartelle[messaggio.media_content_id || ""],
          });
        /* L'add-on copia la foto in config/www e risponde col suo /local: e'
         * la strada della plancia dentro Home Assistant, dove una richiesta
         * REST senza gettone non parte nemmeno (darebbe solo un 401). */
        if (messaggio.type === "dashboardmodern/www/upload")
          return this.manda({
            id: messaggio.id,
            type: "result",
            success: true,
            /* Il ponte vero la foto la tiene da se', e ne da' l'indirizzo
             * suo: `/dashboardmodern_static/www/…` (`ponte/src/foto.js`). */
            result: {
              path: window.__LA_FOTO_STA_NEL_PONTE__
                ? `/dashboardmodern_static/www/dashboardmodern/${messaggio.filename}`
                : `/local/dashboardmodern/${messaggio.filename}`,
            },
          });
        if (messaggio.type === "media_source/resolve_media")
          return this.manda({
            id: messaggio.id,
            type: "result",
            success: true,
            result: { url: "/media/local/auto/mia.png?authSig=finta", mime_type: "image/png" },
          });
        return this.manda({ id: messaggio.id, type: "result", success: true, result: [] });
      }
      close() {}
    }
    window.WebSocket = PresaFinta;
  });
}

/* Il pezzo che non si puo' provare a vuoto: il file firmato e il caricamento
 * nell'archivio immagini sono due chiamate HTTP a Home Assistant. */
async function fingiArchivioImmagini(page) {
  await page.route("**/media/local/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: Buffer.from([137, 80, 78, 71]) }),
  );
  await page.route("**/api/image/upload", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ id: "abc123", content_type: "image/png" }),
    }),
  );
  await page.route("**/api/image/serve/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/png", body: Buffer.from([137, 80, 78, 71]) }),
  );
}

test.describe("foto dell'auto", () => {
  test("si sfogliano le cartelle di Home Assistant e la foto resta buona", async ({
    page,
  }, testInfo) => {
    await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
    await fingiArchivioImmagini(page);
    await fingiHomeAssistant(page);
    await bootNamespacedDashboard(page, "dashboard.html", testInfo, seed);
    await page.evaluate(() => {
      window.apriConfigEntita();
      window.editorSwitch("sez2");
    });
    /* Coi veicoli salvati il modulo e' chiuso: si apre con la matita. */
    await page.locator("#ed-body [data-ev-edit]").first().click();

    const sfoglia = page.locator('[data-ev-photo="idle"] [data-ev-photo-browse]');
    await expect(sfoglia).toHaveCount(1);
    await sfoglia.scrollIntoViewIfNeeded();
    await sfoglia.click();

    const finestra = page.locator("#dm-media-picker-modal");
    await expect(finestra).toBeVisible();
    // Si sceglie prima dove cercare: /local e le cartelle media.
    await expect(finestra.locator('.dm-media-row[data-media-kind="source"]')).toHaveCount(2);
    await finestra.locator('.dm-media-row[data-media-kind="source"]').nth(1).click();

    // La radice media mostra la cartella; il file di testo non e' una foto.
    await expect(finestra.locator('.dm-media-row[data-media-kind="folder"]')).toHaveText(/Auto/);
    await expect(finestra.locator(".dm-media-row")).toHaveCount(1);
    await expect(finestra.locator(".dm-media-skipped")).toBeVisible();

    await finestra.locator('.dm-media-row[data-media-kind="folder"]').click();
    const foto = finestra.locator('.dm-media-row[data-media-kind="image"]');
    await expect(foto).toHaveText(/mia\.png/);
    await foto.click();

    await expect(finestra).toHaveCount(0);
    // In configurazione finisce l'indirizzo stabile della copia in /local, non
    // quello firmato che sarebbe scaduto da solo.
    await expect
      .poll(() =>
        page.evaluate(
          () => document.querySelector('[data-ev-photo="idle"] [data-ev-photo-input]')?.value || "",
        ),
      )
      .toBe("/local/dashboardmodern/mia.png");
    // E la foto e' quella che la plancia mostra davvero.
    await expect
      .poll(() =>
        page.evaluate(() => document.getElementById("ev-mod-car-img")?.getAttribute("src") || ""),
      )
      .toBe("/local/dashboardmodern/mia.png");
  });

  /* La cartella che Home Assistant non sa elencare.
   *
   * config/www e' servita come /local senza chiedere niente: una foto che sta
   * li' ha gia' il suo indirizzo definitivo, e infatti non viene copiata da
   * nessuna parte — il percorso salvato e' quello, tale e quale. */
  test("le foto in /local si scelgono e restano il percorso che sono", async ({
    page,
  }, testInfo) => {
    await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
    await fingiArchivioImmagini(page);
    await fingiHomeAssistant(page);
    await bootNamespacedDashboard(page, "dashboard.html", testInfo, seed);
    await page.evaluate(() => {
      window.apriConfigEntita();
      window.editorSwitch("sez2");
    });
    /* Coi veicoli salvati il modulo e' chiuso: si apre con la matita. */
    await page.locator("#ed-body [data-ev-edit]").first().click();

    const sfoglia = page.locator('[data-ev-photo="idle"] [data-ev-photo-browse]');
    await expect(sfoglia).toHaveCount(1);
    await sfoglia.scrollIntoViewIfNeeded();
    await sfoglia.click();

    const finestra = page.locator("#dm-media-picker-modal");
    await finestra.locator('.dm-media-row[data-media-kind="source"]').first().click();
    await expect(finestra.locator('.dm-media-row[data-media-kind="folder"]')).toHaveText(/auto/);
    await finestra.locator('.dm-media-row[data-media-kind="folder"]').click();
    await finestra.locator('.dm-media-row[data-media-kind="image"]').click();

    await expect(finestra).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(
          () => document.querySelector('[data-ev-photo="idle"] [data-ev-photo-input]')?.value || "",
        ),
      )
      .toBe("/local/auto/mia.png");
  });

  /* Dal campo (#711): «ho provato a inserirle nei formati indicati ma non
   * vengono visualizzate».
   *
   * La foto presa «Dal dispositivo» il ponte la tiene nella sua cartella e ne
   * da' l'indirizzo, `/dashboardmodern_static/www/…`. La plancia lo prendeva
   * per un percorso di Home Assistant scritto senza `/local` e ce lo metteva
   * davanti: salvava `/local/dashboardmodern_static/www/…`, un file che non
   * esiste, e l'auto restava senza foto. La prova di sopra non lo vedeva
   * perche' rispondeva con un `/local`, che il ponte non da'. */
  test("la foto presa dal dispositivo si vede, e resta quella del ponte", async ({
    page,
  }, testInfo) => {
    const chieste = [];
    page.on("request", (richiesta) => {
      const dove = new URL(richiesta.url()).pathname;
      if (dove.includes("dashboardmodern_static/www/")) chieste.push(dove);
    });
    await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
    /* Un PNG vero, di un punto: l'immagine deve caricarsi davvero. */
    const unPunto = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
      "base64",
    );
    await page.route("**/dashboardmodern_static/www/**", (route) =>
      new URL(route.request().url()).pathname.startsWith("/local/")
        ? route.fulfill({ status: 404, body: "" })
        : route.fulfill({ status: 200, contentType: "image/png", body: unPunto }),
    );
    await fingiArchivioImmagini(page);
    await page.addInitScript(() => {
      window.__LA_FOTO_STA_NEL_PONTE__ = true;
    });
    await fingiHomeAssistant(page);
    await bootNamespacedDashboard(page, "dashboard.html", testInfo, seed);
    await page.evaluate(() => {
      window.apriConfigEntita();
      window.editorSwitch("sez2");
    });
    await page.locator("#ed-body [data-ev-edit]").first().click();

    const sfoglia = page.locator('[data-ev-photo="idle"] [data-ev-photo-browse]');
    await sfoglia.scrollIntoViewIfNeeded();
    await sfoglia.click();
    const finestra = page.locator("#dm-media-picker-modal");
    await expect(finestra).toBeVisible();
    await finestra
      .locator("[data-upload]")
      .setInputFiles({ name: "la-mia-auto.png", mimeType: "image/png", buffer: unPunto });
    await expect(finestra).toHaveCount(0);

    const delPonte = "/dashboardmodern_static/www/dashboardmodern/la-mia-auto.png";
    /* In configurazione va l'indirizzo del ponte, tale e quale. */
    await expect
      .poll(() =>
        page.evaluate(
          () => document.querySelector('[data-ev-photo="idle"] [data-ev-photo-input]')?.value || "",
        ),
      )
      .toBe(delPonte);
    await expect
      .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("cd_ev_image") || '""')))
      .toBe(delPonte);
    /* L'anteprima si carica, e la foto e' quella che la plancia mostra. */
    await expect(page.locator('[data-ev-photo="idle"]:has([data-ev-photo-input])')).toHaveAttribute(
      "data-ev-photo-state",
      "ok",
    );
    await expect
      .poll(() =>
        page.evaluate(() => {
          const foto = document.getElementById("ev-mod-car-img");
          return foto?.getAttribute("src") ? new URL(foto.src).pathname : "";
        }),
      )
      .toBe(delPonte);
    /* E nessuno e' andato a cercarla in Home Assistant. */
    expect(chieste.length).toBeGreaterThan(0);
    expect(chieste.filter((dove) => dove.startsWith("/local/"))).toEqual([]);
  });

  /* Quando Home Assistant non risponde la finestra lo dice e si chiude senza
   * toccare niente: un percorso gia' scritto a mano non si perde per aver
   * provato a sfogliare. */
  test("senza Home Assistant lo dice, e il percorso scritto resta", async ({ page }, testInfo) => {
    await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
    await bootNamespacedDashboard(page, "dashboard.html", testInfo, seed);
    await page.evaluate(() => {
      window.apriConfigEntita();
      window.editorSwitch("sez2");
    });
    /* Coi veicoli salvati il modulo e' chiuso: si apre con la matita. */
    await page.locator("#ed-body [data-ev-edit]").first().click();
    const campo = page.locator('[data-ev-photo="idle"] [data-ev-photo-input]');
    await expect(campo).toHaveCount(1);
    await campo.fill("/local/scritta-a-mano.png");

    await page.locator('[data-ev-photo="idle"] [data-ev-photo-browse]').click();
    const finestra = page.locator("#dm-media-picker-modal");
    // La scelta della sorgente c'e' comunque: e' entrandoci che si scopre che
    // Home Assistant non risponde.
    await finestra.locator('.dm-media-row[data-media-kind="source"]').first().click();
    await expect(finestra.locator('[data-status][data-kind="error"]')).not.toBeEmpty();
    await finestra.locator("[data-cancel]").click();
    await expect(finestra).toHaveCount(0);
    await expect(campo).toHaveValue("/local/scritta-a-mano.png");
  });
});
