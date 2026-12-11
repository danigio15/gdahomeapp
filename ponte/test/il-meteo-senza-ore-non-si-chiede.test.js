/* Le previsioni ora per ora si chiedono solo a un meteo che le da'.
 *
 * Verificato con Home Assistant 2026.12.2: a un meteo che da' solo i giorni
 * (`supported_features` 1) l'«hourly» e' un errore, e Home Assistant lo scrive
 * nel suo registro a ogni domanda. Il ponte prende il primo meteo di casa che
 * le ore le da'; se non ce n'e', non chiede.
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { Dispositivi } from "../src/dispositivi.js";
import { Notifiche } from "../src/notifiche.js";

function unBanco() {
  const cartella = mkdtempSync(join(tmpdir(), "meteo-orario-"));
  const domande = [];
  const notifiche = new Notifiche({
    cartella,
    dispositivi: new Dispositivi({ cartella }),
    utenti: { elenco: async () => [], eVivo: async () => true },
    casa: {
      chiedi: async (domanda) => {
        domande.push(domanda);
        return { response: {} };
      },
      ascolta: async () => () => {},
    },
    postino: { pronto: false, spingi: () => false, diIGettoni: () => {} },
  });
  const meteo = (id, supported_features) =>
    notifiche.sentinella.stati.set(id, {
      state: "sunny",
      attributes: { supported_features },
      dal: Date.now(),
    });
  return {
    notifiche,
    domande,
    meteo,
    spegni: () => {
      notifiche.ferma();
      rmSync(cartella, { recursive: true, force: true });
    },
  };
}

const chiAChiede = (domande) =>
  domande.map((d) => d.sequence?.[0]?.target?.entity_id).filter(Boolean);

test("il meteo che da' solo i giorni si salta: si chiede a quello che da' le ore", async () => {
  const banco = unBanco();
  try {
    banco.meteo("weather.solo_giorni", 1);
    banco.meteo("weather.anche_le_ore", 7);
    await banco.notifiche._ilTempoDiDomani();
    assert.deepEqual(chiAChiede(banco.domande), ["weather.anche_le_ore"]);
  } finally {
    banco.spegni();
  }
});

test("se nessun meteo da' le ore, non si chiede niente", async () => {
  const banco = unBanco();
  try {
    banco.meteo("weather.solo_giorni", 1);
    assert.equal(await banco.notifiche._ilTempoDiDomani(), null);
    assert.deepEqual(banco.domande, []);
  } finally {
    banco.spegni();
  }
});

test("un meteo che non dice cosa da' si chiede come sempre", async () => {
  const banco = unBanco();
  try {
    banco.meteo("weather.di_prima", undefined);
    await banco.notifiche._ilTempoDiDomani();
    assert.deepEqual(chiAChiede(banco.domande), ["weather.di_prima"]);
  } finally {
    banco.spegni();
  }
});
