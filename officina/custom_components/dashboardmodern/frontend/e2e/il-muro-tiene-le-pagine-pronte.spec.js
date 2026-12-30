/* Il pannello a muro con le «Pagine tenute pronte».
 *
 * Dal campo, da un NSPanel: «continua a essere lento anche nel cambio scheda,
 * e nella scheda clima tra caldo e freddo», e nel togliersi dal riposo. La
 * pagina, a ogni ritorno, si rifaceva da capo: i pezzi, i loro stili, la loro
 * impaginazione. Con l'interruttore acceso ogni pagina aperta resta nel suo
 * strato, messa via ma gia' impaginata, e tornarci la mostra soltanto.
 *
 * Qui si prova che resta la stessa (non rifatta), che intanto non e' rimasta
 * indietro, che il dito tocca solo quella in vista, e che quello che e' vivo
 * — il riposo, una telecamera, una finestra aperta — non si tiene.
 *
 * «Passaggio freddo caldo ancora lento»: la pagina messa via resta dipinta
 * sotto quella in vista (se dentro non si muove niente) e torna al tocco,
 * com'era, con l'ora giusta; il disegno di adesso arriva un attimo dopo.
 *
 * A riposo le pagine messe via dormono anche loro: dall'Analisi di un
 * NSPanel, sotto le foto del riposo c'erano cinque pagine dipinte, e il
 * compositore se le portava dietro a ogni fotogramma. Resta dipinta solo
 * quella che il risveglio rimostra; le altre si ridipingono dopo, da sole.
 *
 * Il pannello e' quello vero: 480x480, densita' 1, a tocco. */
import { expect, test } from "@playwright/test";
import { SEME_A_MURO, STATI_A_MURO, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

test.use({
  viewport: { width: 480, height: 480 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  timezoneId: "Europe/Rome",
  locale: "it-IT",
});

const ADESSO = new Date("2026-10-14T18:30:00+02:00");

const PAGINE = [
  { id: "luci", modello: "luci" },
  { id: "clima", modello: "clima" },
  { id: "energia", modello: "energia" },
  {
    id: "porta",
    modello: "ingresso",
    ingresso: {
      centrale: "alarm_control_panel.casa",
      telecamera: "camera.cancello",
      apri: "button.apri_cancello",
    },
  },
];
const MURO = { attiva: true, pronte: true, riposo: { attivo: true, minuti: 2 }, pagine: PAGINE };

const pannello = (page) => page.locator("#dm-muro");
/* Lo strato che si vede: gli altri hanno gli stessi pezzi, messi via. */
const vista = (page) => pannello(page).locator(".mu-strato:not(.mu-via)");

async function alPannello(page, testInfo, muro = MURO) {
  test.setTimeout(120_000);
  await page.clock.install({ time: ADESSO });
  await apriLaCasaAMuro(page, testInfo, { muro, stati: STATI_A_MURO, seme: SEME_A_MURO });
  await expect(pannello(page).locator(".mu-tit").first()).toHaveText(/luci/i, { timeout: 20_000 });
}

async function vaiAllaPagina(page, indice, titolo) {
  await vista(page).locator(`.mu-testa [data-mu-pagina="${indice}"]`).click();
  await expect(vista(page).locator(".mu-tit")).toHaveText(titolo);
}

const gliStrati = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#dm-muro .mu-tela > *")].map((s) => ({
      chiave: s.dataset.muStrato || "",
      via: s.classList.contains("mu-via"),
      pezzi: s.childElementCount,
      disegno: getComputedStyle(s).contentVisibility,
    })),
  );

/* Si segna la pagina che si vede: se torna la stessa, non si e' rifatta. */
const segna = (page) =>
  page.evaluate(() => {
    const pagina = document.querySelector("#dm-muro .mu-strato:not(.mu-via) .mu-pagina");
    pagina.__dmSegnata = true;
    pagina.querySelector(".mu-card").__dmSegnata = true;
  });
const eSegnata = (page) =>
  page.evaluate(() => {
    const pagina = document.querySelector("#dm-muro .mu-strato:not(.mu-via) .mu-pagina");
    return pagina?.__dmSegnata === true && pagina.querySelector(".mu-card")?.__dmSegnata === true;
  });

