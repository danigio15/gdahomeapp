/* I riquadri con l'immagine: il vestito, la scelta, e i Dispositivi.
 *
 * «Riquadri con l'immagine.» Un riquadro della plancia puo' portare una foto
 * di casa, o un disegno da riquadro, che lo riempie tutto. Le regole stanno
 * nel nucleo (`core/immagine-del-riquadro.js`): cosa si puo' salvare, come si
 * posa l'immagine, la forma del riquadro. Qui c'e' quello che tocca la
 * pagina, ed e' di tutti quelli che hanno un riquadro con l'immagine:
 *
 * - il foglio di stile del riquadro (`.dm-rq`): il velo scuro in fondo con il
 *   nome e lo stato in bianco, l'alone del colore della sezione da acceso,
 *   l'immagine in grigio e piu' scura da spento, i comandi in vetro;
 * - il blocco «Immagine» degli editor: «Carica una foto», «Scegli dai
 *   disegni», l'inquadratura e «Togli immagine». Lo usano la scheda A muro,
 *   le Prese e i Dispositivi; chi lo mette nella sua scheda ascolta
 *   `dm-rqi-cambia` e salva dove sa lui;
 * - i Dispositivi della Home: il guscio vendorizzato disegna le loro card, e
 *   non si riscrive. Si aspetta che le disegni, e a quelle che hanno
 *   un'immagine si cambia il vestito, tenendo gli `id` che il guscio aggiorna.
 *
 * Le riquadri della Home in cima (le tessere) restano come sono: sono numeri
 * da leggere, non cose da accendere. */
