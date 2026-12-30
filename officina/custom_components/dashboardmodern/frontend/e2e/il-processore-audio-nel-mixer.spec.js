/* «Cerca di fare integrazione direttamente per questi prodotti.»
 *
 * Nel Config del pannello a muro, in cima alla pagina Mixer, c'e' il blocco
 * «Processore audio»: un tasto mette in Home Assistant l'integrazione dei
 * processori che l'add-on porta con se', un altro riavvia, poi il processore
 * si collega col foglio di sempre e «Porta i canali nel mixer» aggiunge
 * ingressi e uscite col loro muto e il loro strumento. Qui il ponte e' finto
 * e risponde come quello vero (`ponte/audio/*`).
 *
 * Con `DM_FOTO=<cartella>` fotografa i passi.
 */
import { expect, test } from "@playwright/test";
import { STATI_DELLA_REGIA, apriLaCasaAMuro } from "./helpers/casa-a-muro.js";

/* Le foto si guardano: nitide, in italiano. */
if (process.env.DM_FOTO)
  test.use({ deviceScaleFactor: 2, locale: "it-IT", timezoneId: "Europe/Rome" });

const BLOCCO = "#ed-body [data-mu-ed-audio]";
const tasto = (page, cosa) => page.locator(`${BLOCCO} [data-mu-ed-audio-fa="${cosa}"]`);

/* Quello che il ponte dice di un processore piccolo: quattro ingressi (posto
 * 3) e quattro uscite (posto 1), piu' un preset scritto nelle opzioni. */
const ENTITA = [
  ...[1, 2, 3, 4].flatMap((n) => [
    {
      voce: "e1",
      entity_id: `number.processore_uscita_${n}`,
      chiave: `volume_1_${n}`,
      nome: `Uscita ${n}`,
    },
    {
      voce: "e1",
      entity_id: `switch.processore_uscita_${n}_muto`,
      chiave: `muto_1_${n}`,
      nome: `Uscita ${n} muto`,
    },
    {
      voce: "e1",
      entity_id: `sensor.processore_uscita_${n}_segnale`,
      chiave: `segnale_1_${n}`,
      nome: `Uscita ${n} segnale`,
    },
    {
      voce: "e1",
      entity_id: `number.processore_ingresso_${n}`,
      chiave: `volume_3_${n}`,
      nome: `Ingresso ${n}`,
    },
    {
      voce: "e1",
      entity_id: `switch.processore_ingresso_${n}_muto`,
      chiave: `muto_3_${n}`,
      nome: `Ingresso ${n} muto`,
    },
    {
      voce: "e1",
      entity_id: `sensor.processore_ingresso_${n}_segnale`,
      chiave: `segnale_3_${n}`,
      nome: `Ingresso ${n} segnale`,
    },
  ]),
  { voce: "e1", entity_id: "button.processore_riunione", chiave: "scena_1", nome: "Riunione" },
  {
    voce: "e1",
    entity_id: "sensor.processore_preset_attivo",
    chiave: "scena_attiva",
    nome: "Preset attivo",
  },
];

/* Gli stati come li scrive l'integrazione: i cursori in dB da -60 a +12, il
 * segnale degli ingressi in dBFS e quello delle uscite in dBu, ognuno con la
 * sua scala negli attributi. */
const dB = [-6, -12, -60, 0];
const SEGNALE = [-18, -30, -60, -3];
const STATI = {
  ...STATI_DELLA_REGIA,
  ...Object.fromEntries(
    [1, 2, 3, 4].flatMap((n) => [
      [
        `number.processore_ingresso_${n}`,
        {
          state: String(dB[n - 1]),
          attributes: {
            friendly_name: `Processore Ingresso ${n}`,
            min: -60,
            max: 12,
            step: 0.5,
            unit_of_measurement: "dB",
          },
        },
      ],
      [
        `switch.processore_ingresso_${n}_muto`,
        {
          state: n === 3 ? "on" : "off",
          attributes: { friendly_name: `Processore Ingresso ${n} muto` },
        },
      ],
      [
        `sensor.processore_ingresso_${n}_segnale`,
        {
          state: String(SEGNALE[n - 1]),
          attributes: {
            friendly_name: `Processore Ingresso ${n} segnale`,
            min: -60,
            max: 0,
            unit_of_measurement: "dBFS",
          },
        },
      ],
      [
        `number.processore_uscita_${n}`,
        {
          state: String(n === 4 ? -20 : 0),
          attributes: {
            friendly_name: `Processore Uscita ${n}`,
            min: -60,
            max: 12,
            step: 0.5,
            unit_of_measurement: "dB",
          },
        },
      ],
      [
        `switch.processore_uscita_${n}_muto`,
        { state: "off", attributes: { friendly_name: `Processore Uscita ${n} muto` } },
      ],
      [
        `sensor.processore_uscita_${n}_segnale`,
        {
          state: String(n === 4 ? -35 : 4 * n - 8),
          attributes: {
            friendly_name: `Processore Uscita ${n} segnale`,
            min: -35,
            max: 25,
            unit_of_measurement: "dBu",
          },
        },
      ],
    ]),
  ),
  "button.processore_riunione": {
    state: "unknown",
    attributes: { friendly_name: "Processore Riunione" },
  },
};