test("spento, il pannello disegna come sempre: una pagina sola nella tela", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo, { ...MURO, pronte: false });
  await pannello(page).locator('.mu-testa [data-mu-pagina="1"]').click();
  await expect(pannello(page).locator(".mu-tit")).toHaveText(/clima/i);
  expect(await page.locator("#dm-muro .mu-strato").count()).toBe(0);
  expect(await page.locator("#dm-muro .mu-pagina").count()).toBe(1);
});

test("tornando su una pagina e' quella di prima, e nel frattempo non e' rimasta indietro", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo);
  await expect(vista(page).locator('.mu-card[data-mu-entita="light.tavolo"]')).not.toHaveClass(
    /mu-luce-on/,
  );
  await segna(page);

  await vaiAllaPagina(page, 1, /clima/i);
  /* Una in vista, l'altra messa via: ferma com'e', resta dipinta sotto
   * quella che si vede, e tornarci non ridisegna niente. */
  expect(await gliStrati(page)).toEqual([
    { chiave: "p0:luci", via: true, pezzi: 1, disegno: "visible" },
    { chiave: "p1:clima:freddo", via: false, pezzi: 1, disegno: "visible" },
  ]);
  /* Il dito tocca la pagina che si vede, in ogni punto. */
  const sotto = await page.evaluate(() =>
    [
      [40, 40],
      [240, 200],
      [440, 440],
    ].map(([x, y]) => {
      const strato = document.elementFromPoint(x, y)?.closest(".mu-strato");
      return strato ? strato.dataset.muStrato : "";
    }),
  );
  expect(sotto).toEqual(["p1:clima:freddo", "p1:clima:freddo", "p1:clima:freddo"]);

  /* Intanto, altrove, una luce si accende. */
  await page.evaluate(() => {
    const raw = eval("_RAW_STATES");
    raw["light.tavolo"] = { ...raw["light.tavolo"], state: "on" };
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  });

  await vaiAllaPagina(page, 0, /luci/i);
  expect(await eSegnata(page)).toBe(true);
  await expect(vista(page).locator('.mu-card[data-mu-entita="light.tavolo"]')).toHaveClass(
    /mu-luce-on/,
  );
  /* E i comandi partono dalla pagina in vista, una volta sola. */
  await vista(page).locator('.mu-card[data-mu-entita="light.tavolo"]').click();
  await expect
    .poll(() => page.evaluate(() => window.__SERVIZI__.map((s) => `${s.domain}.${s.service}`)))
    .toEqual(["light.toggle"]);
});

test("dal riposo si torna sulla pagina di prima, e il riposo non resta in piedi", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo);
  await segna(page);
  await page.evaluate(() => window.dmMuro.riposa());
  await expect(vista(page).locator(".mu-riposo")).toBeVisible();
  expect((await gliStrati(page)).map((s) => `${s.chiave}${s.via ? " via" : ""}`)).toEqual([
    "p0:luci via",
    "riposo",
  ]);

  await vista(page).locator(".mu-riposo").click();
  await expect(vista(page).locator(".mu-tit")).toHaveText(/luci/i);
  expect(await eSegnata(page)).toBe(true);
  /* Il riposo, messo via, si svuota: i suoi orologi e le sue tele non girano
   * dietro la pagina. */
  expect(await gliStrati(page)).toEqual([
    { chiave: "p0:luci", via: false, pezzi: 1, disegno: "visible" },
    { chiave: "riposo", via: true, pezzi: 0, disegno: "hidden" },
  ]);
  await expect(page.locator("#dm-muro .mu-riposo")).toHaveCount(0);
});

test("nel Clima caldo e freddo sono due pagine pronte", async ({ page }, testInfo) => {
  await alPannello(page, testInfo);
  await vaiAllaPagina(page, 1, /clima/i);
  await expect(vista(page).locator('[data-mu-zona="freddo"]')).toHaveClass(/si/);
  await segna(page);

  await vista(page).locator('[data-mu-zona="caldo"]').click();
  await expect(vista(page).locator('[data-mu-zona="caldo"]')).toHaveClass(/si/);
  expect(await eSegnata(page)).toBe(false);
  await vista(page).locator('[data-mu-zona="freddo"]').click();
  await expect(vista(page).locator('[data-mu-zona="freddo"]')).toHaveClass(/si/);
  expect(await eSegnata(page)).toBe(true);
  expect((await gliStrati(page)).map((s) => `${s.chiave}${s.via ? " via" : ""}`)).toEqual([
    "p0:luci via",
    "p1:clima:freddo",
    "p1:clima:caldo via",
  ]);
});

