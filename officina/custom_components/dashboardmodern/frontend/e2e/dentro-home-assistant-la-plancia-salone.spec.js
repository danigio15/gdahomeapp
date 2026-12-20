/* La seconda plancia dentro Home Assistant, a muro, su una casa lenta.
 *
 * «Ha difficolta' ad aprire la pagina della plancia su HA. Quando l'ha aperta
 * le entita' sono "non trovate" per poi dopo arrivare. Le "luci centrali" non
 * le spegne.» Da un tester con una casa Premium, due plance — la principale e
 * «salone», un pannello a muro che prende le luci dalla principale — e un
 * tablet sempre acceso.
 *
 * Qui gira la catena vera, come in `dentro-home-assistant-nessun-login-
 * fallito.spec.js`: il ponte vero con la casa Premium (il gettone sul disco, il
 * quadro che non risponde), la pagina d'apertura, l'ingress, e una Home
 * Assistant finta che a ogni connessione nuova risponde con tre secondi di
 * ritardo. Si apre «salone» e si guarda:
 *
 *  - la presa della plancia non si chiude prima di essere entrata: le sezioni
 *    che mandano qualcosa appena la presa e' aperta (la chat, l'orecchio della
 *    configurazione, un tocco) prima la facevano chiudere al ponte, e la
 *    plancia ripartiva da capo dopo cinque secondi con le luci «Non trovata»;
 *  - il pannello chiede licenza e plancia di origine una volta sola, non tredici;
 *  - il pannello e' pronto con le luci, e un tocco spegne la luce davvero. */
import { expect, test } from "@playwright/test";
import { unGettone, PUBBLICA_DI_PROVA } from "../../../../../ponte/test/gettoni-di-prova.js";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request as chiediHttp } from "node:http";
import { connect, createServer as createNetServer } from "node:net";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  alzaLaCasaFinta,
  AMMINISTRATORE_DEL_COLLAUDO,
  SCATTO_DEMO,
  SEGNO_DEL_SUPERVISOR,
} from "../../../../../collaudo/casa-finta.js";

const RADICE = fileURLToPath(new URL("../../../../../", import.meta.url));
const PONTE = join(RADICE, "ponte");
/* Il gettone di chi guarda: il frontend di Home Assistant ce l'ha, la plancia
 * non lo vede mai. */
const GETTONE_DEL_PANNELLO = "gettone-buono-del-pannello";
const INGRESSO = "/api/hassio_ingress/GettoneDellIngresso_e2e";
const SESSIONE = "sessione-dell-ingresso";
const attendi = (ms) => new Promise((ok) => setTimeout(ok, ms));

/* Le porte di Home Assistant che non chiedono niente a nessuno, o che hanno il
 * loro gettone nell'indirizzo e a chi non ce l'ha rispondono 403 (le entita'
 * della casa demo ci sono tutte). Tutto il resto dell'API, senza credenziali,
 * e' un 401 — e un 401 e' la notifica. */
const SENZA_CREDENZIALI = [
  /^\/api\/hassio_ingress\//,
  /^\/api\/hassio\/addons\/[^/]+\/(?:icon|logo)$/,
  /^\/api\/image\/serve\//,
  /^\/api\/tts_proxy\//,
  /^\/api\/hls\//,
  /^\/api\/(?:camera_proxy|camera_proxy_stream|image_proxy|media_player_proxy)\//,
  /^\/api\/brands\//,
];
/* Le porte che vogliono le credenziali, quelle che la plancia potrebbe
 * chiedere. Un indirizzo `/api/` che Home Assistant non conosce e' un 404, e
 * la casa demo ne ha (le sue foto finte): quelli non suonano. */
const CON_CREDENZIALI = [
  /^\/api\/?$/,
  /^\/api\/(?:states|history|calendars|services|logbook|config|events|template|error_log)(?:\/|$)/,
  /^\/api\/image\/upload$/,
  /^\/media\//,
  /^\/auth\/(?:token|login_flow)/,
];

function suonerebbe(richiesta, url) {
  const via = url.pathname;
  const intestazione = richiesta.headers.authorization;
  if (intestazione === `Bearer ${GETTONE_DEL_PANNELLO}`) return "";
  if (url.searchParams.has("authSig")) return "";
  /* Un `Bearer` che non vale suona dappertutto, anche sulle porte delle
   * telecamere: e' un tentativo di entrare, per Home Assistant. */
  if (intestazione !== undefined) return `Authorization «${intestazione}»`;
  if (SENZA_CREDENZIALI.some((una) => una.test(via))) return "";
  if (CON_CREDENZIALI.some((una) => una.test(via))) return "senza credenziali";
  return "";
}

/* La pagina di Home Assistant: l'elemento `home-assistant` col suo `hass`, e
 * la tessera «pagina web» della Plancia che apre la pagina d'apertura. */
