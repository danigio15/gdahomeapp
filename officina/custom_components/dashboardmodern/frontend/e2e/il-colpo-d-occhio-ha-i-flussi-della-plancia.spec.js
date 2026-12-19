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
          const giorno = (n, condition, temperature, templow) => ({
            datetime: new Date(Date.UTC(2026, 9, 25 + n, 11)).toISOString(),
            condition,
            temperature,
            templow,
          });
          result = {
            response: {
              [m.target?.entity_id]: {
                forecast:
                  m.service_data?.type === "hourly"
                    ? []
                    : [
                        giorno(0, "partlycloudy", 21, 11),
                        giorno(1, "sunny", 20, 12),
                        giorno(2, "rainy", 19, 13),
                        giorno(3, "cloudy", 18, 11),
                        giorno(4, "sunny", 17, 12),
                      ],
              },
            },
          };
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
  /* Le previsioni arrivano un attimo dopo e ridisegnano la pagina: si misura
   * quando ci sono, non mentre arrivano. */
  if (config.meteo)
    await expect(page.locator("#dm-occhio .oc-meteo-giorno")).toHaveCount(4, { timeout: 10_000 });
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

    /* Le strade ci sono tutte, ma si vedono solo dove passa energia: il
     * binario tenue e, sopra, la scia che corre. Come nella plancia. */
    const strade = tela.locator(".oc-strade:visible");
    await expect(strade).toHaveCount(1);
    await expect(strade.locator(".oc-binario")).toHaveCount(5);
    for (const [linea, acceso] of [
      ["sole-casa", "true"],
      ["sole-rete", "true"],
      ["sole-batteria", "true"],
      ["rete-casa", "false"],
      ["batteria-casa", "false"],
    ]) {
      const tratto = strade.locator(`.oc-linea[data-linea="${linea}"]`);
      await expect(tratto).toHaveAttribute("data-acceso", acceso);
      const come = await tratto.evaluate((el) => {
        const cs = getComputedStyle(el);
        const binario = getComputedStyle(el.previousElementSibling);
        return {
          si: cs.display !== "none",
          corre: cs.animationName,
          quanto: cs.animationDuration,
          tratteggio: cs.strokeDasharray.replace(/px/g, "").replace(/,\s*/g, " "),
          spessore: cs.strokeWidth,
          lunga: el.getAttribute("pathLength"),
          binario: binario.display !== "none",
          tenue: binario.strokeOpacity,
        };
      });
      expect(come.si, `${linea} si vede`).toBe(acceso === "true");
      expect(come.binario, `il binario di ${linea}`).toBe(acceso === "true");
      if (acceso !== "true") continue;
      /* Le misure della scia della plancia principale. */
      expect(come).toMatchObject({
        corre: "oc-scorre",
        quanto: "1.6s",
        tratteggio: "14 86",
        spessore: "4.5px",
        lunga: "100",
        tenue: "0.2",
      });
    }
    /* I cerchi sono quelli della plancia: la carta col bordo sottile, l'anello
     * intorno, il nome piccolo in maiuscolo, il numero in Oswald con l'unita'
     * della stessa misura. */
    const telefono = testInfo.project.name === "mobile";
    const cerchio = await tela.locator('.oc-n[data-nodo="solare"]').evaluate((el) => {
      const cs = getComputedStyle(el);
      const anello = getComputedStyle(el, "::before");
      const nome = getComputedStyle(el.querySelector(".oc-n-nome"));
      const valore = getComputedStyle(el.querySelector(".oc-n-val"));
      return {
        lato: el.offsetWidth,
        bordo: cs.borderTopWidth,
        anello: anello.top,
        nome: [nome.fontSize, nome.fontWeight, nome.textTransform],
        valore: [valore.fontSize, valore.fontWeight],
        carattere: valore.fontFamily,
        figli: el.querySelector(".oc-n-val").children.length,
      };
    });
    expect(cerchio).toMatchObject({
      lato: telefono ? 82 : 140,
      bordo: "1px",
      anello: "-7px",
      nome: [telefono ? "8px" : "9.5px", "800", "uppercase"],
      valore: [telefono ? "13px" : "17px", "700"],
      figli: 0,
    });
    expect(cerchio.carattere).toContain("Oswald");
    expect(await tela.locator('.oc-n[data-nodo="casa"]').evaluate((el) => el.offsetWidth)).toBe(
      telefono ? 96 : 145,
    );
    /* La rete che vende si scrive col meno, la batteria che si carica con la
     * freccia in giu': come nel flusso della plancia. */
    await expect(tela.locator('.oc-n[data-nodo="rete"] .oc-n-val')).toHaveText("-1,54 kW");
    await expect(tela.locator('.oc-n[data-nodo="batteria"] .oc-n-val')).toHaveText("▼ 700 W");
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
    /* nella foto la scia a meta' strada, non ferma alla partenza */
    await page.addStyleTag({
      content: "#dm-occhio .oc-linea{animation:none!important;stroke-dashoffset:-45}",
    });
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
    await expect(tela.locator('.oc-n[data-nodo="rete"]')).toContainText("↓ 1,2 kWh");
    await expect(tela.locator('.oc-n[data-nodo="rete"]')).toContainText("↑ 4,6 kWh");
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
  await expect(tela.locator('.oc-n[data-nodo="rete"]')).toContainText("↓ 2,1 kWh");
  /* chi non ha né misura né totale resta un trattino */
  await expect(tela.locator('.oc-n[data-nodo="rete"]')).toContainText("↑ — kWh");
  await expect(
    tela.locator('.oc-strade:visible .oc-linea[data-linea="sole-casa"]'),
  ).toHaveAttribute("data-acceso", "true");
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

