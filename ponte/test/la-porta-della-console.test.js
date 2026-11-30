/* «listen EADDRINUSE: address already in use 0.0.0.0:8099», ogni mezzo minuto:
 * con la rete della macchina la porta dell'ingress la sceglie il Supervisor,
 * e un avvio caduto non si tiene la console aperta. */
import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

import { PORTA_DI_SEMPRE, portaDellaConsole } from "../src/la-porta-della-console.js";

const risponde =
  (corpo, ok = true) =>
  async () => ({ ok, json: async () => corpo });

test("la porta della console la dice il Supervisor", async () => {
  const chiesti = [];
  const prendi = async (url, opzioni) => {
    chiesti.push([url, opzioni.headers.authorization]);
    return { ok: true, json: async () => ({ data: { ingress_port: 63107 } }) };
  };
  const r = await portaDellaConsole({
    scritta: undefined,
    segno: "s",
    supervisor: "http://sv",
    prendi,
  });
  assert.deepEqual(r, { porta: 63107, da: "supervisor" });
  assert.deepEqual(chiesti, [["http://sv/addons/self/info", "Bearer s"]]);
});

test("senza Supervisor, o con una risposta storta, la porta di sempre", async () => {
  assert.deepEqual(await portaDellaConsole({ scritta: undefined, segno: "" }), {
    porta: PORTA_DI_SEMPRE,
    da: "di-sempre",
  });
  assert.equal(
    (await portaDellaConsole({ scritta: undefined, segno: "s", prendi: risponde({ data: {} }) }))
      .porta,
    8099,
  );
  const cade = async () => {
    throw new Error("supervisor che dorme");
  };
  const r = await portaDellaConsole({
    scritta: undefined,
    segno: "s",
    prendi: cade,
    aspetta: async () => {},
  });
  assert.deepEqual(r, { porta: 8099, da: "di-sempre" });
});

test("quella scritta (il banco) vince", async () => {
  assert.deepEqual(
    await portaDellaConsole({
      scritta: "18099",
      segno: "s",
      prendi: risponde({ data: { ingress_port: 1 } }),
    }),
    {
      porta: 18099,
      da: "scritta",
    },
  );
});

test("il manifesto lascia scegliere la porta al Supervisor, e l'avvio caduto chiude le sue porte", async () => {
  const manifesto = await readFile(new URL("../config.yaml", import.meta.url), "utf8");
  assert.match(manifesto, /^ingress_port: 0$/m);
  const avvio = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
  assert.match(avvio, /aperteDallAvvio\.push\(console_, app\)/);
  assert.match(avvio, /await chiudiLeAperte\(\)/);
  assert.match(avvio, /alzaIlPonte\(\{ \.\.\.leggiLeOpzioni\(\), portaDellaConsole \}\)/);
});