import { GRUPPI_DISEGNI, cercaDisegni, disegnoDaRiquadro } from "../core/disegni-da-riquadro.js";
import {
  immagineAccesa,
  immagineDellaStanza,
  statoDellImmagine,
} from "../core/disegno-automatico-della-stanza.js";
import {
  ZOOM_MASSIMO,
  ZOOM_MINIMO,
  chiaveDelDisegno,
  finestraVisibile,
  fondoMarkup,
  fuocoDallaFinestra,
  immaginePulita,
  riquadroConImmagineMarkup,
  srcDaMostrare,
  stileInLinea,
} from "../core/immagine-del-riquadro.js";
import {
  CHIAVE_DELLE_IMMAGINI,
  PAGINE_CON_IMMAGINI,
  SUPERFICI_DA_VESTIRE,
  conLImmagineSciolta,
  idDellaCard,
  immaginiSciolte,
  nomeDellaVoce,
  superficieConImmagine,
  voceDellaCard,
} from "../core/superfici-con-immagine.js";
import { installaLoStileDeiRiquadri } from "./lo-stile-dei-riquadri.js";
import { storeImage } from "./media-picker-section.js";
import {
  activeLocale,
  clean,
  dashboardStore,
  doc,
  esc,
  onEditorRedraw,
  readJson,
  root,
  section,
  t,
  tr,
  wrapFunction,
  writeJsonIfChanged,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_RIQUADRI_CON_IMMAGINE__";

const state = (root[KEY] ||= { installed: false, blocchi: new Map(), misure: new Map() });

export const EVENTO_IMMAGINE = "dm-rqi-cambia";
export const CARTELLA_DEI_RIQUADRI = "riquadri";
/* Il lato lungo di una foto caricata: un riquadro a muro largo trecento punti
 * su uno schermo denso ne mostra seicento; milleduecento lasciano lo zoom. */
export const LATO_MASSIMO = 1200;
const QUALITA = 0.85;

/* ── il foglio di stile ──────────────────────────────────────────────────── */

/* Il foglio di stile sta in `lo-stile-dei-riquadri.js`: lo usa anche il
   pannello a muro, che il resto di questo modulo non lo carica. */

/* ── il blocco «Immagine» ────────────────────────────────────────────────── */

const ICONA_FOTO = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.6"/><path d="M8 6l1.6-2.4h4.8L16 6"/></svg>`;
const ICONA_TAVOLOZZA = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-1.6-1.6-1.8-1.6-3.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4-4-7-9-7Z"/><circle cx="7.5" cy="11" r="1.3" fill="currentColor"/><circle cx="10.5" cy="7" r="1.3" fill="currentColor"/><circle cx="15" cy="7.5" r="1.3" fill="currentColor"/></svg>`;
const ICONA_CASA = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>`;

/* Quello che il blocco ricorda fra un disegno e l'altro della scheda: la
 * scelta dei disegni aperta, la ricerca, la forma dell'inquadratura. La
 * scheda si rifa' spesso — chi salva la ridisegna — e senza questo ogni
 * ridisegno chiuderebbe la scelta sotto il dito. */
function statoDel(chiave) {
  let s = state.blocchi.get(chiave);
  if (!s) {
    s = { disegni: false, cerca: "", forma: 1, messaggio: "", tipo: "" };
    state.blocchi.set(chiave, s);
  }
  return s;
}

const nomeDelDisegno = (voce) =>
  activeLocale() === "it" ? voce?.nome?.it || "" : tr(voce?.nome?.en || "");

/* Le misure vere di un'immagine: i disegni sono quadrati; le foto si sanno
 * quando il browser le ha aperte (vedi `ricordaLaMisura`), e fino ad allora
 * si fa finta che siano 4:3, la forma di quasi tutti i telefoni. */
function misureDi(immagine) {
  if (chiaveDelDisegno(immagine)) return { larghezza: 240, altezza: 240 };
  return state.misure.get(immagine?.src) || { larghezza: 4, altezza: 3 };
}

const percentuale = (n) => `${(n * 100).toFixed(2)}%`;

function cornice(immagine, forma) {
  const f = finestraVisibile(misureDi(immagine), forma, immagine);
  return `left:${percentuale(f.x)};top:${percentuale(f.y)};width:${percentuale(f.w)};height:${percentuale(f.h)}`;
}

function grigliaDeiDisegni(chiave, scelta) {
  const s = statoDel(chiave);
  const lingua = activeLocale();
  const trovati = cercaDisegni(s.cerca, lingua);
  if (!trovati.length)
    return `<div class="dm-rqi-vuoto">${esc(t("Nessun disegno con questo nome.", "No drawing by that name."))}</div>`;
  const pollice = (voce) =>
    `<button type="button" class="dm-rqi-pollice${voce.chiave === scelta ? " si" : ""}" data-dm-rqi-scegli="${esc(voce.chiave)}" aria-pressed="${voce.chiave === scelta}" title="${esc(nomeDelDisegno(voce))}"><img src="${esc(srcDaMostrare({ src: `disegno:${voce.chiave}` }))}" alt="" loading="lazy" decoding="async"><span>${esc(nomeDelDisegno(voce))}</span></button>`;
  const noti = new Set(GRUPPI_DISEGNI.map((g) => g.chiave));
  const gruppi = [
    ...GRUPPI_DISEGNI.map((g) => ({
      nome: lingua === "it" ? g.nome.it : tr(g.nome.en),
      voci: trovati.filter((d) => d.gruppo === g.chiave),
    })),
    { nome: t("Altri", "Others"), voci: trovati.filter((d) => !noti.has(d.gruppo)) },
  ].filter((g) => g.voci.length);
  return gruppi
    .map(
      (g) =>
        `<div class="dm-rqi-gruppo"><div class="dm-rqi-sub">${esc(g.nome)}</div><div class="dm-rqi-pollici">${g.voci.map(pollice).join("")}</div></div>`,
    )
    .join("");
}

/* Come il riquadro parla nell'anteprima: quello che dira' sul tablet, se chi
 * ospita il blocco lo sa (`anteprima`), o un «Acceso» con l'interruttore. */
const ANTEPRIMA_DI_SERIE = () => ({
  stato: t("Acceso", "On"),
  acceso: true,
  destra: `<span class="dm-rq-int on" aria-hidden="true"><i></i></span>`,
  comandi: "",
  classi: "",
});

function corpoDelBlocco(chiave, immagine, { nome, accento, anteprima = null }) {
  const come = anteprima && typeof anteprima === "object" ? anteprima : ANTEPRIMA_DI_SERIE();
  const s = statoDel(chiave);
  const pulita = immaginePulita(immagine);
  const scelta = chiaveDelDisegno(pulita);
  const forma = s.forma === 1.5 ? 1.5 : 1;
  const zoom = Math.round((pulita?.zoom || 1) * 100);
  const inquadratura = pulita
    ? `<div class="dm-rqi-sub">${esc(scelta ? t("Inquadratura · il disegno", "Framing · the drawing") : t("Inquadratura · la tua foto", "Framing · your photo"))}</div>
    <div class="dm-rqi-crop">
      <div class="dm-rqi-tela" data-dm-rqi-tela tabindex="0" role="slider" aria-label="${esc(t("Dove guardare", "Where to look"))}" aria-valuetext="${pulita.fuoco[0]}% ${pulita.fuoco[1]}%" style="aspect-ratio:${misureDi(pulita).larghezza}/${misureDi(pulita).altezza}">
        <img src="${esc(srcDaMostrare(pulita))}" alt="" draggable="false" data-dm-rqi-misura="${esc(pulita.src)}">
        <div class="dm-rqi-cornice" data-dm-rqi-cornice style="${cornice(pulita, forma)}"></div>
        <span class="dm-rqi-mano">✥ ${esc(t("Trascina per spostare", "Drag to move"))}</span>
      </div>
      <div class="dm-rqi-lato">
        <div class="dm-rqi-sub">${esc(t("Forma", "Shape"))}</div>
        <div class="dm-rqi-seg" role="group"><button type="button" class="${forma === 1 ? "si" : ""}" data-dm-rqi-forma="1" aria-pressed="${forma === 1}">${esc(t("Home 1:1", "Home 1:1"))}</button><button type="button" class="${forma === 1.5 ? "si" : ""}" data-dm-rqi-forma="1.5" aria-pressed="${forma === 1.5}">${esc(t("Muro 3:2", "Wall 3:2"))}</button></div>
        <label class="dm-rqi-zoom"><span>${esc(t("Zoom", "Zoom"))} <b data-dm-rqi-zoom-letto>${zoom}%</b></span><input type="range" min="${ZOOM_MINIMO * 100}" max="${ZOOM_MASSIMO * 100}" step="5" value="${zoom}" data-dm-rqi-zoom aria-label="${esc(t("Zoom", "Zoom"))}"></label>
        <div class="dm-rqi-anteprima" data-dm-rqi-anteprima inert>${riquadroConImmagineMarkup({
          immagine: pulita,
          nome: nome || t("Riquadro", "Tile"),
          stato: String(come.stato ?? ""),
          acceso: Boolean(come.acceso),
          accento: come.accento || accento,
          destra: String(come.destra || ""),
          comandi: String(come.comandi || ""),
          classi: String(come.classi || ""),
          stile: `aspect-ratio:${forma}`,
        })}</div>
        <div class="dm-rqi-mini">${esc(t("Si salva solo dove guardare e lo zoom: la foto resta intera, e ogni forma di riquadro la taglia da lì.", "Only where to look and the zoom are saved: the photo stays whole, and each tile shape crops it from there."))}</div>
      </div>
    </div>
    <div class="dm-rqi-azioni"><button type="button" class="dm-rqi-togli" data-dm-rqi-togli>✕ ${esc(t("Togli immagine", "Remove image"))}</button><span class="dm-rqi-mini">${esc(t("Torna il disegno di sempre.", "The usual drawing comes back."))}</span></div>`
    : "";
  return `<div class="dm-rqi-testa"><h3>${esc(t("Immagine", "Image"))}</h3><small>${esc(t("Riempie il riquadro al posto del disegno", "Fills the tile instead of the drawing"))}</small></div>
    <div class="dm-rqi-due">
      <label class="dm-rqi-big"><span class="dm-rqi-ic">${ICONA_FOTO}</span><span><b>${esc(t("Carica una foto", "Upload a photo"))}</b><small>${esc(t("Dal telefono o dal computer · JPG, PNG, HEIC", "From the phone or the computer · JPG, PNG, HEIC"))}</small></span><input type="file" accept="image/*" data-dm-rqi-carica></label>
      <button type="button" class="dm-rqi-big" data-dm-rqi-disegni aria-expanded="${s.disegni}"><span class="dm-rqi-ic viola">${ICONA_TAVOLOZZA}</span><span><b>${esc(t("Scegli dai disegni", "Choose from the drawings"))}</b><small>${esc(t("Le illustrazioni della plancia", "The dashboard's illustrations"))}</small></span></button>
    </div>
    <output class="dm-rqi-stato" data-dm-rqi-stato data-tipo="${esc(s.tipo)}">${esc(s.messaggio)}</output>
    ${
      s.disegni
        ? `<div class="dm-rqi-scelta"><input type="search" class="dm-rqi-cerca" data-dm-rqi-cerca value="${esc(s.cerca)}" placeholder="${esc(t("Cerca un disegno…", "Search a drawing…"))}" aria-label="${esc(t("Cerca un disegno…", "Search a drawing…"))}" autocomplete="off"><div class="dm-rqi-griglia" data-dm-rqi-griglia>${grigliaDeiDisegni(chiave, scelta)}</div></div>`
        : ""
    }
    ${inquadratura}
    <div class="dm-rqi-nota"><span class="dm-rqi-ic">${ICONA_CASA}</span><span><b>${esc(t("Resta in casa, nell'add-on", "It stays at home, in the add-on"))}</b><small>${esc(t("La foto si salva nell'add-on GdAHome, con le altre foto della plancia. Prima di partire il telefono la riduce a 1200 px; non passa da nessun server esterno.", "The photo is saved in the GdAHome add-on, with the dashboard's other photos. Before it leaves, the phone shrinks it to 1200 px; it goes through no outside server."))}</small></span></div>`;
}

/**
 * Il blocco «Immagine» di un riquadro, da mettere nella scheda che lo
 * configura. `chiave` dice di chi e' (una scheda puo' averne piu' d'uno):
 * torna nell'evento `dm-rqi-cambia`, con l'immagine nuova (o `null`).
 */
export function bloccoImmagineMarkup({
  chiave,
  immagine,
  nome = "",
  accento = "#0ea5e9",
  anteprima = null,
}) {
  const pulita = immaginePulita(immagine);
  const come = anteprima && typeof anteprima === "object" ? anteprima : null;
  return `<section class="dm-rqi" data-dm-rqi="${esc(chiave)}" data-dm-rqi-nome="${esc(nome)}" data-dm-rqi-accento="${esc(accento)}"${come ? ` data-dm-rqi-come="${esc(JSON.stringify(come))}"` : ""} data-dm-rqi-valore="${esc(JSON.stringify(pulita))}">${corpoDelBlocco(chiave, pulita, { nome, accento, anteprima: come })}</section>`;
}

function anteprimaDel(blocco) {
  try {
    return JSON.parse(blocco?.dataset?.dmRqiCome || "null");
  } catch (_errore) {
    return null;
  }
}

function valoreDel(blocco) {
  try {
    return immaginePulita(JSON.parse(blocco?.dataset?.dmRqiValore || "null"));
  } catch (_errore) {
    return null;
  }
}

function ridipingi(blocco) {
  if (!blocco) return;
  blocco.innerHTML = corpoDelBlocco(blocco.dataset.dmRqi, valoreDel(blocco), {
    nome: blocco.dataset.dmRqiNome || "",
    accento: blocco.dataset.dmRqiAccento || "#0ea5e9",
    anteprima: anteprimaDel(blocco),
  });
}

/* L'immagine scelta: si scrive nel blocco, si dice a chi lo ospita, e il
 * blocco si rifa'. Chi lo ospita salva; il blocco non sa dove. */
function scegli(blocco, immagine, { ridisegna = true } = {}) {
  const pulita = immaginePulita(immagine);
  blocco.dataset.dmRqiValore = JSON.stringify(pulita);
  if (ridisegna) ridipingi(blocco);
  blocco.dispatchEvent(
    new CustomEvent(EVENTO_IMMAGINE, {
      bubbles: true,
      detail: { chiave: blocco.dataset.dmRqi, immagine: pulita },
    }),
  );
}

function diciNelBlocco(blocco, messaggio, tipo = "") {
  const s = statoDel(blocco.dataset.dmRqi);
  s.messaggio = messaggio;
  s.tipo = tipo;
  const uscita = blocco.querySelector("[data-dm-rqi-stato]");
  if (uscita) {
    uscita.textContent = messaggio;
    uscita.dataset.tipo = tipo;
  }
}

/* Mentre si trascina o si muove lo zoom, si aggiornano la cornice e
 * l'anteprima e basta: rifare il blocco sotto il dito lo farebbe saltare. */
function aggiornaLaVista(blocco, immagine) {
  const s = statoDel(blocco.dataset.dmRqi);
  const forma = s.forma === 1.5 ? 1.5 : 1;
  const c = blocco.querySelector("[data-dm-rqi-cornice]");
  if (c) c.setAttribute("style", cornice(immagine, forma));
  const tela = blocco.querySelector("[data-dm-rqi-tela]");
  tela?.setAttribute("aria-valuetext", `${immagine.fuoco[0]}% ${immagine.fuoco[1]}%`);
  const img = blocco.querySelector("[data-dm-rqi-anteprima] .dm-rq-img");
  if (img) img.setAttribute("style", stileInLinea(immagine));
  const letto = blocco.querySelector("[data-dm-rqi-zoom-letto]");
  if (letto) letto.textContent = `${Math.round(immagine.zoom * 100)}%`;
}

/* ── la foto che parte dal telefono ──────────────────────────────────────── */

/* Si riduce prima di partire: una foto del telefono pesa cinque megabyte, un
 * riquadro ne mostra qualche centinaio di punti. WebP all'85%, o JPEG dove il
 * browser non sa scrivere WebP (Safari vecchi): il ponte accetta tutti e due. */
async function apriLaFoto(file) {
  if (typeof root.createImageBitmap === "function") {
    try {
      const bitmap = await root.createImageBitmap(file);
      return {
        sorgente: bitmap,
        w: bitmap.width,
        h: bitmap.height,
        chiudi: () => bitmap.close?.(),
      };
    } catch (_errore) {
      /* Qualche formato il browser lo apre solo come <img>: si riprova. */
    }
  }
  const url = root.URL.createObjectURL(file);
  try {
    const img = await new Promise((fatto, rotto) => {
      const nuova = new root.Image();
      nuova.onload = () => fatto(nuova);
      nuova.onerror = () => rotto(new Error("decode"));
      nuova.src = url;
    });
    return {
      sorgente: img,
      w: img.naturalWidth,
      h: img.naturalHeight,
      chiudi: () => root.URL.revokeObjectURL(url),
    };
  } catch (errore) {
    root.URL.revokeObjectURL(url);
    throw errore;
  }
}

const comeBlob = (tela, tipo) =>
  new Promise((fatto) => {
    try {
      tela.toBlob((blob) => fatto(blob), tipo, QUALITA);
    } catch (_errore) {
      fatto(null);
    }
  });

export async function riduciLaFoto(file, lato = LATO_MASSIMO) {
  const aperta = await apriLaFoto(file);
  try {
    if (!aperta.w || !aperta.h) throw new Error("decode");
    const scala = Math.min(1, lato / Math.max(aperta.w, aperta.h));
    const w = Math.max(1, Math.round(aperta.w * scala));
    const h = Math.max(1, Math.round(aperta.h * scala));
    const tela = doc.createElement("canvas");
    tela.width = w;
    tela.height = h;
    const ctx = tela.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(aperta.sorgente, 0, 0, w, h);
    let blob = await comeBlob(tela, "image/webp");
    let suffisso = ".webp";
    if (!blob || blob.type !== "image/webp") {
      blob = await comeBlob(tela, "image/jpeg");
      suffisso = ".jpg";
    }
    if (!blob) throw new Error("encode");
    const radice =
      clean(file?.name)
        .replace(/\.[^.]*$/, "")
        .slice(0, 60) || "riquadro";
    return { blob, nome: `${radice}${suffisso}`, larghezza: w, altezza: h };
  } finally {
    aperta.chiudi();
  }
}

/* Il blocco che sta in pagina ADESSO, per la stessa chiave (#711).
 *
 * La scheda che ospita il blocco si ridisegna da sola — arriva una
 * configurazione, la pagina torna in primo piano — e il blocco di prima resta
 * in mano a chi l'aveva preso, staccato dalla pagina. Ridurre e caricare una
 * foto dura qualche secondo: dire «ho scelto» a un blocco staccato e' dirlo a
 * nessuno, perche' l'annuncio non risale fino a chi salva. La foto partiva,
 * arrivava nel ponte e non finiva su niente: «carico la foto e non succede
 * nulla». Prima di scriverci si ricerca, come fa gia' «Sfoglia». */
function bloccoVivo(blocco, chiave = blocco?.dataset?.dmRqi) {
  if (blocco?.isConnected) return blocco;
  /* La chiave da sola non dice di chi e' il blocco: quelle dei dispositivi
   * sono il posto nell'elenco (`dispositivo-0`), e se intanto l'elenco e'
   * stato riordinato o accorciato allo stesso posto c'e' un altro. Il blocco
   * porta anche il nome di chi e': se non e' piu' quello, la foto non si
   * mette su nessuno — meglio persa che sul dispositivo sbagliato. */
  const nome = blocco?.dataset?.dmRqiNome;
  for (const altro of doc.querySelectorAll("[data-dm-rqi]"))
    if (altro.dataset.dmRqi === chiave && (nome === undefined || altro.dataset.dmRqiNome === nome))
      return altro;
  return blocco;
}

async function caricaNelBlocco(blocco, file) {
  const chiave = blocco.dataset.dmRqi;
  diciNelBlocco(blocco, t("Riduco e carico la foto…", "Shrinking and uploading the photo…"));
  try {
    const ridotta = await riduciLaFoto(file);
    const src = await storeImage(ridotta.blob, ridotta.nome, { cartella: CARTELLA_DEI_RIQUADRI });
    const immagine = immaginePulita({ src, fuoco: [50, 50], zoom: 1 });
    if (!immagine) throw new Error(t("indirizzo non valido", "invalid address"));
    state.misure.set(immagine.src, { larghezza: ridotta.larghezza, altezza: ridotta.altezza });
    statoDel(chiave).disegni = false;
    const vivo = bloccoVivo(blocco, chiave);
    diciNelBlocco(vivo, "");
    scegli(vivo, immagine);
  } catch (errore) {
    diciNelBlocco(
      bloccoVivo(blocco, chiave),
      `${t("Caricamento non riuscito", "Upload failed")} (${clean(errore?.message) || "?"})`,
      "errore",
    );
  }
}

/* La foto scelta dal campo del blocco.
 *
 * Il campo si svuota DOPO, a foto partita: serve a poter riscegliere lo stesso
 * file, e non c'e' ragione di svuotarlo mentre il file e' ancora in viaggio. */
function fotoScelta(campo, chiave) {
  const file = campo.files?.[0];
  if (!file) return;
  const blocco = bloccoVivo(campo.closest?.("[data-dm-rqi]"), chiave);
  if (!blocco) return;
  caricaNelBlocco(blocco, file).finally(() => {
    try {
      campo.value = "";
    } catch (_errore) {}
  });
}

/* Chi tocca «Carica una foto» apre la finestra dei file, e la finestra resta
 * aperta quanto serve a trovare la foto. Se intanto la scheda si ridisegna, il
 * campo toccato non sta piu' in pagina: la sua scelta non risale fino al
 * documento, e l'ascolto di tutti i blocchi non la sente. Al tocco il campo si
 * prende un ascolto suo, che vale solo in quel caso — in pagina risponde
 * l'ascolto di sempre, e la foto non parte due volte. */
const campiArmati = new WeakSet();
function armaIlCampo(campo, chiave) {
  if (!campo || campiArmati.has(campo)) return;
  campiArmati.add(campo);
  campo.addEventListener("change", () => {
    if (!campo.isConnected) fotoScelta(campo, chiave);
  });
}

/* ── i gesti del blocco ──────────────────────────────────────────────────── */

function bloccoDi(evento) {
  return evento.target?.closest?.("[data-dm-rqi]") || null;
}

function onClick(evento) {
  const blocco = bloccoDi(evento);
  if (!blocco) return;
  const chiave = blocco.dataset.dmRqi;
  const s = statoDel(chiave);
  const carica = evento.target.matches?.("[data-dm-rqi-carica]")
    ? evento.target
    : evento.target.closest?.("label")?.querySelector?.("[data-dm-rqi-carica]");
  if (carica) armaIlCampo(carica, chiave);
  const bersaglio = evento.target.closest(
    "[data-dm-rqi-disegni],[data-dm-rqi-scegli],[data-dm-rqi-forma],[data-dm-rqi-togli]",
  );
  if (!bersaglio) return;
  evento.preventDefault();
  evento.stopPropagation();
  const d = bersaglio.dataset;
  if (d.dmRqiDisegni !== undefined) {
    s.disegni = !s.disegni;
    ridipingi(blocco);
    if (s.disegni) blocco.querySelector("[data-dm-rqi-cerca]")?.focus?.({ preventScroll: true });
    return;
  }
  if (d.dmRqiScegli) {
    const voce = disegnoDaRiquadro(d.dmRqiScegli);
    if (!voce) return;
    diciNelBlocco(blocco, "");
    scegli(blocco, { src: `disegno:${voce.chiave}`, fuoco: voce.fuoco, zoom: 1 });
    return;
  }
  if (d.dmRqiForma) {
    s.forma = Number(d.dmRqiForma) === 1.5 ? 1.5 : 1;
    ridipingi(blocco);
    return;
  }
  if (d.dmRqiTogli !== undefined) {
    diciNelBlocco(blocco, "");
    scegli(blocco, null);
  }
}

function onInput(evento) {
  const blocco = bloccoDi(evento);
  if (!blocco) return;
  const campo = evento.target;
  if (campo.matches?.("[data-dm-rqi-cerca]")) {
    statoDel(blocco.dataset.dmRqi).cerca = campo.value;
    const griglia = blocco.querySelector("[data-dm-rqi-griglia]");
    if (griglia)
      griglia.innerHTML = grigliaDeiDisegni(
        blocco.dataset.dmRqi,
        chiaveDelDisegno(valoreDel(blocco)),
      );
    evento.stopPropagation();
    return;
  }
  if (campo.matches?.("[data-dm-rqi-zoom]")) {
    const ora = valoreDel(blocco);
    if (!ora) return;
    const nuova = immaginePulita({ ...ora, zoom: Number(campo.value) / 100 });
    blocco.dataset.dmRqiValore = JSON.stringify(nuova);
    aggiornaLaVista(blocco, nuova);
    evento.stopPropagation();
  }
}

function onChange(evento) {
  const blocco = bloccoDi(evento);
  if (!blocco) return;
  const campo = evento.target;
  if (campo.matches?.("[data-dm-rqi-carica]")) {
    evento.stopPropagation();
    fotoScelta(campo, blocco.dataset.dmRqi);
    return;
  }
  if (campo.matches?.("[data-dm-rqi-zoom]")) {
    evento.stopPropagation();
    const ora = valoreDel(blocco);
    if (ora) scegli(blocco, { ...ora, zoom: Number(campo.value) / 100 }, { ridisegna: false });
    return;
  }
  if (campo.matches?.("[data-dm-rqi-cerca]")) evento.stopPropagation();
}

/* Trascinare la cornice: dove la si lascia, li' si guarda. Un tocco fuori
 * dalla cornice ce la porta sopra, col centro sotto il dito. */
function onPointerDown(evento) {
  const tela = evento.target?.closest?.("[data-dm-rqi-tela]");
  if (!tela || evento.button > 0) return;
  const blocco = tela.closest("[data-dm-rqi]");
  const immagine = valoreDel(blocco);
  if (!blocco || !immagine) return;
  evento.preventDefault();
  const forma = statoDel(blocco.dataset.dmRqi).forma === 1.5 ? 1.5 : 1;
  const misure = misureDi(immagine);
  const rett = tela.getBoundingClientRect();
  if (!rett.width || !rett.height) return;
  let f = finestraVisibile(misure, forma, immagine);
  const px = (evento.clientX - rett.left) / rett.width;
  const py = (evento.clientY - rett.top) / rett.height;
  let ora = immagine;
  const dentro = px >= f.x && px <= f.x + f.w && py >= f.y && py <= f.y + f.h;
  if (!dentro) {
    const fuoco = fuocoDallaFinestra(misure, forma, immagine, px - f.w / 2, py - f.h / 2);
    ora = immaginePulita({ ...immagine, fuoco });
    f = finestraVisibile(misure, forma, ora);
    aggiornaLaVista(blocco, ora);
  }
  const inizio = { x: evento.clientX, y: evento.clientY, fx: f.x, fy: f.y };
  try {
    tela.setPointerCapture?.(evento.pointerId);
  } catch (_errore) {}
  const muovi = (e) => {
    const fuoco = fuocoDallaFinestra(
      misure,
      forma,
      ora,
      inizio.fx + (e.clientX - inizio.x) / rett.width,
      inizio.fy + (e.clientY - inizio.y) / rett.height,
    );
    ora = immaginePulita({ ...ora, fuoco });
    blocco.dataset.dmRqiValore = JSON.stringify(ora);
    aggiornaLaVista(blocco, ora);
  };
  const lascia = () => {
    tela.removeEventListener("pointermove", muovi);
    tela.removeEventListener("pointerup", lascia);
    tela.removeEventListener("pointercancel", lascia);
    scegli(blocco, ora, { ridisegna: false });
  };
  tela.addEventListener("pointermove", muovi);
  tela.addEventListener("pointerup", lascia);
  tela.addEventListener("pointercancel", lascia);
}

/* Con la tastiera: le frecce spostano il fuoco di due punti alla volta. */
const FRECCE = Object.freeze({
  ArrowLeft: [-2, 0],
  ArrowRight: [2, 0],
  ArrowUp: [0, -2],
  ArrowDown: [0, 2],
});
function onKeyDown(evento) {
  const tela = evento.target?.closest?.("[data-dm-rqi-tela]");
  const passo = FRECCE[evento.key];
  if (!tela || !passo) return;
  const blocco = tela.closest("[data-dm-rqi]");
  const ora = valoreDel(blocco);
  if (!ora) return;
  evento.preventDefault();
  const nuova = immaginePulita({
    ...ora,
    fuoco: [ora.fuoco[0] + passo[0], ora.fuoco[1] + passo[1]],
  });
  aggiornaLaVista(blocco, nuova);
  scegli(blocco, nuova, { ridisegna: false });
}

/* La misura vera di una foto, appena il browser l'ha aperta: la cornice
 * dipende dalla forma della foto, e una foto verticale non e' una 4:3. */
function ricordaLaMisura(evento) {
  const img = evento.target;
  if (!img?.matches?.("img[data-dm-rqi-misura]")) return;
  const src = img.dataset.dmRqiMisura;
  if (!src || chiaveDelDisegno({ src }) || !img.naturalWidth) return;
  const prima = state.misure.get(src);
  if (prima?.larghezza === img.naturalWidth && prima?.altezza === img.naturalHeight) return;
  state.misure.set(src, { larghezza: img.naturalWidth, altezza: img.naturalHeight });
  ridipingi(img.closest("[data-dm-rqi]"));
}

/* La foto salvata che il browser non riesce a mostrare: lo si dice, invece
 * di lasciare il «?» di Safari in mezzo alla cornice (#285). */
function fotoCheNonSiVede(evento) {
  const img = evento.target;
  if (!img?.matches?.("img[data-dm-rqi-misura]")) return;
  const src = img.dataset.dmRqiMisura;
  if (!src || chiaveDelDisegno({ src })) return;
  const blocco = img.closest("[data-dm-rqi]");
  if (!blocco) return;
  diciNelBlocco(
    blocco,
    t(
      "La foto è salvata, ma il browser non riesce ad aprirla. Riprova a caricarla; se resta così, riavvia Home Assistant.",
      "The photo is saved, but the browser cannot open it. Try uploading it again; if it stays like this, restart Home Assistant.",
    ),
    "errore",
  );
}

/* ── i Dispositivi della Home ────────────────────────────────────────────── */

/* Il colore della sezione Dispositivi: l'azzurro che la card accesa ha
 * sempre avuto. */
const ACCENTO_DEI_DISPOSITIVI = "#0ea5e9";

function dispositivi() {
  try {
    const letti = root.getDevices?.();
    if (Array.isArray(letti)) return letti;
  } catch (_errore) {}
  const salvati = readJson("cd_devices", []);
  return Array.isArray(salvati) ? salvati : [];
}

/**
 * Il vestito di una card dei Dispositivi con l'immagine.
 *
 * Il guscio la riscrive quando rifa' la griglia, e la aggiorna per `id`
 * (`dev-st-N`, `dev-val-N`) e con la classe `on`: il vestito nuovo tiene gli
 * stessi `id` e la stessa card, quindi l'aggiornamento del guscio continua a
 * funzionare senza sapere niente. Il tasto dell'interruttore e' il suo, con il
 * suo `onclick`: cambia solo la forma.
 */
export function vestiLaCardDelDispositivo(card, dispositivo, indice) {
  const immagine = immaginePulita(dispositivo?.immagine);
  if (!card || !immagine) return false;
  if (card.dataset.dmRqVestita === JSON.stringify(immagine)) return false;
  const tasto = card.querySelector(".dev-pwr");
  const stato = card.querySelector(`#dev-st-${indice}`)?.textContent || "—";
  const valore = card.querySelector(`#dev-val-${indice}`)?.textContent || "";
  card.classList.add("dm-rq");
  card.style.setProperty("--acc", ACCENTO_DEI_DISPOSITIVI);
  card.dataset.dmRqVestita = JSON.stringify(immagine);
  const markup = riquadroConImmagineMarkup({
    immagine,
    nome: clean(dispositivo?.name),
    stato,
    acceso: card.classList.contains("on"),
    accento: ACCENTO_DEI_DISPOSITIVI,
  });
  /* Dal riquadro si prende solo l'interno: la card resta quella del guscio. */
  const scatola = doc.createElement("div");
  scatola.innerHTML = markup;
  const fatto = scatola.firstElementChild;
  if (!fatto) return false;
  card.replaceChildren(...fatto.childNodes);
  const statoNodo = card.querySelector(".dm-rq-stato>span");
  if (statoNodo) {
    statoNodo.id = `dev-st-${indice}`;
    statoNodo.classList.add("dev-st");
    const val = doc.createElement("span");
    val.id = `dev-val-${indice}`;
    val.className = "dev-val dm-rq-val";
    val.textContent = valore;
    statoNodo.after(val);
  }
  if (tasto) {
    tasto.className = "dev-pwr dm-rq-int dm-rq-segue";
    tasto.replaceChildren(doc.createElement("i"));
    tasto.setAttribute("aria-label", clean(dispositivo?.name));
    card.querySelector(".dm-rq-alto")?.append(tasto);
  }
  return true;
}