test("sul telefono l'energia dice i suoi numeri senza aprire, e le finestre stanno al centro", async ({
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
  /* Il cancello, rimasto solo sotto, non lascia un buco di fianco: prende
   * tutta la riga anche lui. */
  const coda = tela.locator('.oc-riquadro[data-coda="true"]');
  await expect(coda).toHaveCount(1);
  await expect(coda).toHaveAttribute("data-tipo", "apri");
  expect(Math.abs((await coda.boundingBox()).width - pagina.width)).toBeLessThan(2);
  await scatta(page, testInfo, "telefono-home");
  /* Un numero che cambia si vede lì, senza aprire niente. */
  await metti(page, "sensor.fv_potenza", "2950", { unit_of_measurement: "W" });
  await expect(vivi.locator("span b").first()).toHaveText("2,95 kW");

  /* Le finestre: al centro, coi margini ai lati, come sul tablet. */
  await energia.click();
  const foglio = tela.locator(".oc-finestra");
  await expect(foglio).toBeVisible();
  const schermo = page.viewportSize();
  await expect
    .poll(async () => {
      const m = await foglio.boundingBox();
      return Math.abs(Math.round(m.y + m.height / 2 - schermo.height / 2));
    })
    .toBeLessThan(24);
  /* (si misura a finestra ferma: mentre sale e' ancora un po' piu' piccola) */
  await foglio.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const misura = await foglio.boundingBox();
  expect(Math.abs(misura.width - (schermo.width - 24))).toBeLessThan(3);
  expect(misura.y).toBeGreaterThan(20);
  expect(Math.round(misura.y + misura.height)).toBeLessThan(schermo.height - 10);
  expect(await foglio.evaluate((el) => getComputedStyle(el).animationName)).toBe("oc-sale");
  await scatta(page, testInfo, "telefono-foglio-energia");
  /* tocco fuori, sul velo: si chiude */
  await page.mouse.click(schermo.width / 2, 10);
  await expect(foglio).toHaveCount(0);
});

/* Sei riquadri con la casa che risponde: due cose accese, due spente. */
const SEI = {
  ...OCCHIO,
  riquadri: [
    { id: "r1", tipo: "energia" },
    { id: "r2", tipo: "apri", nome: "Cancello", entita: "switch.cancello", conferma: true },
    { id: "r3", tipo: "luce", nome: "Salotto", entita: "light.salotto" },
    { id: "r4", tipo: "luce", nome: "Cucina", entita: "light.cucina" },
    { id: "r5", tipo: "presa", nome: "Lavatrice", entita: "switch.presa" },
    { id: "r6", tipo: "scena", nome: "Buonanotte", entita: "scene.buonanotte" },
  ],
};

async function accendiLaCasa(page) {
  await metti(page, "light.salotto", "on", { brightness: 204 });
  await metti(page, "light.cucina", "off");
  await metti(page, "switch.presa", "on");
  await metti(page, "scene.buonanotte", "2026-10-24T21:40:00+00:00");
}

/* «A colpo d'occhio non ha navbar, in quanto ha solo quella sezione. Quindi
 * rielabora tutto.» La pagina è tutto lo schermo e lo riempie. */
test("la pagina è tutto lo schermo: niente barra in basso, niente da scorrere", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo);
  const tela = page.locator("#dm-occhio");
  /* La barra della plancia e il tasto che galleggia non si disegnano. */
  await expect(page.locator("nav.tabs.bottom-nav-bar")).toBeHidden();
  await expect(page.locator("#dm-assist-tasto")).toBeHidden();
  const schermo = page.viewportSize();
  const misure = await tela.evaluate((nodo) => {
    const r = (sel) => nodo.querySelector(sel)?.getBoundingClientRect();
    return {
      scorre: nodo.scrollHeight - nodo.clientHeight,
      meteo: r(".oc-meteo"),
      riquadri: r(".oc-riquadri"),
      fondi: [...nodo.querySelectorAll(".oc-riquadro")].map(
        (x) => x.getBoundingClientRect().bottom,
      ),
      /* quanto spazio resta in fondo alla pagina: non quello di una barra */
      fondo: parseFloat(getComputedStyle(nodo.querySelector(".oc-pagina")).paddingBottom),
    };
  });
  expect(misure.scorre).toBeLessThanOrEqual(1);
  expect(Math.max(...misure.fondi)).toBeLessThanOrEqual(schermo.height);
  /* (sul telefono in fondo resta sempre da scorrere, per i tasti di sistema:
   * e' la prova qui sotto) */
  if (testInfo.project.name !== "mobile") expect(misure.fondo).toBeLessThanOrEqual(24);
  const oraGrande = tela.locator(".oc-meteo-ora b");
  if (testInfo.project.name === "mobile") {
    /* sul telefono l'ora la dice già la testata */
    await expect(oraGrande).toBeHidden();
    await expect(tela.locator(".oc-ora")).toBeVisible();
    await scatta(page, testInfo, "tutto-schermo");
    return;
  }
  /* Schermo sdraiato: il cruscotto. Il meteo a sinistra, alto quanto lo
   * schermo; i riquadri a destra, fino in fondo. */
  expect(misure.meteo.right).toBeLessThan(misure.riquadri.left);
  expect(misure.meteo.bottom).toBeGreaterThan(schermo.height - 40);
  expect(misure.riquadri.bottom).toBeGreaterThan(schermo.height - 40);
  expect(Math.abs(misure.meteo.top - misure.riquadri.top)).toBeLessThan(2);
  /* L'ora grande sta nel meteo, e la pastiglia della testata non la ripete. */
  await expect(oraGrande).toHaveText("12:30");
  await expect(tela.locator(".oc-meteo-ora i")).toContainText("25");
  await expect(tela.locator(".oc-ora")).toBeHidden();
  /* nel cruscotto l'energia dice i suoi numeri */
  await expect(tela.locator('.oc-riquadro[data-tipo="energia"] .oc-riquadro-vivi')).toBeVisible();
  await scatta(page, testInfo, "tutto-schermo");
  /* I minuti li tiene il battito della pagina, senza ridisegnarla. */
  await page.clock.runFor(61_000);
  await expect(oraGrande).toHaveText("12:31");
});

