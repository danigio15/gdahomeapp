/* La scheda «A muro» del config.
 *
 * Con Premium si scrive: si aggiunge una pagina, si sceglie il modello, si
 * salva, e chiudendo il config il pannello c'e'. Con Base la scheda si vede
 * chiusa, e non si salva niente. */
import { expect, test } from "@playwright/test";
import { MURO_DI_PROVA, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

async function apriLaScheda(page) {
  await page.evaluate(() => window.apriConfigEntita());
  await page.locator('.ed-tab[data-tab="muro"]').dispatchEvent("click");
  await expect(page.locator("#ed-body .mu-ed")).toBeVisible();
}

const salvato = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("cd_muro") || "null"));

test.describe("la scheda a muro", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test("con Premium si aggiunge una pagina, si salva, e il pannello c'e'", async ({
    page,
  }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, { muro: null });
    await apriLaScheda(page);
    const body = page.locator("#ed-body");
    await expect(body.locator(".mu-ed-lucchetto")).toHaveCount(0);
    await expect(body.locator(".ed-section-title, h2").first()).toContainText(/muro/i);
    await body.locator('[data-mu-ed-alterna="attiva"]').click();
    await body.locator('[data-mu-ed-nuova="stanza"]').click();
    await expect(body.locator('[data-mu-ed-pagina="0"]')).toBeVisible();
    await expect(body.locator('[data-mu-ed-campo="pagine.0.stanza"]')).toHaveValue("Soggiorno");
    await body.locator('[data-mu-ed-nuova="scene"]').click();
    /* Il tema sta nelle «Altre impostazioni», chiuse finche' non si aprono. */
    await body.locator("[data-mu-ed-altro]").click();
    await body.locator('[data-mu-ed-metti="tema"][data-mu-ed-valore="scuro"]').click();
    await body.locator("[data-dm-save-all]").click();
    const muro = await salvato(page);
    expect(muro.attiva).toBe(true);
    expect(muro.tema).toBe("scuro");
    expect(muro.pagine.map((p) => p.modello)).toEqual(["stanza", "scene"]);
    expect(muro.pagine[1].scene.map((s) => s.azione)).toEqual([
      "Buongiorno",
      "Esco",
      "Rientro",
      "Cena",
      "Cinema",
      "Buonanotte",
    ]);
    /* Mentre il config e' aperto il pannello non lo copre; chiuso, c'e'. */
    await expect(page.locator("#dm-muro")).toHaveCount(0);
    await page.evaluate(() => document.getElementById("editor-modal")?.remove());
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("dashboardmodern:muro")));
    await expect(page.locator("#dm-muro")).toBeVisible();
    await expect(page.locator("#dm-muro")).toHaveAttribute("data-tema", "dark");
  });

  test("i comandi della stanza si scelgono a mano e si riordinano", async ({ page }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, {
      muro: { attiva: true, pagine: [{ id: "p1", modello: "stanza", stanza: "Soggiorno" }] },
    });
    await apriLaScheda(page);
    const body = page.locator("#ed-body");
    await body.locator('[data-mu-ed-alterna="pagine.0.segue"]').click();
    const entita = (k) => body.locator(`[data-mu-ed-campo="pagine.0.comandi.${k}.entita"]`);
    await expect(entita(0)).toHaveValue("light.soggiorno");
    await body.locator('[data-mu-ed-posto-giu="0.0"]').click();
    await expect(entita(0)).toHaveValue("light.tavolo");
    /* Il sesto posto si sceglie con la ricerca del config: la stessa lente,
     * la stessa finestra, e qualunque entita' — qui la serratura. */
    await body.locator('[data-mu-ed-posto="pagine.0.comandi.5"] [data-mu-ed-pick]').first().click();
    await expect(page.locator("#cd-entpick")).toBeVisible();
    await page.locator("#cd-ep-search").fill("lock.porta");
    await page.locator("#cd-entpick").getByText("lock.porta").first().click();
    await expect(entita(5)).toHaveValue("lock.porta");
    /* E il suo aspetto: il nome sul tablet, la riga sotto, il disegno. */
    await body.locator('[data-mu-ed-campo="pagine.0.comandi.5.nome"]').fill("Portone");
    await body.locator('[data-mu-ed-campo="pagine.0.comandi.5.sotto"]').fill("Tocca per aprire");
    await body.locator('[data-mu-ed-campo="pagine.0.comandi.5.disegno"]').selectOption("varchi");
    /* Un posto si svuota e resta libero al suo posto. */
    await body.locator('[data-mu-ed-svuota="pagine.0.comandi.4"]').click();
    await body.locator('[data-mu-ed-campo="pagine.0.titolo"]').fill("Salone");
    await body.locator("[data-dm-save-all]").click();
    const muro = await salvato(page);
    expect(muro.pagine[0].scelti).toBe(true);
    expect(muro.pagine[0].titolo).toBe("Salone");
    expect(muro.pagine[0].comandi.map((c) => c.entita || c.azione || c.tipo)).toEqual([
      "light.tavolo",
      "light.soggiorno",
      "climate.soggiorno",
      "cover.soggiorno",
      "vuoto",
      "lock.porta",
    ]);
    expect(muro.pagine[0].comandi[5]).toMatchObject({
      tipo: "entita",
      nome: "Portone",
      sotto: "Tocca per aprire",
      disegno: "varchi",
    });
  });

  test("le pagine nuove: personalizzata, tutte le luci e il clima con caldo e freddo dentro", async ({
    page,
  }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, { muro: { attiva: true, pagine: [] } });
    await apriLaScheda(page);
    const body = page.locator("#ed-body");
    for (const modello of ["personale", "luci", "clima"])
      await body.locator(`[data-mu-ed-nuova="${modello}"]`).click();
    await expect(body.locator('[data-mu-ed-pagina="1"]')).toContainText(/luci/i);
    /* L'ultima aggiunta e' quella aperta: nome, icona, e su quale linguetta
     * si apre il clima. */
    await body.locator('[data-mu-ed-campo="pagine.2.titolo"]').fill("Riscaldamento");
    await body.locator('[data-mu-ed-campo="pagine.2.disegno"]').selectOption("caldo");
    await body.locator('[data-mu-ed-metti="pagine.2.zona"][data-mu-ed-valore="caldo"]').click();
    await body.locator("[data-dm-save-all]").click();
    const muro = await salvato(page);
    expect(muro.pagine.map((p) => p.modello)).toEqual(["personale", "luci", "clima"]);
    expect(muro.pagine[2]).toMatchObject({
      titolo: "Riscaldamento",
      disegno: "caldo",
      zona: "caldo",
    });
  });

  /* Il campanello come un videocitofono: sotto «Campanello» il suono con la
   * sua prova, il volume, e le tre scelte dello schermo e della voce. */
  test("il campanello si sceglie: suono, volume, schermo e «Parla»", async ({ page }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, { muro: MURO_DI_PROVA });
    await apriLaScheda(page);
    const body = page.locator("#ed-body");
    await body.locator('[data-mu-ed-apri="2"]').click();
    const suono = body.locator('[data-mu-ed-campo="pagine.2.ingresso.suono"]');
    await expect(suono).toHaveValue("dindon");
    await expect(body.locator('[data-mu-ed-prova="2"]')).toBeVisible();
    await expect(
      body.locator('[data-mu-ed-alterna="pagine.2.ingresso.accendiSchermo"]'),
    ).toHaveAttribute("aria-checked", "true");
    await expect(body.locator('[data-mu-ed-alterna="pagine.2.ingresso.parla"]')).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await suono.selectOption("ding");
    await body.locator('[data-mu-ed-campo="pagine.2.ingresso.volume"]').fill("40");
    await body.locator('[data-mu-ed-alterna="pagine.2.ingresso.parla"]').click();
    await body.locator('[data-mu-ed-alterna="pagine.2.ingresso.tieniAcceso"]').click();
    await body.locator("[data-dm-save-all]").click();
    expect((await salvato(page)).pagine[2].ingresso).toMatchObject({
      suono: "ding",
      volume: 40,
      parla: true,
      tieniAcceso: false,
      accendiSchermo: true,
    });
  });

  test("con Base la scheda e' chiusa e non salva", async ({ page }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, { premium: false, muro: MURO_DI_PROVA });
    await apriLaScheda(page);
    await expect(page.locator("#ed-body .mu-ed-lucchetto")).toContainText(/Premium/);
    await page.locator('#ed-body [data-mu-ed-alterna="attiva"]').click({ force: true });
    expect((await salvato(page)).attiva).toBe(true);
    await expect(page.locator("#dm-muro")).toHaveCount(0);
  });
});

