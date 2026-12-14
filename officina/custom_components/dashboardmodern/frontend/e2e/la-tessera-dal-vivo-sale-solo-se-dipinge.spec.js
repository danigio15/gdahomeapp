/* «Sto avendo problema solo su queste tre telecamere: non si riescono a
 * vedere. L'immagine va e viene.»
 *
 * Nella griglia dal vivo tre riquadri restavano blu scuro: il fondo del video
 * sopra un'istantanea che c'era. La tessera dava il video per partito
 * all'evento `playing` del lettore, che suona anche quando di immagini non ne
 * arrivano — una trattativa che porta solo l'audio, un flusso che il browser
 * non sa decodificare. Poi la connessione cadeva, tornava la foto, dopo un
 * minuto si riprovava: va e viene.
 *
 * Qui dall'altra parte c'è una connessione VERA, nella stessa pagina, che fa
 * la parte della telecamera per la strada di Home Assistant:
 *
 *   · solo audio → il video non sale mai sopra la foto, e la telecamera non
 *     si rinegozia a ogni giro;
 *   · video promesso e mai mandato → lo stesso;
 *   · audio e video → il video sale, e dentro ci sono immagini.
 *
 * Con `FOTO_TESSERE=<cartella>` fotografa la griglia.
 */
import { expect, test } from "@playwright/test";
import { bootNamespacedDashboard } from "./helpers/namespaced-dashboard.js";

const ADESSO = "2026-10-25T12:30:00Z";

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
  visibility: { home: true },
};

const OCCHIO = {
  attiva: true,
  titolo: "Casa",
  riquadri: [{ id: "r1", tipo: "telecamere" }],
  telecamere: [
    { entity: "camera.giardino", nome: "Giardino", vivo: true },
    { entity: "camera.garage", nome: "Garage", vivo: false },
  ],
};

test.use({
  launchOptions: {
    args: [
      "--disable-features=WebRtcHideLocalIpsWithMdns",
      "--autoplay-policy=no-user-gesture-required",
    ],
  },
});

const scena = (colore) =>
  `<svg xmlns='http://www.w3.org/2000/svg' width='640' height='360'><rect width='640' height='360' fill='${colore}'/><rect x='80' y='150' width='200' height='140' fill='#e2e8f0' opacity='.8'/><rect y='290' width='640' height='70' fill='#111827'/></svg>`;

async function avvia(page, testInfo, modo) {
  test.setTimeout(150_000);
  await page.addInitScript(() => {
    window.__GDAHOME_PREMIUM__ = true;
  });
  await page.route("https://**", (route) => route.fulfill({ status: 200, body: "" }));
  await page.route("**/api/camera_proxy/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: scena(route.request().url().includes("giardino") ? "#3f6d4e" : "#475569"),
    }),
  );
  await bootNamespacedDashboard(page, "dashboard.html", testInfo, SEME);
  await page.waitForFunction(() => window.__DASHBOARDMODERN_RUNTIME_ROOT__?.ready === true, null, {
    timeout: 60000,
  });
  await page.locator("#setup-wizard").evaluateAll((nodi) => nodi.forEach((n) => n.remove()));
  await page.evaluate(
    ({ modo, occhio }) => {
      window.__chiesti = [];
      window.__go2rtcFinti = [];

      /* La parte della telecamera: una connessione vera che risponde all'offerta. */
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
            /* Una sottoscrizione resta in ascolto: qui ogni domanda ha una
             * risposta sola, e chi l'ha avuta non ne aspetta altre. */
            delete attese[messaggio.id];
            gestore?.({ id: messaggio.id, type: "result", ...detto });
          };
          if (messaggio.type === "camera/capabilities")
            setTimeout(
              () =>
                consegna({
                  success: true,
                  result: {
                    frontend_stream_types:
                      messaggio.entity_id === "camera.giardino" ? ["web_rtc"] : [],
                  },
                }),
              5,
            );
          /* Il dialetto vecchio di Home Assistant: una domanda, una risposta
           * con la answer intera. Quello nuovo qui «non lo si conosce», e la
           * plancia ripiega da sola su questo. */ else if (
            messaggio.type === "camera/web_rtc_offer"
          )
            rispondi(messaggio.offer).then(
              (answer) => consegna({ success: true, result: { answer } }),
              (errore) =>
                consegna({ success: false, error: { code: "no", message: String(errore) } }),
            );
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
      for (const nome of ["giardino", "garage"])
        stati[`camera.${nome}`] = {
          entity_id: `camera.${nome}`,
          /* «streaming»: una telecamera sveglia, che ha dodici secondi per
           * farsi vedere e non venticinque. */
          state: "streaming",
          attributes: {
            friendly_name: nome,
            entity_picture: `/api/camera_proxy/camera.${nome}?token=x`,
          },
        };
      window.__HASS__ = { states: { ...(window.__HASS__?.states || {}), ...stati } };
      localStorage.setItem("cd_occhio", JSON.stringify(occhio));
      window.applyStates?.();
      window.dispatchEvent(new CustomEvent("dashboardmodern:states-ready"));

      /* Il difetto della segnalazione, guardato di continuo: il video sopra
       * la foto, e dentro nessuna immagine. */
      window.__nero = 0;
      window.__acceso = 0;
      setInterval(() => {
        const cornice = document.querySelector('#dm-occhio .oc-cam[data-oc-cam="camera.giardino"]');
        const video = cornice?.querySelector("video.dm-cam-video");
        if (cornice?.dataset.dmVideo !== "on") return;
        window.__acceso += 1;
        if (!(video?.videoWidth > 0)) window.__nero += 1;
      }, 25);
    },
    { modo, occhio: OCCHIO },
  );
  await expect(page.locator("#cd-boot-overlay")).toHaveCount(0, { timeout: 30_000 });
  await expect(page.locator("#dm-occhio .oc-riquadro")).toHaveCount(1, { timeout: 20_000 });
  await page.locator('#dm-occhio .oc-riquadro[data-tipo="telecamere"]').click();
  await expect(page.locator("#dm-occhio .oc-cam")).toHaveCount(2);
}

