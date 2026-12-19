/* Le aree dell'antifurto del muro, a spunte.
 *
 * «Si concatenano delle cose che si ingarbuglia»: prima si sceglievano con la
 * ricerca, in una lista a parte da quella della Sicurezza, e un'area restava
 * fuori dal muro senza che si vedesse. Ora nel config del muro ci sono le aree
 * della Sicurezza col loro nome, tutte spuntate; togliere una spunta la toglie
 * dal muro, e una nuova aggiunta in Sicurezza arriva da sola. */
import { expect, test } from "@playwright/test";
import { STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

const centrale = (nome) => ({
  state: "disarmed",
  attributes: { friendly_name: nome, supported_features: 3, code_format: null },
});
const STATI = {
  ...STATI_A_MURO,
  "alarm_control_panel.finestre": centrale("Centrale finestre"),
  "alarm_control_panel.volumetrici": centrale("Centrale volumetrici"),
  "alarm_control_panel.garage": centrale("Centrale garage"),
};
const area = (id, nome, entita) => ({
  id,
  nome,
  caselle: { "dm.security_centrale_allarme": entita },
});
const AREE = [
  area("a1", "Finestre", "alarm_control_panel.finestre"),
  area("a2", "Volumetrici", "alarm_control_panel.volumetrici"),
  area("a3", "Garage", "alarm_control_panel.garage"),
];
const muroCon = (ingresso) => ({
  attiva: true,
  pagine: [
    { id: "ing", modello: "ingresso", ingresso: { telecamera: "camera.cancello", ...ingresso } },
  ],
});

async function apriLaPagina(page) {
  await page.evaluate(() => window.apriConfigEntita());
  await page.locator('.ed-tab[data-tab="muro"]').dispatchEvent("click");
  await expect(page.locator("#ed-body .mu-ed")).toBeVisible();
  const apri = page.locator('#ed-body [data-mu-ed-apri="0"]');
  if ((await apri.getAttribute("aria-expanded")) !== "true") await apri.click();
  await expect(page.locator("#ed-body .mu-ed-spunte")).toBeVisible();
}

const spunta = (page, entita) =>
  page.locator(`#ed-body [data-mu-ed-spunta="0"][data-mu-ed-entita="${entita}"]`);
const salvato = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("cd_muro") || "null"));

test.describe("le aree del muro a spunte", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  test("di serie tutte spuntate, col loro nome; togliere una spunta la toglie dal muro", async ({
    page,
  }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, {
      muro: muroCon({}),
      stati: STATI,
      caselle: { cd_centrali: AREE },
    });
    await apriLaPagina(page);
    const righe = page.locator("#ed-body .mu-ed-spunta");
    /* «Casa» e' la centrale che la casa di prova ha gia' nella Sicurezza. */
    await expect(righe).toHaveCount(4);
    await expect(righe.locator("b")).toHaveText(["Casa", "Finestre", "Volumetrici", "Garage"]);
    for (const id of ["casa", "finestre", "volumetrici", "garage"])
      await expect(spunta(page, `alarm_control_panel.${id}`)).toHaveAttribute(
        "aria-checked",
        "true",
      );
    await spunta(page, "alarm_control_panel.volumetrici").click();
    await expect(spunta(page, "alarm_control_panel.volumetrici")).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await page.locator("#ed-body [data-dm-save-all]").click();
    const muro = await salvato(page);
    expect(muro.pagine[0].ingresso.aree).toEqual([]);
    expect(muro.pagine[0].ingresso.areeNascoste).toEqual(["alarm_control_panel.volumetrici"]);
  });

  test("l'elenco scelto a mano di prima si vede com'era, e al tocco diventa a spunte", async ({
    page,
  }, testInfo) => {
    /* Com'era sul pannello del tester: due aree scelte, una della Sicurezza
     * rimasta fuori senza che si vedesse. */
    await apriLaCasaAMuro(page, testInfo, {
      muro: muroCon({ aree: ["alarm_control_panel.garage", "alarm_control_panel.finestre"] }),
      stati: STATI,
      caselle: { cd_centrali: AREE },
    });
    await apriLaPagina(page);
    await expect(spunta(page, "alarm_control_panel.finestre")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(spunta(page, "alarm_control_panel.volumetrici")).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await expect(spunta(page, "alarm_control_panel.garage")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await spunta(page, "alarm_control_panel.volumetrici").click();
    await page.locator("#ed-body [data-dm-save-all]").click();
    const muro = await salvato(page);
    expect(muro.pagine[0].ingresso.aree).toEqual([]);
    expect(muro.pagine[0].ingresso.areeNascoste).toEqual(["alarm_control_panel.casa"]);
  });

  test("l'ultima spuntata non si toglie", async ({ page }, testInfo) => {
    await apriLaCasaAMuro(page, testInfo, {
      muro: muroCon({
        areeNascoste: [
          "alarm_control_panel.casa",
          "alarm_control_panel.finestre",
          "alarm_control_panel.volumetrici",
        ],
      }),
      stati: STATI,
      caselle: { cd_centrali: AREE },
    });
    await apriLaPagina(page);
    await expect(spunta(page, "alarm_control_panel.garage")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(spunta(page, "alarm_control_panel.garage")).toBeDisabled();
  });
});
