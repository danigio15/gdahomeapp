/* «Ho scelto il condizionatore, ho salvato, mi ha detto salvato: riaprendo il
 * campo e' vuoto e la sezione dice che non c'e' nessun dispositivo» (#698).
 *
 * Nelle schede a righe i gesti erano due: «＋ Aggiungi» mette la riga
 * nell'elenco, e il salvataggio scrive l'elenco. Chi compila una riga vede in
 * fondo alla scheda, sempre a vista, «💾 Salva sezione», e preme quello:
 * l'elenco si salvava com'era, senza la riga, e senza dirlo.
 *
 * Qui si fa il giro della segnalazione — la lente, la scelta, «Salva sezione»,
 * la scheda riaperta — e si guarda la stessa cosa nelle altre schede fatte allo
 * stesso modo. Poi i due casi in cui premere «Aggiungi» al posto di chi salva
 * potrebbe fare danno: una riga aperta con la matita non deve diventare una
 * riga in piu', e una riga che il suo tasto rifiuta non deve sentirsi dire
 * «salvata».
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

/* Le entita' che Home Assistant conosce, col nome che da' loro. */
const DI_CASA = {
  "climate.condizionatore_di_prova": "Condizionatore di prova",
  "cover.tapparella_di_prova": "Tapparella di prova",
  "switch.zona_di_prova": "Zona di prova",
  "camera.cortile": "Cortile",
};