function vestiIDispositivi() {
  const elenco = dispositivi();
  elenco.forEach((d, i) => {
    const card = doc?.getElementById?.(`dev-card-${i}`);
    if (!card) return;
    if (immaginePulita(d?.immagine)) vestiLaCardDelDispositivo(card, d, i);
  });
}

/* ── la scheda dei Dispositivi nel Config ────────────────────────────────── */

const SCHEDA_HOME = "sez0";
const schedaAperta = () => clean(doc?.querySelector?.(".ed-tab.active")?.dataset?.tab);
const chiaveDelDispositivo = (i) => `dispositivo-${i}`;

function pollicino(d) {
  const immagine = immaginePulita(d?.immagine);
  if (immagine)
    return `<img src="${esc(srcDaMostrare(immagine))}" alt="" style="${esc(stileInLinea(immagine))}">`;
  const icona = clean(d?.icon) || "🔌";
  /* Le stanze portano l'icona di Home Assistant («mdi:sofa»): scritta cosi'
   * nel quadratino si leggeva il nome tagliato. E non va chiesta a
   * `<ha-icon>`: nell'app la plancia non sta dentro Home Assistant, quel
   * componente non c'e' e il quadratino restava vuoto. Il disegno lo fa il
   * motore delle icone di casa, che va ovunque. */
  if (/^mdi:/i.test(icona)) {
    const motore = globalThis.DashboardModernIconEngine;
    const tipo = d?.superficie === "stanze" ? "room" : "action";
    if (typeof motore?.markup === "function") return motore.markup(tipo, icona, { size: 24 });
    const segno = SEGNO_DELLA_FAMIGLIA[d?.superficie];
    return esc(segno && !/^mdi:/i.test(segno) ? segno : "🏠");
  }
  return esc(icona);
}