test("una pagina con la telecamera non si tiene: messa via si svuota", async ({
  page,
}, testInfo) => {
  /* Sul pannello grande: su quello da quattro pollici l'Ingresso non ha il
   * riquadro del citofono. */
  await page.setViewportSize({ width: 1280, height: 800 });
  await alPannello(page, testInfo);
  await vaiAllaPagina(page, 3, /ingresso/i);
  await expect(vista(page).locator("img[data-mu-telecamera]")).toHaveCount(1);
  await vaiAllaPagina(page, 2, /energia/i);
  const porta = (await gliStrati(page)).find((s) => s.chiave === "p3:porta");
  expect(porta).toEqual({ chiave: "p3:porta", via: true, pezzi: 0, disegno: "hidden" });
  /* Nessuna telecamera resta a caricare dietro le pagine. */
  await expect(page.locator("#dm-muro img[data-mu-telecamera]")).toHaveCount(0);
  /* E tornandoci si rifa', con la sua telecamera. */
  await vaiAllaPagina(page, 3, /ingresso/i);
  await expect(vista(page).locator("img[data-mu-telecamera]")).toHaveCount(1);
});

test("una finestra aperta non resta nella pagina messa via", async ({ page }, testInfo) => {
  await alPannello(page, testInfo);
  await vaiAllaPagina(page, 1, /clima/i);
  await vista(page).locator('[data-mu-card][data-mu-entita="climate.soggiorno"]').click();
  await expect(vista(page).locator(".mu-fin-clima")).toBeVisible();
  await page.evaluate(() => window.dmMuro.riposa());
  await expect(vista(page).locator(".mu-riposo")).toBeVisible();
  const clima = (await gliStrati(page)).find((s) => s.chiave.startsWith("p1:clima"));
  expect(clima.pezzi).toBe(1);
  await expect(page.locator("#dm-muro .mu-fin-clima")).toHaveCount(0);
});

