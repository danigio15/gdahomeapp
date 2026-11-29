/* Chi ha firmato un APK: i certificati dentro la sua firma (v1, in
 * META-INF/*.RSA|DSA|EC), riconosciuti per impronta SHA-256.
 *
 * Serve per la WebView dei display senza root. Su Android una WebView nuova
 * si installa sopra quella di sistema solo se e' firmata con la stessa
 * chiave. Molti display (lo Shelly Wall Display: «userdebug, test-keys»)
 * hanno il sistema firmato con le chiavi di prova di Android, che sono
 * pubbliche: allora la WebView di Chromium (libera) firmata con la stessa
 * chiave si puo' mettere, senza root e senza che l'utente faccia niente.
 * Qui si legge solo: chi e' la chiave. */
import { createHash } from "node:crypto";
import { inflateRawSync } from "node:zlib";

/* Le chiavi di prova di Android (build/target/product/security), per
 * impronta SHA-256 del certificato. Sono pubbliche: le usa chi costruisce
 * Android senza chiavi sue. */
export const CHIAVI_DI_PROVA_DI_ANDROID = Object.freeze({
  C8A2E9BCCF597C2FB6DC66BEE293FC13F2FC47EC77BC6B2B0D52C11F51192AB8: "platform",
  A40DA80A59D170CAA950CF15C18C454D47A39B26989D8B640ECD745BA71BF5DC: "testkey",
  "28BBFE4A7B97E74681DC55C2FBB6CCB8D6C74963733F6AF6AE74D8C3A6E879FD": "shared",
  "465983F7791F2ABEB43EA2CBDC7F21A8260B72BC08A55C839FC1A43BC741A81E": "media",
});

/* I file di un archivio zip (un APK), dalla directory centrale. */
function vociDelloZip(zip) {
  let fine = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i -= 1)
    if (zip.readUInt32LE(i) === 0x06054b50) {
      fine = i;
      break;
    }
  if (fine < 0) return [];
  const quante = zip.readUInt16LE(fine + 10);
  let p = zip.readUInt32LE(fine + 16);
  const voci = [];
  for (let k = 0; k < quante && p + 46 <= zip.length; k += 1) {
    if (zip.readUInt32LE(p) !== 0x02014b50) break;
    const metodo = zip.readUInt16LE(p + 10);
    const compressa = zip.readUInt32LE(p + 20);
    const lNome = zip.readUInt16LE(p + 28);
    const lExtra = zip.readUInt16LE(p + 30);
    const lNota = zip.readUInt16LE(p + 32);
    const locale = zip.readUInt32LE(p + 42);
    const nome = zip.toString("utf8", p + 46, p + 46 + lNome);
    voci.push({ nome, metodo, compressa, locale });
    p += 46 + lNome + lExtra + lNota;
  }
  return voci;
}

function datiDellaVoce(zip, voce) {
  const p = voce.locale;
  if (zip.readUInt32LE(p) !== 0x04034b50) return null;
  const inizio = p + 30 + zip.readUInt16LE(p + 26) + zip.readUInt16LE(p + 28);
  const grezzi = zip.subarray(inizio, inizio + voce.compressa);
  if (voce.metodo === 0) return grezzi;
  if (voce.metodo === 8) return inflateRawSync(grezzi);
  return null;
}

/* I certificati X.509 dentro un blocco PKCS#7: ogni SEQUENCE lunga (30 82)
 * che comincia con un'altra SEQUENCE (il TBSCertificate) e' un candidato. */
function certificatiDentro(blocco) {
  const trovati = [];
  for (let i = 0; i + 8 < blocco.length; i += 1) {
    if (blocco[i] !== 0x30 || blocco[i + 1] !== 0x82) continue;
    const lunga = (blocco[i + 2] << 8) | blocco[i + 3];
    if (lunga < 300 || i + 4 + lunga > blocco.length) continue;
    if (blocco[i + 4] !== 0x30 || blocco[i + 5] !== 0x82) continue;
    trovati.push(blocco.subarray(i, i + 4 + lunga));
  }
  return trovati;
}

/**
 * Le firme di un APK: `[{ file, impronta, chiave }]`, dove `chiave` e' il
 * nome della chiave di prova di Android se l'impronta e' una di quelle, o
 * "" se e' una chiave del produttore. Vuoto se l'APK non ha una firma v1.
 */
export function firmeDellApk(apk) {
  const firme = [];
  for (const voce of vociDelloZip(apk)) {
    if (!/^META-INF\/[^/]+\.(RSA|DSA|EC)$/i.test(voce.nome)) continue;
    const blocco = datiDellaVoce(apk, voce);
    if (!blocco) continue;
    for (const cert of certificatiDentro(blocco)) {
      const impronta = createHash("sha256").update(cert).digest("hex").toUpperCase();
      firme.push({ file: voce.nome, impronta, chiave: CHIAVI_DI_PROVA_DI_ANDROID[impronta] || "" });
    }
  }
  /* Un certificato puo' contenerne altri (gli emittenti): conta il primo
   * riconosciuto, o il primo. */
  return firme;
}

/** Due parole su chi ha firmato: per l'analisi e la verifica. */
export function chiHaFirmato(firme) {
  const nota = firme.find((f) => f.chiave);
  if (nota) return `chiave di prova di Android «${nota.chiave}» (pubblica)`;
  if (firme.length) return `chiave del produttore (${firme[0].impronta.slice(0, 16)}…)`;
  return "firma non letta";
}