function laPaginaDiHomeAssistant(apertura = "/local/gdahome/apri.html?addon=gdahome") {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Home Assistant</title></head>
<body style="margin:0"><home-assistant></home-assistant><script>
  const ha = document.querySelector("home-assistant");
  const risposte = {
    "/addons/gdahome/info": { state: "started", ingress_url: ${JSON.stringify(`${INGRESSO}/`)} },
    "/ingress/session": { session: ${JSON.stringify(SESSIONE)} },
    "/ingress/validate_session": {},
  };
  ha.hass = {
    user: { id: ${JSON.stringify(AMMINISTRATORE_DEL_COLLAUDO)}, is_admin: true, name: "Chi guarda" },
    locale: { language: "it" },
    language: "it",
    auth: { data: { access_token: ${JSON.stringify(GETTONE_DEL_PANNELLO)} } },
    callWS(m) {
      /* Una Home Assistant di prima della 2026.12: i comandi nuovi
       * dell'ingresso non li conosce, e lo dice. */
      if (String(m.type).startsWith("supervisor/ingress/"))
        return Promise.reject({ code: "unknown_command", message: "Unknown command." });
      if (m.type !== "supervisor/api") return Promise.resolve(null);
      const via = String(m.endpoint).replace(/^\\/addons\\/[^/]+\\/info$/, "/addons/gdahome/info");
      return Promise.resolve(risposte[via] || {});
    },
    callApi() { return Promise.reject(new Error("niente REST")); },
  };
  ha.hass.connection = { sendMessagePromise: (m) => ha.hass.callWS(m) };
  const cornice = document.createElement("iframe");
  cornice.style.cssText = "width:100vw;height:100vh;border:0";
  cornice.src = ${JSON.stringify(apertura)};
  ha.appendChild(cornice);
</script></body></html>`;
}

const TIPI = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".json": "application/json",
};

async function unaPortaLibera() {
  return new Promise((ok) => {
    const server = createServer();
    server.listen(0, "127.0.0.1", () => {
      const porta = server.address().port;
      server.close(() => ok(porta));
    });
  });
}

/* Quello che l'ingress aggiunge davanti all'add-on. */
function intestazioniDellIngress(richiesta) {
  return {
    ...richiesta.headers,
    "x-remote-user-id": AMMINISTRATORE_DEL_COLLAUDO,
    "x-ingress-path": INGRESSO,
  };
}

async function alzaLaCatena({
  licenza = "spente",
  ritardo = 0,
  muro = null,
  go2rtc = "",
  /* Valori da mettere sopra la configurazione della plancia principale. */
  valori = null,
} = {}) {
  const spegni = [];
  const casa = alzaLaCasaFinta();
  const portaVeraDellaCasa = await casa.ascolta();
  spegni.push(() => casa.spegni());
  /* Una casa lenta: ogni connessione nuova verso Home Assistant — i fili
   * che il ponte apre per ogni presa della pagina, e le sue domande — aspetta
   * `ritardo` ms. E' quello che si vede da dentro l'add-on quando Home
   * Assistant o il Supervisor sono carichi. */
  const tutte = new Set();
  /* I fili aperti verso Home Assistant: le connessioni che chiedono di
   * diventare un WebSocket. Le domande HTTP del ponte non contano. */
  const fili = [];
  const lenta = createNetServer((dentro) => {
    tutte.add(dentro);
    dentro.pause();
    dentro.once("data", (pezzo) => {
      if (/^upgrade:\s*websocket/im.test(pezzo.toString("latin1"))) fili.push(Date.now());
    });
    setTimeout(
      () => {
        const fuori = connect(portaVeraDellaCasa, "127.0.0.1", () => {
          dentro.pipe(fuori).pipe(dentro);
          dentro.resume();
        });
        fuori.on("error", () => dentro.destroy());
        dentro.on("error", () => fuori.destroy());
      },
      typeof ritardo === "function" ? ritardo() : ritardo,
    );
  });
  await new Promise((ok) => lenta.listen(0, "127.0.0.1", ok));
  spegni.unshift(() => {
    for (const una of tutte) una.destroy();
    lenta.close();
  });
  const portaDellaCasa = lenta.address().port;

  const archivio = mkdtempSync(join(tmpdir(), "la-plancia-salone-"));
  spegni.push(() => rmSync(archivio, { recursive: true, force: true }));
  const www = join(archivio, "www");
  mkdirSync(www, { recursive: true });
  const portaDelPonte = await unaPortaLibera();
  const portaDellaConsole = await unaPortaLibera();
  writeFileSync(
    join(archivio, "options.json"),
    JSON.stringify({ porta_app: portaDelPonte, dispositivi_massimi: 5, registro: "info" }),
  );
  writeFileSync(
    join(archivio, "plancia.json"),
    JSON.stringify({
      profiles: {
        primary: {
          ...SCATTO_DEMO,
          ...(valori ? { values: { ...SCATTO_DEMO.values, ...valori } } : {}),
          history: [],
        },
        salone: {
          ...SCATTO_DEMO,
          values: { ...SCATTO_DEMO.values, ...(muro ? { cd_muro: JSON.stringify(muro) } : {}) },
          history: [],
        },
      },
    }),
  );
  writeFileSync(
    join(archivio, "plance.json"),
    JSON.stringify({
      plance: [
        { profilo: "primary", titolo: "GdAHome" },
        { profilo: "salone", titolo: "SALONE", creata_il: 1 },
      ],
    }),
  );
  const CASA_ID = "casa_0123456789abcdef0123456789abcdef";
  writeFileSync(
    join(archivio, "casa.json"),
    JSON.stringify({ casa: CASA_ID, segreto: "s".repeat(40), natoIl: 1 }),
  );
  if (licenza === "premium") {
    const g = unGettone({ sog: CASA_ID });
    writeFileSync(
      join(archivio, "licenze.json"),
      JSON.stringify({
        gettoni: { gdahome: g },
        licenze: [],
        ricevutiIl: Date.now(),
        vista: Date.now(),
      }),
    );
  }
  const ponte = spawn(process.execPath, [join(PONTE, "src", "index.js")], {
    env: {
      ...process.env,
      PONTE_ARCHIVIO: archivio,
      PONTE_CONSOLE: join(PONTE, "console"),
      PONTE_PORTA_CONSOLE: String(portaDellaConsole),
      PONTE_PROXY_INGRESS: "127.0.0.1",
      SUPERVISOR_TOKEN: SEGNO_DEL_SUPERVISOR,
      PONTE_CASA: `http://127.0.0.1:${portaDellaCasa}`,
      PONTE_SUPERVISOR: `http://127.0.0.1:${portaDellaCasa}`,
      PONTE_MARCHI: `http://127.0.0.1:${portaDellaCasa}/`,
      PONTE_CENTRALINO: "http://127.0.0.1:9",
      PONTE_CHAT: "http://127.0.0.1:9",
      PONTE_QUADRO_DOVE: "http://127.0.0.1:9",
      PONTE_WWW_CASA: www,
      /* Il go2rtc di casa, quando la prova ne ha uno (`go2rtc.js`). */
      ...(go2rtc ? { PONTE_GO2RTC: go2rtc } : {}),
      ...(licenza !== "spente" ? { PONTE_CHIAVE_LICENZE: PUBBLICA_DI_PROVA } : {}),
    },
    stdio: ["ignore", "ignore", "ignore"],
  });
  spegni.unshift(
    () =>
      new Promise((ok) => {
        ponte.once("exit", ok);
        ponte.kill("SIGKILL");
      }),
  );
  const apertura = join(www, "gdahome", "apri.html");
  for (let i = 0; i < 200 && !existsSync(apertura); i += 1) await attendi(100);
  if (!existsSync(apertura)) throw new Error("il ponte non ha scritto la pagina d'apertura");

  /* ─── La porta 8123 ─── */
  const campanella = [];
  const prese = [];
  const front = createServer((richiesta, risposta) => {
    const url = new URL(richiesta.url || "/", "http://casa");
    if (url.pathname === "/") {
      risposta.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      risposta.end(laPaginaDiHomeAssistant(url.searchParams.get("apri") || undefined));
      return;
    }
    if (url.pathname.startsWith("/local/")) {
      const file = join(www, decodeURIComponent(url.pathname.slice("/local/".length)));
      if (!file.startsWith(www) || !existsSync(file)) {
        risposta.writeHead(404);
        risposta.end();
        return;
      }
      risposta.writeHead(200, {
        "content-type": TIPI[extname(file)] || "application/octet-stream",
      });
      risposta.end(readFileSync(file));
      return;
    }
    if (url.pathname.startsWith(`${INGRESSO}/`)) {
      const dietro = chiediHttp(
        {
          host: "127.0.0.1",
          port: portaDellaConsole,
          method: richiesta.method,
          path: url.pathname.slice(INGRESSO.length) + url.search,
          headers: intestazioniDellIngress(richiesta),
        },
        (r) => {
          risposta.writeHead(r.statusCode || 502, r.headers);
          r.pipe(risposta);
        },
      );
      dietro.on("error", () => {
        risposta.writeHead(502);
        risposta.end();
      });
      richiesta.pipe(dietro);
      return;
    }
    const perche = suonerebbe(richiesta, url);
    if (perche) {
      campanella.push(`${richiesta.method} ${url.pathname}${url.search}: ${perche}`);
      risposta.writeHead(401, { "content-type": "text/plain" });
      risposta.end("401: Unauthorized");
      return;
    }
    risposta.writeHead(404, { "content-type": "text/plain" });
    risposta.end("404: Not Found");
  });
  front.on("upgrade", (richiesta, presa, testa) => {
    const url = new URL(richiesta.url || "/", "http://casa");
    prese.push(url.pathname);
    if (!url.pathname.startsWith(`${INGRESSO}/`)) {
      /* Una presa diretta verso Home Assistant: dalla plancia ospitata non deve
       * partirne nessuna, e un `auth` senza un gettone buono sarebbe la
       * notifica. Qui non si apre nemmeno. */
      campanella.push(`WebSocket diretto ${url.pathname}`);
      presa.destroy();
      return;
    }
    const dietro = connect(portaDellaConsole, "127.0.0.1", () => {
      let righe = `${richiesta.method} ${url.pathname.slice(INGRESSO.length)}${url.search} HTTP/1.1\r\n`;
      for (const [nome, valore] of Object.entries(intestazioniDellIngress(richiesta)))
        righe += `${nome}: ${valore}\r\n`;
      dietro.write(`${righe}\r\n`);
      if (testa?.length) dietro.write(testa);
      presa.pipe(dietro).pipe(presa);
    });
    dietro.on("error", () => presa.destroy());
    presa.on("error", () => dietro.destroy());
  });
  await new Promise((ok) => front.listen(0, "127.0.0.1", ok));
  spegni.unshift(() => new Promise((ok) => front.close(() => ok())));
  front.unref?.();

  return {
    indirizzo: `http://127.0.0.1:${front.address().port}/`,
    campanella,
    prese,
    fili,
    async abbassa() {
      for (const una of spegni) {
        try {
          await una();
        } catch (_errore) {
          /* Gli altri si spengono lo stesso. */
        }
      }
    },
  };
}