const canale = (genere, n) => ({
  entita: `number.processore_${genere}_${n}`,
  nome: `${genere === "ingresso" ? "Ingresso" : "Uscita"} ${n}`,
  muto: `switch.processore_${genere}_${n}_muto`,
  letto: `sensor.processore_${genere}_${n}_segnale`,
});
/* Il mixer come lo lascia «Porta i canali nel mixer» su una pagina vuota. */
const MIXER_PORTATO = {
  preset: [{ entita: "button.processore_riunione", nome: "Riunione" }],
  gruppi: [
    { nome: "Ingressi", canali: [1, 2, 3, 4].map((n) => canale("ingresso", n)) },
    { nome: "Uscite", canali: [1, 2, 3, 4].map((n) => canale("uscita", n)) },
  ],
};
const muroCon = (mixer) => ({
  attiva: true,
  tema: "scuro",
  pagine: [{ id: "audio", nome: "Mixer", modello: "mixer", mixer }],
});

async function apri(page, testInfo, partenza = {}, { mixer = { gruppi: [] }, config = true } = {}) {
  test.setTimeout(150_000);
  await page.setViewportSize(
    testInfo.project.name === "mobile" ? { width: 412, height: 915 } : { width: 1280, height: 800 },
  );
  if (process.env.DM_FOTO) await page.clock.setFixedTime(new Date("2026-10-16T10:30:00"));
  await page.addInitScript(
    ({ partenza, entita }) => {
      const casa = {
        comandi: [],
        installata: false,
        caricata: false,
        voci: [],
        entita: [],
        rifiuto: "",
        ...partenza,
      };
      if (casa.conIlProcessore) {
        casa.installata = true;
        casa.caricata = true;
        casa.voci = [{ id: "e1", titolo: "Processore", stato: "loaded", disattivata: false }];
        casa.entita = entita;
      }
      globalThis.__CASA__ = casa;
      const stato = () => ({
        portata: true,
        versione: "0.1.0",
        installata: casa.installata,
        nostra: casa.installata,
        versioneInstallata: casa.installata ? "0.1.0" : "",
        caricata: casa.caricata,
        versioneCaricata: casa.caricata ? "0.1.0" : "",
        serveRiavvio: casa.installata && !casa.caricata,
        voci: casa.voci,
        entita: casa.entita,
      });
      const audio = (m) => {
        if (casa.rifiuto) throw { code: casa.rifiuto, message: "no" };
        const tipo = m.type.split("/")[2];
        if (tipo === "stato") return stato();
        if (tipo === "installa") {
          casa.installata = true;
          return stato();
        }
        if (tipo === "riavvia") {
          casa.caricata = true;
          return { fatto: true };
        }
        if (tipo === "avvia")
          return {
            flow_id: "f_audio0001",
            handler: "gdahome_audio",
            tipo: "form",
            step_id: "user",
            errori: {},
            segnaposti: {},
            ultimo: false,
            genere: "integrazione",
            parole: {
              "step.user.title": "Collega il processore audio",
              "step.user.data.host": "Indirizzo del processore",
              "step.user.data.port": "Porta dei comandi",
            },
            schema: [
              { name: "host", required: true, type: "string" },
              { name: "port", required: true, type: "integer", default: 10055 },
            ],
          };
        if (tipo === "annulla") return { fatto: true };
        return null;
      };
      class MockBridgeSocket extends EventTarget {
        static OPEN = 1;
        readyState = 1;
        onopen = null;
        onmessage = null;
        onclose = null;
        constructor() {
          super();
          queueMicrotask(() => {
            this.onopen?.({});
            this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) });
          });
        }
        send(raw) {
          const message = JSON.parse(raw);
          if (message.type === "auth") return;
          let result = null;
          let error = null;
          try {
            if (message.type === "get_states") result = [];
            else if (message.type === "frontend/get_user_data") result = { value: null };
            else if (String(message.type).startsWith("ponte/audio/")) {
              casa.comandi.push(message);
              result = audio(message);
            }
          } catch (errore) {
            error = errore;
          }
          queueMicrotask(() =>
            this.onmessage?.({
              data: JSON.stringify(
                error
                  ? { id: message.id, type: "result", success: false, error }
                  : { id: message.id, type: "result", success: true, result },
              ),
            }),
          );
        }
        close() {}
      }
      window.WebSocket = MockBridgeSocket;
    },
    { partenza, entita: ENTITA },
  );
  await apriLaCasaAMuro(page, testInfo, { muro: muroCon(mixer), stati: STATI });
  await page.evaluate(() => document.getElementById("cd-boot-overlay")?.remove());
  if (!config) return;
  page.on("dialog", (finestra) => finestra.accept());
  await page.evaluate(() => window.apriConfigEntita());
  await page.locator('.ed-tab[data-tab="muro"]').dispatchEvent("click");
  await expect(
    page.locator('#ed-body [data-mu-ed-aggiungi-voce="pagine.0.mixer.gruppi"]'),
  ).toHaveCount(1, { timeout: 20_000 });
}

