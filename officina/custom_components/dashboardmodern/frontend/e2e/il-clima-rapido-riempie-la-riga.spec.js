/* Le carte del Clima rapido arrivano ai bordi, nel Caldo come nel Freddo.
 *
 * Dal pannello a muro da sette pollici: «Caldo: le card non si adattano a
 * tutta grandezza come Freddo.» Con quattro stanze in fila le carte del
 * Freddo riempivano la riga; i sei termosifoni del Caldo, tre per riga,
 * restavano larghi una volta e mezza l'altezza e lasciavano una fascia vuota
 * a destra e a sinistra. Adesso la carta si distende nella sua cella.
 */
import { expect, test } from "@playwright/test";
import { SEME_A_MURO, STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

const FREDDE = ["Soggiorno", "Cucina", "Camera", "Cameretta"];
const CALDE = ["Cucina", "Soggiorno", "Studio", "Bagno", "Cameretta", "Camera"];
const idDi = (stanza) => stanza.toLowerCase();
const STATI = { ...STATI_A_MURO };
const clima = [];
const unita = (prefisso, stanza, modo, gradi, tipo) => {
  const entity = `climate.${prefisso}_${idDi(stanza)}`;
  STATI[entity] = {
    state: "off",
    attributes: {
      friendly_name: `${stanza}`,
      current_temperature: 20,
      temperature: gradi,
      hvac_modes: ["off", modo],
      min_temp: 7,
      max_temp: 30,
    },
  };
  clima.push({
    id: `${prefisso}-${idDi(stanza)}`,
    name: stanza,
    entity,
    room_id: idDi(stanza),
    room: stanza,
    type: tipo,
  });
};
FREDDE.forEach((stanza) => unita("split", stanza, "cool", 26, "clima"));
CALDE.forEach((stanza) => unita("termo", stanza, "heat", 21, "termo"));
const SEME = {
  ...SEME_A_MURO,
  sections: {
    ...SEME_A_MURO.sections,
    rooms: [...new Set([...FREDDE, ...CALDE])].map((name) => ({ id: idDi(name), name })),
    climate: clima,
  },
};
const MURO = {
  attiva: true,
  riposo: { attivo: false, minuti: 2 },
  pagine: [
    { id: "luci", modello: "luci" },
    { id: "rapido", modello: "clima", vista: "rapido", titolo: "Clima" },
  ],
};

/* La griglia e le sue carte: quante per riga, e quanto vuoto resta ai lati. */
const laGriglia = (muro) =>
  muro.evaluate((radice) => {
    const griglia = radice.querySelector(".mu-cr-griglia").getBoundingClientRect();
    const carte = [...radice.querySelectorAll(".mu-cr-tasto")].map((t) =>
      t.getBoundingClientRect(),
    );
    const prima = carte[0];
    return {
      quante: carte.length,
      perRiga: carte.filter((c) => Math.abs(c.top - prima.top) < 2).length,
      sinistra: Math.min(...carte.map((c) => c.left)) - griglia.left,
      destra: griglia.right - Math.max(...carte.map((c) => c.right)),
      sotto: griglia.bottom - Math.max(...carte.map((c) => c.bottom)),
      larga: prima.width,
      alta: prima.height,
    };
  });

for (const [nome, largo, alto] of [
  ["sette pollici", 1024, 600],
  ["il pannello largo", 800, 480],
]) {
  test(`${nome}: nel Caldo le carte arrivano ai bordi, come nel Freddo`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "le misure del pannello: un browser basta");
    await page.setViewportSize({ width: largo, height: alto });
    await apriLaCasaAMuro(page, testInfo, { muro: MURO, stati: STATI, seme: SEME });
    const muro = page.locator("#dm-muro");
    await muro.locator('.mu-testa [data-mu-pagina="1"]').click();

    await muro.locator('[data-mu-zona="freddo"]').click();
    await expect(muro.locator('[data-mu-zona="freddo"]')).toHaveClass(/si/);
    await expect(muro.locator(".mu-cr-tasto")).toHaveCount(4);
    await expect.poll(async () => (await laGriglia(muro)).sinistra).toBeLessThan(6);
    const freddo = await laGriglia(muro);
    expect(freddo.perRiga).toBe(4);
    expect(freddo.destra).toBeLessThan(6);

    await muro.locator('[data-mu-zona="caldo"]').click();
    await expect(muro.locator('[data-mu-zona="caldo"]')).toHaveClass(/si/);
    await expect(muro.locator(".mu-cr-tasto")).toHaveCount(6);
    /* Tre per riga, e ai lati non resta la fascia vuota. */
    await expect.poll(async () => (await laGriglia(muro)).sinistra).toBeLessThan(6);
    const caldo = await laGriglia(muro);
    expect(caldo.perRiga).toBe(3);
    expect(caldo.destra).toBeLessThan(6);
    /* Dentro la griglia, senza uscire sotto; e resta una carta. */
    expect(caldo.sotto).toBeGreaterThanOrEqual(-1);
    expect(caldo.larga).toBeGreaterThan(caldo.alta * 1.5);
    expect(caldo.larga).toBeLessThanOrEqual(caldo.alta * 2.4 + 1);
  });
}