function laPlancia(pagina) {
  return pagina.frames().find((cornice) => cornice.url().includes(`${INGRESSO}/plancia/`));
}

const MURO = {
  attiva: true,
  fonte: "primary",
  pagine: [{ id: "p1", modello: "stanza", stanza: "Soggiorno" }],
};
const FARETTI = "light.soggiorno_faretti";

test("«salone» a muro, Premium, su una casa lenta: pronta, con le luci, e la luce si spegne", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "la catena vera si prova su un browser solo");
  test.setTimeout(180_000);
  const catena = await alzaLaCatena({ licenza: "premium", muro: MURO, ritardo: 3000 });
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  /* Le prese chiuse dal ponte prima dell'`auth_ok` dopo aver mandato qualcosa
   * per Home Assistant: e' cosi' che la plancia ripartiva da capo. */
  const perse = [];
  const domande = [];
  try {
    const pagina = await contesto.newPage();
    pagina.on("websocket", (presa) => {
      let entrata = false;
      const prima = [];
      presa.on("framereceived", (f) => {
        if (String(f.payload).includes('"auth_ok"')) entrata = true;
      });
      presa.on("close", () => {
        if (!entrata && prima.length) perse.push(prima.join(", "));
      });
      presa.on("framesent", (f) => {
        const tipo = /"type":"([^"]+)"/.exec(String(f.payload))?.[1] || "";
        if (!entrata && !/^(ponte|dashboardmodern|frontend)\//.test(tipo)) prima.push(tipo);
        if (
          tipo === "ponte/licenza/stato" ||
          tipo === "ponte/muro/fonte" ||
          tipo === "dashboardmodern/config/get"
        )
          domande.push(`${tipo} ${/"profile":"([^"]+)"/.exec(String(f.payload))?.[1] || ""}`);
      });
    });
    const apri = encodeURIComponent(
      "/local/gdahome/apri.html?addon=gdahome&profilo=salone&titolo=SALONE",
    );
    const partita = Date.now();
    await pagina.goto(`${catena.indirizzo}?apri=${apri}`);

    const statoDeiFaretti = () =>
      laPlancia(pagina)
        ?.evaluate((id) => {
          /* La luce e' una tessera tutta tasto: lo stato lo dice la sua
           * etichetta, «Faretti soggiorno, Accesa · 75%». */
          const carta = document
            .querySelector(`#dm-muro [data-mu-entita="${id}"]`)
            ?.closest(".mu-carta");
          const stato = carta?.querySelector(".mu-stato")?.textContent;
          if (stato) return stato;
          const etichetta = carta?.getAttribute("aria-label") || "";
          return etichetta.slice(etichetta.indexOf(", ") + 2).split(" · ")[0];
        }, FARETTI)
        .catch(() => "") ?? "";
    await expect.poll(statoDeiFaretti, { timeout: 30_000 }).toMatch(/^Accesa/);
    /* Tre secondi per ogni filo verso la casa: la pagina, la presa, la
     * licenza. Prima erano undici, con la presa rifatta da capo. */
    expect(Date.now() - partita).toBeLessThan(15_000);
    expect(perse, "nessuna presa chiusa per un messaggio arrivato prima della casa").toEqual([]);
    expect(domande.filter((una) => una.startsWith("ponte/licenza/stato"))).toHaveLength(1);
    /* L'origine si chiede al ponte, solo quello che il muro mostra: la
     * configurazione intera della principale non si scarica. */
    expect(domande.filter((una) => una.startsWith("ponte/muro/fonte"))).toHaveLength(1);
    expect(domande.filter((una) => una === "dashboardmodern/config/get primary")).toHaveLength(0);

    await laPlancia(pagina).evaluate((id) => {
      document.querySelector(`#dm-muro .mu-carta[data-mu-entita="${id}"]`).click();
    }, FARETTI);
    await expect.poll(statoDeiFaretti, { timeout: 15_000 }).toBe("Spenta");
    expect(catena.campanella).toEqual([]);
  } finally {
    await contesto.close();
    await catena.abbassa();
  }
});

