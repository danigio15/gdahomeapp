/* «Aggiungi centrale Tecnoalarm», nella scheda Sicurezza del Config.
 *
 * «Inserisci la possibilita' di aggiungere l'integrazione direttamente dal
 * config della sicurezza: aggiungi centrale Tecnoalarm.»
 *
 * Un tasto, e dietro tre passi che chi abita non deve conoscere:
 *
 *  1. l'integrazione Tecnoalarm viaggia dentro l'add-on: se in Home Assistant
 *     non c'e', il ponte ce la copia (`ponte/tecnoalarm/installa`);
 *  2. Home Assistant un'integrazione nuova la vede solo dopo un riavvio: lo si
 *     dice, e c'e' il tasto per farlo (`…/riavvia`). Al ritorno si ripreme
 *     lo stesso tasto;
 *  3. la procedura guidata di Home Assistant — indirizzo della centrale,
 *     passphrase di rete, codice — nel foglio di sempre
 *     (`procedura-guidata-section.js`), che qui passa dalle porte della sola
 *     Tecnoalarm (`ponte/tecnoalarm/*`).
 *
 * Finita la procedura, la centrale entra nella Sicurezza da sola, con le sue
 * zone e i suoi ingressi (`core/centrale-tecnoalarm.js`): chi l'ha appena
 * collegata non deve andarla a cercare fra le entita'.
 *
 * Lo fa solo chi amministra Home Assistant (lo decide il ponte). Una plancia
 * servita da un ponte che queste porte non le ha — un add-on vecchio — il
 * blocco non lo mostra affatto.
 */
import { statoDellaVoceTecnoalarm } from "../core/centrale-tecnoalarm.js";
import { apriLaProcedura } from "./procedura-guidata-section.js";
import { activeLocale, chiediAHomeAssistant, clean, esc, root, t } from "./shared.js";

const KEY = "__DASHBOARDMODERN_CENTRALE_TECNOALARM__";
const state = (root[KEY] ||= {
  stato: null,
  assente: false,
  vietato: false,
  inVolo: false,
  messaggio: "",
  errore: "",
  versione: 0,
  alCambio: null,
  quandoCollegata: null,
});

const PREFISSO = "ponte/tecnoalarm";
const ASPETTA = 20_000;

function chiedi(tipo, campi = {}, attesa = ASPETTA) {
  return chiediAHomeAssistant(
    { type: `${PREFISSO}/${tipo}`, lingua: clean(activeLocale()) || "it", ...campi },
    attesa,
  );
}

function cambiato() {
  state.versione += 1;
  try {
    state.alCambio?.();
  } catch (_errore) {}
}

/** Chi ridisegna la scheda quando questo blocco cambia, e chi mette la
 * centrale nella Sicurezza quando e' collegata. Li da' l'editor delle aree. */
export function collegaTecnoalarm({ alCambio = null, quandoCollegata = null } = {}) {
  state.alCambio = alCambio;
  state.quandoCollegata = quandoCollegata;
}

/** Quanto e' cambiato il blocco: entra nella firma del ridisegno. */
export const versioneTecnoalarm = () => state.versione;

/** Rilegge lo stato dal ponte: all'apertura della scheda, e dopo ogni passo. */
export async function leggiTecnoalarm() {
  try {
    state.stato = await chiedi("stato");
    state.assente = false;
    state.vietato = false;
  } catch (errore) {
    /* Un ponte che non conosce queste porte: il blocco non c'e'. Uno che dice
     * di no (chi non amministra) lo dice, senza tasto. */
    const codice = clean(errore?.code || errore?.message);
    if (["unknown_command", "socket", "msgId"].includes(codice)) state.assente = true;
    else {
      state.vietato = codice === "unauthorized";
      state.errore = clean(errore?.message);
    }
  }
  cambiato();
  return state.stato;
}