test("i nomi dei disegni non si ripetono fra una pagina e l'altra", async ({ page }, testInfo) => {
  await alPannello(page, testInfo);
  await vaiAllaPagina(page, 1, /clima/i);
  await vaiAllaPagina(page, 2, /energia/i);
  await vaiAllaPagina(page, 0, /luci/i);
  const doppi = await page.evaluate(() => {
    const richiamati = new Set();
    const cerca = /url\(["']?#([^)"']+)/g;
    for (const n of document.querySelectorAll("#dm-muro *")) {
      for (const a of n.attributes) for (const t of a.value.matchAll(cerca)) richiamati.add(t[1]);
      const href = n.getAttribute("href");
      if (href?.startsWith("#")) richiamati.add(href.slice(1));
    }
    const visti = new Map();
    for (const n of document.querySelectorAll("#dm-muro [id]"))
      if (richiamati.has(n.id)) visti.set(n.id, (visti.get(n.id) || 0) + 1);
    return {
      richiamati: richiamati.size,
      doppi: [...visti].filter(([, q]) => q > 1).map(([id]) => id),
    };
  });
  expect(doppi.richiamati).toBeGreaterThan(0);
  expect(doppi.doppi).toEqual([]);
});

/* Le pagine tenute pronte sono le stesse pagine: ogni pezzo sta dove stava. */
test("la pagina tenuta pronta e' impaginata come quella di sempre", async ({ page }, testInfo) => {
  const dove = (radice) =>
    page.evaluate((radice) => {
      const pagina = document.querySelector(`${radice} .mu-pagina`);
      return [...pagina.querySelectorAll(".mu-testa, .mu-testa *, .mu-card, .mu-card *")]
        .filter((n) => !(n instanceof SVGElement) || n.tagName === "svg")
        .map((n) => {
          const r = n.getBoundingClientRect();
          return `${n.tagName}.${String(n.className?.baseVal ?? n.className).trim()}@${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)}`;
        });
    }, radice);

  await alPannello(page, testInfo, { ...MURO, pronte: false });
  const diSempre = [];
  for (const [indice, titolo] of [
    [1, /clima/i],
    [2, /energia/i],
    [0, /luci/i],
  ]) {
    await pannello(page).locator(`.mu-testa [data-mu-pagina="${indice}"]`).click();
    await expect(pannello(page).locator(".mu-tit")).toHaveText(titolo);
    await page.waitForTimeout(400);
    diSempre.push(await dove("#dm-muro"));
  }

  /* L'interruttore si accende a pannello aperto, dal config. */
  await page.evaluate((muro) => {
    localStorage.setItem("cd_muro", JSON.stringify(muro));
    window.dispatchEvent(new CustomEvent("dashboardmodern:muro"));
  }, MURO);
  await expect(vista(page).locator(".mu-tit")).toHaveText(/luci/i);
  /* Un giro per farle, uno per tornarci da messe via. */
  for (const giro of [0, 1]) {
    const pronte = [];
    for (const [indice, titolo] of [
      [1, /clima/i],
      [2, /energia/i],
      [0, /luci/i],
    ]) {
      await vaiAllaPagina(page, indice, titolo);
      await page.waitForTimeout(400);
      pronte.push(await dove("#dm-muro .mu-strato:not(.mu-via)"));
    }
    expect(pronte, `giro ${giro}`).toEqual(diSempre);
  }
});

/* ── a dicembre, con la fascia delle luci ──────────────────────────────────
 *
 * La scena della fascia sono seicento pezzi di disegno. Senza gli strati
 * resta da parte in ogni pagina, per non rifarsi; con gli strati resta nella
 * prima pagina, che e' gia' tenuta intera, e le altre non ne portano una
 * copia. */
const NOMI = [
  ["Faretti", "Soggiorno"],
  ["Lampada", "Soggiorno"],
  ["Lampadario", "Cucina"],
  ["Luce", "Dispensa"],
  ["Faretti", "Ingresso"],
  ["Corridoio", "Bagno"],
  ["Luce", "Camera"],
  ["Faretti", "Bagno"],
  ["Applique", "Studio"],
];
const STATI_DI_NATALE = {
  ...STATI_A_MURO,
  "switch.presa_albero": { state: "on", attributes: { friendly_name: "Albero" } },
};
NOMI.forEach(([nome, stanza], i) => {
  STATI_DI_NATALE[`light.prova_${i}`] = {
    state: i % 3 === 2 ? "off" : "on",
    attributes: {
      friendly_name: `${nome} ${stanza}`,
      brightness: 200,
      supported_color_modes: ["brightness"],
    },
  };
});
const SEME_DI_NATALE = {
  ...SEME_A_MURO,
  sections: {
    ...SEME_A_MURO.sections,
    lights: NOMI.map(([nome, stanza], i) => ({
      id: `p${i}`,
      name: `${nome} ${stanza}`,
      entity: `light.prova_${i}`,
      room_id: "soggiorno",
      room: "Soggiorno",
    })),
  },
};

test("a dicembre la fascia delle luci resta nella prima pagina, e la griglia torna in cima", async ({
  page,
}, testInfo) => {
  test.setTimeout(120_000);
  await page.clock.install({ time: new Date("2026-12-12T18:30:00+01:00") });
  await apriLaCasaAMuro(page, testInfo, {
    muro: MURO,
    stati: STATI_DI_NATALE,
    seme: SEME_DI_NATALE,
    caselle: { cd_feste: { luci: [{ entity: "switch.presa_albero", nome: "Albero" }] } },
  });
  const scena = vista(page).locator(".mu-luci-fascia [data-mu-luci-scena] svg");
  await expect(scena).toHaveCount(1, { timeout: 20_000 });
  await scena.evaluate((svg) => {
    svg.__dmSegnata = true;
  });
  /* La griglia delle luci scorre: la si lascia a meta'. */
  const scorsa = await vista(page)
    .locator(".mu-scorre")
    .first()
    .evaluate((griglia) => {
      griglia.scrollTop = 120;
      return griglia.scrollTop;
    });
  expect(scorsa).toBeGreaterThan(0);

  await vaiAllaPagina(page, 1, /clima/i);
  await expect(vista(page).locator(".mu-luci-fascia")).toHaveCount(0);
  await expect(page.locator("#dm-muro .mu-luci-fascia")).toHaveCount(1);

  await vaiAllaPagina(page, 0, /luci/i);
  await expect(vista(page).locator(".mu-luci-fascia")).not.toHaveClass(/mu-luci-via/);
  expect(await scena.evaluate((svg) => svg.__dmSegnata === true)).toBe(true);
  expect(
    await vista(page)
      .locator(".mu-scorre")
      .first()
      .evaluate((griglia) => griglia.scrollTop),
  ).toBe(0);
});

test("la pagina pronta si vede al tocco, con l'ora giusta, e il resto arriva subito dopo", async ({
  page,
}, testInfo) => {
  /* Senza riposo: qui passano sette minuti. */
  await alPannello(page, testInfo, { ...MURO, riposo: { attivo: false, minuti: 2 } });
  await vaiAllaPagina(page, 1, /clima/i);
  await vaiAllaPagina(page, 0, /luci/i);
  await vaiAllaPagina(page, 1, /clima/i);
  await expect(vista(page).locator(".mu-ora .mu-h")).toHaveText("18:30");
  /* Passano sette minuti, e una luce si accende: la pagina delle luci,
   * messa via, non lo sa. */
  await page.clock.fastForward("07:00");
  await page.evaluate(() => {
    const raw = eval("_RAW_STATES");
    raw["light.tavolo"] = { ...raw["light.tavolo"], state: "on" };
    window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
  });
  await expect(vista(page).locator(".mu-ora .mu-h")).toHaveText("18:37");
  /* Dentro il tocco, prima di ogni altro lavoro: lo strato delle luci e'
   * gia' quello in vista, con l'ora di adesso; la luce e' ancora com'era. */
  const alTocco = await page.evaluate(() => {
    document.querySelector('#dm-muro .mu-strato:not(.mu-via) [data-mu-pagina="0"]').click();
    const vivo = document.querySelector("#dm-muro .mu-strato:not(.mu-via)");
    return {
      chiave: vivo.dataset.muStrato,
      ora: vivo.querySelector(".mu-ora .mu-h").textContent,
      accesa: vivo
        .querySelector('.mu-card[data-mu-entita="light.tavolo"]')
        .classList.contains("mu-luce-on"),
      inVista: document.querySelectorAll("#dm-muro .mu-strato:not(.mu-via)").length,
    };
  });
  expect(alTocco).toEqual({ chiave: "p0:luci", ora: "18:37", accesa: false, inVista: 1 });
  /* Un attimo dopo il disegno di adesso l'ha raggiunta. */
  await expect(vista(page).locator('.mu-card[data-mu-entita="light.tavolo"]')).toHaveClass(
    /mu-luce-on/,
  );
  await expect(vista(page).locator(".mu-tit")).toHaveText(/luci/i);
});

test("la pagina messa via e' coperta da quella in vista, e non si legge", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo);
  await vaiAllaPagina(page, 1, /clima/i);
  const sotto = await page.evaluate(() => {
    const via = document.querySelector('#dm-muro .mu-strato[data-mu-strato="p0:luci"]');
    const vivo = document.querySelector("#dm-muro .mu-strato:not(.mu-via)");
    const fondo = getComputedStyle(vivo).backgroundColor;
    const [, , , alfa = "1"] = fondo.match(/[\d.]+/g) || [];
    return {
      nascosta: via.getAttribute("aria-hidden"),
      ordine: getComputedStyle(via).zIndex,
      vivaNascosta: vivo.getAttribute("aria-hidden"),
      /* Il fondo di quella in vista e' pieno, e copre tutta la tela. */
      pieno: Number(alfa) === 1,
      copre:
        vivo.getBoundingClientRect().width >= innerWidth &&
        vivo.getBoundingClientRect().height >= innerHeight,
    };
  });
  expect(sotto).toEqual({
    nascosta: "true",
    ordine: "-1",
    vivaNascosta: null,
    pieno: true,
    copre: true,
  });
});