/* «Selezionando la plancia principale con tutti i dati dentro si concatena
 * qualcosa.» Un tester prepara il muro «salone»: nel Config sceglie «Prende le
 * cose da: principale», e le aree dell'antifurto sono quelle di «salone», non
 * le tre della principale.
 *
 * Il Config leggeva la principale scaricandone tutta la configurazione: su una
 * casa vera, con le foto, alcuni megabyte, con otto secondi per arrivare. Non
 * arrivava, e il muro prendeva i dati della plancia stessa. Qui la catena vera
 * con la principale che di aree ne ha tre — la prima «in pagina adesso», con
 * l'entita' nella mappatura — e la sua configurazione che arriva dopo dodici
 * secondi, come da un tablet. Le spunte devono essere le tre della principale. */
const areaDiProva = (id, nome, entita) => ({
  id,
  nome,
  caselle: entita ? { "dm.security_centrale_allarme": entita } : {},
});
const LE_TRE_AREE = {
  cd_centrali: JSON.stringify([
    areaDiProva("centrale", "Perimetrale", ""),
    areaDiProva("a2", "Interno", "alarm_control_panel.interno"),
    areaDiProva("a3", "Garage", "alarm_control_panel.garage"),
  ]),
  cd_entity_overrides: JSON.stringify({
    ...JSON.parse(SCATTO_DEMO.values.cd_entity_overrides),
    "dm.security_centrale_allarme": "alarm_control_panel.perimetrale",
  }),
};

