/* Una stanza del muro senza niente da leggere in alto riempie la pagina.
 *
 * Dal campo: «ho aggiornato, ma la schermata di una personalizzata la stringe
 * tutta». Una stanza di soli interruttori e serrande, col menu di lato: niente
 * luci da contare, niente temperatura, niente antifurto, e quindi niente riga
 * sotto la testa. I riquadri salivano al suo posto, che e' alto quanto il suo
 * contenuto: trenta punti l'uno, e sotto mezza pagina vuota.
 */
import { expect, test } from "@playwright/test";
import { apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

const interruttore = (nome, state) => ({ state, attributes: { friendly_name: nome } });
const serranda = (nome) => ({
  state: "closed",
  attributes: { friendly_name: nome, device_class: "shutter", supported_features: 11 },
});
const STATI = {
  "switch.banco": interruttore("Banco", "off"),
  "switch.vetrina": interruttore("Vetrina", "off"),
  "switch.insegna": interruttore("Insegna", "on"),
  "switch.retro": interruttore("Retro", "off"),
  "switch.scaffali": interruttore("Scaffali", "on"),
  "cover.centrale": serranda("Serranda centrale"),
  "cover.sinistra": serranda("Serranda sinistra"),
};
const COMANDI = [
  ["entita", "switch.banco"],
  ["entita", "switch.vetrina"],
  ["entita", "switch.insegna"],
  ["tapparella", "cover.centrale"],
  ["entita", "switch.retro"],
  ["entita", "switch.scaffali"],
  ["tapparella", "cover.sinistra"],
].map(([tipo, entita]) => ({ tipo, entita }));

const muro = (menuDiLato) => ({
  attiva: true,
  tema: "scuro",
  menuDiLato,
  pagine: [
    {
      id: "p1",
      modello: "stanza",
      stanza: "Salone",
      titolo: "Salone",
      griglia: 12,
      riga: { clima: false, antifurto: false, persone: false, finestre: false, consumi: false },
      scelti: true,
      comandi: COMANDI,
    },
    { id: "p2", modello: "scene" },
  ],
});

for (const [nome, viewport, menuDiLato] of [
  ["computer, menu di lato", { width: 1280, height: 620 }, true],
  ["tablet, linguette in alto", { width: 1280, height: 800 }, false],
  ["tablet in piedi", { width: 800, height: 1280 }, false],
])
  test(`la stanza senza la riga delle letture riempie la pagina: ${nome}`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    await page.setViewportSize(viewport);
    await apriLaCasaAMuro(page, testInfo, { stati: STATI, muro: muro(menuDiLato) });
    const pannello = page.locator("#dm-muro");
    await expect(pannello.locator(".mu-g6 > .mu-card").first()).toBeVisible();
    await expect(pannello.locator(".mu-pillole")).toHaveCount(0);
    const misure = await pannello.evaluate((n) => {
      const alto = (sel) => n.querySelector(sel).getBoundingClientRect();
      return {
        pagina: alto(".mu-pagina").bottom,
        testa: alto(".mu-testa").bottom,
        griglia: alto(".mu-g6").toJSON(),
        carte: [...n.querySelectorAll(".mu-g6 > .mu-card")].map(
          (c) => c.getBoundingClientRect().height,
        ),
      };
    });
    expect(misure.carte).toHaveLength(COMANDI.length);
    if (process.env.DM_FOTO) await page.waitForTimeout(2500);
    if (process.env.DM_FOTO)
      await page.screenshot({ path: `${process.env.DM_FOTO}/muro-${nome.split(" ").pop()}.png` });
    expect(Math.min(...misure.carte)).toBeGreaterThan(110);
    /* Subito sotto la testa, e fino in fondo. */
    expect(misure.griglia.top - misure.testa).toBeLessThan(24);
    expect(misure.pagina - misure.griglia.bottom).toBeLessThan(40);
  });
