/* Il pulsante per riavviare il mini PC (e il Raspberry).
 *
 * «Si potrebbe mettere un pulsante per far riavviare il mini pc e/o
 *  raspberry?» (issue 683)
 *
 * La plancia non sa riavviare una macchina da sola, e non deve: lo sa chi la
 * conosce. Proxmox ha il suo pulsante «Riavvia», un Raspberry con Home
 * Assistant si riavvia con uno script (`hassio.host_reboot`), un PC con
 * Glances o SSH con un comando dell'utente. Qui si sceglie quel pulsante o
 * quello script, in due caselle della scheda MiniPC del Config, e la pagina
 * del Mini PC mette un tasto per ciascuna.
 *
 * Spento di serie: senza una casella compilata il tasto non c'e'. Premuto,
 * chiede sempre prima con la finestra della plancia — un riavvio per un tocco
 * sbagliato spegne la casa per qualche minuto — e poi resta «Riavvio in
 * corso» per due minuti, cosi' non si preme due volte mentre la macchina
 * riparte.
 */
import {
  allStates,
  chiamaServizio,
  clean,
  doc,
  esc,
  installStyle,
  lexicalGlobal,
  quandoSiCambiaPagina,
  root,
  t,
  wrapFunction,
} from "./shared.js";

const STYLE_ID = "dm-riavvio-minipc-style";
const PAGINA = "page-server";
/* Quanto resta «in corso» dopo la conferma: il tempo di una macchina che
 * riparte. */
export const RIAVVIO_IN_CORSO_MS = 120_000;

export const CASELLE_DEL_RIAVVIO = Object.freeze([
  { ref: "dm.server_riavvio", chi: "minipc" },
  { ref: "dm.server_riavvio_raspberry", chi: "raspberry" },
]);

/* Cosa si preme per ogni genere di entita'. Un interruttore no: spegnere la
 * presa del mini PC non e' riavviarlo, e riaccenderla e' un altro tocco. */
const SERVIZI = Object.freeze({
  button: "press",
  input_button: "press",
  script: "turn_on",
});

const state = {
  installed: false,
  inCorso: {},
  coda: false,
};

export function etichettaDelRiavvio(ref) {
  return ref === "dm.server_riavvio_raspberry"
    ? t(
        "Riavvio Raspberry o secondo apparecchio (pulsante o script)",
        "Restart Raspberry or second device (button or script)",
      )
    : t("Riavvio Mini PC (pulsante o script)", "Restart Mini PC (button or script)");
}

function nomeDellaMacchina(chi) {
  return chi === "raspberry" ? t("Raspberry", "Raspberry") : t("Mini PC", "Mini PC");
}

/** Il servizio che riavvia con quell'entita', o `null` se non e' un pulsante o uno script. */
export function servizioDelRiavvio(entita) {
  const dominio = clean(entita).split(".")[0];
  const servizio = SERVIZI[dominio];
  return servizio ? { domain: dominio, service: servizio } : null;
}

function entitaDi(ref) {
  const scelte = lexicalGlobal("ENTITY_OVERRIDES");
  return clean(scelte && typeof scelte === "object" ? scelte[ref] : "");
}

/** I tasti da mostrare: uno per casella compilata, nell'ordine delle caselle. */
export function tastiDelRiavvio(leggi = entitaDi) {
  return CASELLE_DEL_RIAVVIO.map((casella) => ({ ...casella, entita: clean(leggi(casella.ref)) })).filter(
    (casella) => casella.entita,
  );
}

/* ── le caselle nella scheda MiniPC ───────────────────────────────────── */

/* Come quelle dell'auto (`auto-termica-section.js`): l'elenco del guscio e'
 * un `const` nel suo script, si raggiunge e si allunga. Da li' il guscio le
 * disegna, le salva col profilo e le rilegge come le altre. */