test("nel Config del muro si sceglie la principale: le sue aree, anche se la sua configurazione e' lenta", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "la catena vera si prova su un browser solo");
  test.setTimeout(180_000);
  const catena = await alzaLaCatena({
    licenza: "premium",
    /* Salvato com'era: «salone» prende le cose da se stesso. */
    muro: {
      attiva: true,
      fonte: "salone",
      pagine: [{ id: "ing", modello: "ingresso", ingresso: { telecamera: "" } }],
    },
    valori: LE_TRE_AREE,
  });
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const domande = [];
  await contesto.routeWebSocket(/.*/, (presa) => {
    const ponte = presa.connectToServer();
    const lente = new Set();
    presa.onMessage((messaggio) => {
      const testo = String(messaggio);
      const tipo = /"type":"([^"]+)"/.exec(testo)?.[1] || "";
      const profilo = /"profile":"([^"]+)"/.exec(testo)?.[1] || "";
      if (tipo === "ponte/muro/fonte" || tipo === "dashboardmodern/config/get")
        domande.push(`${tipo} ${profilo}`);
      if (tipo === "dashboardmodern/config/get" && profilo === "primary")
        lente.add(/"id":(\d+)/.exec(testo)?.[1]);
      ponte.send(messaggio);
    });
    ponte.onMessage((messaggio) => {
      const id = /"id":(\d+)/.exec(String(messaggio))?.[1];
      if (id && lente.has(id)) setTimeout(() => presa.send(messaggio), 12_000);
      else presa.send(messaggio);
    });
  });
  try {
    const pagina = await contesto.newPage();
    const apri = encodeURIComponent(
      "/local/gdahome/apri.html?addon=gdahome&profilo=salone&titolo=SALONE",
    );
    await pagina.goto(`${catena.indirizzo}?apri=${apri}`);
    await expect.poll(() => Boolean(laPlancia(pagina)), { timeout: 30_000 }).toBe(true);
    const plancia = laPlancia(pagina);
    await expect.poll(() => plancia.locator("#dm-muro").count(), { timeout: 30_000 }).toBe(1);
    await plancia.evaluate(() => window.apriConfigEntita());
    await plancia.locator('.ed-tab[data-tab="muro"]').dispatchEvent("click");
    await expect(plancia.locator("#ed-body .mu-ed")).toBeVisible({ timeout: 15_000 });
    await plancia.locator('#ed-body select[data-mu-ed-campo="fonte"]').selectOption("primary");
    const apriLaPagina = plancia.locator('#ed-body [data-mu-ed-apri="0"]');
    if ((await apriLaPagina.getAttribute("aria-expanded")) !== "true") await apriLaPagina.click();
    const spunte = plancia.locator("#ed-body [data-mu-ed-spunta]");
    await expect
      .poll(() => spunte.evaluateAll((tutte) => tutte.map((una) => una.dataset.muEdEntita)), {
        timeout: 8_000,
      })
      .toEqual([
        "alarm_control_panel.perimetrale",
        "alarm_control_panel.interno",
        "alarm_control_panel.garage",
      ]);
    await expect(spunte.locator("b")).toHaveText(["Perimetrale", "Interno", "Garage"]);
    /* Passati i dodici secondi, restano quelle: niente di «salone» in mezzo. */
    await pagina.waitForTimeout(13_000);
    await expect(spunte).toHaveCount(3);
    expect(domande).toContain("ponte/muro/fonte salone");
    expect(domande).not.toContain("dashboardmodern/config/get primary");
  } finally {
    await contesto.close();
    await catena.abbassa();
  }
});