async function premi(bottone) {
  await expect(bottone).toBeEnabled();
  await bottone.evaluate((b) => b.click());
}

/* La conferma: la finestra della plancia, quando c'e'. */
async function conferma(page) {
  const ok = page.locator("#confirm-modal #confirm-ok-btn");
  if (await ok.isVisible().catch(() => false)) await ok.click();
}

const comandi = (page, tipo) =>
  page.evaluate(
    (tipo) => globalThis.__CASA__.comandi.filter((c) => c.type === `ponte/audio/${tipo}`),
    tipo,
  );

async function foto(page, testInfo, nome, dove = BLOCCO) {
  if (!process.env.DM_FOTO) return;
  if (dove)
    await page
      .locator(dove)
      .first()
      .evaluate((nodo) => nodo.scrollIntoView({ block: "start" }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${process.env.DM_FOTO}/${nome}-${testInfo.project.name}.png` });
}

test("in cima al Mixer c'e' il tasto per aggiungere il processore audio; poi il riavvio", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo);
  const blocco = page.locator(BLOCCO);
  await expect(tasto(page, "aggiungi")).toBeVisible();
  await expect(blocco).toContainText("EX-440C");
  await expect(blocco).toContainText("Nessuno l'ha ancora provata su un processore vero");
  await expect(tasto(page, "collega")).toHaveCount(0);
  await foto(page, testInfo, "audio-1-da-aggiungere");

  await premi(tasto(page, "aggiungi"));
  await conferma(page);
  await expect(tasto(page, "riavvia")).toBeVisible();
  await expect(blocco).toContainText("solo dopo un riavvio");
  expect(await comandi(page, "installa")).toHaveLength(1);
  await foto(page, testInfo, "audio-2-serve-il-riavvio");

  await premi(tasto(page, "riavvia"));
  await conferma(page);
  await expect(blocco).toContainText("si sta riavviando");
  await expect.poll(async () => (await comandi(page, "riavvia")).length).toBe(1);
  /* Home Assistant torna a parlare: il blocco si rilegge da solo (non piu'
   * di una volta ogni dieci secondi) e adesso si collega. */
  const parla = () =>
    page.evaluate(() =>
      window.dispatchEvent(
        new CustomEvent("dashboardmodern:state-changed", {
          detail: { entity_ids: ["number.mic_1"] },
        }),
      ),
    );
  await parla();
  await page.waitForTimeout(300);
  await expect(tasto(page, "riavvia")).toBeVisible();
  await page.evaluate(() => {
    window.__DASHBOARDMODERN_PLANCIA_A_MURO_EDITOR__.audio.quando -= 11_000;
  });
  await parla();
  await expect(tasto(page, "collega")).toBeVisible();
  await expect(page.locator(BLOCCO)).not.toContainText("si sta riavviando");
  await expect(tasto(page, "collega")).toContainText("Collega un processore");
  await expect(tasto(page, "porta")).toHaveCount(0);

  await premi(tasto(page, "collega"));
  const foglio = page.locator("#pg-foglio");
  await expect(foglio).toBeVisible();
  await expect(foglio).toContainText("Indirizzo del processore");
  const avvii = await comandi(page, "avvia");
  expect(avvii).toHaveLength(1);
  expect(avvii[0].handler).toBe("gdahome_audio");
  await foto(page, testInfo, "audio-3-il-foglio", "");
});

test("col processore collegato, «Porta i canali nel mixer» li aggiunge col muto e lo strumento", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, { conIlProcessore: true });
  const blocco = page.locator(BLOCCO);
  await expect(blocco.locator(".mu-ed-audio-voci li")).toHaveText(/Processore\s*collegato/);
  await expect(tasto(page, "collega")).toContainText("Collega un altro processore");
  await foto(page, testInfo, "audio-4-collegato");

  await premi(tasto(page, "porta"));
  await expect(blocco).toContainText("Canali aggiunti: 8");
  const campo = (via) => page.locator(`#ed-body [data-mu-ed-campo="pagine.0.mixer.${via}"]`);
  await expect(campo("gruppi.0.nome")).toHaveValue("Ingressi");
  await expect(campo("gruppi.1.nome")).toHaveValue("Uscite");
  await expect(campo("gruppi.0.canali.0.nome")).toHaveValue("Ingresso 1");
  await foto(page, testInfo, "audio-5-portati");

  /* Una seconda volta non raddoppia niente. */
  await premi(tasto(page, "porta"));
  await expect(blocco).toContainText("sono già nel mixer");

  await page.locator("#ed-body [data-mu-ed-salva]").dispatchEvent("click");
  const salvato = await page.evaluate(
    () => JSON.parse(localStorage.getItem("cd_muro")).pagine[0].mixer,
  );
  expect(salvato.gruppi.map((g) => g.nome)).toEqual(["Ingressi", "Uscite"]);
  for (const [k, g] of MIXER_PORTATO.gruppi.entries())
    expect(
      salvato.gruppi[k].canali.map(({ entita, nome, muto, letto }) => ({
        entita,
        nome,
        muto,
        letto,
      })),
    ).toEqual(g.canali);
  expect(salvato.preset.map(({ entita, nome }) => ({ entita, nome }))).toEqual(
    MIXER_PORTATO.preset,
  );
});

test("sul tablet i canali del processore sono cursori in dB col muto e i led del segnale", async ({
  page,
}, testInfo) => {
  await apri(page, testInfo, { conIlProcessore: true }, { mixer: MIXER_PORTATO, config: false });
  const muro = page.locator("#dm-muro");
  const canali = muro.locator("[data-mu-canale]");
  await expect(canali).toHaveCount(8);
  const uno = muro.locator('[data-mu-canale="number.processore_ingresso_1"]');
  await expect(uno).toContainText("Ingresso 1");
  await expect(uno.locator('[role="slider"]')).toHaveAttribute("aria-valuetext", /-6\s*dB/);
  /* -18 dBFS su una scala da -60 a 0: undici led su sedici. */
  const led = (id) =>
    muro
      .locator(`[data-mu-canale="${id}"] .mu-fad-letto`)
      .evaluate((n) => Math.round(Number(n.style.getPropertyValue("--l")) * 16));
  expect(await led("number.processore_ingresso_1")).toBe(11);
  /* Un'uscita misura in dBu, da -35 a +25: -4 dBu sono a meta' scala. */
  expect(await led("number.processore_uscita_1")).toBe(8);
  await expect(muro.locator('[data-mu-canale="number.processore_ingresso_3"]')).toHaveClass(
    /mu-muto/,
  );
  await expect(muro.locator('[data-mu-fa="mix-preset"]')).toHaveText(/Riunione/);
  await foto(page, testInfo, "audio-6-sul-tablet", "");
});

for (const [rifiuto, perche] of [
  ["unknown_command", "un add-on che queste porte non le ha"],
  ["unauthorized", "chi non amministra la casa"],
])
  test(`${perche}: il blocco non si vede`, async ({ page }, testInfo) => {
    await apri(page, testInfo, { rifiuto });
    await expect.poll(async () => (await comandi(page, "stato")).length).toBeGreaterThan(0);
    await expect(page.locator(BLOCCO)).toHaveCount(1);
    await expect(page.locator(BLOCCO)).toBeEmpty();
    await expect(page.locator(BLOCCO)).toBeHidden();
  });