/* Una voce senza icona sua — una luce, un clima — mostrava la cornice 🖼️,
 * uguale al tasto accanto e uguale per tutte: una colonna di quadretti. Al
 * suo posto il segno della sua famiglia. */
const SEGNO_DELLA_FAMIGLIA = Object.freeze({
  luci: "💡",
  clima: "🌡️",
  tapparelle: "🪟",
  telecamere: "📹",
  stanze: "mdi:home",
  elettrodomestici: "🧺",
  robot: "🤖",
  varchi: "🚪",
  presenza: "🚶",
  azioni: "⚡",
  energia: "⚡",
  piscina: "🏊",
  irrigazione: "💧",
  home: "🏠",
  auto: "🚗",
  dispositivi: "🔌",
  prese: "🔌",
});

function segnoDellaVoce(superficie, voce) {
  return clean(voce?.icon) || SEGNO_DELLA_FAMIGLIA[superficie] || "🖼️";
}

function pannelloDeiDispositivi() {
  const elenco = dispositivi();
  if (!elenco.length) return "";
  const aperto = state.dispositivoAperto ?? -1;
  return `<div class="ed-sec-title">🖼️ ${esc(t("Immagini dei Dispositivi", "Device images"))}</div>
    <div class="ed-intro">${esc(t("Un dispositivo della Home può avere una foto o un disegno che riempie il suo riquadro. Nome e stato restano sul velo scuro in fondo, in bianco.", "A Home device can have a photo or a drawing that fills its tile. Name and state stay on the dark veil at the bottom, in white."))}</div>
    <div class="ed-list">${elenco
      .map((d, i) => {
        const nome = clean(d?.name) || `#${i + 1}`;
        const immagine = immaginePulita(d?.immagine);
        return `<div class="ed-row dm-rq-riga" data-dm-rq-dispositivo="${i}">
        <span class="dm-rq-pollicino" aria-hidden="true">${pollicino(d)}</span>
        <span class="ed-row-main"><strong class="ed-row-new">${esc(nome)}</strong><small class="ed-row-old">${esc(immagine ? (chiaveDelDisegno(immagine) ? t("Disegno", "Drawing") : t("Foto", "Photo")) : t("Senza immagine", "No image"))}</small></span>
        <button type="button" class="dm-rq-apri" data-dm-rq-apri="${i}" aria-expanded="${aperto === i}">🖼️ ${esc(t("Immagine", "Image"))}</button>
      </div>${aperto === i ? bloccoImmagineMarkup({ chiave: chiaveDelDispositivo(i), immagine, nome, accento: ACCENTO_DEI_DISPOSITIVI }) : ""}`;
      })
      .join("")}</div>`;
}

function firmaDelPannello() {
  return `${state.dispositivoAperto ?? -1}|${JSON.stringify(dispositivi().map((d) => [d?.name, d?.icon, d?.immagine]))}`;
}

export function ensurePannelloDeiDispositivi(body = doc?.getElementById?.("ed-body")) {
  if (!body) return false;
  let pannello = body.querySelector(":scope > [data-dm-rq-dispositivi]");
  if (schedaAperta() !== SCHEDA_HOME || !dispositivi().length) {
    pannello?.remove();
    return false;
  }
  const firma = firmaDelPannello();
  if (pannello && pannello.dataset.dmFirma === firma && body.lastElementChild === pannello)
    return true;
  if (!pannello) {
    pannello = doc.createElement("div");
    pannello.className = "dm-rq-dispositivi";
    pannello.dataset.dmRqDispositivi = "true";
  }
  if (pannello.dataset.dmFirma !== firma) {
    pannello.dataset.dmFirma = firma;
    pannello.innerHTML = pannelloDeiDispositivi();
  }
  if (body.lastElementChild !== pannello) body.append(pannello);
  return true;
}

function onClickDelPannello(evento) {
  const tasto = evento.target?.closest?.("[data-dm-rq-dispositivi] [data-dm-rq-apri]");
  if (!tasto) return;
  evento.preventDefault();
  const i = Number(tasto.dataset.dmRqApri);
  state.dispositivoAperto = state.dispositivoAperto === i ? -1 : i;
  ensurePannelloDeiDispositivi();
}

/* L'immagine scelta nel blocco di un dispositivo: si scrive nel suo
 * `cd_devices`, la griglia della Home si rifa', e il pannello si aggiorna
 * senza chiudere il blocco aperto. */
function onCambiaDispositivo(evento) {
  const chiave = String(evento.detail?.chiave || "");
  const m = /^dispositivo-(\d+)$/.exec(chiave);
  if (!m) return;
  const i = Number(m[1]);
  const elenco = dispositivi().map((d) => ({ ...d }));
  if (!elenco[i]) return;
  const immagine = immaginePulita(evento.detail?.immagine);
  if (immagine) elenco[i].immagine = immagine;
  else delete elenco[i].immagine;
  writeJsonIfChanged("cd_devices", elenco);
  root.buildDeviceCards?.();
  const riga = doc?.querySelector?.(`[data-dm-rq-dispositivo="${i}"] .dm-rq-pollicino`);
  if (riga) riga.innerHTML = pollicino(elenco[i]);
  const pannello = doc?.querySelector?.("[data-dm-rq-dispositivi]");
  if (pannello) pannello.dataset.dmFirma = firmaDelPannello();
}

/* ── le card del guscio: luci, clima, tapparelle, telecamere, stanze, azioni ──
 *
 * «Lo devi aggiungere a tutti.» Le card che il guscio e le sue sezioni
 * disegnano da se' non si riscrivono: hanno i loro comandi — la levetta, il
 * cursore della luminosita', ▲ ■ ▼, il meno e il piu' — e i loro
 * aggiornamenti per `id`. A quelle con un'immagine si mette sotto il fondo
 * (`fondoMarkup`: la foto e il velo scuro) e la classe `dm-rq-fondo`, che fa
 * il testo bianco e lascia ogni tasto dov'e' e com'e'. Quali card e di chi
 * sono lo dice l'elenco del nucleo (`core/superfici-con-immagine.js`): una
 * card nuova lo prende aggiungendo una riga li'. */

/* Il nome di una card che non e' la voce di un elenco: quello che dice a chi
 * legge (`aria-label`), o la sua prima scritta. */
function nomeDellaCard(card, ripiego) {
  const detto = clean(card.getAttribute?.("aria-label"));
  if (detto) return detto;
  const scritta = card.querySelector?.(
    "[class*='label'],[class*='name'],[class*='nome'],[class*='titolo'],strong,b",
  );
  return clean(scritta?.textContent).slice(0, 40) || ripiego;
}

/* Le voci di una superficie, dove stanno scritte. Quelle «mappa» sono le card
 * che la pagina ha adesso, ognuna con la sua chiave. */
function vociDi(superficie) {
  if (superficie.forma === "mappa") {
    const mappa = immaginiSciolte(readJson(CHIAVE_DELLE_IMMAGINI, {}));
    const viste = new Map();
    for (const card of doc?.querySelectorAll?.(superficie.selettore) || []) {
      if (card.closest("#dm-muro")) continue;
      const id = idDellaCard(superficie, card);
      if (!id || viste.has(id)) continue;
      viste.set(id, {
        chiave: id,
        name: nomeDellaCard(card, id),
        immagine: mappa[`${superficie.chiave}:${id}`] || null,
      });
    }
    return [...viste.values()];
  }
  if (superficie.sezione) {
    const voci = section(superficie.sezione, []);
    return Array.isArray(voci) ? voci : [];
  }
  if (superficie.chiave === "dispositivi") return dispositivi();
  if (superficie.forma === "righe") {
    const righe = readJson(superficie.casella, {})?.righe;
    return Array.isArray(righe) ? righe : [];
  }
  const voci = readJson(superficie.casella, []);
  return Array.isArray(voci) ? voci : [];
}

function vestiUnaCard(superficie, card, voce) {
  const immagine = immaginePulita(voce?.immagine);
  const dove = (superficie.dentro && card.querySelector(superficie.dentro)) || card;
  const firma = immagine ? JSON.stringify(immagine) : "";
  const posata = dove.querySelector(":scope > .dm-rq-img");
  if ((dove.dataset.dmRqFondo || "") === firma && Boolean(posata) === Boolean(immagine))
    return false;
  dove.querySelectorAll(":scope > .dm-rq-img, :scope > .dm-rq-velo").forEach((n) => n.remove());
  if (!immagine) {
    dove.classList.remove("dm-rq-fondo");
    delete dove.dataset.dmRqFondo;
    return true;
  }
  dove.classList.add("dm-rq-fondo");
  dove.dataset.dmRqFondo = firma;
  dove.insertAdjacentHTML("afterbegin", fondoMarkup(immagine));
  return true;
}

/** Veste ogni card della pagina che ha un'immagine; toglie il vestito a chi
 * non l'ha piu'. Restituisce quante card ha toccato. */
export function vestiLeCardDellaPlancia(radice = doc) {
  if (!radice?.querySelectorAll) return 0;
  let toccate = 0;
  for (const superficie of SUPERFICI_DA_VESTIRE) {
    const card = [...radice.querySelectorAll(superficie.selettore)];
    if (!card.length) continue;
    const voci =
      superficie.forma === "mappa" ? readJson(CHIAVE_DELLE_IMMAGINI, {}) : vociDi(superficie);
    const stanze = superficie.chiave === "stanze";
    card.forEach((c, indice) => {
      /* Una card del muro o una gia' col vestito proprio non si tocca. */
      if (c.closest("#dm-muro") || c.classList.contains("dm-rq")) return;
      let voce = voceDellaCard(superficie, voci, c, indice);
      /* Una stanza col suo interruttore «Immagine»: acceso, la sua immagine o
       * il disegno che il nome dice (calcolato qui, mai scritto); spento,
       * niente (`disegno-automatico-della-stanza.js`). */
      if (stanze) voce = { immagine: immagineDellaStanza(voce) };
      if (vestiUnaCard(superficie, c, voce)) toccate += 1;
    });
  }
  return toccate;
}

/* Il guscio rifa' le card quando vuole: si guardano le pagine dove stanno
 * (`PAGINE_CON_IMMAGINI`, non tutto il documento), e dopo ogni giro di cambi
 * — uno per fotogramma — si rivestono. I nostri cambi non rimettono in moto
 * niente: una card gia' vestita come deve resta com'e'. Una pagina che non
 * c'e' ancora si prende al prossimo giro di installazione. */
function guardaLaPlancia() {
  if (!root.MutationObserver || !doc?.getElementById) return;
  let inAttesa = false;
  const giro = () => {
    inAttesa = false;
    try {
      vestiLeCardDellaPlancia();
    } catch (_errore) {}
  };
  state.osservatore ||= new root.MutationObserver(() => {
    if (inAttesa) return;
    inAttesa = true;
    (root.requestAnimationFrame || root.setTimeout)(giro);
  });
  const guardate = (state.pagineGuardate ||= new Set());
  for (const id of PAGINE_CON_IMMAGINI) {
    const pagina = doc.getElementById(id);
    if (!pagina || guardate.has(pagina)) continue;
    guardate.add(pagina);
    state.osservatore.observe(pagina, { childList: true, subtree: true });
  }
  giro();
}

/* ── la scheda «Immagini dei riquadri» nel Config ────────────────────────
 *
 * Nella Home del config, sotto i Dispositivi: per ogni superficie le sue
 * voci, ognuna col suo «🖼️ Immagine» che apre il blocco. L'immagine si scrive
 * addosso alla voce, dove la voce sta gia'. */
const chiaveDellaCard = (superficie, k) => `card:${superficie}:${k}`;

function pannelloDelleCard() {
  const gruppi = SUPERFICI_DA_VESTIRE.map((superficie) => ({
    superficie,
    voci: vociDi(superficie),
  })).filter((g) => g.voci.length);
  if (!gruppi.length) return "";
  const aperta = state.cardAperta || "";
  const lingua = activeLocale();
  return `<div class="ed-sec-title">🖼️ ${esc(t("Immagini dei riquadri", "Tile images"))}</div>
    <div class="ed-intro">${esc(t("Ogni card della plancia può avere una foto o un disegno che la riempie: le luci, il clima, le tapparelle, le telecamere, le stanze, le azioni rapide. I comandi restano sopra, in chiaro; a muro la stessa immagine si vede nelle pagine che si riempiono da sole.", "Every dashboard card can have a photo or a drawing that fills it: lights, climate, blinds, cameras, rooms, quick actions. The controls stay on top, readable; on the wall the same image shows on the pages that fill themselves."))}</div>
    ${gruppi
      .map(
        ({
          superficie,
          voci,
        }) => `<div class="dm-rq-sub-titolo">${esc(lingua === "it" ? superficie.nome.it : tr(superficie.nome.en))}</div>
    <div class="ed-list">${voci
      .map((voce, k) => {
        const chiave = chiaveDellaCard(superficie.chiave, k);
        const nome = nomeDellaVoce(voce, `#${k + 1}`);
        const immagine = immaginePulita(voce?.immagine);
        /* Una stanza ha il suo interruttore «Immagine», e la riga dice cosa
         * si vede: la foto, il disegno scelto, il disegno del nome, niente. */
        const stanza = superficie.chiave === "stanze";
        const stato = stanza ? statoDellImmagine(voce) : immagine ? "" : "nessuna";
        const vista = stanza ? { ...voce, immagine: immagineDellaStanza(voce) || immagine } : voce;
        const detto =
          {
            spenta: t("Spenta", "Off"),
            automatico: t("Disegno automatico", "Automatic drawing"),
            nessuna: t("Senza immagine", "No image"),
          }[stato] || (chiaveDelDisegno(immagine) ? t("Disegno", "Drawing") : t("Foto", "Photo"));
        const interruttore = stanza
          ? `<label class="dm-rq-mostra" title="${esc(t("Immagine", "Image"))}"><input type="checkbox" role="switch" data-dm-rq-mostra="${k}" aria-label="${esc(`${t("Immagine", "Image")} · ${nome}`)}"${immagineAccesa(voce) ? " checked" : ""}></label>`
          : "";
        return `<div class="ed-row dm-rq-riga" data-dm-rq-card="${esc(chiave)}"${stato ? ` data-dm-rq-stato="${stato}"` : ""}>
        <span class="dm-rq-pollicino" aria-hidden="true">${pollicino({ ...vista, icon: segnoDellaVoce(superficie.chiave, voce), superficie: superficie.chiave })}</span>
        <span class="ed-row-main"><strong class="ed-row-new">${esc(nome)}</strong><small class="ed-row-old">${esc(detto)}</small></span>
        ${interruttore}<button type="button" class="dm-rq-apri" data-dm-rq-apri-card="${esc(chiave)}" aria-expanded="${aperta === chiave}" aria-label="${esc(`${t("Immagine", "Image")} · ${nome}`)}">🖼️<span class="dm-rq-apri-testo"> ${esc(t("Immagine", "Image"))}</span></button>
      </div>${aperta === chiave ? bloccoImmagineMarkup({ chiave, immagine, nome, accento: ACCENTO_DEI_DISPOSITIVI, anteprima: { stato: "", acceso: false, destra: "", comandi: "", classi: "dm-rq-lettura" } }) : ""}`;
      })
      .join("")}</div>`,
      )
      .join("")}`;
}