const PAROLE_DELLO_STATO = {
  collegata: ["collegata", "connected"],
  "non-risponde": ["non risponde", "not answering"],
  "in-avvio": ["in avvio", "starting"],
  disattivata: ["disattivata", "disabled"],
  errore: ["errore", "error"],
};

export function tecnoalarmMarkup() {
  if (state.assente) return "";
  const s = state.stato;
  const voci = Array.isArray(s?.voci) ? s.voci : [];
  const elenco = voci.length
    ? `<ul class="dm-tecno-voci">${voci
        .map((voce) => {
          const come = statoDellaVoceTecnoalarm(voce);
          const [it, en] = PAROLE_DELLO_STATO[come] || PAROLE_DELLO_STATO.errore;
          /* Il tasto delle zone c'e' quando la centrale ha il suo pannello. */
          const conPannello = (s?.centrali || []).some((c) => c?.voce === voce.id);
          const tasto =
            conPannello && !state.vietato
              ? `<button type="button" class="ed-save-btn dm-tecno-zone" data-tecno-zone="${esc(voce.id)}"${
                  state.inVolo ? " disabled" : ""
                }>🛡️ ${esc(t("Tutte le zone nella Sicurezza", "All zones in Security"))}</button>`
              : "";
          return `<li data-stato="${esc(come)}"><strong>${esc(voce.titolo)}</strong><span>${esc(t(it, en))}</span>${tasto}</li>`;
        })
        .join("")}</ul>`
    : "";
  const riavvio = s?.serveRiavvio
    ? `<div class="dm-tecno-nota">${esc(
        t(
          "L'integrazione Tecnoalarm è in Home Assistant, ma Home Assistant la vede solo dopo un riavvio. Riavvialo, poi torna qui e premi di nuovo «Aggiungi centrale Tecnoalarm».",
          "The Tecnoalarm integration is in Home Assistant, but Home Assistant only sees it after a restart. Restart it, then come back here and press “Add Tecnoalarm panel” again.",
        ),
      )}</div>
      <button type="button" class="ed-save-btn dm-tecno-riavvia" data-tecno-riavvia${state.inVolo ? " disabled" : ""}>🔄 ${esc(
        t("Riavvia Home Assistant", "Restart Home Assistant"),
      )}</button>`
    : "";
  return `<div class="dm-tecno" data-tecno>
    <div class="ed-sec-title">🛡️ ${esc(t("Centrale Tecnoalarm", "Tecnoalarm panel"))}</div>
    ${elenco}
    ${riavvio}
    ${
      state.vietato
        ? ""
        : `<button type="button" class="ed-btn-add" data-tecno-aggiungi${state.inVolo ? " disabled" : ""}>＋ ${esc(
            voci.length
              ? t("Aggiungi un'altra centrale Tecnoalarm", "Add another Tecnoalarm panel")
              : t("Aggiungi centrale Tecnoalarm", "Add Tecnoalarm panel"),
          )}</button>`
    }
    <div class="ed-intro">${esc(
      t(
        "Collega la centrale Tecnoalarm in rete di casa, senza cloud: Home Assistant la cerca da solo nella rete (se non la trova, scrivi tu l'indirizzo), poi servono la passphrase di rete (la stessa dell'app myTecnoalarm in locale) e un codice utente. Diventa la centrale della Sicurezza, con le sue zone e i suoi ingressi; se una centrale c'è già, arriva accanto come area.",
        "Connect the Tecnoalarm panel on your home network, without the cloud: Home Assistant looks for it on the network by itself (if it does not find it, you type the address), then you need the network passphrase (the same as the myTecnoalarm app in local mode) and a user code. It becomes the Security panel, with its zones and entry points; if there is already a panel, it arrives beside it as an area.",
      ),
    )}</div>
    <output class="dm-tecno-msg" data-tecno-msg data-errore="${state.errore ? "true" : "false"}">${esc(
      state.errore || state.messaggio,
    )}</output>
  </div>`;
}

function dice(messaggio, errore = "") {
  state.messaggio = clean(messaggio);
  state.errore = clean(errore);
  cambiato();
}