export function mettiLeCaselleDelRiavvio() {
  const slots = lexicalGlobal("CD_SLOTS");
  const sezione = slots && typeof slots === "object" ? slots.server : null;
  if (!Array.isArray(sezione?.slots)) return false;
  let aggiunte = 0;
  for (const { ref } of CASELLE_DEL_RIAVVIO) {
    if (sezione.slots.some((slot) => slot?.ref === ref)) continue;
    sezione.slots.push({ ref, lbl: etichettaDelRiavvio(ref) });
    aggiunte += 1;
  }
  const refs = lexicalGlobal("CD_SLOT_REFS");
  if (refs && typeof refs.add === "function") for (const { ref } of CASELLE_DEL_RIAVVIO) refs.add(ref);
  return aggiunte > 0;
}

/* ── i tasti nella pagina ─────────────────────────────────────────────── */

function inCorso(ref, adesso = Date.now()) {
  const da = state.inCorso[ref];
  return Boolean(da) && adesso - da < RIAVVIO_IN_CORSO_MS;
}

export function htmlDeiTasti(tasti, adesso = Date.now()) {
  if (!tasti.length) return "";
  const soloUno = tasti.length === 1;
  return tasti
    .map((tasto) => {
      const corre = inCorso(tasto.ref, adesso);
      const nome = nomeDellaMacchina(tasto.chi);
      const parola = corre
        ? t("Riavvio in corso", "Restarting")
        : soloUno
          ? t("Riavvia", "Restart")
          : t(`Riavvia ${nome}`, `Restart ${nome}`);
      return `<button type="button" class="dm-riavvio-tasto" data-dm-riavvio="${esc(tasto.ref)}"${
        corre ? ' disabled data-dm-riavvio-corre="true"' : ""
      } aria-label="${esc(t(`Riavvia ${nome}`, `Restart ${nome}`))}"><span class="dm-riavvio-giro" aria-hidden="true">↻</span><span>${esc(
        parola,
      )}</span></button>`;
    })
    .join("");
}

export function disegnaIlRiavvio() {
  const pagina = doc?.getElementById?.(PAGINA);
  const testa = pagina?.querySelector?.(".srv-hero-top");
  if (!testa) return false;
  const html = htmlDeiTasti(tastiDelRiavvio());
  let posto = testa.querySelector(":scope > [data-dm-riavvio-posto]");
  if (!html) {
    posto?.remove();
    return false;
  }
  if (!posto) {
    posto = doc.createElement("div");
    posto.className = "dm-riavvio";
    posto.dataset.dmRiavvioPosto = "true";
    testa.append(posto);
  }
  if (posto.dataset.dmRiavvioScritto !== html) {
    posto.innerHTML = html;
    posto.dataset.dmRiavvioScritto = html;
  }
  return true;
}

function piuTardi() {
  if (state.coda) return;
  state.coda = true;
  const fai = () => {
    state.coda = false;
    disegnaIlRiavvio();
  };
  if (root.requestAnimationFrame) root.requestAnimationFrame(fai);
  else root.setTimeout?.(fai, 0);
}

function chiedi(ref) {
  const casella = CASELLE_DEL_RIAVVIO.find((voce) => voce.ref === ref);
  const entita = entitaDi(ref);
  if (!casella || !entita || inCorso(ref)) return;
  const servizio = servizioDelRiavvio(entita);
  if (!servizio) {
    root.edToast?.(
      t(
        "Per il riavvio scegli nel Config un pulsante o uno script",
        "For the restart, pick a button or a script in Config",
      ),
    );
    return;
  }
  const nome = nomeDellaMacchina(casella.chi);
  const comando = clean(allStates()?.[entita]?.attributes?.friendly_name) || entita;
  const vai = () => {
    state.inCorso[ref] = Date.now();
    chiamaServizio({ ...servizio, data: { entity_id: entita } });
    root.edToast?.(t(`↻ ${nome}: riavvio partito`, `↻ ${nome}: restart started`));
    disegnaIlRiavvio();
    root.setTimeout?.(disegnaIlRiavvio, RIAVVIO_IN_CORSO_MS + 50);
  };
  if (typeof root.confermaAzione !== "function") {
    /* Senza la finestra della plancia non si riavvia niente alla cieca. */
    root.edToast?.(t("Conferma non disponibile", "Confirmation not available"));
    return;
  }
  root.confermaAzione({
    icon: "🔄",
    title: t(`Riavviare il ${nome}?`, `Restart the ${nome}?`),
    message: t(
      `Si preme «${comando}». Mentre riparte, quello che gira sul ${nome} si ferma per qualche minuto: se c'è Home Assistant, anche la plancia.`,
      `«${comando}» is pressed. While it restarts, what runs on the ${nome} stops for a few minutes: if Home Assistant is there, the dashboard too.`,
    ),
    confirmLabel: t("Riavvia", "Restart"),
    cancelLabel: t("Annulla", "Cancel"),
    onConfirm: vai,
  });
}