test("una pagina dove qualcosa si muove, messa via, si spegne", async ({ page }, testInfo) => {
  await alPannello(page, testInfo);
  /* Un'animazione che non finisce, come i flussi dell'Energia su un tablet
   * senza la plancia leggera. */
  await page.evaluate(() => {
    document
      .querySelector("#dm-muro .mu-strato:not(.mu-via) .mu-card")
      .animate([{ opacity: 1 }, { opacity: 0.6 }], { duration: 4000, iterations: Infinity });
  });
  await vaiAllaPagina(page, 1, /clima/i);
  expect((await gliStrati(page))[0]).toEqual({
    chiave: "p0:luci",
    via: true,
    pezzi: 1,
    disegno: "hidden",
  });
  /* Tornando si riaccende. */
  await vaiAllaPagina(page, 0, /luci/i);
  expect((await gliStrati(page))[0]).toEqual({
    chiave: "p0:luci",
    via: false,
    pezzi: 1,
    disegno: "visible",
  });
});

/* «Continua a essere lento nel cambio scheda.» Tornare su una pagina era
 * svelto; aprirla la prima volta dopo un avvio o una ricarica no, e la
 * plancia si ricarica a ogni aggiornamento. Adesso le altre pagine si
 * preparano da sole, a pannello fermo, una alla volta. */
