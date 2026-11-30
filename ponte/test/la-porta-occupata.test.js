/* «Da ieri non mi fa piu' accedere: 502 Bad Gateway.» L'add-on gira con la
 * rete della macchina (`host_network`): se la porta dell'app la tiene gia' un
 * altro programma, prima l'avvio si fermava li' e la console — la porta da
 * cui Home Assistant apre plancia e configurazione — non si apriva mai. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { alzaIlPonte, laPaginaDelGuasto, laPortaNonSiApre } from "../src/index.js";

test("con la porta dell'app occupata la console si apre lo stesso", async () => {
  const occupante = createServer(() => {});
  await new Promise((ok) => occupante.listen(0, "0.0.0.0", ok));
  const occupata = occupante.address().port;
  const cartella = mkdtempSync(join(tmpdir(), "ponte-porta-"));
  const prima = {
    casa: process.env.PONTE_CASA,
    supervisor: process.env.PONTE_SUPERVISOR,
    quadro: process.env.PONTE_QUADRO_DOVE,
  };
  /* Nessuna casa vera: porte chiuse di questa macchina. */
  process.env.PONTE_CASA = "http://127.0.0.1:9";
  process.env.PONTE_SUPERVISOR = "http://127.0.0.1:9";
  process.env.PONTE_QUADRO_DOVE = "http://127.0.0.1:9";
  let avviato = null;
  try {
    avviato = await alzaIlPonte({
      cartella,
      portaDellApp: occupata,
      portaDellaConsole: 0,
      dispositiviMassimi: 3,
      chiaveDelleLicenze: "",
      minutiDelCodice: 5,
      giorniDiSilenzio: 90,
      registro: "errore",
      console: fileURLToPath(new URL("../console", import.meta.url)),
      proxyDellIngress: ["127.0.0.1"],
    });
    assert.ok(avviato.console.listening, "la console deve aprirsi anche senza la porta dell'app");
    assert.equal(avviato.app.listening, false);
    const risposta = await fetch(`http://127.0.0.1:${avviato.console.address().port}/`);
    assert.notEqual(risposta.status, 502);
  } finally {
    await avviato?.abbassa();
    await new Promise((ok) => occupante.close(ok));
    rmSync(cartella, { recursive: true, force: true });
    for (const [chiave, nome] of [
      ["casa", "PONTE_CASA"],
      ["supervisor", "PONTE_SUPERVISOR"],
      ["quadro", "PONTE_QUADRO_DOVE"],
    ]) {
      if (prima[chiave] === undefined) delete process.env[nome];
      else process.env[nome] = prima[chiave];
    }
  }
});

test("la porta occupata si dice con la cosa da fare", () => {
  const detto = laPortaNonSiApre(8098, Object.assign(new Error("x"), { code: "EADDRINUSE" }));
  assert.match(detto, /8098/);
  assert.match(detto, /porta_app/);
  assert.match(laPortaNonSiApre(8098, new Error("boh")), /boh/);
});

test("la pagina del guasto dice il perche', senza lasciar passare HTML", () => {
  const pagina = laPaginaDelGuasto(new Error("<script>x</script> rotto"));
  assert.match(pagina, /GdAHome non e' partito/);
  assert.match(pagina, /&lt;script&gt;x&lt;\/script&gt; rotto/);
  assert.ok(!pagina.includes("<script>x"));
});