/* «Su zfold 8 aperto tutto schermo i dati superiori del telefono vanno sulla
 * plancia.» «Da smartphone non scrolla e come puoi vedere cancello è sotto.»
 * La pagina è fissa a tutto schermo: l'orologio in cima e i tasti in fondo se
 * li scansa lei, coi numeri che la plancia misura o che l'app le scrive. */
test("l'orologio del telefono e i tasti di Android non coprono niente", async ({
  page,
}, testInfo) => {
  await boot(page, testInfo, { config: SEI });
  await accendiLaCasa(page);
  const tela = page.locator("#dm-occhio");
  const schermo = page.viewportSize();
  const telefono = testInfo.project.name === "mobile";
  const inFondo = () =>
    tela.evaluate((nodo) => {
      nodo.scrollTop = nodo.scrollHeight;
      return Math.max(
        ...[...nodo.querySelectorAll(".oc-riquadro")].map((x) => x.getBoundingClientRect().bottom),
      );
    });
  /* Senza nessuna fascia detta: sul telefono in fondo resta lo stesso da
   * scorrere quanto i tre tasti, l'ultimo riquadro sale sopra. */
  if (telefono) expect(await inFondo()).toBeLessThanOrEqual(schermo.height - 48);
  await tela.evaluate((nodo) => (nodo.scrollTop = 0));
  const primaDellaFascia = (await tela.locator(".oc-testa").boundingBox()).y;

  /* L'app dice la fascia dell'orologio; la plancia misura i tasti. */
  await page.evaluate(() => {
    document.documentElement.style.setProperty("--gdahome-alto", "36px");
    document.getElementById("dm-occhio").style.setProperty("--dm-fondo-di-sistema", "48px");
  });
  /* (La pagina puo' star ridisegnando la testata proprio adesso: si aspetta
   * che ci sia, e che sia scesa.) */
  const doveLaTesta = async () => (await tela.locator(".oc-testa").boundingBox())?.y ?? -1;
  await expect.poll(async () => Math.round((await doveLaTesta()) - primaDellaFascia)).toBe(36);
  expect(await doveLaTesta()).toBeGreaterThanOrEqual(36);
  /* in fondo: l'ultimo riquadro finisce sopra i tasti, sempre */
  expect(await inFondo()).toBeLessThanOrEqual(schermo.height - 48);
  /* e chi scorre non passa dietro l'orologio: la fascia resta coperta */
  const fascia = await tela.evaluate((nodo) => {
    const stile = getComputedStyle(nodo, "::before");
    return { alta: parseFloat(stile.height), ferma: stile.position };
  });
  expect(fascia).toEqual({ alta: 36, ferma: "sticky" });
  await scatta(page, testInfo, "fasce-in-fondo");
  await tela.evaluate((nodo) => (nodo.scrollTop = 0));
  await scatta(page, testInfo, "fasce-in-cima");

  /* Le finestre: sotto l'orologio, e sopra i tasti. (Ferme: non si misura
   * un foglio mentre sale.) */
  await page.addStyleTag({ content: "#dm-occhio .oc-finestra{animation:none!important}" });
  await tela.locator('.oc-riquadro[data-tipo="energia"]').click();
  const finestra = tela.locator(".oc-finestra");
  await expect(finestra).toBeVisible();
  const m = await finestra.boundingBox();
  expect(m.y).toBeGreaterThanOrEqual(36);
  /* sul telefono come sul tablet: la finestra sta al centro e finisce
   * sopra i tasti di Android */
  expect(m.y + m.height).toBeLessThanOrEqual(schermo.height - 48);
  await scatta(page, testInfo, "fasce-finestra");
});