/** L'interruttore «Immagine» di una stanza, scritto addosso a lei. */
export async function accendiLImmagineDellaStanza(indice, acceso) {
  const voce = vociDi(superficieConImmagine("stanze"))[indice];
  const store = dashboardStore();
  if (!voce?.id || !store?.updateItem) return false;
  await store.updateItem("rooms", voce.id, { mostraImmagine: acceso === true });
  vestiLeCardDellaPlancia();
  return true;
}

function onCambiaLInterruttore(evento) {
  const campo = evento.target;
  if (!campo?.matches?.("[data-dm-rq-card-pannello] [data-dm-rq-mostra]")) return;
  accendiLImmagineDellaStanza(Number(campo.dataset.dmRqMostra), campo.checked)
    .catch(() => false)
    .finally(() => ensurePannelloDelleCard());
}

function firmaDelleCard() {
  return `${state.cardAperta || ""}|${JSON.stringify(
    SUPERFICI_DA_VESTIRE.map((s) =>
      vociDi(s).map((v) => [nomeDellaVoce(v), v?.icon, v?.immagine, v?.mostraImmagine]),
    ),
  )}`;
}

export function ensurePannelloDelleCard(body = doc?.getElementById?.("ed-body")) {
  if (!body) return false;
  let pannello = body.querySelector(":scope > [data-dm-rq-card-pannello]");
  if (schedaAperta() !== SCHEDA_HOME) {
    pannello?.remove();
    return false;
  }
  const firma = firmaDelleCard();
  if (!pannello) {
    pannello = doc.createElement("div");
    pannello.className = "dm-rq-dispositivi dm-rq-card-pannello";
    pannello.dataset.dmRqCardPannello = "true";
  }
  if (pannello.dataset.dmFirma !== firma) {
    pannello.dataset.dmFirma = firma;
    pannello.innerHTML = pannelloDelleCard();
  }
  if (!pannello.innerHTML.trim()) {
    pannello.remove();
    return false;
  }
  if (body.lastElementChild !== pannello) body.append(pannello);
  return true;
}