/* «Controlla da dove arrivano quelle riconnessioni continue.»
 *
 * Una plancia lasciata aperta dentro Home Assistant, con un'altra scheda
 * aperta accanto. Due cose facevano la fila di fili verso la casa:
 *
 *  - il browser avvisa ogni documento quando un altro, sullo stesso indirizzo,
 *    scrive nella memoria locale, e la plancia a ogni avviso rileggeva la
 *    configurazione su una presa nuova — per QUALUNQUE chiave, anche quelle
 *    di Home Assistant;
 *  - per ogni presa il ponte apriva un filo verso Home Assistant, anche quando
 *    la presa faceva una domanda sola e a rispondere era il ponte.
 *
 * Qui gira la catena vera e si contano le due cose: le prese che la pagina
 * apre, e i fili che arrivano a Home Assistant. */
test("una plancia aperta dentro Home Assistant non riapre fili verso la casa per niente", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "la catena vera si prova su un browser solo");
  test.setTimeout(180_000);
  const catena = await alzaLaCatena();
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const aperte = [];
  try {
    const pagina = await contesto.newPage();
    pagina.on("websocket", (presa) => aperte.push(presa.url()));
    await pagina.goto(catena.indirizzo);
    await expect.poll(() => Boolean(laPlancia(pagina)), { timeout: 30_000 }).toBe(true);
    const spazio = () =>
      laPlancia(pagina)
        ?.evaluate(() => String(window.__DASHBOARDMODERN_STORAGE_NS__ || ""))
        .catch(() => "") ?? "";
    await expect.poll(spazio, { timeout: 30_000 }).not.toBe("");
    const istanza = await spazio();

    /* Si aspetta che l'avvio abbia finito di aprire le sue prese. */
    let prima = -1;
    await expect
      .poll(
        async () => {
          const adesso = aperte.length + catena.fili.length;
          const ferma = adesso === prima && aperte.length >= 2;
          prima = adesso;
          return ferma;
        },
        { timeout: 60_000, intervals: [4000] },
      )
      .toBe(true);
    const preseAllAvvio = aperte.length;
    const filiAllAvvio = catena.fili.length;

    /* Un'altra scheda, sullo stesso indirizzo, scrive nella memoria locale
     * quello che non e' la configurazione di questa plancia: Home Assistant
     * il suo tema, un'altra plancia la sua configurazione, questa stessa
     * plancia (in un'altra scheda) la strada di una telecamera. */
    const altra = await contesto.newPage();
    await altra.goto(`${catena.indirizzo}local/gdahome/apri.html?nessuno`).catch(() => {});
    for (let giro = 0; giro < 5; giro += 1) {
      await altra.evaluate(
        ({ chi, quando }) => {
          localStorage.setItem("selectedTheme", `{"giro":${quando}}`);
          localStorage.setItem("cd_un_altra_plancia_cd_cameras", `[${quando}]`);
          localStorage.setItem(`cd_${chi}_cd_cam_strade`, `{"giro":${quando}}`);
        },
        { chi: istanza, quando: giro },
      );
      await attendi(1500);
    }
    expect(
      aperte.length - preseAllAvvio,
      "nessuna presa nuova per scritture che non la riguardano",
    ).toBe(0);
    expect(catena.fili.length - filiAllAvvio, "e nessun filo nuovo verso Home Assistant").toBe(0);

    /* Quando serve davvero — chi torna sulla scheda — la configurazione si
     * rilegge: una presa. Ma la domanda e' per il ponte, e a Home Assistant
     * non arriva nessun filo. */
    await laPlancia(pagina).evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(() => aperte.length - preseAllAvvio, { timeout: 10_000 }).toBe(1);
    await attendi(1500);
    expect(
      catena.fili.length - filiAllAvvio,
      "una lettura della configurazione non apre un filo",
    ).toBe(0);

    /* E la plancia e' viva: la casa le parla ancora sulla presa di sempre. */
    expect(catena.campanella).toEqual([]);
  } finally {
    await contesto.close();
    await catena.abbassa();
  }
});

/* «Telecamere nella plancia: falle prendere direttamente da go2rtc invece che
 * dalle entita' telecamera di Home Assistant.»
 *
 * La catena vera, con un go2rtc accanto: la pagina dentro Home Assistant
 * chiede all'add-on quali telecamere go2rtc ha, e aprendone una la trattativa
 * WebRTC arriva a go2rtc portata dall'add-on, col flusso scelto da lui.
 *
 * Due prove. La prima gira sempre, con un go2rtc finto che sa l'elenco ma
 * alla trattativa dice di no: si guarda che la domanda arrivi giusta e che il
 * popup, senza la diretta, mostri lo stesso la telecamera dalla strada di Home
 * Assistant. La seconda vuole un go2rtc VERO (`GO2RTC_VERO=indirizzo`, con un
 * flusso `ingresso` che il browser sa leggere) e guarda il video arrivare:
 * non gira da sola perche' un go2rtc sul banco delle prove non c'e'. */