test("tablet in piedi e sdraiato: i riquadri riempiono lo schermo, accesi si tingono", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "basta una misura");
  await page.setViewportSize({ width: 1280, height: 800 });
  await boot(page, testInfo, { config: SEI });
  await accendiLaCasa(page);
  const tela = page.locator("#dm-occhio");
  const acceso = tela.locator('.oc-riquadro[data-oc-id="r3"]');
  const spento = tela.locator('.oc-riquadro[data-oc-id="r4"]');
  await expect(acceso).toHaveAttribute("data-acceso", "true");
  await expect(spento).toHaveAttribute("data-acceso", "false");
  /* Acceso: il fondo si tinge e compare il punto luminoso. */
  const aspetto = (riquadro) =>
    riquadro.evaluate((el) => ({
      fondo: getComputedStyle(el).backgroundImage,
      punto: getComputedStyle(el, "::after").opacity,
    }));
  await expect.poll(async () => (await aspetto(acceso)).punto).toBe("1");
  expect((await aspetto(spento)).punto).toBe("0");
  expect((await aspetto(acceso)).fondo).not.toBe((await aspetto(spento)).fondo);
  /* Sdraiato: tre colonne per due righe accanto al meteo, fino in fondo. */
  const griglia = async () =>
    tela.locator(".oc-riquadro").evaluateAll((tasti) => {
      const r = tasti.map((x) => x.getBoundingClientRect());
      return {
        colonne: new Set(r.map((x) => Math.round(x.left))).size,
        righe: new Set(r.map((x) => Math.round(x.top))).size,
        fondo: Math.round(Math.max(...r.map((x) => x.bottom))),
        alto: Math.round(Math.min(...r.map((x) => x.height))),
      };
    });
  let g = await griglia();
  expect(g.colonne).toBe(3);
  expect(g.righe).toBe(2);
  expect(g.fondo).toBeGreaterThan(800 - 40);
  expect(g.fondo).toBeLessThanOrEqual(800);
  /* I numeri dell'energia stanno dentro il loro riquadro, anche in tre colonne. */
  const numeriFuori = () =>
    tela.locator('.oc-riquadro[data-tipo="energia"]').evaluate((el) => {
      const dentro = el.getBoundingClientRect();
      const tagliati = [...el.querySelectorAll(".oc-riquadro-vivi b")].some(
        (x) => x.scrollWidth > x.clientWidth + 1,
      );
      const pezzi = [...el.querySelectorAll(".oc-riquadro-vivi > span")].map((x) =>
        x.getBoundingClientRect(),
      );
      const accavallati = pezzi.some((a, i) =>
        pezzi.some(
          (b, j) =>
            j > i &&
            a.left < b.right - 1 &&
            b.left < a.right - 1 &&
            a.top < b.bottom - 1 &&
            b.top < a.bottom - 1,
        ),
      );
      return (
        tagliati ||
        accavallati ||
        pezzi.some((x) => x.right > dentro.right - 8 || x.bottom > dentro.bottom - 8)
      );
    });
  expect(await numeriFuori()).toBe(false);
  await scatta(page, testInfo, "tablet-sdraiato");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.evaluate(() => {
    document.documentElement.setAttribute("data-theme", "dark");
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed"));
  });
  await expect(tela).toHaveAttribute("data-tema", "dark");
  await scatta(page, testInfo, "tablet-sdraiato-scuro");
  /* In piedi: il meteo sopra, largo; sotto i riquadri si spartiscono
   * l'altezza che avanza, senza passare il tetto e senza far scorrere. */
  await page.setViewportSize({ width: 800, height: 1280 });
  await expect.poll(async () => (await griglia()).colonne).toBe(3);
  g = await griglia();
  expect(g.righe).toBe(2);
  expect(g.alto).toBeGreaterThan(250);
  expect(g.alto).toBeLessThanOrEqual(480);
  expect(g.fondo).toBeGreaterThan(1280 - 40);
  expect(g.fondo).toBeLessThanOrEqual(1280);
  /* Stretto com'e', i numeri dell'energia stanno interi: nessuno coi puntini. */
  expect(await numeriFuori()).toBe(false);
  const sopra = await tela.evaluate((nodo) => {
    const m = nodo.querySelector(".oc-meteo").getBoundingClientRect();
    const q = nodo.querySelector(".oc-riquadri").getBoundingClientRect();
    return m.bottom <= q.top && nodo.scrollHeight - nodo.clientHeight <= 1;
  });
  expect(sopra).toBe(true);
  await expect(tela.locator(".oc-meteo-ora b")).toBeVisible();
  await scatta(page, testInfo, "tablet-in-piedi-scuro");
  await page.evaluate(() => {
    document.documentElement.setAttribute("data-theme", "light");
    window.dispatchEvent(new CustomEvent("dashboardmodern:state-changed"));
  });
  await expect(tela).toHaveAttribute("data-tema", "light");
  await scatta(page, testInfo, "tablet-in-piedi");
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
  await accendiLaCasa(page);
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