function onClickDelleCard(evento) {
  const tasto = evento.target?.closest?.("[data-dm-rq-card-pannello] [data-dm-rq-apri-card]");
  if (!tasto) return;
  evento.preventDefault();
  const chiave = tasto.dataset.dmRqApriCard;
  state.cardAperta = state.cardAperta === chiave ? "" : chiave;
  ensurePannelloDelleCard();
}

/** Scrive l'immagine addosso alla voce, dove la voce sta. */
export async function mettiLImmagineAllaVoce(chiaveSuperficie, indice, immagine) {
  const superficie = superficieConImmagine(chiaveSuperficie);
  if (!superficie || superficie.propria) return false;
  const voci = vociDi(superficie);
  const voce = voci[indice];
  if (!voce) return false;
  const pulita = immaginePulita(immagine);
  if (superficie.forma === "mappa") {
    writeJsonIfChanged(
      CHIAVE_DELLE_IMMAGINI,
      conLImmagineSciolta(
        readJson(CHIAVE_DELLE_IMMAGINI, {}),
        superficie.chiave,
        voce.chiave,
        pulita,
      ),
    );
  } else if (superficie.sezione) {
    const store = dashboardStore();
    if (!store?.updateItem || !voce.id) return false;
    /* Un'immagine scelta per una stanza si vede: chi la sceglie la vuole
     * vedere, anche se l'interruttore era spento. */
    await store.updateItem(superficie.sezione, voce.id, {
      immagine: pulita,
      ...(superficie.chiave === "stanze" && pulita ? { mostraImmagine: true } : {}),
    });
  } else {
    const nuove = voci.map((v) => ({ ...v }));
    if (pulita) nuove[indice].immagine = pulita;
    else delete nuove[indice].immagine;
    if (superficie.forma === "righe")
      writeJsonIfChanged(superficie.casella, { ...readJson(superficie.casella, {}), righe: nuove });
    else writeJsonIfChanged(superficie.casella, nuove);
    if (superficie.chiave === "azioni") root.buildQuickActions?.();
  }
  vestiLeCardDellaPlancia();
  return true;
}