/* #379: le pagine e i posti si trascinano dalla loro maniglia (qui dalla
 * tastiera), come le frecce ▲▼ che restano. */
test("pagine e posti del muro si spostano dalla maniglia", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await apriLaCasaAMuro(page, testInfo, {
    muro: {
      attiva: true,
      pagine: [
        { id: "p1", modello: "stanza", stanza: "Soggiorno" },
        { id: "p2", modello: "scene" },
      ],
    },
  });
  await apriLaScheda(page);
  const body = page.locator("#ed-body");
  await body.locator('[data-mu-ed-alterna="pagine.0.segue"]').click();
  const entita = (k) => body.locator(`[data-mu-ed-campo="pagine.0.comandi.${k}.entita"]`);
  await expect(entita(0)).toHaveValue("light.soggiorno");
  await body
    .locator('[data-mu-ed-elenco="0.comandi"] > [data-dm-riordina-riga="0"] [data-dm-maniglia]')
    .focus();
  await page.keyboard.press("ArrowDown");
  await expect(entita(1)).toHaveValue("light.soggiorno");
  await expect(
    body.locator(
      '[data-mu-ed-elenco="0.comandi"] > [data-dm-riordina-riga="1"] [data-dm-maniglia]',
    ),
  ).toBeFocused();
  /* La pagina aperta, portata giu', resta aperta al suo posto nuovo. */
  await body
    .locator(
      '[data-mu-ed-elenco="pagine"] > [data-dm-riordina-riga="0"] > .mu-ed-pagina-testa [data-dm-maniglia]',
    )
    .focus();
  await page.keyboard.press("ArrowDown");
  await expect(
    body.locator('[data-mu-ed-pagina="1"] [data-mu-ed-campo="pagine.1.stanza"]'),
  ).toHaveValue("Soggiorno");
  await body.locator("[data-dm-save-all]").click();
  const muro = await salvato(page);
  expect(muro.pagine.map((p) => p.modello)).toEqual(["scene", "stanza"]);
  expect(muro.pagine[1].comandi[1].entita).toBe("light.soggiorno");
});
