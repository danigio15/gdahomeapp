/* «Plancia a colpo d'occhio: sistema il popup di conferma dell'apertura del
 * cancello. Sistema i flussi energia che non mi piacciono: devono essere come
 * la plancia principale come struttura, e inoltre non c'è la possibilità di
 * inserire l'entità totale e da lì ricavare i dati giornalieri e mensili.
 * Inoltre quando si cambia con il tab fa un refresh il popup, non mi piace.»
 *
 * La casa è finta, coi nomi generici. Con `DM_FOTO=<cartella>` fotografa.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const ADESSO = Date.parse("2026-10-25T12:30:00Z");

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
  },
  visibility: { home: true, energy: true },
};

const ADESSO_W = {
  solare: "sensor.fv_potenza",
  casa: "sensor.casa_potenza",
  rete: "sensor.rete_potenza",
  batteria: "sensor.batteria_potenza",
  soc: "sensor.batteria_soc",
};

const OCCHIO = {
  attiva: true,
  titolo: "Casa",
  meteo: "weather.casa",
  riquadri: [
    { id: "r1", tipo: "energia" },
    { id: "r2", tipo: "apri", nome: "Cancello", entita: "switch.cancello", conferma: true },
  ],
  energia: {
    ...ADESSO_W,
    giorno: {
      solare: "sensor.fv_oggi",
      casa: "sensor.casa_oggi",
      comprata: "sensor.rete_comprata_oggi",
      venduta: "sensor.rete_venduta_oggi",
      carica: "sensor.batteria_carica_oggi",
      scarica: "sensor.batteria_scarica_oggi",
    },
    mese: {
      solare: "sensor.fv_mese",
      casa: "sensor.casa_mese",
      comprata: "sensor.rete_comprata_mese",
      venduta: "sensor.rete_venduta_mese",
      carica: "sensor.batteria_carica_mese",
      scarica: "sensor.batteria_scarica_mese",
    },
  },
};

/* Chi ha solo i contatori che crescono sempre. */
const SOLO_TOTALI = {
  ...OCCHIO,
  energia: {
    ...ADESSO_W,
    totale: {
      solare: "sensor.fv_totale",
      casa: "sensor.casa_totale",
      /* registrato, ma senza statistiche: gli manca `state_class` */
      comprata: "sensor.rete_comprata_totale",
    },
  },
};

const s = (state, attributes = {}) => ({ state: String(state), attributes });
function stati() {
  const kwh = { unit_of_measurement: "kWh" };
  const fuori = {
    "weather.casa": s("partlycloudy", { temperature: 19.4, humidity: 62, wind_speed: 11 }),
    "sensor.fv_potenza": s(3420, { unit_of_measurement: "W" }),
    "sensor.casa_potenza": s(1180, { unit_of_measurement: "W" }),
    "sensor.rete_potenza": s(-1540, { unit_of_measurement: "W" }),
    "sensor.batteria_potenza": s(-700, { unit_of_measurement: "W" }),
    "sensor.batteria_soc": s(78, { unit_of_measurement: "%" }),
    "sensor.fv_oggi": s(14.8, kwh),
    "sensor.casa_oggi": s(9.3, kwh),
    "sensor.rete_comprata_oggi": s(1.2, kwh),
    "sensor.rete_venduta_oggi": s(4.6, kwh),
    "sensor.batteria_carica_oggi": s(3.9, kwh),
    "sensor.batteria_scarica_oggi": s(1.8, kwh),
    "sensor.fv_mese": s(386.2, kwh),
    "sensor.casa_mese": s(274.5, kwh),
    "sensor.rete_comprata_mese": s(41.7, kwh),
    "sensor.rete_venduta_mese": s(133.0, kwh),
    "sensor.batteria_carica_mese": s(98.4, kwh),
    "sensor.batteria_scarica_mese": s(87.1, kwh),
    "sensor.fv_totale": s(12_028.5, kwh),
    "sensor.casa_totale": s(8_540_000, { unit_of_measurement: "Wh" }),
    "sensor.rete_comprata_totale": s(2_103.2, kwh),
    "switch.cancello": s("off", { friendly_name: "Cancello" }),
  };
  return Object.fromEntries(Object.entries(fuori).map(([id, v]) => [id, { entity_id: id, ...v }]));
}

