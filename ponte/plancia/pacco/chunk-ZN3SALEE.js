// src/core/quando-e-partito.js
var ORE_DI_STORIA = 24;
var PAUSA_DENTRO_UN_CICLO_MS = 20 * 60 * 1e3;
var numero = (valore) => {
  if (valore === "" || valore == null) return null;
  const n = Number(valore);
  return Number.isFinite(n) ? n : null;
};
function finestraDellAvvio(adesso, ore = ORE_DI_STORIA) {
  const a = Number(adesso);
  return { da: a - ore * 36e5, a };
}
function domandaDellAvvio(entity, adesso, ore = ORE_DI_STORIA) {
  const { da, a } = finestraDellAvvio(adesso, ore);
  return {
    type: "history/history_during_period",
    start_time: new Date(da).toISOString(),
    end_time: new Date(a).toISOString(),
    entity_ids: [String(entity)],
    /* Lo stato al bordo serve: senza, una macchina partita prima della
     * finestra non avrebbe nessuna riga accesa e sembrerebbe ferma. */
    include_start_time_state: true,
    /* Tutti i cambi, non solo quelli «significativi»: su un sensore di
     * potenza il significativo salta proprio i passaggi da e verso lo zero,
     * che sono gli unici che qui contano. */
    significant_changes_only: false,
    minimal_response: true,
    no_attributes: true
  };
}
function righeDellaStoria(risposta, entity) {
  const elenco = Array.isArray(risposta?.[entity]) ? risposta[entity] : Array.isArray(risposta) ? risposta.flat() : [];
  return elenco.map((voce) => {
    const stato = String(voce?.s ?? voce?.state ?? "");
    const secondi = numero(voce?.lu ?? voce?.last_updated_ts ?? voce?.last_changed_ts);
    const quando = secondi != null ? secondi * 1e3 : Date.parse(voce?.last_changed ?? voce?.last_updated ?? "");
    return Number.isFinite(quando) ? { stato, quando } : null;
  }).filter(Boolean);
}
function avvioDallaStoria(righe, { inFunzione, adesso, da = -Infinity, pausaMs = PAUSA_DENTRO_UN_CICLO_MS }) {
  const ordinate = (Array.isArray(righe) ? righe : []).filter((riga) => Number.isFinite(riga?.quando) && riga.quando <= adesso).sort((a, b) => a.quando - b.quando);
  if (!ordinate.length) return null;
  const fineDi = (i2) => i2 + 1 < ordinate.length ? ordinate[i2 + 1].quando : adesso;
  let i = ordinate.length - 1;
  if (!inFunzione(ordinate[i].stato)) return null;
  let avvio = ordinate[i].quando;
  for (i -= 1; i >= 0; i -= 1) {
    const riga = ordinate[i];
    if (inFunzione(riga.stato)) {
      avvio = riga.quando;
      continue;
    }
    if (fineDi(i) - riga.quando <= pausaMs) continue;
    break;
  }
  return { quando: avvio, certo: avvio > da };
}
function dalleParole(letturaDelloStato) {
  return (stato) => letturaDelloStato(stato) === "running";
}
function dallInterruttore() {
  return (stato) => String(stato ?? "").trim().toLowerCase() === "on";
}
function daiWatt(soglia, fattore = 1) {
  return (stato) => {
    const watt = numero(stato);
    return watt != null && watt * fattore >= soglia;
  };
}

export {
  PAUSA_DENTRO_UN_CICLO_MS,
  finestraDellAvvio,
  domandaDellAvvio,
  righeDellaStoria,
  avvioDallaStoria,
  dalleParole,
  dallInterruttore,
  daiWatt
};
