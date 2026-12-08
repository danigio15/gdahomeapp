/* Il nuovo aspetto 2.0, «tenue»: spento di serie, e ogni regola dipende dalla
 * scelta. */
import assert from "node:assert/strict";
import test from "node:test";
import {
  ASPETTI,
  CSS,
  OGGETTO_DELLA_PAGINA,
  applicaLAspetto,
  aspettoValido,
  senzaEmojiInTesta,
} from "../src/sections/il-nuovo-aspetto-section.js";
import { haOggettoWidget } from "../src/core/oggetti-widget.js";

test("l'aspetto vale solo se scelto; di serie non c'e'", () => {
  assert.deepEqual([...ASPETTI], ["tenue"]);
  assert.equal(aspettoValido(" Tenue "), "tenue");
  assert.equal(aspettoValido("sobrio"), "");
  assert.equal(aspettoValido("colori"), "");
  assert.equal(aspettoValido(""), "");
  assert.equal(aspettoValido(null), "");
  assert.equal(aspettoValido("vetro"), "");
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