async function unGo2rtcFinto(flussi) {
  const chieste = [];
  const finto = createServer((richiesta, risposta) => {
    const pezzi = [];
    richiesta.on("data", (pezzo) => pezzi.push(pezzo));
    richiesta.on("end", () => {
      const dove = new URL(richiesta.url || "/", "http://go2rtc");
      chieste.push({
        metodo: richiesta.method,
        via: dove.pathname,
        src: dove.searchParams.get("src"),
        corpo: Buffer.concat(pezzi).toString("utf8"),
      });
      if (dove.pathname === "/api/streams") {
        risposta.writeHead(200, { "content-type": "application/json" });
        risposta.end(JSON.stringify(Object.fromEntries(flussi.map((nome) => [nome, {}]))));
        return;
      }
      risposta.writeHead(500, { "content-type": "text/plain" });
      risposta.end("la telecamera non risponde");
    });
  });
  await new Promise((ok) => finto.listen(0, "127.0.0.1", ok));
  return {
    indirizzo: `127.0.0.1:${finto.address().port}`,
    chieste,
    spegni: () => new Promise((ok) => finto.close(() => ok())),
  };
}

/* Apre il popup della prima telecamera della plancia, come un tocco sulla sua
 * tessera, e raccoglie in `spediti` i comandi delle telecamere che la pagina
 * manda sul filo. */
async function apriLaPrimaTelecamera(pagina, spediti, { tocca = true } = {}) {
  pagina.on("websocket", (presa) => {
    presa.on("framesent", (f) => {
      const testo = String(f.payload);
      if (testo.includes('"ponte/go2rtc/') || testo.includes('"camera/webrtc/'))
        spediti.push(JSON.parse(testo));
    });
  });
  const apri = encodeURIComponent("/local/gdahome/apri.html?addon=gdahome");
  return async (catena) => {
    await pagina.goto(`${catena.indirizzo}?apri=${apri}`);
    await expect
      .poll(
        () =>
          laPlancia(pagina)
            ?.evaluate(() =>
              typeof window.apriCamera === "function" && typeof window.getCameras === "function"
                ? window.getCameras().length
                : 0,
            )
            .catch(() => 0) ?? 0,
        { timeout: 60_000 },
      )
      .toBeGreaterThan(0);
    if (!tocca) return;
    /* Il tocco sulla tessera chiama questo, con la telecamera e il suo titolo. */
    await laPlancia(pagina).evaluate(() => {
      const prima = window.getCameras()[0];
      window.apriCamera(window.camSlug(prima, 0), "CAM 01 // INGRESSO");
    });
  };
}

test("la telecamera si chiede a go2rtc dall'add-on, e se go2rtc dice di no si vede lo stesso", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "la catena vera si prova su un browser solo");
  test.setTimeout(180_000);
  const go2rtc = await unGo2rtcFinto(["ingresso", "un-altro"]);
  const catena = await alzaLaCatena({ go2rtc: go2rtc.indirizzo });
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const spediti = [];
  try {
    const pagina = await contesto.newPage();
    const apri = await apriLaPrimaTelecamera(pagina, spediti);
    await apri(catena);
    /* Prima di scegliere la strada la pagina chiede all'add-on delle sue
     * telecamere, per entita'. */
    await expect
      .poll(() => spediti.filter((uno) => uno.type === "ponte/go2rtc/stato").length, {
        timeout: 30_000,
      })
      .toBeGreaterThan(0);
    const stato = spediti.find((uno) => uno.type === "ponte/go2rtc/stato");
    expect(stato.entita).toContain("camera.ingresso");
    /* L'offerta arriva a go2rtc col flusso scelto dall'add-on: la pagina ha
     * detto solo l'entita'. */
    await expect
      .poll(() => go2rtc.chieste.filter((una) => una.via === "/api/webrtc").length, {
        timeout: 30_000,
      })
      .toBe(1);
    const offerta = spediti.find((uno) => uno.type === "ponte/go2rtc/offerta");
    expect(Object.keys(offerta).sort()).toEqual(["entity_id", "id", "offer", "type"]);
    expect(offerta.entity_id).toBe("camera.ingresso");
    const arrivata = go2rtc.chieste.find((una) => una.via === "/api/webrtc");
    expect(arrivata.metodo).toBe("POST");
    expect(arrivata.src).toBe("ingresso");
    const corpo = JSON.parse(arrivata.corpo);
    expect(corpo.type).toBe("offer");
    expect(corpo.sdp).toBe(offerta.offer);
    expect(corpo.sdp).toMatch(/^v=0/);
    expect(corpo.sdp).toMatch(/m=video/);
    /* go2rtc ha detto di no: il popup non resta sul nero ne' su un errore.
     * Mostra la telecamera dalla strada di Home Assistant. */
    await expect
      .poll(
        () =>
          laPlancia(pagina).evaluate(() => {
            const corpoDelPopup = document.getElementById("details-list");
            return {
              errore: Boolean(corpoDelPopup?.querySelector(".cam-popup-error")),
              lettore: ["cam-hls", "cam-mjpeg", "cam-polling"].some((id) =>
                document.getElementById(id),
              ),
            };
          }),
        { timeout: 60_000 },
      )
      .toEqual({ errore: false, lettore: true });
    /* E non ci si riprova subito: una sola trattativa. */
    expect(go2rtc.chieste.filter((una) => una.via === "/api/webrtc")).toHaveLength(1);
    expect(catena.campanella).toEqual([]);
  } finally {
    await contesto.close();
    await catena.abbassa();
    await go2rtc.spegni();
  }
});