function onClick(event) {
  const tasto = event.target?.closest?.(`#${PAGINA} [data-dm-riavvio]`);
  if (!tasto || tasto.disabled) return;
  event.preventDefault();
  event.stopPropagation();
  chiedi(tasto.getAttribute("data-dm-riavvio"));
}

function css() {
  const P = `#${PAGINA}`;
  return `
    ${P} .srv-hero-top{flex-wrap:wrap;row-gap:10px}
    ${P} .dm-riavvio{display:flex;gap:8px;flex-wrap:wrap;margin-left:auto;position:relative;z-index:3}
    ${P} .dm-riavvio-tasto{display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:8px 15px;border-radius:999px;cursor:pointer;
      border:1px solid rgba(245,158,11,.45);background:rgba(245,158,11,.12);color:color-mix(in srgb,#f59e0b 62%,var(--text,#0f172a));
      font:inherit;font-size:12.5px;font-weight:850;letter-spacing:.2px;white-space:nowrap;transition:background .15s ease,transform .1s ease}
    ${P} .dm-riavvio-giro{font-size:16px;line-height:1;display:inline-block}
    ${P} .dm-riavvio-tasto:hover{background:rgba(245,158,11,.2)}
    ${P} .dm-riavvio-tasto:active{transform:scale(.97)}
    ${P} .dm-riavvio-tasto:focus-visible{outline:2px solid #f59e0b;outline-offset:2px}
    ${P} .dm-riavvio-tasto[disabled]{cursor:default;opacity:.75;transform:none}
    ${P} .dm-riavvio-tasto[data-dm-riavvio-corre] .dm-riavvio-giro{animation:dm-riavvio-gira 1.4s linear infinite}
    @media (max-width:520px){
      ${P} .dm-riavvio:has(>.dm-riavvio-tasto+.dm-riavvio-tasto){margin-left:0;width:100%}
      ${P} .dm-riavvio:has(>.dm-riavvio-tasto+.dm-riavvio-tasto)>.dm-riavvio-tasto{flex:1 1 0;justify-content:center;min-width:0}
    }
    @keyframes dm-riavvio-gira{to{transform:rotate(360deg)}}
    @media (prefers-reduced-motion:reduce){${P} .dm-riavvio-tasto[data-dm-riavvio-corre] .dm-riavvio-giro{animation:none}}
  `;
}

export function installRiavvioDelMinipc() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStyle(STYLE_ID, css());
  mettiLeCaselleDelRiavvio();
  doc.addEventListener("click", onClick, true);
  wrapFunction("apriConfigEntita", "__dmRiavvioMinipc", mettiLeCaselleDelRiavvio);
  wrapFunction("render", "__dmRiavvioMinipc", () => {
    if (doc.getElementById(PAGINA)?.classList?.contains?.("active")) piuTardi();
  });
  quandoSiCambiaPagina(piuTardi);
  for (const evento of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:persistence-restored",
    "dashboardmodern:editor-rendered",
  ])
    root.addEventListener?.(evento, () => {
      mettiLeCaselleDelRiavvio();
      piuTardi();
    });
  piuTardi();
  return true;
}

/* Per le prove. */
export const _statoDelRiavvio = state;