/* Dopo la procedura Home Assistant fa partire la centrale per conto suo: il
 * pannello e le zone arrivano nel registro qualche istante dopo. Si guarda
 * ogni secondo, per un po'. */
function laCentrale(s, voce) {
  const centrale = (s?.centrali || []).find((c) => c?.voce === voce);
  if (!centrale) return null;
  return {
    entita: centrale.entity_id,
    zone: (s.zone || []).filter((z) => z?.voce === voce),
    nome: clean((s.voci || []).find((v) => v?.id === voce)?.titolo),
    voce,
  };
}

async function aspettaLaCentrale(voce) {
  for (let giro = 0; giro < 20; giro += 1) {
    const centrale = laCentrale(await leggiTecnoalarm().catch(() => null), voce);
    if (centrale) return centrale;
    await new Promise((fatto) => root.setTimeout?.(fatto, 1000));
  }
  return null;
}

/* «Tutte le zone nella Sicurezza»: la centrale gia' collegata riprende tutte
 * le sue zone, con quello che il ponte dice adesso. */
async function tutteLeZone(voce) {
  if (state.inVolo || !voce) return;
  state.inVolo = true;
  dice(t("Un momento…", "One moment…"));
  try {
    const centrale = laCentrale(await leggiTecnoalarm(), voce);
    if (!centrale) throw new Error(t("La centrale non ha un pannello valido.", "The panel has no valid entity."));
    state.quandoCollegata?.({ ...centrale, tutte: true });
    dice(
      centrale.zone.length
        ? t("Le {n} zone di «{nome}» sono nella Sicurezza.", "The {n} zones of “{nome}” are in Security.")
            .replace("{n}", String(centrale.zone.length))
            .replace("{nome}", centrale.nome)
        : t(
            "«{nome}» non ha zone attive in Home Assistant.",
            "“{nome}” has no enabled zones in Home Assistant.",
          ).replace("{nome}", centrale.nome),
    );
  } catch (errore) {
    dice("", clean(errore?.message) || t("Non ha funzionato.", "That did not work."));
  } finally {
    state.inVolo = false;
    cambiato();
  }
}

async function collegata(passo) {
  const voce = clean(passo?.voce);
  dice(t("Centrale collegata: la metto nella Sicurezza…", "Panel connected: adding it to Security…"));
  const centrale = voce ? await aspettaLaCentrale(voce) : null;
  if (!centrale) {
    dice(
      "",
      t(
        "La centrale è collegata, ma Home Assistant non ha ancora creato il suo pannello. Controlla in Impostazioni → Dispositivi e servizi → Tecnoalarm, poi scegli il pannello qui sopra.",
        "The panel is connected, but Home Assistant has not created its entity yet. Check Settings → Devices & services → Tecnoalarm, then pick the panel above.",
      ),
    );
    return;
  }
  try {
    const messo = state.quandoCollegata?.(centrale);
    dice(
      messo === "area"
        ? t(
            "«{nome}» è collegata, ed è un'area accanto alla centrale che avevi.",
            "“{nome}” is connected, as an area beside the panel you had.",
          ).replace("{nome}", centrale.nome)
        : t("«{nome}» è la centrale della Sicurezza.", "“{nome}” is the Security panel.").replace(
            "{nome}",
            centrale.nome,
          ),
    );
  } catch (errore) {
    dice("", clean(errore?.message) || t("Non ha funzionato.", "That did not work."));
  }
}