const tessera = (page) => page.locator('#dm-occhio .oc-cam[data-oc-cam="camera.giardino"]');

const guarda = (page) =>
  page.evaluate(() => {
    const cornice = document.querySelector('#dm-occhio .oc-cam[data-oc-cam="camera.giardino"]');
    const video = cornice?.querySelector("video.dm-cam-video");
    const foto = cornice?.querySelector("img[data-oc-foto]");
    return {
      video: cornice?.dataset.dmVideo === "on",
      largo: video?.videoWidth || 0,
      tracce: (video?.srcObject?.getTracks?.() || []).map((t) => t.kind).sort(),
      foto: foto?.dataset.dmCameraState || "",
      offerte: window.__chiesti.filter((m) => m.type === "camera/web_rtc_offer").length,
      collegata: window.__go2rtcFinti.some((pc) => pc.connectionState === "connected"),
      nero: window.__nero,
      acceso: window.__acceso,
    };
  });

async function fotografa(page, nome, testInfo) {
  const cartella = process.env.FOTO_TESSERE;
  if (!cartella) return;
  await page.screenshot({
    path: `${cartella}/${nome}-${testInfo.project.name}.png`,
    animations: "disabled",
  });
}

for (const [modo, detto] of [
  ["audio", "arriva solo l'audio"],
  ["video-fermo", "il video è promesso e non arriva mai"],
]) {
  test(`${detto}: il video non sale sopra la foto, e non si riprova a ogni giro`, async ({
    page,
  }, testInfo) => {
    await avvia(page, testInfo, modo);
    /* La trattativa riesce davvero: collegata, con le sue tracce. */
    await expect.poll(async () => (await guarda(page)).collegata, { timeout: 20_000 }).toBe(true);
    await expect.poll(async () => (await guarda(page)).foto, { timeout: 20_000 }).toBe("ready");
    /* Per tutto il tempo che la telecamera ha per farsi vedere, e oltre: la
     * foto resta in vista, il video non le sale mai sopra. */
    await page.waitForTimeout(16_000);
    const dopo = await guarda(page);
    expect(dopo.nero, "il fondo del video sopra la foto, senza immagini").toBe(0);
    expect(dopo.video).toBe(false);
    expect(dopo.foto).toBe("ready");
    await expect(tessera(page).locator("img[data-oc-foto]")).toBeVisible();
    await fotografa(page, modo, testInfo);
    /* E non si rinegozia: la griglia ripassa le tessere ogni pochi secondi,
     * ma quella telecamera resta alle istantanee. */
    await page.waitForTimeout(8_000);
    const poi = await guarda(page);
    expect(poi.offerte).toBe(1);
    expect(poi.nero).toBe(0);
  });
}

test("arrivano audio e video: il video sale sopra la foto, con le immagini dentro", async ({
  page,
}, testInfo) => {
  await avvia(page, testInfo, "video");
  await expect.poll(async () => (await guarda(page)).video, { timeout: 25_000 }).toBe(true);
  const s = await guarda(page);
  expect(s.largo).toBeGreaterThan(0);
  expect(s.tracce).toContain("video");
  await page.waitForTimeout(4_000);
  const dopo = await guarda(page);
  /* Mai un attimo di video acceso senza immagini, e resta acceso. */
  expect(dopo.nero).toBe(0);
  expect(dopo.video).toBe(true);
  expect(dopo.offerte).toBe(1);
  await fotografa(page, "video", testInfo);
});