async function boot(page, testInfo, { tema = "light", config = OCCHIO, lento = 0 } = {}) {
  test.setTimeout(150_000);
  await page.addInitScript(() => {
    window.__GDAHOME_PREMIUM__ = true;
  });
  await page.clock.install({ time: ADESSO });
  await page.addInitScript((lento) => {
    window.__CHIAMATE = [];
    window.__DOMANDE = [];
    /* Il Recorder di una casa finta: quanto è cresciuto ogni contatore,
     * giorno per giorno, e dove stava all'ultima ora chiusa. */
    const giorno = (g, mese = 9) => new Date(2026, mese, g).getTime();
    const statistiche = {
      "sensor.fv_totale": [
        { start: giorno(30, 8), change: 9, state: 12_000 },
        { start: giorno(1), change: 12, state: 12_012 },
        { start: giorno(24), change: 10, state: 12_022 },
        { start: giorno(25), change: 5.5, state: 12_027.5 },
      ],
      "sensor.casa_totale": [
        { start: giorno(1), change: 180_000, state: 8_350_000 },
        { start: giorno(24), change: 186_000, state: 8_536_000 },
        { start: giorno(25), change: 3_000, state: 8_539_000 },
      ],
    };
    const storia = (dal) => ({
      "sensor.rete_comprata_totale": [
        { s: dal === "mese" ? "2060" : "2101.1", lu: giorno(dal === "mese" ? 1 : 25) / 1000 },
        { s: "2103.2", lu: giorno(25) / 1000 + 12 * 3600 },
      ],
    });
    class MockSocket extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      onopen = null;
      onmessage = null;
      constructor() {
        super();
        queueMicrotask(() => {
          this.onopen?.({});
          this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) });
        });
      }
      send(raw) {
        const m = JSON.parse(raw);
        if (m.type === "auth") return;
        let result = null;
        let dopo = 10;
        if (m.type === "get_states") result = [];
        else if (m.type === "frontend/get_user_data") result = { value: null };
        else if (
          m.type === "recorder/statistics_during_period" &&
          m.statistic_ids?.includes("sensor.fv_totale")
        ) {
          window.__DOMANDE.push(m);
          dopo = lento || 10;
          result = Object.fromEntries(
            m.statistic_ids.filter((id) => statistiche[id]).map((id) => [id, statistiche[id]]),
          );
        } else if (
          m.type === "history/history_during_period" &&
          m.entity_ids?.includes("sensor.rete_comprata_totale")
        ) {
          window.__DOMANDE.push(m);
          result = storia(new Date(m.start_time).getDate() === 1 ? "mese" : "giorno");
        } else if (m.type === "call_service" && m.service === "get_forecasts") {
          result = { response: { [m.target?.entity_id]: { forecast: [] } } };
        } else if (m.type === "call_service") {
          window.__CHIAMATE.push([m.domain, m.service, m.service_data?.entity_id]);
          result = {};
        }
        setTimeout(
          () =>
            this.onmessage?.({
              data: JSON.stringify({ id: m.id, type: "result", success: true, result }),
            }),
          dopo,
        );
      }
      close() {}
    }
    window.__DASHBOARDMODERN_BRIDGE_WS__ = MockSocket;
    window.WebSocket = MockSocket;
    /* La finestra del browser non si deve vedere mai più. */
    window.__CONFERME_DEL_BROWSER = 0;
    window.confirm = () => {
      window.__CONFERME_DEL_BROWSER += 1;
      return true;
    };
  }, lento);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60_000,
  });
  await expect(page.locator("#cd-boot-overlay")).toHaveCount(0, { timeout: 30_000 });
  await page.evaluate(
    ({ stati, config, tema }) => {
      document.documentElement.setAttribute("data-theme", tema);
      Object.assign(_RAW_STATES, stati);
      window.__HASS__ = { states: { ...(window.__HASS__?.states || {}), ...stati } };
      localStorage.setItem("cd_occhio", JSON.stringify(config));
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready"));
    },
    { stati: stati(), config, tema },
  );
  await expect(page.locator("#dm-occhio .oc-riquadro")).toHaveCount(config.riquadri.length, {
    timeout: 20_000,
  });
}

