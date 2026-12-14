import {
  immaginePulita
} from "./chunk-WXPJNU7Q.js";

// src/core/elenco-dichiarato.js
var pulito = (valore) => String(valore ?? "").trim();
function rigaPulita(voce, inPiu = []) {
  if (!voce || typeof voce !== "object") return null;
  const entity = pulito(voce.entity);
  const name = pulito(voce.name);
  const icon = pulito(voce.icon);
  if (!entity && !name) return null;
  const riga = { entity, name, icon };
  for (const campo of Array.isArray(inPiu) ? inPiu : [])
    if (voce[campo] !== void 0 && voce[campo] !== null) riga[campo] = voce[campo];
  const immagine = immaginePulita(voce.immagine);
  if (immagine) riga.immagine = immagine;
  return riga;
}
function righeDichiarate(stored, inPiu = []) {
  const dato = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  if (!Array.isArray(dato.righe)) return null;
  const viste = /* @__PURE__ */ new Set();
  const righe = [];
  for (const voce of dato.righe) {
    const riga = rigaPulita(voce, inPiu);
    if (!riga) continue;
    if (riga.entity && viste.has(riga.entity)) continue;
    if (riga.entity) viste.add(riga.entity);
    righe.push(riga);
  }
  return righe;
}
function conLaRiga(config, indice, riga, inPiu = []) {
  const righe = [...righeDichiarate(config, inPiu) || []];
  const pulita = rigaPulita(riga, inPiu) || { entity: "", name: "", icon: "" };
  if (indice >= 0 && indice < righe.length) righe[indice] = pulita;
  else righe.push(pulita);
  return { ...config && typeof config === "object" ? config : {}, righe };
}
function senzaLaRiga(config, indice, inPiu = []) {
  const righe = (righeDichiarate(config, inPiu) || []).filter((_riga, posto) => posto !== indice);
  return { ...config && typeof config === "object" ? config : {}, righe };
}
function conLeRighe(config, aggiunte, inPiu = []) {
  const righe = [
    ...righeDichiarate(config, inPiu) || [],
    ...Array.isArray(aggiunte) ? aggiunte : []
  ];
  return { ...config && typeof config === "object" ? config : {}, righe };
}

export {
  righeDichiarate,
  conLaRiga,
  senzaLaRiga,
  conLeRighe
};
