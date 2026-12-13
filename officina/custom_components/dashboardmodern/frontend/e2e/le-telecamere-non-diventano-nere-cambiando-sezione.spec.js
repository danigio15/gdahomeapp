/* Le telecamere non diventano nere uscendo e rientrando nella sezione.
 *
 * «Sistema le telecamere nere entrando e uscendo dalla sezione.» Lasciando la
 * Sicurezza i video delle tessere si spengono — giusto: una connessione per
 * telecamera che nessuno guarda e' banda buttata. Ma con il video se ne andava
 * anche quello che la tessera mostrava: sotto restava la foto di quando si era
 * entrati la prima volta, o niente del tutto per chi di foto non ne da'. E
 * rientrando si ripartiva da li', col nero, finche' il video non si
 * ricollegava: secondi.
 *
 * Qui la casa e' finta ma il video e' vero: un WebRTC che gira dentro la
 * pagina, con una telecamera che risponde dopo un secondo e mezzo.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [],
    cameras: [
      /* Dal vivo, con la foto: una telecamera di casa. */
      { id: "c1", name: "Cancello", entity: "camera.cancello", vivo: true },
      /* Solo video: la foto non la da' (una Ring `…_live_view`). */
      { id: "c2", name: "Portico", entity: "camera.portico_live_view" },
      /* Solo foto: una telecamera senza flusso. */
      { id: "c3", name: "Cortile", entity: "camera.cortile" },
    ],
    appliances: [],
    loads: [],
    climate: [],
    ev: [],
    covers: [],
    lights: [{ entity: "light.salotto", name: "Salotto" }],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
  },
  visibility: { home: true, security: true },
};

/* Un PNG pieno, 160×90, tutto blu: una foto che si vede. */
const FOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAKAAAABaCAIAAACwpMoFAAAAoklEQVR42u3RAQ0AAAjDsJtAIj6Rhg9oMgVrqkeHiwWABViABViABViAAQuwAAuwAAuwAAMWYAEWYAEWYAEWYMACLMACLMACLMCABViABViABViAAQuwAAuwAAuwAAswYAEWYAEWYAEWYMACLMACLMACLMCAXQAswAIswAIswAIMWIAFWIAFWIAFGLAAC7AAC7AAC7AAAxZgARZgARZgAf7VAiNXAoxmPkS7AAAAAElFTkSuQmCC",
  "base64",
);

