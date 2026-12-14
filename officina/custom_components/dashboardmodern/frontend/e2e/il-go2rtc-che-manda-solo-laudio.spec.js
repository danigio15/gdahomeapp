/* «Ho messo l'indirizzo di go2rtc ma vedo nero.»
 *
 * go2rtc dà a chi guarda solo quello che il suo browser sa leggere. Una
 * telecamera in H.265, a un browser che non lo legge, resta senza video; se
 * l'audio invece si capisce la risposta arriva lo stesso, la connessione si
 * collega, e dentro c'è solo il suono. Il popup toglieva il velo e restava
 * nero, senza passare alla strada dopo.
 *
 * Qui dall'altra parte c'è una connessione VERA, nella stessa pagina, che fa
 * la parte di go2rtc: prende l'offerta del popup e risponde come lui — una
 * volta col solo audio, una volta con audio e video. Non è una risposta
 * scritta a mano: la scrive il browser, e il video (quando c'è) sono
 * fotogrammi che arrivano davvero.
 *
 *   · solo audio  → il popup non resta sul video nero: lascia la strada alla
 *                   successiva, e quella telecamera non si riprova dritta;
 *   · video promesso e mai mandato → il popup aspetta col suo tempo, scende
 *                   alla strada dopo, e la volta dopo non ci riprova;
 *   · audio+video → il video si vede, come prima.
 *
 * Con `FOTO_NERO=<cartella>` fotografa il popup nei due casi.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const SEME = {
  schema_version: 4,
  sections: {
    rooms: [{ id: "r1", name: "Giardino", icon: "🌳", metadata: {} }],
    cameras: [{ id: "cam1", name: "Giardino", entity: "camera.giardino" }],
    appliances: [],
    loads: [],
    lights: [],
    climate: [],
    ev: [],
    covers: [],
    pool: {},
    irrigation: { zones: [] },
    energy: {},
    entityOverrides: {},
  },
  visibility: { home: true, security: true },
};

/* Gli indirizzi di casa detti per quello che sono: di serie il browser li
 * nasconde dietro un nome `.local`, che in una pagina sola con se stessa non
 * serve e in una macchina di prova senza rete non si risolve. */
test.use({
  launchOptions: {
    args: [
      "--disable-features=WebRtcHideLocalIpsWithMdns",
      "--autoplay-policy=no-user-gesture-required",
    ],
  },
});

async function avvia(page, testInfo, modo) {
  test.setTimeout(150_000);
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60000,
  });
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.evaluate((modo) => {
    window.__chiesti = [];
    window.__go2rtcFinti = [];

    /* La parte di go2rtc: una connessione vera che risponde all'offerta. */
    async function rispondi(offerta) {
      const pc = new RTCPeerConnection({ iceServers: [] });
      window.__go2rtcFinti.push(pc);
      await pc.setRemoteDescription({ type: "offer", sdp: offerta });
      const flusso = new MediaStream();
      for (const verso of pc.getTransceivers()) {
        const tipo = verso.receiver.track.kind;
        let traccia = null;
        if (tipo === "audio") {
          const suono = new AudioContext();
          const uscita = suono.createMediaStreamDestination();
          const nota = suono.createOscillator();
          const piano = suono.createGain();
          piano.gain.value = 0.0001;
          nota.connect(piano).connect(uscita);
          nota.start();
          traccia = uscita.stream.getAudioTracks()[0];
        } else if (tipo === "video" && modo === "video-fermo") {
          /* Il video promesso e mai mandato: una tela da cui non esce nessun
           * fotogramma. */
          const tela = document.createElement("canvas");
          tela.width = 320;
          tela.height = 180;
          traccia = tela.captureStream(0).getVideoTracks()[0];
        } else if (tipo === "video" && modo === "video") {
          const tela = document.createElement("canvas");
          tela.width = 320;
          tela.height = 180;
          const penna = tela.getContext("2d");
          let giro = 0;
          setInterval(() => {
            giro += 1;
            penna.fillStyle = "#1f7a4d";
            penna.fillRect(0, 0, 320, 180);
            penna.fillStyle = "#f4e7a1";
            penna.fillRect((giro * 6) % 320, 60, 60, 60);
          }, 60);
          traccia = tela.captureStream(15).getVideoTracks()[0];
        }
        /* Quello che go2rtc non sa dare resta fermo: è la sua risposta a una
         * telecamera di cui capisce l'audio e non il video. */
        if (!traccia) continue;
        await verso.sender.replaceTrack(traccia);
        verso.sender.setStreams(flusso);
        verso.direction = "sendonly";
      }
      await pc.setLocalDescription(await pc.createAnswer());
      if (pc.iceGatheringState !== "complete")
        await new Promise((fatto) => {
          const guarda = () => pc.iceGatheringState === "complete" && fatto();
          pc.addEventListener("icegatheringstatechange", guarda);
          setTimeout(fatto, 1500);
        });
      return pc.localDescription.sdp;
    }

    const finto = {
      readyState: 1,
      send(testo) {
        const messaggio = JSON.parse(testo);
        window.__chiesti.push(messaggio);
        const consegna = (detto) => {
          const attese = eval("pendingWsCallbacks");
          const gestore = attese[messaggio.id];
          delete attese[messaggio.id];
          gestore?.({ id: messaggio.id, type: "result", ...detto });
        };
        if (messaggio.type === "ponte/go2rtc/stato")
          setTimeout(
            () =>
              consegna({ success: true, result: { acceso: true, telecamere: messaggio.entita } }),
            5,
          );
        else if (messaggio.type === "ponte/go2rtc/offerta")
          rispondi(messaggio.offer).then(
            (answer) => consegna({ success: true, result: { answer } }),
            (errore) =>
              consegna({
                success: false,
                error: { code: "go2rtc-ha-detto-no", message: String(errore) },
              }),
          );
        else if (messaggio.type === "camera/capabilities")
          setTimeout(() => consegna({ success: true, result: { frontend_stream_types: [] } }), 5);
        else if (typeof messaggio.id === "number")
          setTimeout(
            () =>
              consegna({
                success: false,
                error: { code: "unknown_command", message: "Unknown command." },
              }),
            5,
          );
      },
      close() {},
      addEventListener() {},
      removeEventListener() {},
    };
    window.__socketFinto = finto;
    eval(
      "ws = window.__socketFinto; if (typeof pendingWsCallbacks !== 'object' || !pendingWsCallbacks) pendingWsCallbacks = {};",
    );

    const stati = eval("_RAW_STATES");
    stati["camera.giardino"] = {
      entity_id: "camera.giardino",
      state: "idle",
      attributes: { friendly_name: "Giardino" },
    };
    window.applyStates?.();
    const content = document.createElement("div");
    content.id = "prova-popup";
    content.style.cssText =
      "position:fixed;left:0;top:0;width:420px;z-index:9999;background:#0b1220";
    document.body.append(content);
    /* Il «nero» della segnalazione, guardato di continuo: il video del WebRTC
     * con un flusso addosso, il velo tolto, e nessuna immagine. */
    window.__nero = 0;
    setInterval(() => {
      const video = content.querySelector("#cam-video");
      const velo = content.querySelector("#cam-video-loader");
      if (video?.srcObject && velo?.classList.contains("hidden") && !(video.videoWidth > 0))
        window.__nero += 1;
    }, 25);
  }, modo);
}

