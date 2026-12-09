/* Il nuovo aspetto 2.0, «tenue»: acceso di serie dalla 2.0, «classico» per
 * la plancia di prima, e ogni regola dipende dalla scelta. */
import assert from "node:assert/strict";
import test from "node:test";
import {
  ASPETTI,
  CSS,
  OGGETTO_DELLA_PAGINA,
  ASPETTO_DI_SERIE,
  applicaLAspetto,
  aspettoDaRicordo,
  aspettoValido,
  senzaEmojiInTesta,
} from "../src/sections/il-nuovo-aspetto-section.js";
import { haOggettoWidget } from "../src/core/oggetti-widget.js";

test("gli aspetti che esistono sono uno: «tenue»", () => {
  assert.deepEqual([...ASPETTI], ["tenue"]);
  assert.equal(aspettoValido(" Tenue "), "tenue");
  assert.equal(aspettoValido("sobrio"), "");
  assert.equal(aspettoValido("colori"), "");
  assert.equal(aspettoValido(""), "");
  assert.equal(aspettoValido(null), "");
  assert.equal(aspettoValido("vetro"), "");
});

test("di serie e' «tenue»; «classico» e' la plancia di prima", () => {
  assert.equal(ASPETTO_DI_SERIE, "tenue");
  assert.equal(aspettoDaRicordo(null), "tenue");
  assert.equal(aspettoDaRicordo(""), "tenue");
  assert.equal(aspettoDaRicordo("tenue"), "tenue");
  assert.equal(aspettoDaRicordo(" Classico "), "");
  /* Le proposte scartate, rimaste scritte su qualche schermo, tornano a quello di serie. */
  assert.equal(aspettoDaRicordo("sobrio"), "tenue");
  assert.equal(aspettoDaRicordo("vetro"), "tenue");
});

test("applicaLAspetto mette e toglie l'attributo", () => {
  const attributi = new Map();
  const documento = {
    documentElement: {
      setAttribute: (k, v) => attributi.set(k, v),
      removeAttribute: (k) => attributi.delete(k),
    },
  };
  assert.equal(applicaLAspetto("tenue", documento), "tenue");
  assert.equal(attributi.get("data-dm-aspetto"), "tenue");
  assert.equal(applicaLAspetto("", documento), "");
  assert.equal(attributi.has("data-dm-aspetto"), false);
});

test("ogni pagina ha un oggetto disegnato", () => {
  for (const [pagina, chiave] of Object.entries(OGGETTO_DELLA_PAGINA))
    assert.ok(haOggettoWidget(chiave), `${pagina}: ${chiave}`);
});

test("l'emoji in testa a un pulsante si toglie, la scritta resta", () => {
  assert.deepEqual(senzaEmojiInTesta("📊 Report"), { emoji: "📊", resto: "Report" });
  assert.deepEqual(senzaEmojiInTesta("⚡ Istantanea"), { emoji: "⚡", resto: "Istantanea" });
  assert.deepEqual(senzaEmojiInTesta("🌡️ Temperature"), { emoji: "🌡️", resto: "Temperature" });
  assert.deepEqual(senzaEmojiInTesta("Spegni tutte"), { emoji: "", resto: "Spegni tutte" });
});

/* Le virgole che separano i selettori, non quelle dentro `:is(…)`. */
function fuoriDalleParentesi(selettore) {
  const parti = [];
  let profondita = 0;
  let parte = "";
  for (const c of selettore) {
    if (c === "(") profondita += 1;
    if (c === ")") profondita -= 1;
    if (c === "," && profondita === 0) {
      parti.push(parte);
      parte = "";
    } else parte += c;
  }
  parti.push(parte);
  return parti;
}

test("ogni regola del foglio dipende dall'aspetto scelto", () => {
  /* Senza `data-dm-aspetto` la plancia di oggi non cambia di un pixel. */
  const senza = CSS.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media[^{]*\{/g, "");
  for (const blocco of senza.split("}")) {
    const selettore = blocco.split("{")[0].trim();
    if (!selettore) continue;
    for (const parte of fuoriDalleParentesi(selettore))
      assert.match(parte.trim(), /^html\[data-dm-aspetto\]/, parte);
  }
});

test("il flusso dell'Energia resta quello di oggi", () => {
  /* «I cerchi dell'energia li hai cambiati, non mi piace.» */
  assert.doesNotMatch(CSS, /\.node/);
  /* Le scritte cambiano dappertutto, fuori dal flusso. */
  assert.match(CSS, /:not\(:is\(\.flow-stage,\.flow-stage \*\)\)/);
});

test("i caratteri: Oswald e Share Tech Mono portano a Inter, il flusso resta Oswald", async () => {
  const { caratteriDellAspetto } = await import("../src/sections/il-nuovo-aspetto-section.js");
  const { existsSync } = await import("node:fs");
  assert.equal(caratteriDellAspetto(""), "");
  assert.equal(caratteriDellAspetto("javascript:alert(1)/"), "");
  assert.equal(caratteriDellAspetto("./fonts"), "", "la cartella finisce con la barra");
  const regole = caratteriDellAspetto("https://casa.example/vendor/fonts/");
  assert.match(
    regole,
    /font-family:'Oswald';[^}]*font-weight:700;src:url\(https:\/\/casa\.example\/vendor\/fonts\/inter-latin-800-normal\.woff2\)/,
  );
  assert.match(
    regole,
    /font-family:'Share Tech Mono';[^}]*font-weight:400;src:url\([^)]*inter-latin-400-normal/,
  );
  assert.match(
    regole,
    /font-family:'DM Oswald';[^}]*font-weight:700;src:url\([^)]*oswald-latin-700-normal/,
  );
  /* Ogni file che si chiama c'e' davvero, accanto a caratteri.css. */
  const file = [...caratteriDellAspetto("./fonts/").matchAll(/url\(\.\/fonts\/([^)]+)\)/g)].map(
    (m) => m[1],
  );
  assert.ok(file.length >= 30);
  for (const f of new Set(file))
    assert.ok(existsSync(new URL(`../legacy/vendor/fonts/${f}`, import.meta.url)), f);
});