async function casaFinta(page, { conVideo = "cancello|portico", senzaFoto = "portico" } = {}) {
  const chieste = [];
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.route("**/api/camera_proxy/**", async (route) => {
    const url = route.request().url();
    chieste.push(/camera_proxy\/(camera\.[a-z0-9_]+)/.exec(url)?.[1] || url);
    await new Promise((fatto) => setTimeout(fatto, 600));
    if (senzaFoto && new RegExp(senzaFoto).test(url))
      return route.fulfill({ status: 500, body: "" }).catch(() => {});
    return route.fulfill({ status: 200, contentType: "image/png", body: FOTO }).catch(() => {});
  });
  await page.addInitScript((quali) => {
    window.__OFFERTE__ = [];
    const telecamere = new Map();
    const conIlVideo = (entity) => Boolean(quali) && new RegExp(quali).test(String(entity));
    class PonteFinto extends EventTarget {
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
      di(messaggio) {
        this.onmessage?.({ data: JSON.stringify(messaggio) });
      }
      async offerta(messaggio) {
        window.__OFFERTE__.push(messaggio.entity_id);
        const pc = new RTCPeerConnection();
        pc.__entita = messaggio.entity_id;
        telecamere.set(messaggio.id, pc);
        const tela = document.createElement("canvas");
        tela.width = 160;
        tela.height = 90;
        const penna = tela.getContext("2d");
        let giro = 0;
        const disegna = () => {
          giro += 1;
          penna.fillStyle = giro % 2 ? "#2e7d32" : "#388e3c";
          penna.fillRect(0, 0, 160, 90);
        };
        disegna();
        const orologio = setInterval(disegna, 100);
        pc.addEventListener("connectionstatechange", () => {
          if (pc.connectionState === "closed") clearInterval(orologio);
        });
        const flusso = tela.captureStream(10);
        for (const traccia of flusso.getTracks()) pc.addTrack(traccia, flusso);
        await pc.setRemoteDescription({ type: "offer", sdp: messaggio.offer });
        await pc.setLocalDescription(await pc.createAnswer());
        await new Promise((fatto) => {
          if (pc.iceGatheringState === "complete") return fatto();
          pc.addEventListener("icegatheringstatechange", () => {
            if (pc.iceGatheringState === "complete") fatto();
          });
          setTimeout(fatto, 2000);
        });
        /* La telecamera ci mette il suo a rispondere. */
        await new Promise((fatto) => setTimeout(fatto, 1500));
        this.di({ id: messaggio.id, type: "result", success: true, result: null });
        this.di({
          id: messaggio.id,
          type: "event",
          event: { type: "session", session_id: `s${messaggio.id}` },
        });
        this.di({
          id: messaggio.id,
          type: "event",
          event: { type: "answer", answer: pc.localDescription.sdp },
        });
      }
      send(grezzo) {
        const messaggio = JSON.parse(grezzo);
        if (messaggio.type === "auth") return;
        if (messaggio.type === "camera/webrtc/offer") {
          this.offerta(messaggio).catch(() => {});
          return;
        }
        if (messaggio.type === "camera/webrtc/candidate") {
          const sessione = Number(String(messaggio.session_id).slice(1));
          telecamere
            .get(sessione)
            ?.addIceCandidate(messaggio.candidate)
            .catch(() => {});
        }
        if (messaggio.type === "unsubscribe_events") {
          try {
            telecamere.get(messaggio.subscription)?.close();
          } catch (_errore) {}
          telecamere.delete(messaggio.subscription);
        }
        let risultato = null;
        if (messaggio.type === "get_states") risultato = [];
        else if (messaggio.type === "frontend/get_user_data") risultato = { value: null };
        else if (messaggio.type === "camera/capabilities")
          risultato = { frontend_stream_types: conIlVideo(messaggio.entity_id) ? ["web_rtc"] : [] };
        else if (messaggio.type === "camera/webrtc/get_client_config")
          risultato = { configuration: { iceServers: [] } };
        else if (messaggio.type === "auth/sign_path")
          risultato = { path: `${messaggio.path}?authSig=finta` };
        else if (messaggio.type === "call_service") risultato = {};
        queueMicrotask(() =>
          this.di({ id: messaggio.id, type: "result", success: true, result: risultato }),
        );
      }
      close() {
        this.readyState = 3;
        this.onclose?.({});
      }
    }
    window.__DASHBOARDMODERN_BRIDGE_WS__ = PonteFinto;
    window.WebSocket = PonteFinto;

    /* La telecamera cade: chiude lei, dalla sua parte. */
    window.__CADE__ = (entity) => {
      for (const pc of telecamere.values()) if (pc.__entita === entity) pc.close();
    };

    /* Che cosa mostra ogni tessera, adesso. */
    window.__TESSERE__ = () =>
      [...document.querySelectorAll("#cam-grid .dm-cam")].map((tessera) => {
        const cornice = tessera.querySelector(".dm-cam-feed");
        const foto = cornice.querySelector("img");
        const video = cornice.querySelector("video.dm-cam-video");
        /* `naturalWidth` e' dell'immagine che si sta mostrando: mentre la
         * prossima si scarica il browser tiene a schermo quella di prima, e
         * `complete` direbbe di no senza che niente sia diventato nero. */
        /* Il cartello «NESSUN SEGNALE» del guscio e' un disegno, non una foto:
         * su una telecamera che il segnale ce l'ha non conta come «si vede». */
        const cartello = String(foto.getAttribute("src") || "").startsWith("data:image/svg");
        const fotoSiVede =
          !cartello && foto.naturalWidth > 0 && Number(getComputedStyle(foto).opacity) > 0.5;
        /* Il video viene dopo la foto nella pagina: a pari livello le passa
         * davanti, con un livello piu' basso ci resta sotto. */
        const livello = (nodo) => Number(getComputedStyle(nodo).zIndex) || 0;
        const videoSiVede = Boolean(
          video &&
          Number(getComputedStyle(video).opacity) > 0.5 &&
          video.readyState >= 2 &&
          video.videoWidth > 0 &&
          livello(video) >= livello(foto),
        );
        return {
          nome: tessera.dataset.dmEntity,
          foto: fotoSiVede,
          video: videoSiVede,
          attesa: getComputedStyle(cornice, "::after").content !== "none",
          dettaglio: [
            `foto ${foto.naturalWidth}px opacita' ${getComputedStyle(foto).opacity} stato ${foto.dataset.dmCameraState}`,
            `fotogramma ${foto.dataset.dmCameraFrame || "no"} src ${String(foto.getAttribute("src") || "").slice(0, 22)}`,
            video
              ? `video ${cornice.dataset.dmVideo || "spento"} pronto ${video.readyState} largo ${video.videoWidth} opacita' ${getComputedStyle(video).opacity}`
              : "senza video",
          ].join(" · "),
          fermo: String(foto.currentSrc || foto.src).startsWith("data:image/jpeg"),
          inVista: (() => {
            const r = cornice.getBoundingClientRect();
            return r.bottom > 0 && r.top < window.innerHeight;
          })(),
        };
      });
  }, conVideo);
  return chieste;
}