const apri = (page) =>
  page.evaluate(() => {
    window
      .dmCamOpen(
        { id: "cam1", name: "Giardino", entity: "camera.giardino" },
        "Giardino",
        document.getElementById("prova-popup"),
      )
      .catch(() => {});
  });

/* Com'è il popup adesso: se c'è il video del WebRTC, se il velo è ancora su,
 * e se dentro ci sono immagini. Il «nero» della segnalazione è: video sì,
 * velo no, immagini no. */
const guarda = (page) =>
  page.evaluate(() => {
    const content = document.getElementById("prova-popup");
    const video = content.querySelector("#cam-video");
    const velo = content.querySelector("#cam-video-loader");
    return {
      video: Boolean(video),
      velo: Boolean(velo && !velo.classList.contains("hidden")),
      immagini: Boolean(video && video.videoWidth > 0),
      conFlusso: Boolean(video?.srcObject),
      offerte: window.__chiesti.filter((uno) => uno.type === "ponte/go2rtc/offerta").length,
    };
  });

async function fotografa(page, nome, testInfo) {
  const cartella = process.env.FOTO_NERO;
  if (!cartella) return;
  await page.locator("#prova-popup").screenshot({
    path: `${cartella}/${nome}-${testInfo.project.name}.png`,
    animations: "disabled",
  });
}

test("go2rtc risponde col solo audio: il popup non resta nero", async ({ page }, testInfo) => {
  await avvia(page, testInfo, "solo-audio");
  await apri(page);
  /* L'offerta parte, e go2rtc risponde. */
  await expect.poll(async () => (await guarda(page)).offerte, { timeout: 30_000 }).toBe(1);
  /* Il popup lascia il WebRTC: il suo video non c'è più, c'è la strada dopo
   * (o, in questa casa finta dove non ce n'è nessuna, il messaggio). */
  await expect.poll(async () => (await guarda(page)).video, { timeout: 30_000 }).toBe(false);
  /* E in nessun momento è stato «video sì, velo no, immagini no». */
  expect(await page.evaluate(() => window.__nero)).toBe(0);
  await fotografa(page, "solo-audio", testInfo);

  /* Riaperta, questa telecamera non si riprova dritta: non parte un'altra
   * offerta verso go2rtc. */
  await apri(page);
  await page.waitForTimeout(1500);
  expect((await guarda(page)).offerte).toBe(1);
});

test("go2rtc promette il video e non lo manda: una volta sola", async ({ page }, testInfo) => {
  await avvia(page, testInfo, "video-fermo");
  await apri(page);
  await expect.poll(async () => (await guarda(page)).offerte, { timeout: 30_000 }).toBe(1);
  /* Qui non si può sapere prima: il popup aspetta le immagini col suo tempo,
   * e quando non arrivano lascia la strada alla successiva. */
  await expect.poll(async () => (await guarda(page)).video, { timeout: 30_000 }).toBe(false);
  /* Ma la volta dopo non rifà gli stessi secondi: niente offerta nuova. */
  await apri(page);
  await page.waitForTimeout(1500);
  expect((await guarda(page)).offerte).toBe(1);
});

test("go2rtc risponde con audio e video: il video si vede", async ({ page }, testInfo) => {
  await avvia(page, testInfo, "video");
  await apri(page);
  await expect.poll(async () => (await guarda(page)).immagini, { timeout: 30_000 }).toBe(true);
  await expect.poll(async () => (await guarda(page)).velo, { timeout: 10_000 }).toBe(false);
  const stato = await guarda(page);
  expect(stato.video).toBe(true);
  expect(stato.conFlusso).toBe(true);
  await fotografa(page, "con-video", testInfo);
});