const leChiavi = async (page) =>
  (await gliStrati(page)).map((s) => `${s.chiave}${s.via ? " via" : ""}`);

test("le altre pagine si preparano da sole, e il primo tocco le trova fatte", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo);
  expect(await leChiavi(page)).toEqual(["p0:luci"]);

  /* Qualche secondo dopo l'avvio, una alla volta: il Clima con le sue due
   * linguette, l'Energia, l'Ingresso (che su questo pannello non ha il
   * riquadro del citofono). */
  await expect
    .poll(
      async () => {
        await page.clock.runFor(2000);
        return leChiavi(page);
      },
      { timeout: 30_000 },
    )
    .toEqual([
      "p0:luci",
      "p1:clima:freddo via",
      "p1:clima:caldo via",
      "p2:energia via",
      "p3:porta via",
    ]);
  /* Finite: non se ne aggiungono altre. */
  await page.clock.runFor(20_000);
  expect(await leChiavi(page)).toHaveLength(5);
  /* Messe via come le altre: sotto quella in vista, zitte per chi legge. */
  expect(
    await page.evaluate(() =>
      [...document.querySelectorAll("#dm-muro .mu-strato.mu-via")].every(
        (s) => s.getAttribute("aria-hidden") === "true" && s.childElementCount === 1,
      ),
    ),
  ).toBe(true);

  /* Si segnano quelle preparate: al primo tocco devono essere loro. */
  await page.evaluate(() => {
    for (const s of document.querySelectorAll("#dm-muro .mu-strato.mu-via"))
      s.querySelector(".mu-pagina").__dmPreparata = s.dataset.muStrato;
  });
  const preparata = () =>
    page.evaluate(
      () =>
        document.querySelector("#dm-muro .mu-strato:not(.mu-via) .mu-pagina")?.__dmPreparata || "",
    );
  await vaiAllaPagina(page, 1, /clima/i);
  expect(await preparata()).toBe("p1:clima:freddo");
  await vista(page).locator('[data-mu-zona="caldo"]').click();
  await expect(vista(page).locator('[data-mu-zona="caldo"]')).toHaveClass(/si/);
  expect(await preparata()).toBe("p1:clima:caldo");
  await vaiAllaPagina(page, 2, /energia/i);
  expect(await preparata()).toBe("p2:energia");
  await vaiAllaPagina(page, 3, /ingresso/i);
  expect(await preparata()).toBe("p3:porta");
  expect(await leChiavi(page)).toHaveLength(5);
});

test("una pagina con la telecamera non si prepara: nessun flusso dietro le pagine", async ({
  page,
}, testInfo) => {
  /* Sul pannello grande l'Ingresso ha il riquadro del citofono. */
  await page.setViewportSize({ width: 1280, height: 800 });
  await alPannello(page, testInfo);
  await expect
    .poll(
      async () => {
        await page.clock.runFor(2000);
        return leChiavi(page);
      },
      { timeout: 30_000 },
    )
    .toEqual(["p0:luci", "p1:clima:freddo via", "p1:clima:caldo via", "p2:energia via"]);
  await page.clock.runFor(20_000);
  expect(await leChiavi(page)).toHaveLength(4);
  await expect(page.locator("#dm-muro img[data-mu-telecamera]")).toHaveCount(0);
  /* E aprendola si fa come sempre, con la sua telecamera. */
  await vaiAllaPagina(page, 3, /ingresso/i);
  await expect(vista(page).locator("img[data-mu-telecamera]")).toHaveCount(1);
});