async function apri(page, testInfo, seme = SEME, casa = {}) {
  const chieste = await casaFinta(page, casa);
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, seme);
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.waitForFunction(() => window.__DASHBOARDMODERN_SECTION_RUNTIME__?.installed, null, {
    timeout: 60_000,
  });
  await page.evaluate(
    ({ telecamere, senzaFoto }) => {
      const stati = eval("_RAW_STATES");
      for (const entity of telecamere)
        stati[entity] = {
          entity_id: entity,
          state: "idle",
          attributes: {
            supported_features: 2,
            ...(senzaFoto && new RegExp(senzaFoto).test(entity)
              ? {}
              : { entity_picture: `/api/camera_proxy/${entity}?token=abc` }),
          },
        };
      window.applyStates?.();
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready", { detail: {} }));
    },
    {
      telecamere: seme.sections.cameras.map((cam) => cam.entity),
      senzaFoto: casa.senzaFoto === undefined ? "portico" : casa.senzaFoto,
    },
  );
  return chieste;
}

const vai = (page, scheda) =>
  page.evaluate((nome) => document.querySelector(`.tab[data-tab="${nome}"]`)?.click(), scheda);

const tessere = (page) => page.evaluate(() => window.__TESSERE__());

test("uscendo e rientrando ogni tessera continua a mostrare qualcosa", async ({
  page,
}, testInfo) => {
  test.setTimeout(180_000);
  await apri(page, testInfo);
  await vai(page, "security");

  /* Il muro a regime: due video, una foto. */
  await expect
    .poll(
      async () => (await tessere(page)).map((t) => (t.video ? "video" : t.foto ? "foto" : "nero")),
      {
        timeout: 60_000,
        intervals: [500],
      },
    )
    .toEqual(["video", "video", "foto"]);

  /* Via dalla sezione, e subito dentro di nuovo: si guarda la tessera a ogni
   * decimo, per sei secondi. */
  await vai(page, "home");
  await page.waitForTimeout(1500);
  await vai(page, "security");
  const visti = [];
  const alBuio = [];
  for (let passo = 0; passo < 60; passo += 1) {
    const adesso = await tessere(page);
    visti.push(adesso.map((t) => (t.video ? "video" : t.foto ? "foto" : "nero")));
    for (const t of adesso)
      if (!t.video && !t.foto) alBuio.push(`passo ${passo} ${t.nome}: ${t.dettaglio}`);
    await page.waitForTimeout(100);
  }
  /* Il buio che si vede e' quello che dura. Un solo giro a vuoto puo' essere
   * l'istante in cui il browser passa da una foto alla successiva — un
   * millesimo, che c'era anche prima e che l'occhio non coglie; il difetto
   * erano secondi. Si conta la fila piu' lunga di giri al buio. */
  const filaAlBuio = SEME.sections.cameras.map((_cam, indice) => {
    let lunga = 0;
    let adesso = 0;
    for (const giro of visti) {
      adesso = giro[indice] === "nero" ? adesso + 1 : 0;
      lunga = Math.max(lunga, adesso);
    }
    return lunga;
  });
  expect(
    Math.max(...filaAlBuio),
    `giri di fila al buio per tessera ${JSON.stringify(filaAlBuio)}, su ${visti.length}:\n${alBuio.join("\n")}`,
  ).toBeLessThanOrEqual(1);
  /* E il video torna: quanto ci mette lo decide la telecamera, non questa
   * prova. */
  await expect
    .poll(
      async () => (await tessere(page)).map((t) => (t.video ? "video" : t.foto ? "foto" : "nero")),
      { timeout: 45_000, intervals: [500] },
    )
    .toEqual(["video", "video", "foto"]);
});

test("una tessera di solo video che cade resta sul suo fotogramma, e poi riprova", async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  await apri(page, testInfo);
  await vai(page, "security");
  const portico = async () =>
    (await tessere(page)).find((t) => t.nome === "camera.portico_live_view");
  await expect.poll(async () => (await portico()).video, { timeout: 60_000 }).toBe(true);
  const offerte = () =>
    page.evaluate(() => window.__OFFERTE__.filter((e) => e === "camera.portico_live_view").length);
  const prima = await offerte();

  /* Un attimo di rete: la telecamera chiude. La tessera se ne accorge, e resta
   * sull'ultimo fotogramma invece che al buio. */
  await page.evaluate(() => window.__CADE__("camera.portico_live_view"));
  await expect
    .poll(async () => (await portico()).video, { timeout: 60_000, intervals: [500] })
    .toBe(false);
  const caduta = await portico();
  expect(caduta.fermo).toBe(true);
  expect(caduta.foto).toBe(true);

  /* Il minuto di pausa passa (qui lo si fa passare a mano), e il video
   * riparte: un tempo non ripartiva piu'. Due giri di cronometro prima, per
   * essere dove il difetto stava: dopo il primo giro andato a vuoto. */
  await page.waitForTimeout(9000);
  expect(await offerte()).toBe(prima);
  await page.evaluate(() => {
    const foto = document.querySelector(
      '#cam-grid .dm-cam[data-dm-entity="camera.portico_live_view"] img',
    );
    foto.dataset.dmCameraVideoPausa = String(Date.now() - 1);
  });
  await expect
    .poll(async () => (await portico()).video, { timeout: 30_000, intervals: [500] })
    .toBe(true);
  expect(await offerte()).toBeGreaterThan(prima);
});