async function scatta(page, testInfo, nome) {
  if (!process.env.DM_FOTO) return;
  await page.waitForTimeout(450);
  await page.screenshot({
    path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png`,
    animations: "disabled",
  });
}

/* I quattro cerchi, misurati: dentro il palco, e nessuno sopra un altro. */
async function misuraIlPalco(tela) {
  return tela.locator(".oc-palco").evaluate((palco) => {
    const p = palco.getBoundingClientRect();
    const cerchi = [...palco.querySelectorAll(".oc-n")].map((n) => {
      const r = n.getBoundingClientRect();
      return {
        chi: n.dataset.nodo,
        x: r.left + r.width / 2 - p.left,
        y: r.top + r.height / 2 - p.top,
        raggio: r.width / 2,
        dentro:
          r.left >= p.left - 1 &&
          r.right <= p.right + 1 &&
          r.top >= p.top - 1 &&
          r.bottom <= p.bottom + 1,
        /* le scritte stanno dentro il cerchio */
        sborda: [...n.querySelectorAll(".oc-n-nome,.oc-n-val")].some((el) => {
          const q = el.getBoundingClientRect();
          return q.left < r.left + 2 || q.right > r.right - 2;
        }),
      };
    });
    let vuotoMinimo = Infinity;
    for (let i = 0; i < cerchi.length; i += 1)
      for (let j = i + 1; j < cerchi.length; j += 1) {
        const a = cerchi[i];
        const b = cerchi[j];
        vuotoMinimo = Math.min(vuotoMinimo, Math.hypot(a.x - b.x, a.y - b.y) - a.raggio - b.raggio);
      }
    const di = (chi) => cerchi.find((c) => c.chi === chi);
    return {
      largo: p.width,
      alto: p.height,
      cerchi,
      vuotoMinimo,
      di: null,
      per: Object.fromEntries(cerchi.map((c) => [c.chi, c])),
    };
  });
}

for (const tema of ["light", "dark"]) {
  test(`il flusso ha la struttura della plancia principale, e le linguette non rifanno la finestra (${tema})`, async ({
    page,
  }, testInfo) => {
    await boot(page, testInfo, { tema });
    const tela = page.locator("#dm-occhio");
    await tela.locator('.oc-riquadro[data-tipo="energia"]').click();
    await expect(tela.locator('.oc-n[data-nodo="solare"]')).toContainText("3,42 kW");

    /* La struttura: il Solare in alto al centro, la Rete a sinistra e la
     * Batteria a destra più giù, la Casa sotto al centro. */
    const m = await misuraIlPalco(tela);
    const { solare, rete, batteria, casa } = m.per;
    expect(Math.abs(solare.x - m.largo / 2)).toBeLessThan(2);
    expect(Math.abs(casa.x - m.largo / 2)).toBeLessThan(2);
    expect(rete.x).toBeLessThan(solare.x);
    expect(batteria.x).toBeGreaterThan(solare.x);
    expect(Math.abs(rete.y - batteria.y)).toBeLessThan(2);
    expect(solare.y).toBeLessThan(rete.y);
    expect(rete.y).toBeLessThan(casa.y);
    expect(casa.raggio).toBeGreaterThan(solare.raggio);
    /* Nessun cerchio esce dal palco né sale sopra un altro: sul telefono si
     * accavallavano, e i binari non si vedevano più. */
    for (const c of m.cerchi) {
      expect(c.dentro, `${c.chi} dentro il palco`).toBe(true);
      expect(c.sborda, `le scritte di ${c.chi}`).toBe(false);
    }
    expect(m.vuotoMinimo).toBeGreaterThan(18);

    /* I binari ci sono tutti; dove passa energia il tratto corre. */
    await expect(tela.locator(".oc-binario")).toHaveCount(5);
    for (const [linea, acceso] of [
      ["sole-casa", "true"],
      ["sole-rete", "true"],
      ["sole-batteria", "true"],
      ["rete-casa", "false"],
      ["batteria-casa", "false"],
    ]) {
      const tratto = tela.locator(`.oc-linea[data-linea="${linea}"]`);
      await expect(tratto).toHaveAttribute("data-acceso", acceso);
      expect(await tratto.evaluate((el) => getComputedStyle(el).animationName)).toBe(
        acceso === "true" ? "oc-scorre" : "none",
      );
    }
    /* L'arco della batteria dice quanto è carica. */
    await expect(tela.locator(".oc-n-soc")).toHaveText("78%");
    expect(
      await tela
        .locator('.oc-n[data-nodo="batteria"]')
        .evaluate((el) => el.style.getPropertyValue("--arco")),
    ).toBe("78");

    /* Le linguette stanno su una riga sola, anche sul telefono. */
    const righe = await tela
      .locator(".oc-linguette-flusso button")
      .evaluateAll((tasti) => [
        ...new Set(tasti.map((b) => Math.round(b.getBoundingClientRect().top))),
      ]);
    expect(righe).toHaveLength(1);
    await scatta(page, testInfo, `flusso-adesso-${tema}`);

    /* «Quando si cambia con il tab fa un refresh il popup.» La finestra è
     * sempre quella: gli stessi nodi, e nessuna entrata rifatta. */
    await page.evaluate(() => {
      const tela = document.getElementById("dm-occhio");
      tela.querySelector(".oc-finestra").__laStessa = true;
      tela.querySelector(".oc-palco").__laStessa = true;
      tela.querySelector('.oc-n[data-nodo="casa"]').__laStessa = true;
      window.__entrate = 0;
      tela.addEventListener("animationstart", (evento) => {
        if (["oc-entra", "oc-sale"].includes(evento.animationName)) window.__entrate += 1;
      });
    });
    const laStessa = () =>
      page.evaluate(() => {
        const tela = document.getElementById("dm-occhio");
        return [".oc-finestra", ".oc-palco", '.oc-n[data-nodo="casa"]'].every(
          (q) => tela.querySelector(q)?.__laStessa === true,
        );
      });
    await tela.locator('[data-oc-periodo="giorno"]').click();
    await expect(tela.locator('.oc-n[data-nodo="solare"]')).toContainText("14,8 kWh");
    await expect(tela.locator('.oc-n[data-nodo="rete"]')).toContainText("▼ 1,2");
    await expect(tela.locator('.oc-n[data-nodo="rete"]')).toContainText("▲ 4,6");
    await expect(tela.locator('[data-oc-periodo="giorno"]')).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await laStessa()).toBe(true);
    /* coi due numeri i cerchi restano ordinati */
    const oggi = await misuraIlPalco(tela);
    for (const c of oggi.cerchi) expect(c.sborda, `le scritte di ${c.chi}, oggi`).toBe(false);
    await scatta(page, testInfo, `flusso-giorno-${tema}`);
    await tela.locator('[data-oc-periodo="mese"]').click();
    await expect(tela.locator('.oc-n[data-nodo="solare"]')).toContainText("386,2 kWh");
    const mese = await misuraIlPalco(tela);
    for (const c of mese.cerchi) expect(c.sborda, `le scritte di ${c.chi}, nel mese`).toBe(false);
    await scatta(page, testInfo, `flusso-mese-${tema}`);
    await tela.locator('[data-oc-periodo="adesso"]').click();
    await expect(tela.locator('.oc-n[data-nodo="solare"]')).toContainText("3,42 kW");
    /* E nemmeno un numero che cambia la rifà. */
    await page.evaluate(() => {
      const stato = {
        entity_id: "sensor.fv_potenza",
        state: "2950",
        attributes: { unit_of_measurement: "W" },
      };
      _RAW_STATES["sensor.fv_potenza"] = stato;
      window.__HASS__.states["sensor.fv_potenza"] = stato;
      window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed"));
    });
    await expect(tela.locator('.oc-n[data-nodo="solare"]')).toContainText("2,95 kW");
    expect(await laStessa()).toBe(true);
    expect(await page.evaluate(() => window.__entrate)).toBe(0);
  });
}

test("dai contatori totali escono oggi e il mese", async ({ page }, testInfo) => {
  await boot(page, testInfo, { config: SOLO_TOTALI, lento: 3000 });
  const tela = page.locator("#dm-occhio");
  await tela.locator('.oc-riquadro[data-tipo="energia"]').click();
  /* Le linguette ci sono tutte e tre, anche senza una misura di oggi. */
  await expect(tela.locator(".oc-linguette-flusso button")).toHaveCount(3);
  await tela.locator('[data-oc-periodo="giorno"]').click();
  /* Finché Home Assistant non ha risposto si aspetta: non è un trattino. */
  await expect(tela.locator('.oc-n[data-nodo="solare"] .oc-n-val')).toHaveText("…");
  /* 5,5 fino all'ultima ora chiusa, più 1 cresciuto da allora. */
  await expect(tela.locator('.oc-n[data-nodo="solare"]')).toContainText("6,5 kWh", {
    timeout: 10_000,
  });
  /* in Wh: 3000 chiusi, più 1000 da allora */
  await expect(tela.locator('.oc-n[data-nodo="casa"]')).toContainText("4,0 kWh");
  /* senza statistiche: dalla storia di oggi, 2103,2 − 2101,1 */
  await expect(tela.locator('.oc-n[data-nodo="rete"]')).toContainText("▼ 2,1");
  /* chi non ha né misura né totale resta un trattino */
  await expect(tela.locator('.oc-n[data-nodo="rete"]')).toContainText("▲ —");
  await expect(tela.locator('.oc-linea[data-linea="sole-casa"]')).toHaveAttribute(
    "data-acceso",
    "true",
  );
  await scatta(page, testInfo, "totali-giorno");
  await tela.locator('[data-oc-periodo="mese"]').click();
  /* ottobre: 12 + 10 + 5,5, più 1 da allora; settembre non c'entra */
  await expect(tela.locator('.oc-n[data-nodo="solare"]')).toContainText("28,5 kWh");
  await expect(tela.locator('.oc-n[data-nodo="casa"]')).toContainText("370,0 kWh");
  /* Un numero lungo sta dentro il suo cerchio, anche su un telefono: nessun
   * angolo della scritta arriva all'anello. */
  const casa = tela.locator('.oc-n[data-nodo="casa"]');
  await expect(casa.locator(".oc-n-val")).toHaveAttribute("data-lungo", "true");
  await expect(tela.locator('.oc-n[data-nodo="solare"] .oc-n-val')).not.toHaveAttribute(
    "data-lungo",
    "true",
  );
  await expect
    .poll(() =>
      casa.evaluate((nodo) => {
        const c = nodo.getBoundingClientRect();
        const v = nodo.querySelector(".oc-n-val").getBoundingClientRect();
        const cx = c.left + c.width / 2;
        const cy = c.top + c.height / 2;
        const lontano = Math.max(
          ...[v.left, v.right].flatMap((x) =>
            [v.top, v.bottom].map((y) => Math.hypot(x - cx, y - cy)),
          ),
        );
        return lontano / (c.width / 2);
      }),
    )
    .toBeLessThan(0.9);
  await scatta(page, testInfo, "totali-mese");
  /* Una domanda sola al Recorder, per quanto si cambi linguetta. */
  await tela.locator('[data-oc-periodo="giorno"]').click();
  await tela.locator('[data-oc-periodo="adesso"]').click();
  await tela.locator('[data-oc-periodo="mese"]').click();
  const domande = await page.evaluate(() => window.__DOMANDE);
  const alRecorder = domande.filter((m) => m.type === "recorder/statistics_during_period");
  expect(alRecorder).toHaveLength(1);
  expect(alRecorder[0].period).toBe("day");
  expect(alRecorder[0].types).toEqual(["change", "state"]);
  expect(alRecorder[0].statistic_ids).toEqual([
    "sensor.fv_totale",
    "sensor.casa_totale",
    "sensor.rete_comprata_totale",
  ]);
});

test("il cancello chiede conferma con una finestra della pagina", async ({ page }, testInfo) => {
  await boot(page, testInfo);
  const tela = page.locator("#dm-occhio");
  const cancello = tela.locator('.oc-riquadro[data-tipo="apri"]');
  await cancello.click();
  const conferma = tela.locator(".oc-conferma");
  await expect(conferma).toBeVisible();
  await expect(conferma.locator("p")).toHaveText("Aprire Cancello?");
  /* Finché non si conferma non parte niente. */
  expect(await page.evaluate(() => window.__CHIAMATE.length)).toBe(0);
  /* I due tasti sono grandi abbastanza per un dito, e stanno nella finestra. */
  for (const tasto of [".oc-conferma-no", ".oc-conferma-si"]) {
    /* (la finestra entra rimpicciolita: si misura quando è arrivata) */
    await expect
      .poll(async () => (await conferma.locator(tasto).boundingBox()).height)
      .toBeGreaterThanOrEqual(56);
    expect((await conferma.locator(tasto).boundingBox()).width).toBeGreaterThanOrEqual(120);
  }
  await scatta(page, testInfo, "cancello-conferma");
  await conferma.locator(".oc-conferma-no").click();
  await expect(conferma).toHaveCount(0);
  expect(await page.evaluate(() => window.__CHIAMATE.length)).toBe(0);
  /* Anche l'Esc e il tocco fuori dicono di no. */
  await cancello.click();
  await expect(conferma).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(conferma).toHaveCount(0);
  expect(await page.evaluate(() => window.__CHIAMATE.length)).toBe(0);
  /* «Apri»: il comando parte, la finestra si chiude, la scritta lo dice. */
  await cancello.click();
  await conferma.locator(".oc-conferma-si").click();
  await expect(conferma).toHaveCount(0);
  expect(await page.evaluate(() => window.__CHIAMATE)).toEqual([
    ["switch", "turn_on", "switch.cancello"],
  ]);
  await expect(tela.locator(".oc-avviso")).toHaveClass(/visto/);
  await expect(tela.locator(".oc-avviso")).toContainText("Cancello");
  /* La finestra grigia del browser non si è mai aperta. */
  expect(await page.evaluate(() => window.__CONFERME_DEL_BROWSER)).toBe(0);
});

/* ── la proposta grafica ──────────────────────────────────────────────────
 *
 * «Proponimi un miglioramento grafico totale e che ovviamente sia adattato a
 * smartphone anche.» */

const metti = (page, id, stato, attributi = {}) =>
  page.evaluate(
    ({ id, stato, attributi }) => {
      const nuovo = { entity_id: id, state: stato, attributes: attributi };
      _RAW_STATES[id] = nuovo;
      window.__HASS__.states[id] = nuovo;
      window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed"));
    },
    { id, stato, attributi },
  );

test("la card del meteo prende il colore del cielo, e di notte si fa blu notte", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo);
  const meteo = page.locator("#dm-occhio .oc-meteo");
  await expect(meteo).toHaveAttribute("data-cielo", "nuvole-sole");
  await expect(meteo).toContainText("19°");
  const colori = async () =>
    meteo.evaluate((el) => {
      const stile = getComputedStyle(el);
      return { fondo: stile.backgroundImage, scritta: stile.color };
    });
  const diGiorno = await colori();
  /* le scritte sono chiare, sopra un cielo colorato */
  expect(diGiorno.scritta).toBe("rgb(255, 255, 255)");
  expect(diGiorno.fondo).toContain("linear-gradient");
  await scatta(page, testInfo, "cielo-nuvole-sole");
  const aria = { temperature: 19.4, humidity: 62, wind_speed: 11 };
  const cieli = {};
  for (const [condizione, cielo] of [
    ["sunny", "sole"],
    ["cloudy", "nuvole"],
    ["rainy", "pioggia"],
    ["lightning-rainy", "temporale"],
    ["snowy", "neve"],
    ["fog", "nebbia"],
    ["clear-night", "notte"],
  ]) {
    await metti(page, "weather.casa", condizione, aria);
    await expect(meteo).toHaveAttribute("data-cielo", cielo);
    cieli[cielo] = (await colori()).fondo;
    if (["sole", "pioggia", "notte"].includes(cielo))
      await scatta(page, testInfo, `cielo-${cielo}`);
  }
  /* ogni cielo ha il suo colore */
  expect(new Set(Object.values(cieli)).size).toBe(7);
  /* dopo il tramonto il poco nuvoloso è notte; la pioggia resta pioggia */
  await metti(page, "sun.sun", "below_horizon");
  await metti(page, "weather.casa", "partlycloudy", aria);
  await expect(meteo).toHaveAttribute("data-cielo", "notte");
  await metti(page, "weather.casa", "rainy", aria);
  await expect(meteo).toHaveAttribute("data-cielo", "pioggia");
});

test("sul telefono l'energia dice i suoi numeri senza aprire, e le finestre salgono dal basso", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "è il telefono");
  await boot(page, testInfo);
  const tela = page.locator("#dm-occhio");
  const energia = tela.locator('.oc-riquadro[data-tipo="energia"]');
  /* Il riquadro prende tutta la riga, e i quattro numeri si leggono. */
  await expect(energia).toHaveAttribute("data-vivi", "true");
  const vivi = energia.locator(".oc-riquadro-vivi");
  await expect(vivi).toBeVisible();
  await expect(vivi.locator("span b")).toHaveText(["3,42 kW", "1,18 kW", "▲ 1,54 kW", "78%"]);
  const largo = await energia.boundingBox();
  const pagina = await tela.locator(".oc-riquadri").boundingBox();
  expect(Math.abs(largo.width - pagina.width)).toBeLessThan(2);
  /* la riga piccola di prima non c'è due volte */
  await expect(energia.locator("small")).toBeHidden();
  /* e i numeri non escono dal riquadro */
  const fuori = await vivi.evaluate((el) => {
    const r = el.closest(".oc-riquadro").getBoundingClientRect();
    return [...el.querySelectorAll("span")].some(
      (x) => x.getBoundingClientRect().right > r.right - 4,
    );
  });
  expect(fuori).toBe(false);
  await scatta(page, testInfo, "telefono-home");
  /* Un numero che cambia si vede lì, senza aprire niente. */
  await metti(page, "sensor.fv_potenza", "2950", { unit_of_measurement: "W" });
  await expect(vivi.locator("span b").first()).toHaveText("2,95 kW");

  /* Le finestre: un foglio che sale dal basso, largo quanto lo schermo. */
  await energia.click();
  const foglio = tela.locator(".oc-finestra");
  await expect(foglio).toBeVisible();
  const schermo = page.viewportSize();
  await expect
    .poll(async () => {
      const m = await foglio.boundingBox();
      return Math.round(m.y + m.height);
    })
    .toBe(schermo.height);
  const misura = await foglio.boundingBox();
  expect(Math.round(misura.width)).toBe(schermo.width);
  expect(misura.y).toBeGreaterThan(20);
  expect(await foglio.evaluate((el) => getComputedStyle(el).animationName)).toBe("oc-foglio");
  await scatta(page, testInfo, "telefono-foglio-energia");
  /* tocco fuori, sul velo: si chiude */
  await page.mouse.click(schermo.width / 2, 10);
  await expect(foglio).toHaveCount(0);
});

test("su un pannello a muro restano sei tasti in vista, e la finestra al centro", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "basta una misura");
  const sei = {
    ...OCCHIO,
    riquadri: [
      { id: "r1", tipo: "energia" },
      { id: "r2", tipo: "apri", nome: "Cancello", entita: "switch.cancello", conferma: true },
      { id: "r3", tipo: "luce", nome: "Salotto", entita: "light.salotto" },
      { id: "r4", tipo: "luce", nome: "Cucina", entita: "light.cucina" },
      { id: "r5", tipo: "presa", nome: "Presa", entita: "switch.presa" },
      { id: "r6", tipo: "scena", nome: "Buonanotte", entita: "scene.buonanotte" },
    ],
  };
  await page.setViewportSize({ width: 1024, height: 600 });
  await boot(page, testInfo, { config: sei });
  const tela = page.locator("#dm-occhio");
  /* i sei tasti, tutti dentro lo schermo: niente da scorrere */
  const fondi = await tela
    .locator(".oc-riquadro")
    .evaluateAll((tasti) => tasti.map((t) => Math.round(t.getBoundingClientRect().bottom)));
  expect(fondi).toHaveLength(6);
  expect(Math.max(...fondi)).toBeLessThanOrEqual(600);
  /* qui il riquadro dell'energia resta un tasto come gli altri */
  await expect(tela.locator('.oc-riquadro[data-tipo="energia"] .oc-riquadro-vivi')).toBeHidden();
  await scatta(page, testInfo, "pannello-7-pollici");
  /* un quadrato da quattro pollici non è un telefono: la finestra sta al centro */
  await page.setViewportSize({ width: 480, height: 480 });
  await tela.locator('.oc-riquadro[data-tipo="apri"]').click();
  const foglio = tela.locator(".oc-finestra");
  await expect(foglio).toBeVisible();
  await expect
    .poll(async () => {
      const m = await foglio.boundingBox();
      return m.y + m.height;
    })
    .toBeLessThan(470);
  expect(await foglio.evaluate((el) => getComputedStyle(el).animationName)).toBe("oc-sale");
  await scatta(page, testInfo, "pannello-4-pollici-conferma");
});