test("con un go2rtc vero il video della telecamera arriva dritto da lui", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "la catena vera si prova su un browser solo");
  test.skip(!process.env.GO2RTC_VERO, "vuole un go2rtc vero: GO2RTC_VERO=indirizzo");
  test.setTimeout(180_000);
  /* La telecamera dell'ingresso messa «dal vivo»: la sua tessera monta il video. */
  const telecamere = JSON.parse(SCATTO_DEMO.values.cd_cameras).map((una) =>
    una.entity === "camera.ingresso" ? { ...una, vivo: true } : una,
  );
  const catena = await alzaLaCatena({
    go2rtc: process.env.GO2RTC_VERO,
    valori: { cd_cameras: JSON.stringify(telecamere) },
  });
  const contesto = await browser.newContext({
    viewport: { width: 1280, height: process.env.GO2RTC_FOTO ? 1100 : 800 },
  });
  /* Per la foto, un giorno qualunque: il tempo scorre lo stesso. */
  if (process.env.GO2RTC_FOTO)
    await contesto.clock.install({ time: new Date("2026-10-14T18:30:00") });
  const foto = async (pagina, nome) => {
    if (!process.env.GO2RTC_FOTO) return;
    await laPlancia(pagina).locator("#cd-boot-overlay").waitFor({ state: "hidden" });
    await pagina.waitForTimeout(1500);
    await pagina.screenshot({ path: `${process.env.GO2RTC_FOTO}-${nome}.png` });
  };
  const spediti = [];
  const siVede = (pagina, selettore) =>
    laPlancia(pagina).evaluate((quale) => {
      const video = document.querySelector(quale);
      return Boolean(video && video.videoWidth > 0 && video.readyState >= 2 && !video.paused);
    }, selettore);
  try {
    const pagina = await contesto.newPage();
    const apri = await apriLaPrimaTelecamera(pagina, spediti, { tocca: false });
    await apri(catena);
    /* La tessera dal vivo, nella pagina Sicurezza. */
    await laPlancia(pagina).evaluate(() =>
      document.querySelector('.tab[data-tab="security"]').click(),
    );
    await expect.poll(() => siVede(pagina, "video.dm-cam-video"), { timeout: 30_000 }).toBe(true);
    expect(spediti.filter((uno) => uno.type === "ponte/go2rtc/offerta")).toHaveLength(1);
    await laPlancia(pagina).evaluate(() =>
      document.querySelector("video.dm-cam-video").scrollIntoView({ block: "center" }),
    );
    await foto(pagina, "tessera");
    /* E il popup: il video della tessera gli passa cosi' com'e', senza una
     * trattativa nuova. */
    await laPlancia(pagina).evaluate(() => {
      const prima = window.getCameras()[0];
      window.apriCamera(window.camSlug(prima, 0), "CAM 01 // INGRESSO");
    });
    await expect.poll(() => siVede(pagina, "#cam-video"), { timeout: 30_000 }).toBe(true);
    await foto(pagina, "popup");
    /* Finche' il popup e' aperto la tessera sotto non ne apre un secondo: il
     * muro ripassa le tessere ogni quattro secondi, e qui ne passano sei. */
    await pagina.waitForTimeout(6_000);
    expect(spediti.filter((uno) => uno.type === "ponte/go2rtc/offerta")).toHaveLength(1);
    expect(await siVede(pagina, "#cam-video")).toBe(true);
    /* Nessuna trattativa con Home Assistant: il video non passa da lui. */
    expect(spediti.some((uno) => String(uno.type).startsWith("camera/webrtc"))).toBe(false);
    /* Chiuso il popup la tessera riparte da sola, di nuovo dritta. */
    await laPlancia(pagina).evaluate(() => window.forceClose("details-modal"));
    await expect.poll(() => siVede(pagina, "video.dm-cam-video"), { timeout: 30_000 }).toBe(true);
    expect(spediti.filter((uno) => uno.type === "ponte/go2rtc/offerta")).toHaveLength(2);
    expect(spediti.some((uno) => String(uno.type).startsWith("camera/webrtc"))).toBe(false);
    expect(catena.campanella).toEqual([]);
  } finally {
    await contesto.close();
    await catena.abbassa();
  }
});