/* ── la CPU: solo le tessere che si vedono ───────────────────────────── */

const NOVE = {
  ...SEME,
  sections: {
    ...SEME.sections,
    cameras: Array.from({ length: 9 }, (_vuoto, i) => ({
      id: `t${i + 1}`,
      name: `Telecamera ${i + 1}`,
      entity: `camera.t${i + 1}`,
      /* La prima e l'ultima dal vivo: una si vede, l'altra sta in fondo. */
      ...(i === 0 || i === 8 ? { vivo: true } : {}),
    })),
  },
};

const quante = (chieste, entity) => chieste.filter((voce) => voce === entity).length;

test("il muro chiede il fotogramma solo alle tessere che si vedono", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  const chieste = await apri(page, testInfo, NOVE, { conVideo: "", senzaFoto: "" });
  await vai(page, "security");
  /* Il primo fotogramma lo prendono tutte, anche quelle in fondo. */
  await expect
    .poll(async () => (await tessere(page)).filter((t) => t.foto).length, {
      timeout: 60_000,
      intervals: [500],
    })
    .toBe(9);
  const allInizio = await tessere(page);
  const fuori = allInizio.filter((t) => !t.inVista).map((t) => t.nome);
  const dentro = allInizio.filter((t) => t.inVista).map((t) => t.nome);
  test.skip(fuori.length === 0, "su questo schermo il muro si vede tutto");

  /* Tre giri di cronometro. */
  await page.waitForTimeout(1500);
  chieste.length = 0;
  await page.waitForTimeout(13_000);
  for (const entity of dentro)
    expect(quante(chieste, entity), `${entity} si vede`).toBeGreaterThanOrEqual(2);
  /* La tessera a cavallo del bordo conta come vista: quelle davvero fuori no. */
  const lontane = (await tessere(page)).filter((t) => !t.inVista).map((t) => t.nome);
  const chiesteFuori = lontane.filter((entity) => quante(chieste, entity) > 0);
  expect(chiesteFuori.length, `chieste senza vedersi: ${chiesteFuori}`).toBeLessThanOrEqual(1);

  /* Scorrendo, quella in fondo si aggiorna appena arriva in vista. */
  const ultima = "camera.t9";
  const prima = quante(chieste, ultima);
  await page.evaluate(() =>
    document.querySelector('#cam-grid .dm-cam[data-dm-entity="camera.t9"]').scrollIntoView(),
  );
  await expect.poll(() => quante(chieste, ultima), { timeout: 6000 }).toBeGreaterThan(prima);
});

test("il video di una tessera fuori vista si ferma sul suo fotogramma, e riparte", async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  await apri(page, testInfo, NOVE, { conVideo: "t1$|t9$", senzaFoto: "" });
  await vai(page, "security");
  const stato = async (entity) => (await tessere(page)).find((t) => t.nome === entity);
  await expect.poll(async () => (await stato("camera.t1")).video, { timeout: 60_000 }).toBe(true);
  test.skip((await stato("camera.t9")).inVista, "su questo schermo il muro si vede tutto");
  await expect.poll(async () => (await stato("camera.t9")).video, { timeout: 60_000 }).toBe(true);

  /* Un quarto di minuto fuori vista, e si ferma: sul fotogramma, non al buio. */
  await expect
    .poll(async () => (await stato("camera.t9")).video, { timeout: 40_000, intervals: [1000] })
    .toBe(false);
  const ferma = await stato("camera.t9");
  expect(ferma.fermo).toBe(true);
  expect(ferma.foto).toBe(true);
  /* Quella che si vede non si e' fermata. */
  expect((await stato("camera.t1")).video).toBe(true);

  /* In vista, riparte. */
  await page.evaluate(() =>
    document.querySelector('#cam-grid .dm-cam[data-dm-entity="camera.t9"]').scrollIntoView(),
  );
  await expect
    .poll(async () => (await stato("camera.t9")).video, { timeout: 30_000, intervals: [500] })
    .toBe(true);
});
