// src/core/codice-a-tastierino.js
var pulito = (valore) => String(valore ?? "").trim();
function normalizzaIlCodice(valore) {
  const codice = pulito(valore);
  return /^\d{4,8}$/.test(codice) ? codice : "";
}
function ilCodiceServe(atteso) {
  return Boolean(normalizzaIlCodice(atteso));
}
function ilCodiceCombacia(atteso, digitato) {
  const giusto = normalizzaIlCodice(atteso);
  if (!giusto) return true;
  return pulito(digitato) === giusto;
}

// src/core/telecamera-dal-vivo.js
var pulito2 = (valore) => String(valore ?? "").trim();
var PORTA_ISTANTANEA = "/api/camera_proxy/";
var PORTA_FLUSSO = "/api/camera_proxy_stream/";
function vuoleIlVivo(cam = {}) {
  const scelta = cam?.vivo;
  return scelta === true || scelta === "true" || scelta === 1 || scelta === "1";
}
function flussoDaIstantanea(entityPicture) {
  const foto = pulito2(entityPicture);
  if (!foto || !foto.includes(PORTA_ISTANTANEA)) return "";
  return foto.replace(PORTA_ISTANTANEA, PORTA_FLUSSO);
}
function percorsoDelFlusso(entity) {
  const nome = pulito2(entity);
  return nome ? `${PORTA_FLUSSO}${encodeURIComponent(nome)}` : "";
}
function percorsoDellIstantanea(entity) {
  const nome = pulito2(entity);
  return nome ? `${PORTA_ISTANTANEA}${encodeURIComponent(nome)}` : "";
}
function stessoFlusso(immagine, indirizzo) {
  if (!immagine || !indirizzo) return false;
  return pulito2(immagine.dataset?.dmCameraStream) === pulito2(indirizzo);
}
var PAUSA_DOPO_CADUTA_MS = 6e4;
function flussoInPausa(immagine, adesso = Date.now()) {
  const fino = Number(immagine?.dataset?.dmCameraStreamPausa);
  return Number.isFinite(fino) && fino > adesso;
}
function mettiInPausaIlFlusso(immagine, adesso = Date.now(), durata = PAUSA_DOPO_CADUTA_MS) {
  if (!immagine?.dataset) return 0;
  const fino = adesso + Math.max(0, Number(durata) || 0);
  immagine.dataset.dmCameraStreamPausa = String(fino);
  return fino;
}

export {
  normalizzaIlCodice,
  ilCodiceServe,
  ilCodiceCombacia,
  vuoleIlVivo,
  flussoDaIstantanea,
  percorsoDelFlusso,
  percorsoDellIstantanea,
  stessoFlusso,
  flussoInPausa,
  mettiInPausaIlFlusso
};
