/* La Sicurezza in due linguette: Centrale antifurto e Telecamere.
 *
 * «Nella sezione sicurezza prevedi un tab in alto che è centrale antifurto e
 * lì metti queste cose: non mischiamo tutto con telecamere.» La pagina resta
 * una; le linguette dicono che cosa si vede. In «Sposta e nascondi» si vede
 * tutto, e chi le telecamere nella Sicurezza non le vuole non ha linguette.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

import {
  ilPezzoSiVede,
  linguetteDaMostrare,
  linguetteDellaSicurezza,
  vistaDellaSicurezza,
} from "../src/sections/security-showcase-section.js";

const QUI = dirname(fileURLToPath(import.meta.url));
const sorgente = readFileSync(
  join(QUI, "..", "src", "sections", "security-showcase-section.js"),
  "utf8",
);

test("la vista: antifurto se non si sa, e sempre antifurto senza telecamere", () => {
  assert.equal(vistaDellaSicurezza(""), "antifurto");
  assert.equal(vistaDellaSicurezza("qualcosa"), "antifurto");
  assert.equal(vistaDellaSicurezza("telecamere"), "telecamere");
  assert.equal(vistaDellaSicurezza("telecamere", { telecamere: false }), "antifurto");
});

test("le due linguette, con quella scelta e i loro conti", () => {
  const html = linguetteDellaSicurezza({
    vista: "telecamere",
    daGuardare: 2,
    telecamere: 3,
    vive: 1,
  });
  assert.match(
    html,
    /data-dm-sec-scheda="antifurto" aria-selected="false">.*<b>Centrale antifurto<\/b>/,
  );
  assert.match(html, /data-dm-sec-scheda="telecamere" aria-selected="true">.*<b>Telecamere<\/b>/);
  assert.match(html, /class="dm-sec-scheda-conto" data-stato="allarme" title="2 da guardare">2</);
  assert.match(html, /class="dm-sec-scheda-conto" data-stato="vive">3</);
  /* Niente da guardare, nessuna telecamera: nessun conto. */
  const quieta = linguetteDellaSicurezza({ vista: "antifurto" });
  assert.doesNotMatch(quieta, /dm-sec-scheda-conto/);
});

test("ogni linguetta nasconde l'altra, e in «Sposta e nascondi» si vede tutto", () => {
  assert.match(
    sorgente,
    /html:not\(\[data-dm-modifica\]\) #page-security \.dm-sec-shell\[data-dm-sec-vista="antifurto"\]>\.dm-sec-cctv/,
  );
  assert.match(
    sorgente,
    /\[data-dm-sec-vista="telecamere"\]>:not\(\.dm-sec-mast\):not\(\.dm-sec-schede\):not\(\.dm-sec-cctv\)\{display:none!important\}/,
  );
  assert.match(
    sorgente,
    /html\[data-dm-modifica\] #page-security \.dm-sec-schede\{display:none!important\}/,
  );
  /* La barra e' una testata per «Sposta e nascondi»: `nav` e `sub-tabs`. */
  assert.match(
    sorgente,
    /barra = doc\.createElement\("nav"\);\n\s*barra\.className = "dm-sec-schede sub-tabs";/,
  );
  /* La scelta si ricorda, e il muro tornato visibile chiede i fotogrammi. */
  assert.match(sorgente, /const CHIAVE_DELLA_VISTA = "cd_sicurezza_vista";/);
  assert.match(sorgente, /if \(state\.vista === "telecamere"\) requestCameraFrames\(\);/);
});

/* «Se la centrale antifurto non è configurata il tab deve scomparire.» */
test("senza centrale niente linguette: restano le telecamere, subito", () => {
  assert.deepEqual(linguetteDaMostrare("antifurto", { telecamere: true, centrale: false }), {
    vista: "telecamere",
    linguette: false,
  });
  /* Con tutte e due si sceglie, e la scelta e' quella ricordata. */
  assert.deepEqual(linguetteDaMostrare("telecamere", { telecamere: true, centrale: true }), {
    vista: "telecamere",
    linguette: true,
  });
  assert.deepEqual(linguetteDaMostrare("", { telecamere: true, centrale: true }), {
    vista: "antifurto",
    linguette: true,
  });
  /* Senza telecamere resta la centrale, com'era; e senza niente, pure. */
  assert.deepEqual(linguetteDaMostrare("telecamere", { telecamere: false, centrale: true }), {
    vista: "antifurto",
    linguette: false,
  });
  assert.deepEqual(linguetteDaMostrare("", { telecamere: false, centrale: false }), {
    vista: "antifurto",
    linguette: false,
  });
});

test("un pezzo si vede se nessuno l'ha nascosto, in nessuno dei tre modi", () => {
  const pezzo = (cosa = {}) => ({
    hidden: false,
    style: { display: "" },
    hasAttribute: () => false,
    ...cosa,
  });
  assert.equal(ilPezzoSiVede(pezzo()), true);
  assert.equal(ilPezzoSiVede(pezzo({ hidden: true })), false);
  /* Il guscio, per la centrale non mappata. */
  assert.equal(ilPezzoSiVede(pezzo({ style: { display: "none" } })), false);
  /* «Sposta e nascondi». */
  assert.equal(
    ilPezzoSiVede(pezzo({ hasAttribute: (nome) => nome === "data-dm-nascosto" })),
    false,
  );
  assert.equal(ilPezzoSiVede(null), false);
  /* La scelta ricordata non si tocca, e i pezzi vuoti restano nascosti come
   * sotto la linguetta «Telecamere». */
  assert.match(sorgente, /if \(siVedono\) shell\.dataset\.dmSecVista = vista;/);
  assert.match(sorgente, /state\.vista = scelta;/);
});