async function aggiungi() {
  if (state.inVolo) return;
  state.inVolo = true;
  dice(t("Un momento…", "One moment…"));
  try {
    let s = await chiedi("stato");
    state.stato = s;
    if (!s?.portata) {
      dice(
        "",
        t(
          "Questo add-on non porta l'integrazione Tecnoalarm: aggiorna GdAHome.",
          "This add-on does not carry the Tecnoalarm integration: update GdAHome.",
        ),
      );
      return;
    }
    if (!s.installata) {
      const si =
        !root.confirm ||
        root.confirm(
          t(
            "GdAHome mette l'integrazione Tecnoalarm in Home Assistant. Poi serve riavviare Home Assistant, una volta sola. Procedo?",
            "GdAHome will put the Tecnoalarm integration into Home Assistant. Then Home Assistant needs one restart. Go ahead?",
          ),
        );
      if (!si) {
        dice("");
        return;
      }
      s = await chiedi("installa");
      state.stato = s;
    }
    if (!s.caricata || s.serveRiavvio) {
      dice("");
      return;
    }
    dice("");
    apriLaProcedura({
      handler: "tecnoalarm",
      prefisso: PREFISSO,
      nome: "Tecnoalarm",
      quandoFinisce: (passo) => void collegata(passo),
    });
  } catch (errore) {
    dice("", clean(errore?.message) || t("Non ha funzionato.", "That did not work."));
  } finally {
    state.inVolo = false;
    cambiato();
  }
}

async function riavvia() {
  if (state.inVolo) return;
  const si =
    !root.confirm ||
    root.confirm(
      t(
        "Riavviare Home Assistant adesso? La casa resta ferma per circa un minuto.",
        "Restart Home Assistant now? The house stops for about a minute.",
      ),
    );
  if (!si) return;
  state.inVolo = true;
  dice(
    t(
      "Home Assistant si sta riavviando. Fra un paio di minuti riapri la Sicurezza e premi «Aggiungi centrale Tecnoalarm».",
      "Home Assistant is restarting. In a couple of minutes reopen Security and press “Add Tecnoalarm panel”.",
    ),
  );
  /* Il filo cade perche' Home Assistant si spegne: nessuna risposta e' la
   * risposta giusta. */
  await chiedi("riavvia", {}, 8000).catch(() => null);
  state.inVolo = false;
  cambiato();
}

/** I clic del blocco: `true` se era suo. */
export function clicTecnoalarm(event) {
  if (event.target.closest?.("[data-tecno-aggiungi]")) {
    event.preventDefault();
    void aggiungi();
    return true;
  }
  const zone = event.target.closest?.("[data-tecno-zone]");
  if (zone) {
    event.preventDefault();
    void tutteLeZone(clean(zone.getAttribute?.("data-tecno-zone")));
    return true;
  }
  if (event.target.closest?.("[data-tecno-riavvia]")) {
    event.preventDefault();
    void riavvia();
    return true;
  }
  return false;
}

export const STILE_TECNOALARM = `#ed-body .dm-tecno{margin:6px 0 18px}
    #ed-body .dm-tecno-voci{list-style:none;margin:8px 0;padding:0;display:grid;gap:6px}
    #ed-body .dm-tecno-voci li{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;
      padding:9px 12px;border-radius:12px;border:1px solid var(--card-border,#e2e8f0);font-size:13px}
    #ed-body .dm-tecno-voci li .dm-tecno-zone{flex-basis:100%;margin:2px 0 0}
    #ed-body .dm-tecno-voci li span{font-size:11.5px;font-weight:800;opacity:.75}
    #ed-body .dm-tecno-voci li[data-stato="collegata"] span{color:#16a34a;opacity:1}
    #ed-body .dm-tecno-voci li[data-stato="errore"] span,
    #ed-body .dm-tecno-voci li[data-stato="non-risponde"] span{color:#dc2626;opacity:1}
    #ed-body .dm-tecno-nota{margin:8px 0;padding:10px 12px;border-radius:12px;font-size:13px;line-height:1.45;
      background:color-mix(in srgb,#f59e0b 14%,transparent)}
    #ed-body .dm-tecno-riavvia{margin-bottom:8px}
    #ed-body .dm-tecno-msg{display:block;margin-top:6px;font-size:12.5px;font-weight:700}
    #ed-body .dm-tecno-msg[data-errore="true"]{color:#dc2626}`;