test("finche' qualcuno tocca il pannello non si prepara niente", async ({ page }, testInfo) => {
  await alPannello(page, testInfo);
  /* Un dito ogni due secondi e mezzo, per un quarto di minuto. */
  for (let i = 0; i < 6; i++) {
    await vista(page).locator(".mu-pagina").dispatchEvent("pointerdown", { pointerType: "touch" });
    await page.clock.runFor(2500);
  }
  expect(await leChiavi(page)).toEqual(["p0:luci"]);
  /* Il pannello resta fermo: adesso si'. */
  await expect
    .poll(
      async () => {
        await page.clock.runFor(2000);
        return (await leChiavi(page)).length;
      },
      { timeout: 30_000 },
    )
    .toBeGreaterThan(1);
});

test("spente, le pagine non si preparano", async ({ page }, testInfo) => {
  await alPannello(page, testInfo, { ...MURO, pronte: false });
  await page.clock.runFor(30_000);
  expect(await page.locator("#dm-muro .mu-strato").count()).toBe(0);
  expect(await page.locator("#dm-muro .mu-pagina").count()).toBe(1);
});

/* Chi e' dipinto e chi no, fra gli strati messi via. */
const iDipinti = async (page) =>
  (await gliStrati(page))
    .filter((s) => s.via && s.pezzi)
    .map((s) => `${s.chiave} ${s.disegno === "hidden" ? "spenta" : "dipinta"}`);

test("a riposo le pagine messe via dormono, tranne quella del risveglio", async ({
  page,
}, testInfo) => {
  await alPannello(page, testInfo);
  await expect
    .poll(
      async () => {
        await page.clock.runFor(2000);
        return (await leChiavi(page)).length;
      },
      { timeout: 30_000 },
    )
    .toBe(5);
  await page.clock.runFor(5000);
  /* In piedi, sotto la pagina in vista restano dipinte: tornarci non costa. */
  expect(await iDipinti(page)).toEqual([
    "p1:clima:freddo dipinta",
    "p1:clima:caldo dipinta",
    "p2:energia dipinta",
    "p3:porta dipinta",
  ]);

  await page.evaluate(() => window.dmMuro.riposa());
  await expect(vista(page).locator(".mu-riposo")).toBeVisible();
  /* Sotto il riposo resta dipinta solo la prima pagina, quella a cui il
   * risveglio torna. */
  expect(await iDipinti(page)).toEqual([
    "p0:luci dipinta",
    "p1:clima:freddo spenta",
    "p1:clima:caldo spenta",
    "p2:energia spenta",
    "p3:porta spenta",
  ]);
  /* E a riposo non si ridipinge niente, per quanto duri. */
  await page.clock.runFor(60_000);
  expect((await iDipinti(page)).filter((s) => s.endsWith("dipinta"))).toEqual(["p0:luci dipinta"]);

  /* Il risveglio mostra la pagina di prima, la stessa. */
  await page.evaluate(() => {
    document.querySelector('#dm-muro [data-mu-strato="p0:luci"] .mu-pagina').__dmSegnata = true;
  });
  await vista(page).locator(".mu-riposo").click();
  await expect(vista(page).locator(".mu-tit")).toHaveText(/luci/i);
  expect(
    await page.evaluate(
      () => document.querySelector("#dm-muro .mu-strato:not(.mu-via) .mu-pagina").__dmSegnata,
    ),
  ).toBe(true);
  /* Una scheda toccata subito, ancora spenta, si apre lo stesso. */
  await vaiAllaPagina(page, 1, /clima/i);
  expect((await gliStrati(page)).find((s) => !s.via)).toMatchObject({
    chiave: "p1:clima:freddo",
    disegno: "visible",
  });
  /* Le altre tornano dipinte da sole, a pannello fermo, una alla volta. */
  await expect
    .poll(
      async () => {
        await page.clock.runFor(2000);
        return iDipinti(page);
      },
      { timeout: 30_000 },
    )
    .toEqual([
      "p0:luci dipinta",
      "p1:clima:caldo dipinta",
      "p2:energia dipinta",
      "p3:porta dipinta",
    ]);
  /* Nessuna si e' rifatta: gli strati sono quelli di prima, piu' il riposo
   * messo via (vuoto). */
  expect(await leChiavi(page)).toEqual([
    "p0:luci via",
    "p1:clima:freddo",
    "p1:clima:caldo via",
    "p2:energia via",
    "p3:porta via",
    "riposo via",
  ]);
});