async function apriIlConfig(page, testInfo) {
  await page.route("https://**", (r) => r.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.evaluate((entita) => {
    const grezzi = eval("typeof _RAW_STATES !== 'undefined' ? _RAW_STATES : null");
    for (const [id, nome] of Object.entries(entita)) {
      const voce = { entity_id: id, state: "off", attributes: { friendly_name: nome } };
      if (grezzi) grezzi[id] = voce;
      if (typeof STATES !== "undefined") STATES[id] = voce;
    }
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  }, DI_CASA);
  await page.evaluate(() => window.apriConfigEntita?.());
  await expect(page.locator("#editor-modal .ed-tab").first()).toBeAttached();
}

const vaiAllaScheda = (page, scheda) =>
  page.evaluate((quale) => {
    [...document.querySelectorAll("#editor-modal .ed-tab")]
      .find((nodo) => nodo.dataset.tab === quale)
      ?.click();
  }, scheda);

/* Scrive in un campo come lo scrive la lente: il valore, e il cambio che
 * risale il documento. */
const scrivi = (page, campo, valore) =>
  page.evaluate(
    ([id, testo]) => {
      const casella = document.getElementById(id);
      if (!casella) return false;
      casella.value = testo;
      casella.dispatchEvent(new Event("input", { bubbles: true }));
      casella.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    },
    [campo, valore],
  );

const salvaLaSezione = (page) => page.locator("#ed-body [data-dm-save-all]").click();

const letto = (page, chiave) =>
  page.evaluate((nome) => {
    try {
      return JSON.parse(localStorage.getItem(nome) || "null");
    } catch (_errore) {
      return null;
    }
  }, chiave);

const unita = async (page) => (await letto(page, "cd_clima_units")) || [];
const entitaDi = (riga) => riga.entity || (riga.entities || [])[0] || "";

test.describe("la riga compilata si salva con la sezione", () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    await apriIlConfig(page, testInfo);
  });

  test("il condizionatore scelto con la lente resta, premendo solo «Salva sezione»", async ({
    page,
  }) => {
    await vaiAllaScheda(page, "sez9");
    await expect(page.locator("#ed-cl-ent")).toBeAttached();
    expect(await unita(page)).toHaveLength(0);

    /* Il giro di chi ha segnalato: la lente e la riga del catalogo. */
    await page.evaluate(() => window.wzPickEntity("#ed-cl-ent"));
    await expect(page.locator("#cd-entpick")).toBeVisible();
    await page.evaluate(() => {
      [...document.querySelectorAll("#cd-entpick [onclick]")]
        .find((riga) =>
          /condizionatore_di_prova/.test(
            riga.dataset?.entity || riga.getAttribute("onclick") || "",
          ),
        )
        ?.click();
    });
    await expect(page.locator("#ed-cl-ent")).toHaveValue("climate.condizionatore_di_prova");

    await salvaLaSezione(page);
    await expect
      .poll(() => unita(page), { message: "«Salva sezione» non ha scritto il condizionatore" })
      .toHaveLength(1);
    const [prima] = await unita(page);
    expect(entitaDi(prima)).toBe("climate.condizionatore_di_prova");
    expect(prima.name).toBe("Condizionatore di prova");

    /* Il momento in cui la segnalazione se ne accorgeva: si esce e si torna. */
    await vaiAllaScheda(page, "sez7");
    await vaiAllaScheda(page, "sez9");
    await expect(page.locator("#ed-cl-ent")).toHaveValue("");
    await expect(
      page.locator("#ed-body .ed-row", { hasText: "Condizionatore di prova" }).first(),
    ).toBeAttached();

    /* E salvare un'altra volta non lo mette due volte. */
    await salvaLaSezione(page);
    await page.waitForTimeout(400);
    expect(await unita(page)).toHaveLength(1);
  });

  for (const caso of [
    {
      nome: "la tapparella",
      scheda: "tapp",
      campo: "ed-tp-ent",
      campoNome: "ed-tp-name",
      entita: "cover.tapparella_di_prova",
      righe: async (page) => (await letto(page, "cd_tapparelle")) || [],
    },
    {
      nome: "la zona d'irrigazione",
      scheda: "irr",
      campo: "ed-irr-ent",
      campoNome: "ed-irr-name",
      entita: "switch.zona_di_prova",
      righe: async (page) => (await letto(page, "cd_irrigazione"))?.zones || [],
    },
    {
      nome: "la telecamera",
      scheda: "sez4",
      vista: "telecamere",
      campo: "ed-cam-ent",
      entita: "camera.cortile",
      righe: async (page) => (await letto(page, "cd_cameras")) || [],
    },
  ]) {
    test(`${caso.nome} compilata resta, premendo solo «Salva sezione»`, async ({ page }) => {
      if (caso.vista)
        await page.evaluate((vista) => {
          document.querySelector(`#editor-modal .ed-tab[data-dm-vista="${vista}"]`)?.click();
        }, caso.vista);
      else await vaiAllaScheda(page, caso.scheda);
      await expect(page.locator(`#${caso.campo}`)).toBeAttached();
      expect(await caso.righe(page)).toHaveLength(0);

      if (caso.campoNome) await scrivi(page, caso.campoNome, "Voce di prova");
      expect(await scrivi(page, caso.campo, caso.entita)).toBe(true);
      await salvaLaSezione(page);

      await expect
        .poll(() => caso.righe(page), { message: `«Salva sezione» non ha scritto ${caso.nome}` })
        .toHaveLength(1);
      expect(entitaDi((await caso.righe(page))[0])).toBe(caso.entita);

      await salvaLaSezione(page);
      await page.waitForTimeout(400);
      expect(await caso.righe(page)).toHaveLength(1);
    });
  }

  test("una riga aperta con la matita si corregge, non si raddoppia", async ({ page }) => {
    /* Le telecamere: la matita riempie il modulo in pagina e lo stesso tasto
     * diventa «Salva telecamera». (Nel clima la matita apre una finestra sua,
     * col suo salvataggio.) */
    const telecamere = async () => (await letto(page, "cd_cameras")) || [];
    await page.evaluate(() => {
      document.querySelector('#editor-modal .ed-tab[data-dm-vista="telecamere"]')?.click();
    });
    await expect(page.locator("#ed-cam-ent")).toBeAttached();
    await scrivi(page, "ed-cam-ent", "camera.cortile");
    await salvaLaSezione(page);
    await expect.poll(telecamere).toHaveLength(1);

    const matita = page.locator('#ed-body [onclick^="edEditCamera("]').first();
    await expect(matita).toBeAttached();
    await matita.evaluate((nodo) => nodo.click());
    await expect(page.locator("#ed-cam-ent")).toHaveValue("camera.cortile");
    await scrivi(page, "ed-cam-name", "Cortile di dietro");
    await salvaLaSezione(page);

    await expect.poll(async () => (await telecamere())[0]?.name).toBe("Cortile di dietro");
    expect(await telecamere()).toHaveLength(1);
  });

  test("una riga che il suo tasto rifiuta non si sente dire «salvata»", async ({ page }) => {
    const avvisi = [];
    await page.exposeFunction("__annota", (testo) => avvisi.push(String(testo)));
    await page.evaluate(() => {
      const originale = window.edToast;
      window.edToast = (testo, ...altro) => {
        window.__annota(testo);
        return originale?.(testo, ...altro);
      };
    });
    await vaiAllaScheda(page, "sez9");
    await expect(page.locator("#ed-cl-ent")).toBeAttached();
    /* Un'entita' che la casa non conosce: il nome non si puo' proporre, e il
     * tasto chiede di scriverlo. */
    await scrivi(page, "ed-cl-ent", "climate.sconosciuto_di_prova");
    await salvaLaSezione(page);

    await expect.poll(() => avvisi.join(" | ")).toContain("Dai un nome");
    expect(await unita(page)).toHaveLength(0);
    await expect(page.locator("#ed-cl-ent")).toHaveValue("climate.sconosciuto_di_prova");
    expect(avvisi.join(" | ")).not.toMatch(/salvat/i);

    /* E uscendo dalla scheda con la riga ancora li', lo si sente dire. */
    await page.locator('#editor-modal .ed-tab[data-tab="sez7"]').evaluate((nodo) => nodo.click());
    await expect(page.locator("#dm-ricordati-di-salvare")).toBeVisible();
  });

  test("la telecamera incollata col nome accanto resta, come col suo tasto", async ({ page }) => {
    const telecamere = async () => (await letto(page, "cd_cameras")) || [];
    await page.evaluate(() => {
      document.querySelector('#editor-modal .ed-tab[data-dm-vista="telecamere"]')?.click();
    });
    await expect(page.locator("#ed-cam-ent")).toBeAttached();
    await scrivi(page, "ed-cam-ent", "Cortile camera.cortile");
    await salvaLaSezione(page);
    await expect.poll(telecamere).toHaveLength(1);
    expect(entitaDi((await telecamere())[0])).toBe("camera.cortile");
  });
});
