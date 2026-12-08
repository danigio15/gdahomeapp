/* Il ponte finto delle foto della cornice, come in il-riposo-vivo-del-muro.spec.js. */
/* Il ponte finto: tiene le foto della cornice in memoria e risponde ai
 * quattro comandi come il ponte vero (`ponte/src/le-foto-del-riposo.js`). Le
 * foto sono paesaggi dipinti qui, su una tela. `amministra: false` e' chi
 * guarda e basta: caricare e togliere gli rispondono di no. */
export async function ilPonteDelleFoto(page, { quante = 0, amministra = true } = {}) {
  await page.evaluate(
    async ({ quante, amministra }) => {
      const tavolozze = [
        ["#f6c28b", "#f08a5d", "#b83b5e", "#6a2c70", "#2a1f3d"],
        ["#9ad0ec", "#5fa8d3", "#2e6f95", "#1b4965", "#0f2c3f"],
        ["#e8f1c8", "#a7c957", "#6a994e", "#386641", "#1f3b29"],
        ["#fde2e4", "#cdb4db", "#9d8fc4", "#5e548e", "#2f2850"],
      ];
      async function paesaggio(n, w, h) {
        const tela = new OffscreenCanvas(w, h);
        const x = tela.getContext("2d");
        const [cielo, sole, monti, vicini, lago] = tavolozze[n % tavolozze.length];
        const g = x.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, cielo);
        g.addColorStop(0.62, sole);
        g.addColorStop(1, monti);
        x.fillStyle = g;
        x.fillRect(0, 0, w, h);
        x.fillStyle = "rgba(255,250,235,.85)";
        x.beginPath();
        x.arc(w * (0.25 + 0.18 * n), h * 0.36, h * 0.09, 0, Math.PI * 2);
        x.fill();
        const fila = (colore, base, alto, onde, fase) => {
          x.fillStyle = colore;
          x.beginPath();
          x.moveTo(0, h);
          for (let i = 0; i <= 80; i += 1) {
            const t = i / 80;
            const y =
              base -
              alto *
                (0.5 + 0.5 * Math.sin(t * Math.PI * onde + fase)) *
                (0.7 + 0.3 * Math.sin(t * 9 + fase));
            x.lineTo(t * w, y);
          }
          x.lineTo(w, h);
          x.fill();
        };
        fila(monti, h * 0.72, h * 0.3, 3 + n, n);
        fila(vicini, h * 0.84, h * 0.2, 5 + n, n * 2);
        x.fillStyle = lago;
        x.fillRect(0, h * 0.86, w, h * 0.14);
        x.fillStyle = "rgba(255,255,255,.12)";
        for (let i = 0; i < 9; i += 1)
          x.fillRect(w * (0.1 + i * 0.09), h * (0.89 + (i % 3) * 0.03), w * 0.05, 2);
        const blob = await tela.convertToBlob({ type: "image/jpeg", quality: 0.86 });
        const byte = new Uint8Array(await blob.arrayBuffer());
        let s = "";
        for (let i = 0; i < byte.length; i += 0x8000)
          s += String.fromCharCode(...byte.subarray(i, i + 0x8000));
        return btoa(s);
      }
      const foto = [];
      for (let i = 0; i < quante; i += 1)
        foto.push({
          id: `fotofinta${String(i + 1).padStart(7, "0")}`,
          data: await paesaggio(i, 1600, 1000),
          mini: await paesaggio(i, 320, 200),
          quando: 1000 + i,
        });
      window.__FOTO_FINTE__ = foto;
      window.__DOMANDE_DEL_RIPOSO__ = [];
      class PonteFinto {
        static OPEN = 1;
        readyState = 1;
        constructor() {
          queueMicrotask(() => {
            this.onopen?.({});
            this.onmessage?.({ data: JSON.stringify({ type: "auth_ok" }) });
          });
        }
        send(grezzo) {
          const m = JSON.parse(grezzo);
          if (m.type === "auth") return;
          let risultato = null;
          let errore = null;
          if (m.type.startsWith("ponte/riposo/foto/")) window.__DOMANDE_DEL_RIPOSO__.push(m.type);
          const elenco = () =>
            foto.map((f) => ({
              id: f.id,
              tipo: "image/jpeg",
              peso: f.data.length,
              quando: f.quando,
              mini: true,
            }));
          if (m.type === "ponte/riposo/foto/elenco") risultato = { foto: elenco(), al_massimo: 60 };
          else if (m.type === "ponte/riposo/foto/leggi") {
            const f = foto.find((uno) => uno.id === m.foto);
            if (f) risultato = { foto: f.id, tipo: "image/jpeg", data: m.mini ? f.mini : f.data };
            else errore = { code: "not_found", message: "Questa foto non c'e'." };
          } else if (
            m.type === "ponte/riposo/foto/carica" ||
            m.type === "ponte/riposo/foto/togli"
          ) {
            if (!amministra)
              errore = {
                code: "unauthorized",
                message: "questo lo fa solo chi amministra la casa",
              };
            else if (m.type === "ponte/riposo/foto/carica") {
              const id = `caricata${String(foto.length + 1).padStart(8, "0")}`;
              foto.push({ id, data: m.data, mini: m.mini || m.data, quando: Date.now() });
              risultato = { id, tipo: m.tipo, peso: m.data.length };
            } else {
              const i = foto.findIndex((uno) => uno.id === m.foto);
              if (i >= 0) foto.splice(i, 1);
              risultato = { tolta: i >= 0 };
            }
          }
          queueMicrotask(() =>
            this.onmessage?.({
              data: JSON.stringify(
                errore
                  ? { id: m.id, type: "result", success: false, error: errore }
                  : { id: m.id, type: "result", success: true, result: risultato },
              ),
            }),
          );
        }
        close() {}
      }
      window.__DASHBOARDMODERN_BRIDGE_WS__ = PonteFinto;
      window.__DASHBOARDMODERN_HOSTED__ = true;
    },
    { quante, amministra },
  );
}
