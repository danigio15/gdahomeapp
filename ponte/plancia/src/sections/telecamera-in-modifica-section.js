/* La matita di una telecamera e il suo «Salva».
 *
 * «Sezione telecamere: se entro in modifica non c'è un salva, ma devo salvare
 * l'intera sezione ogni volta.»
 *
 * La matita del guscio riempie il form in fondo e basta: il pulsante sotto
 * continua a dire «＋ Aggiungi telecamera», e chi ha appena corretto un nome non
 * ha motivo di pensare che sia lui a salvarlo — preme «💾 Salva sezione», che
 * delle telecamere non sa niente. Il salvataggio c'era già (`edAddCamera`
 * riscrive la riga in modifica al suo posto), mancava il nome giusto.
 *
 * Mentre una telecamera è in modifica il pulsante dice «💾 Salva telecamera», la
 * sua riga si accende e accanto c'è «Annulla modifica», come per le prese.
 * Annullare svuota il form e il prossimo pulsante torna ad aggiungere: il guscio
 * tiene l'indice della riga in modifica in un suo `let`, e lo si azzera da qui
 * — come per `_dmPc` delle telecamere — o il «＋ Aggiungi» dopo un ripensamento
 * avrebbe scritto sopra la telecamera aperta prima. Lo stesso quando la scheda
 * viene ridisegnata e il form torna vuoto.
 */
import { clean, doc, installStyle, onEditorRedraw, root, t } from "./shared.js";

const KEY = "__DASHBOARDMODERN_TELECAMERA_IN_MODIFICA__";
const state = (root[KEY] ||= { installed: false, indice: null });

const ANNULLA = "dm-cam-annulla";
const ENTITA_DA_SALVARE = /camera\.[a-z0-9_]+/;

const campo = (id) => doc?.getElementById?.(id) || null;

function pulsanteAggiungi() {
  return doc?.querySelector?.('#ed-body .ed-btn-add[onclick*="edAddCamera"]') || null;
}

function righe() {
  return Array.from(doc?.querySelectorAll?.('#ed-body [onclick^="edEditCamera("]') || []).map(
    (matita) => matita.closest?.(".ed-row") || matita.parentElement,
  );
}

/* Il guscio smette di avere una riga in modifica. */
function scordaLaRigaDelGuscio() {
  try {
    root.eval('typeof _dmCameraEditIndex !== "undefined" && (_dmCameraEditIndex = null)');
  } catch (_errore) {}
}

/* Il form dice la verità su cosa farà il pulsante. */
export function mostra() {
  const pulsante = pulsanteAggiungi();
  if (!pulsante) return false;
  const inModifica = state.indice != null;
  pulsante.textContent = inModifica
    ? `💾 ${t("Salva telecamera", "Save camera")}`
    : `＋ ${t("Aggiungi telecamera", "Add camera")}`;
  pulsante.toggleAttribute?.("data-dm-cam-salva", inModifica);
  let annulla = campo(ANNULLA);
  if (inModifica && !annulla) {
    annulla = doc.createElement("button");
    annulla.type = "button";
    annulla.id = ANNULLA;
    annulla.className = "ed-btn-add";
    annulla.textContent = t("Annulla modifica", "Cancel edit");
    annulla.addEventListener("click", annullaLaModifica);
    pulsante.after(annulla);
  } else if (!inModifica && annulla) {
    annulla.remove();
  }
  righe().forEach((riga, i) =>
    riga?.classList?.toggle?.("dm-cam-in-modifica", inModifica && i === state.indice),
  );
  return true;
}

export function annullaLaModifica() {
  state.indice = null;
  scordaLaRigaDelGuscio();
  for (const id of ["ed-cam-name", "ed-cam-ent", "ed-cam-stream", "ed-cam-room"]) {
    const el = campo(id);
    if (!el) continue;
    el.value = "";
    el.dispatchEvent?.(new Event("change", { bubbles: true }));
  }
  mostra();
}

function avvolgi(nome, dopo) {
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmCamInModifica) return;
  function avvolta(...args) {
    return dopo.call(this, originale, args);
  }
  Object.assign(avvolta, originale);
  avvolta.__dmCamInModifica = true;
  avvolta.__dmPrevious = originale;
  root[nome] = avvolta;
}

function avvolgiTutte() {
  avvolgi("edEditCamera", function (originale, args) {
    const esito = originale.apply(this, args);
    if ((root.getCameras?.() || [])[args[0]]) state.indice = args[0];
    mostra();
    return esito;
  });
  avvolgi("edAddCamera", function (originale, args) {
    const eraModifica = state.indice != null;
    /* Lo stesso controllo del guscio: senza un'entità `camera.…` si ferma
     * all'avviso e non salva niente, e il form resta com'era. */
    const salvera = ENTITA_DA_SALVARE.test(clean(campo("ed-cam-ent")?.value).toLowerCase());
    const esito = originale.apply(this, args);
    if (salvera) {
      state.indice = null;
      if (eraModifica) root.edToast?.(t("Telecamera salvata", "Camera saved"));
    }
    mostra();
    return esito;
  });
  avvolgi("edDelCamera", function (originale, args) {
    state.indice = null;
    const esito = originale.apply(this, args);
    mostra();
    return esito;
  });
}

/* La scheda ridisegnata ha il form vuoto: se c'era una telecamera aperta, il
 * prossimo pulsante deve aggiungere, non riscriverla senza che la si veda. */
function dopoIlRidisegno() {
  avvolgiTutte();
  if (state.indice != null && !clean(campo("ed-cam-name")?.value) && !clean(campo("ed-cam-ent")?.value)) {
    state.indice = null;
    scordaLaRigaDelGuscio();
  }
  mostra();
}

function installStyles() {
  installStyle(
    "dm-telecamera-in-modifica",
    `
      #ed-body .dm-cam-in-modifica{
        outline:2px solid var(--accent,#0ea5e9);outline-offset:-2px;border-radius:12px}
      #ed-body #${ANNULLA}{margin-top:6px}
    `,
  );
}

export function installTelecameraInModifica() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStyles();
  onEditorRedraw("__dmTelecameraInModifica", dopoIlRidisegno);
  avvolgiTutte();
  mostra();
  return true;
}