function onCambiaCard(evento) {
  const m = /^card:([a-z]+):(\d+)$/.exec(String(evento.detail?.chiave || ""));
  if (!m) return;
  mettiLImmagineAllaVoce(m[1], Number(m[2]), evento.detail?.immagine)
    .catch(() => false)
    .finally(() => {
      const pannello = doc?.querySelector?.("[data-dm-rq-card-pannello]");
      const riga = doc?.querySelector?.(`[data-dm-rq-card="${m[0]}"] .dm-rq-pollicino`);
      const voce = vociDi(superficieConImmagine(m[1]))[Number(m[2])];
      if (riga && voce)
        riga.innerHTML = pollicino({ ...voce, icon: segnoDellaVoce(m[1], voce), superficie: m[1] });
      if (pannello) pannello.dataset.dmFirma = firmaDelleCard();
    });
}

export function installRiquadriConImmagine() {
  if (state.installed || !doc) return false;
  state.installed = true;
  installaLoStileDeiRiquadri();
  doc.addEventListener("click", onClick, true);
  doc.addEventListener("input", onInput, true);
  doc.addEventListener("change", onChange, true);
  doc.addEventListener("pointerdown", onPointerDown, true);
  doc.addEventListener("keydown", onKeyDown, true);
  doc.addEventListener("load", ricordaLaMisura, true);
  doc.addEventListener("error", fotoCheNonSiVede, true);
  doc.addEventListener("click", onClickDelPannello);
  doc.addEventListener(EVENTO_IMMAGINE, onCambiaDispositivo);
  doc.addEventListener("click", onClickDelleCard);
  doc.addEventListener("change", onCambiaLInterruttore);
  doc.addEventListener(EVENTO_IMMAGINE, onCambiaCard);
  /* I Dispositivi: dopo che il guscio ha fatto la griglia, e dopo ogni suo
   * aggiornamento (che rimette la classe `on`, e basta). */
  wrapFunction("buildDeviceCards", "__dmRiquadriConImmagine", vestiIDispositivi);
  wrapFunction("updateDeviceCards", "__dmRiquadriConImmagine", vestiIDispositivi);
  for (const evento of ["dashboardmodern:legacy-ready", "dashboardmodern:persistence-restored"])
    root.addEventListener?.(evento, () => {
      wrapFunction("buildDeviceCards", "__dmRiquadriConImmagine", vestiIDispositivi);
      wrapFunction("updateDeviceCards", "__dmRiquadriConImmagine", vestiIDispositivi);
      vestiIDispositivi();
      guardaLaPlancia();
    });
  onEditorRedraw("__dmRiquadriConImmagineEditor", () => {
    ensurePannelloDeiDispositivi();
    ensurePannelloDelleCard();
  });
  vestiIDispositivi();
  guardaLaPlancia();
  doc.addEventListener?.("DOMContentLoaded", guardaLaPlancia, { once: true });
  return true;
}
