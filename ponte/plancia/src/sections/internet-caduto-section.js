/* «Se cade internet», nella pagina Mini PC.
 *
 * Due pezzi, come le altre regole che la casa esegue da sola:
 *
 *  - **la scheda** nel Config del Mini PC, sotto il monitoraggio del server:
 *    l'interruttore, la presa del modem, gli altri dispositivi da riavviare
 *    (prese da spegnere e riaccendere, pulsanti «Riavvia» da premere) e i
 *    quattro tempi. Si salva in `cd_internet_caduto`, la configurazione della
 *    plancia che viaggia fra i dispositivi, e il ponte la legge da li';
 *  - **il riquadro** nella pagina, solo con la regola accesa: cosa sta facendo
 *    la casa adesso e com'e' andata l'ultima volta, chiesto all'add-on
 *    (`ponte/internet-caduto/stato`) una volta al minuto, solo con la pagina
 *    davanti. E il tasto «Riavvia ora» («Prevedi un tasto per far partire
 *    automazione su riavvio modem»): lo stesso giro, fatto partire a mano,
 *    dopo la conferma (`ponte/internet-caduto/riavvia`).
 *
 * Le regole stanno in `core/internet-caduto.js`. Spenta di serie: una casa che
 * stacca la corrente al modem da sola non l'ha chiesta nessuno.
 */
import {
  CHIAVE_INTERNET_CADUTO,
  DISPOSITIVI_MAX,
  DOMINI_DEI_DISPOSITIVI,
  DOMINI_DELLA_CONNESSIONE,
  NOME_MAX,
  RAMI_MAX,
  RIPROVA_DOPO_RESA,
  SCELTE,
  TIPI_DI_DISPOSITIVO,
  buonDispositivo,
  buonIndirizzo,
  buonModem,
  impostazioniPulite,
  indirizzoNegliAttributi,
  letturaDellaRete,
  sensoreDellaRete,
  siPuoFare,
  tipoIndovinato,
} from "../core/internet-caduto.js";
import { disegnoDelCatalogo } from "../core/catalogo-disegni.js";
import { SENZA_TESSERA } from "../core/fuori-dai-widget.js";
import { reconcileEntityPickers } from "./entity-picker-guard-section.js";
import {
  allStates,
  chiediAHomeAssistant,
  clean,
  doc,
  esc,
  installStyle,
  locale,
  paginaVisibile,
  quandoSiCambiaPagina,
  readJson,
  root,
  t,
  tieniIlBloccoNellaScheda,
  writeJsonIfChanged,
} from "./shared.js";

const KEY = "__DASHBOARDMODERN_INTERNET_CADUTO__";
const STYLE_ID = "dm-internet-caduto-style";
const BLOCK_ID = "dm-internet-caduto";
const PAGINA = "page-server";
const state = (root[KEY] ||= {
  installed: false,
  frame: 0,
  ponte: null,
  assente: false,
  chiedendo: false,
  chiestoIl: 0,
  riavviando: false,
});

/* Ogni quanto si richiede alla casa: un minuto, e solo con la pagina Mini PC
 * davanti. */
const OGNI = 60_000;

export function leImpostazioni() {
  return impostazioniPulite(readJson(CHIAVE_INTERNET_CADUTO, null));
}

/** L'entita' che dice se c'e' internet: la casella Internet del Mini PC. */
export function ilSensore() {
  return sensoreDellaRete((casella) => {
    const vivi = root.ENTITY_OVERRIDES;
    if (vivi && typeof vivi === "object" && clean(vivi[casella])) return vivi[casella];
    return readJson("cd_entity_overrides", {})?.[casella] || "";
  });
}

/* «Devi mettere i nomi non entità»: il nome e' quello scritto nel Config da
 * chi abita la casa. Solo se non l'ha scritto si ripiega sul nome che
 * l'entita' ha in Home Assistant. */
const nomeDi = (id, states = allStates(), nomi = null) =>
  clean(nomi?.[id]) || clean(states?.[id]?.attributes?.friendly_name) || id;

const ora = (istante) =>
  new Date(istante).toLocaleTimeString(locale() || "it", { hour: "2-digit", minute: "2-digit" });

const minuti = (ms) => Math.max(1, Math.round(ms / 60_000));

function quandoDetto(istante, adesso) {
  const giorno = new Date(istante);
  const oggi = new Date(adesso);
  const alle = ora(istante);
  if (giorno.toDateString() === oggi.toDateString())
    return t(`oggi alle ${alle}`, `today at ${alle}`);
  const data = giorno.toLocaleDateString(locale() || "it", { day: "numeric", month: "short" });
  return t(`il ${data} alle ${alle}`, `on ${data} at ${alle}`);
}

/** L'ultima volta, in una riga. */
export function lUltimaVolta(esito, adesso = Date.now()) {
  if (!esito) return "";
  const quando = quandoDetto(esito.alle, adesso);
  const durata = esito.caduto ? minuti(esito.alle - esito.caduto) : 0;
  const n = esito.giri;
  const giri = n === 1 ? t("1 riavvio", "1 restart") : t(`${n} riavvii`, `${n} restarts`);
  /* Fatto partire col tasto: internet magari non era mai caduto, e i minuti
   * «senza internet» non direbbero niente. */
  if (esito.aMano)
    return esito.tornato
      ? t(
          `Ultima volta ${quando}: rete riavviata a mano, modem riacceso.`,
          `Last time ${quando}: network restarted by hand, modem back on.`,
        )
      : t(
          `Ultima volta ${quando}: rete riavviata a mano, internet non è tornato dopo ${giri}.`,
          `Last time ${quando}: network restarted by hand, internet did not come back after ${giri}.`,
        );
  if (esito.tornato)
    return durata
      ? t(
          `Ultima volta ${quando}: internet tornato dopo ${durata} min, con ${giri}.`,
          `Last time ${quando}: internet back after ${durata} min, with ${giri}.`,
        )
      : t(`Ultima volta ${quando}: internet tornato.`, `Last time ${quando}: internet back.`);
  return t(
    `Ultima volta ${quando}: internet non è tornato dopo ${giri}.`,
    `Last time ${quando}: internet did not come back after ${giri}.`,
  );
}

/** Cosa sta facendo la casa adesso, in una riga. */
export function adessoInParole(stato, impostazioni, adesso = Date.now()) {
  if (!stato) return "";
  const n = stato.giri;
  const di = impostazioni.tentativi;
  const giro = t(`riavvio ${n} di ${di}`, `restart ${n} of ${di}`);
  switch (stato.fase) {
    case "spento":
      return t(
        `Rete spenta, si riaccende fra pochi secondi (${giro}).`,
        `Network off, back on in a few seconds (${giro}).`,
      );
    case "riacceso":
      return stato.modem === "on"
        ? t(
            `Modem riacceso, si aspetta internet (${giro}).`,
            `Modem back on, waiting for internet (${giro}).`,
          )
        : t(
            "Il modem non si è ancora riacceso: la casa glielo ridice.",
            "The modem is not back on yet: the home keeps telling it.",
          );
    case "resa": {
      const quando = ora((stato.alle || adesso) + RIPROVA_DOPO_RESA);
      return t(
        `Internet non è tornato: il modem resta acceso, si riprova alle ${quando}.`,
        `Internet did not come back: the modem stays on, retrying at ${quando}.`,
      );
    }
    default:
      if (stato.internet === false && stato.giuDa) {
        const da = minuti(adesso - stato.giuDa);
        const alle = ora(stato.giuDa + impostazioni.attesa * 60_000);
        return t(
          `Internet assente da ${da} min: se non torna, la casa riavvia la rete alle ${alle}.`,
          `Internet down for ${da} min: if it does not come back, the home restarts the network at ${alle}.`,
        );
      }
      if (stato.internet === true) return t("Internet c'è.", "Internet is up.");
      return "";
  }
}

/* Com'e' messo un dispositivo, adesso: una presa e' accesa, spenta o non
 * risponde; un pulsante non ha uno stato — si preme e basta. */
function statoDelDispositivo(id, stato) {
  if (id.startsWith("button.")) return { tipo: "muto", detto: t("Si preme", "Gets pressed") };
  if (stato === "on") return { tipo: "su", detto: t("Acceso", "On") };
  if (stato === "off") return { tipo: "giu", detto: t("Spento", "Off") };
  return { tipo: "assente", detto: t("Non risponde", "Not responding") };
}

/* «Crea qualcosa a stella con immagini e tipologia del dispositivo, tipo se è
 * un modem, uno switch o un AP.» Ogni tipo ha il suo disegno e la sua parola. */
const DISEGNO_DEL_TIPO = Object.freeze({
  modem: "modem",
  router: "router",
  switch: "network-switch",
  ap: "access-point",
  ripetitore: "repeater",
  nas: "nas",
});

export function parolaDelTipo(tipo, id = "") {
  switch (tipo) {
    case "modem":
      return t("Modem", "Modem");
    case "router":
      return t("Router", "Router");
    case "switch":
      return t("Switch di rete", "Network switch");
    case "ap":
      return t("Access point", "Access point");
    case "ripetitore":
      return t("Ripetitore", "Repeater");
    case "nas":
      return t("NAS", "NAS");
    default:
      /* Di un dispositivo qualunque si dice almeno com'e' comandato. */
      return id.startsWith("button.") ? t("Pulsante", "Button") : t("Presa", "Plug");
  }
}

/** Il tipo di un dispositivo: quello scelto nel Config, o quello che si legge
 * nel suo nome. */
export function tipoDi(id, impostazioni, states = allStates()) {
  return (
    impostazioni?.tipi?.[id] ||
    tipoIndovinato(impostazioni?.nomi?.[id], states?.[id]?.attributes?.friendly_name, id)
  );
}

const disegnoDelTipo = (tipo, id, misura) =>
  disegnoDelCatalogo(
    DISEGNO_DEL_TIPO[tipo] || (id.startsWith("button.") ? "power" : "socket"),
    misura,
  );

/* ── le diramazioni ────────────────────────────────────────────────────── */

/* «Se su uno switch c'è un AP, con l'IP dell'AP e se è connesso o meno.» Una
 * diramazione la casa non la comanda: dice solo se risponde, e lo sa
 * dall'entita' scelta nel Config — un sensore di ping, la presenza che il
 * router tiene dei suoi dispositivi. Senza entita' non si inventa niente. */
export function statoDelRamo(ramo, states = allStates(), raggiungibili = null) {
  /* «Connesso lo devi vedere da IP»: se la casa ha guardato l'indirizzo, vale
   * quello che ha visto lei; l'entita' serve solo dove un indirizzo non c'e'
   * o la casa non l'ha ancora guardato. */
  const visto = connessioneDi(indirizzoDelRamo(ramo, states), raggiungibili);
  if (visto) return visto;
  if (!ramo?.entita) return { tipo: "muto", detto: "" };
  const letto = letturaDellaRete(states?.[ramo.entita]?.state);
  if (letto === true) return { tipo: "su", detto: t("Connesso", "Connected") };
  if (letto === false) return { tipo: "giu", detto: t("Non connesso", "Not connected") };
  return { tipo: "assente", detto: t("Non risponde", "Not responding") };
}

/**
 * Se un indirizzo risponde, secondo la casa (`ponte/src/chi-risponde.js`):
 * «Connesso», «Non connesso», oppure niente — l'indirizzo non c'e', la casa
 * non l'ha ancora guardato, o l'add-on non lo sa fare.
 */
export function connessioneDi(indirizzo, raggiungibili) {
  const risponde = indirizzo ? raggiungibili?.[indirizzo] : null;
  if (risponde === true) return { tipo: "su", detto: t("Connesso", "Connected") };
  if (risponde === false) return { tipo: "giu", detto: t("Non connesso", "Not connected") };
  return null;
}

/* «Ho entità che dicono acceso, non connesso. Metti doppia opzione: quelle
 * che danno acceso sono quelle che poi comandi tu per riavviare; connesso lo
 * devi vedere da IP.» Un dispositivo da riavviare ha due cose da dire: la sua
 * presa (accesa, spenta) e, se ha un indirizzo, la sua connessione. Il colore
 * del cerchio segue la connessione quando manca: uno switch con la corrente
 * ma fuori dalla rete e' rosso, non verde. Un pulsante, che di suo non ha
 * uno stato, diventa verde quando il suo dispositivo risponde. */
export function coloreDelNodo(presa, connessione) {
  if (!connessione) return presa;
  if (connessione.tipo === "giu") return "giu";
  return presa === "muto" ? "su" : presa;
}

const nomeDellEntita = (id, states) => clean(states?.[id]?.attributes?.friendly_name);

export function tipoDelRamo(ramo, states = allStates()) {
  return ramo.tipo || tipoIndovinato(ramo.nome, nomeDellEntita(ramo.entita, states), ramo.entita);
}

const parolaDelRamo = (tipo) =>
  tipo === "altro" ? t("Dispositivo", "Device") : parolaDelTipo(tipo);

/* Il nome scritto; se manca, quello dell'entita'; se manca anche lei, il tipo. */
export function nomeDelRamo(ramo, states = allStates()) {
  return (
    clean(ramo.nome) ||
    nomeDellEntita(ramo.entita, states) ||
    parolaDelRamo(tipoDelRamo(ramo, states))
  );
}

/* L'indirizzo scritto a mano, o quello che l'entita' porta con se'. */
export function indirizzoDelRamo(ramo, states = allStates()) {
  return clean(ramo.ip) || indirizzoNegliAttributi(states?.[ramo.entita]?.attributes);
}

/* ── la stella ─────────────────────────────────────────────────────────── */

const giusto = (numero) => Math.round(numero * 100) / 100;

/* Oltre quanti raggi i dispositivi si alternano su due cerchi: a uno solo le
 * scritte si pesterebbero i piedi. */
const RAGGI_SU_UN_CERCHIO = 8;

/** Dove sta ognuno, in centesimi del riquadro: il modem al centro, internet
 * in cima, i dispositivi tutto intorno a distanze uguali. */
export function postiDellaStella(quanti) {
  const raggi = quanti + 1;
  const folla = raggi > RAGGI_SU_UN_CERCHIO;
  const centro = { x: 50, y: 44 };
  const posto = (i, vicino) => {
    const angolo = ((-90 + (360 * i) / raggi) * Math.PI) / 180;
    const quanto = vicino ? 0.6 : 1;
    return {
      x: giusto(centro.x + 37 * quanto * Math.cos(angolo)),
      y: giusto(centro.y + 36 * quanto * Math.sin(angolo)),
    };
  };
  return {
    folla,
    centro,
    internet: posto(0, false),
    dispositivi: Array.from({ length: quanti }, (_, i) => posto(i + 1, folla && i % 2 === 1)),
  };
}

/* Le diramazioni non stanno sull'anello: non c'e' posto, e sul telefono meno
 * ancora. Stanno in colonna oltre il dispositivo a cui sono collegate — sopra
 * chi sta nella meta' alta della stella, sotto gli altri — e il riquadro si
 * allunga di quanto serve. Una staffa sul lato esterno le lega al loro
 * dispositivo: un tronco e una stanga per ognuna, cosi' due AP sullo stesso
 * switch sono due cose collegate allo switch, non una in fila all'altra. */
const PASSO = 33;
const COLONNA_SINISTRA = 16;
const COLONNA_DESTRA = 84;
/* Sotto l'ultimo nodo, per le sue scritte: quattro righe con l'indirizzo. */
const MARGINE = 20;
const MARGINE_COL_RAMO = 27;
/* Da quanti raggi in su, con gli indirizzi scritti, l'anello va allargato. */
const ANELLO_FITTO = 7;

/**
 * Dove sta tutto, con le diramazioni. `anello` sono le chiavi di chi sta
 * intorno al modem, nell'ordine; `figli` dice chi e' collegato a chi. Le
 * misure sono centesimi del riquadro, che e' alto `alto` volte quello di una
 * stella senza diramazioni.
 */
export function pianoDellaStella(anello = [], figli = {}, margine = MARGINE) {
  const base = postiDellaStella(anello.length);
  const posti = {};
  anello.forEach((chiave, i) => {
    posti[chiave] = base.dispositivi[i];
  });
  const occupati = [{ ...base.centro, grosso: true }, base.internet, ...base.dispositivi];
  const libero = (p) =>
    occupati.every(
      (o) =>
        Math.abs(o.x - p.x) >= (o.grosso ? 36 : 32) ||
        Math.abs(o.y - p.y) >= (o.grosso ? 34 : PASSO - 0.5),
    );
  const diChi = (chiave) => (Array.isArray(figli?.[chiave]) ? figli[chiave] : []);
  /* Tutti quelli che stanno dietro a uno, nell'ordine in cui si disegnano:
   * ognuno subito seguito dai suoi. */
  const dietro = (chiave, visti, fuori = []) => {
    for (const figlio of diChi(chiave)) {
      if (visti.has(figlio)) continue;
      visti.add(figlio);
      fuori.push(figlio);
      dietro(figlio, visti, fuori);
    }
    return fuori;
  };
  const piani = (chiave) => {
    const sotto = diChi(chiave).filter((figlio) => posti[figlio]);
    return sotto.length ? 1 + Math.max(...sotto.map(piani)) : 0;
  };
  const staffe = [];
  const visti = new Set(anello);
  let infondo = 0;
  for (const capo of anello) {
    const catena = dietro(capo, visti);
    if (!catena.length) continue;
    const da = posti[capo];
    const x = da.x < 40 ? COLONNA_SINISTRA : da.x > 60 ? COLONNA_DESTRA : da.x;
    const lato = x < 50 ? -1 : 1;
    const prova = (verso) => {
      const altezze = [];
      let y = da.y;
      for (let i = 0; i < catena.length; i++) {
        do y += verso * PASSO;
        while (!libero({ x, y }));
        altezze.push(giusto(y));
      }
      return altezze;
    };
    /* Chi sta in alto cresce verso l'alto, gli altri verso il basso; ma se da
     * quella parte la strada e' occupata e dall'altra no, si va dall'altra. */
    const preferito = da.y < base.centro.y - 2 ? -1 : 1;
    const lontano = (altezze) => Math.abs(altezze[altezze.length - 1] - da.y);
    const li = prova(preferito);
    const la = prova(-preferito);
    const altezze = lontano(la) < lontano(li) ? la : li;
    catena.forEach((chiave, i) => {
      posti[chiave] = { x, y: altezze[i] };
      occupati.push(posti[chiave]);
      infondo = Math.max(infondo, altezze[i]);
    });
    for (const genitore of [capo, ...catena]) {
      const suoi = diChi(genitore).filter((figlio) => catena.includes(figlio));
      if (!suoi.length) continue;
      const tutti = [posti[genitore].y, ...suoi.map((figlio) => posti[figlio].y)];
      const staffa = {
        x,
        lato,
        corsia: piani(genitore) - 1,
        y1: Math.min(...tutti),
        y2: Math.max(...tutti),
        da: genitore,
        a: suoi,
      };
      /* Due tronchi sulla stessa riga sembrerebbero uno solo: il secondo si
       * scosta di una corsia. */
      const pesta = (altra) =>
        altra.lato === lato &&
        Math.abs(altra.x - x) < 1 &&
        altra.corsia === staffa.corsia &&
        altra.y1 < staffa.y2 &&
        staffa.y1 < altra.y2;
      while (staffe.some(pesta)) staffa.corsia++;
      staffe.push(staffa);
    }
  }
  /* Il riquadro cresce in alto e in basso di quanto le colonne sporgono, e
   * tutte le altezze tornano centesimi del riquadro cresciuto. */
  const altezzeDiTutti = [base.internet.y, ...Object.values(posti).map((p) => p.y)];
  const su = Math.max(0, base.internet.y - Math.min(...altezzeDiTutti));
  const giu = Math.max(
    0,
    Math.max(...altezzeDiTutti) + margine - 100,
    infondo + MARGINE_COL_RAMO - 100,
  );
  const totale = 100 + su + giu;
  const alto = giusto(totale / 100);
  const messo = (p) => ({ x: p.x, y: giusto(((p.y + su) * 100) / totale) });
  const finali = {};
  for (const [chiave, p] of Object.entries(posti)) finali[chiave] = messo(p);
  return {
    folla: base.folla,
    alto,
    centro: messo(base.centro),
    internet: messo(base.internet),
    posti: finali,
    staffe: staffe.map((staffa) => ({
      x: staffa.x,
      lato: staffa.lato,
      corsia: staffa.corsia,
      y1: messo({ x: 0, y: staffa.y1 }).y,
      y2: messo({ x: 0, y: staffa.y2 }).y,
      da: { chiave: staffa.da, ...finali[staffa.da] },
      a: staffa.a.map((chiave) => ({ chiave, ...finali[chiave] })),
    })),
  };
}

function nodoDellaStella({
  classe = "",
  stato,
  id = "",
  ramo = "",
  tipo = "",
  disegno,
  sopra,
  nome,
  ip = "",
  detto,
  /* Come sta la presa, quando non e' il colore del cerchio a dirlo. */
  comeDetto = stato,
  /* La seconda riga: la connessione, vista dall'indirizzo. */
  connessione = null,
  posto,
}) {
  return `<div class="dm-ic-nodo${classe ? ` ${classe}` : ""}" data-ic-stato="${stato}"${
    id ? ` data-ic-entita="${esc(id)}"` : ""
  }${ramo ? ` data-ic-ramo="${esc(ramo)}"` : ""}${
    tipo ? ` data-ic-tipo="${tipo}"` : ""
  } style="left:${posto.x}%;top:${posto.y}%">
      <span class="dm-ic-cerchio" aria-hidden="true">${disegno}</span>
      <span class="dm-ic-etichetta">${sopra ? `<small>${esc(sopra)}</small>` : ""}<span class="dm-ic-nome">${esc(
        nome,
      )}</span>${ip ? `<em class="dm-ic-ip">${esc(ip)}</em>` : ""}${
        detto ? `<i data-ic-detto="${comeDetto}">${esc(detto)}</i>` : ""
      }${
        connessione
          ? `<b class="dm-ic-rete" data-ic-detto="${connessione.tipo}">${esc(connessione.detto)}</b>`
          : ""
      }</span>
    </div>`;
}

/* Una staffa: il tronco sul lato esterno della colonna, una stanga verso il
 * dispositivo e una colorata verso ogni diramazione.
 *
 * «Se su switch manca il ma ap collegato a lui e connessi metti la linea
 * verde con animazione non lasciare grigia.» Il tronco e la stanga dello
 * switch restavano grigi anche con gli access point connessi: la rete per
 * arrivare a loro passa di li', quindi se una diramazione risponde quel
 * tratto e' verde e i puntini corrono dallo switch verso di lei. */
function staffaDellaStella(staffa, statoDi) {
  const stati = staffa.a.map((nodo) => statoDi(nodo.chiave));
  const passa = stati.includes("su") ? "su" : "muto";
  /* I puntini sul tronco salgono se lo switch sta sotto le sue diramazioni. */
  const sale = staffa.da.y > (staffa.y1 + staffa.y2) / 2 ? "1" : "0";
  /* «Le linee sono ai margini del telefono, non mi piace»: sul telefono il
   * tronco sta dalla parte di dentro, nello spazio tra la colonna e il
   * centro, accanto alla scheda piu' interna della staffa. */
  const xx = [staffa.da.x, ...staffa.a.map((nodo) => nodo.x)];
  const dentro = staffa.lato > 0 ? Math.min(...xx) : Math.max(...xx);
  const stanga = (nodo, stato, verso) =>
    `<i class="dm-ic-stanga" data-ic-lato="${staffa.lato}" data-ic-stato="${stato}"${
      verso ? ` data-ic-verso="${verso}"` : ""
    } style="--xn:${nodo.x};--dx:${giusto((staffa.x - nodo.x) * staffa.lato)};--di:${giusto(
      (nodo.x - dentro) * staffa.lato,
    )};--l:${staffa.corsia};top:${nodo.y}%"></i>`;
  return `<i class="dm-ic-tronco" data-ic-stato="${passa}" data-ic-sale="${sale}" style="--x:${staffa.x};--xi:${dentro};--s:${
    staffa.lato
  };--l:${staffa.corsia};top:${staffa.y1}%;height:${giusto(staffa.y2 - staffa.y1)}%"></i>${stanga(
    staffa.da,
    passa,
    "esce",
  )}${staffa.a.map((nodo, i) => stanga(nodo, stati[i])).join("")}`;
}

/* Un raggio: il binario, e sopra la scia che corre solo dove passa la rete.
 *
 * «Linee più belle»: il raggio non e' piu' una retta ma una curva morbida,
 * che si piega sempre dalla stessa parte di un sesto della sua lunghezza.
 * Quello da internet al modem resta dritto: e' la colonna della stella. */
export function curvaDelRaggio(da, a, dritto = false) {
  const dx = a.x - da.x;
  const dy = a.y - da.y;
  const piega = dritto ? 0 : 0.17;
  const cx = giusto((da.x + a.x) / 2 - dy * piega);
  const cy = giusto((da.y + a.y) / 2 + dx * piega);
  return `M${da.x} ${da.y}Q${cx} ${cy} ${a.x} ${a.y}`;
}

function raggioDellaStella(da, a, stato, dritto = false) {
  const linea = `d="${curvaDelRaggio(da, a, dritto)}"`;
  /* La scia e' un impulso di luce lungo il raggio: `pathLength` la fa
   * lunga uguale su ogni raggio, corto o lungo che sia. */
  return `<path class="dm-ic-raggio" data-ic-stato="${stato}" ${linea}/>${
    stato === "su" ? `<path class="dm-ic-scia" pathLength="100" ${linea}/>` : ""
  }`;
}

function stellaMarkup(impostazioni, ponte, breve, states, conta = {}) {
  const conto = (stato) => {
    conta[stato] = (conta[stato] || 0) + 1;
  };
  const statoDi = (id) => clean(states?.[id]?.state);
  const nomi = impostazioni.nomi;
  const indirizzi = impostazioni.indirizzi || {};
  const rami = impostazioni.rami || [];
  /* Chi risponde in rete, secondo la casa: indirizzo per indirizzo. */
  const raggiungibili = ponte?.raggiungibili || null;
  /* Sull'anello, intorno al modem: i dispositivi da riavviare e le
   * diramazioni collegate direttamente a lui. Le altre stanno in colonna. */
  const figli = {};
  for (const ramo of rami) if (ramo.sotto) (figli[ramo.sotto] ||= []).push(ramo.id);
  const anello = [
    ...impostazioni.dispositivi,
    ...rami.filter((ramo) => !ramo.sotto).map((ramo) => ramo.id),
  ];
  const conIndirizzi = rami.length > 0 || Object.keys(indirizzi).length > 0;
  const piano = pianoDellaStella(anello, figli, conIndirizzi ? MARGINE_COL_RAMO : MARGINE);
  /* L'indirizzo e la connessione sono due righe in piu' sotto ogni nome: quando l'anello e' fitto
   * il riquadro si allunga un poco, se no le scritte di uno finirebbero sul
   * cerchio di quello sotto. */
  const fitto = conIndirizzi && anello.length + 1 >= ANELLO_FITTO ? 1.27 : 1;
  const posti = {
    folla: piano.folla,
    centro: piano.centro,
    internet: piano.internet,
    dispositivi: impostazioni.dispositivi.map((id) => piano.posti[id]),
  };
  /* Il modem lo dice la casa, che lo ha appena comandato; gli altri li dice
   * Home Assistant. */
  const modem = statoDelDispositivo(
    impostazioni.modem,
    clean(ponte?.modem) || statoDi(impostazioni.modem),
  );
  const raggi = [raggioDellaStella(posti.internet, posti.centro, breve.tipo, true)];
  const nodi = [
    nodoDellaStella({
      classe: "dm-ic-nodo-internet",
      stato: breve.tipo,
      disegno: disegnoDelCatalogo("globe", 40),
      nome: t("Internet", "Internet"),
      detto: breve.pillola,
      posto: posti.internet,
    }),
  ];
  impostazioni.dispositivi.forEach((id, i) => {
    const come = statoDelDispositivo(id, statoDi(id));
    const connessione = connessioneDi(indirizzi[id], raggiungibili);
    const colore = coloreDelNodo(come.tipo, connessione);
    conto(colore);
    const tipo = tipoDi(id, impostazioni, states);
    raggi.push(raggioDellaStella(posti.centro, posti.dispositivi[i], colore));
    nodi.push(
      nodoDellaStella({
        stato: colore,
        comeDetto: come.tipo,
        connessione,
        id,
        tipo,
        disegno: disegnoDelTipo(tipo, id, 40),
        sopra: parolaDelTipo(tipo, id),
        nome: nomeDi(id, states, nomi),
        ip: indirizzi[id],
        detto: come.detto,
        posto: posti.dispositivi[i],
      }),
    );
  });
  const comeStaIlRamo = {};
  const comeStaDavvero = {};
  for (const ramo of rami) {
    if (!piano.posti[ramo.id]) continue;
    comeStaDavvero[ramo.id] = statoDelRamo(ramo, states, raggiungibili);
    comeStaIlRamo[ramo.id] = comeStaDavvero[ramo.id].tipo;
  }
  /* Uno switch che non dice se e' connesso, con dietro un access point che
   * risponde: la rete per arrivare all'access point passa da lui, quindi la
   * linea che lo raggiunge e' verde. Il suo cerchio resta com'e': di lui non
   * si sa. */
  const passa = (id, visti = new Set()) => {
    if (visti.has(id)) return false;
    visti.add(id);
    return comeStaIlRamo[id] === "su" || (figli[id] || []).some((figlio) => passa(figlio, visti));
  };
  const lineaVerso = (id) =>
    comeStaIlRamo[id] === "muto" && passa(id) ? "su" : comeStaIlRamo[id] || "muto";
  for (const ramo of rami) {
    const posto = piano.posti[ramo.id];
    if (!posto) continue;
    const come = comeStaDavvero[ramo.id];
    conto(come.tipo);
    const tipo = tipoDelRamo(ramo, states);
    if (!ramo.sotto) raggi.push(raggioDellaStella(posti.centro, posto, lineaVerso(ramo.id)));
    nodi.push(
      nodoDellaStella({
        classe: "dm-ic-nodo-ramo",
        stato: come.tipo,
        ramo: ramo.id,
        tipo,
        disegno: disegnoDelCatalogo(DISEGNO_DEL_TIPO[tipo] || "computer", 40),
        sopra: parolaDelRamo(tipo),
        nome: nomeDelRamo(ramo, states),
        ip: indirizzoDelRamo(ramo, states),
        detto: come.detto,
        posto,
      }),
    );
  }
  const staffe = piano.staffe.map((staffa) => staffaDellaStella(staffa, lineaVerso)).join("");
  /* Il modem per ultimo: sta sopra i raggi che partono da lui. */
  const delModem = connessioneDi(indirizzi[impostazioni.modem], raggiungibili);
  const coloreDelModem = coloreDelNodo(modem.tipo, delModem);
  conto(coloreDelModem);
  nodi.push(
    nodoDellaStella({
      classe: "dm-ic-nodo-modem",
      stato: coloreDelModem,
      comeDetto: modem.tipo,
      connessione: delModem,
      id: impostazioni.modem,
      tipo: "modem",
      disegno: disegnoDelCatalogo("modem", 52),
      sopra: t("Modem", "Modem"),
      nome: nomeDi(impostazioni.modem, states, nomi),
      ip: indirizzi[impostazioni.modem],
      detto: modem.detto,
      posto: posti.centro,
    }),
  );
  return `<div class="dm-ic-stella" data-ic-folla="${posti.folla}" style="--alto:${giusto(
    piano.alto * fitto,
  )}">
      <i class="dm-ic-alone" data-ic-stato="${coloreDelModem}" style="left:${posti.centro.x}%;top:${
        posti.centro.y
      }%" aria-hidden="true"></i>
      <svg class="dm-ic-raggi" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">${raggi.join(
        "",
      )}</svg>
      ${staffe ? `<div class="dm-ic-staffe" aria-hidden="true">${staffe}</div>` : ""}
      ${nodi.join("")}
    </div>`;
}

/** La rete in due parole, per la testa del riquadro: come sta e cosa si fa. */
export function inBreve(stato, impostazioni, assente = false) {
  const titolo = t("Se cade internet", "If internet drops");
  if (assente || !stato) return { tipo: "muto", titolo, pillola: "" };
  if (stato.fase === "spento" || stato.fase === "riacceso") {
    const n = stato.giri;
    const di = impostazioni.tentativi;
    return {
      tipo: "lavoro",
      titolo: t("La casa riavvia la rete", "The home is restarting the network"),
      pillola: t(`riavvio ${n} di ${di}`, `restart ${n} of ${di}`),
    };
  }
  if (stato.fase === "resa")
    return {
      tipo: "giu",
      titolo: t("Internet non è tornato", "Internet did not come back"),
      pillola: t("Offline", "Offline"),
    };
  if (stato.internet === false)
    return {
      tipo: "giu",
      titolo: t("Internet assente", "Internet is down"),
      pillola: t("Offline", "Offline"),
    };
  if (stato.internet === true)
    return {
      tipo: "su",
      titolo: t("Internet c'è", "Internet is up"),
      pillola: t("Online", "Online"),
    };
  return { tipo: "muto", titolo, pillola: "" };
}

export function riquadroMarkup(impostazioni, ponte = null, assente = false, adesso = Date.now()) {
  if (!siPuoFare(impostazioni)) return "";
  const states = allStates();
  const breve = inBreve(ponte, impostazioni, assente);
  /* «Internet c'è» lo dice gia' la testa: sotto resta solo l'ultima volta. */
  const calmo = breve.tipo === "su";
  const detto = assente
    ? t("Serve l'add-on: è la casa a farlo", "Needs the add-on: the home does it")
    : [calmo ? "" : adessoInParole(ponte, impostazioni, adesso), lUltimaVolta(ponte?.esito, adesso)]
        .filter(Boolean)
        .join(" ");
  const attesa = impostazioni.attesa;
  const regola = t(
    `Dopo ${attesa} min senza internet la casa spegne e riaccende la rete, e riaccende il modem finché non è acceso.`,
    `After ${attesa} min without internet the home turns the network off and on, and turns the modem back on until it is on.`,
  );
  /* «Mostrami nella sezione lo stato di tutti i dispositivi inseriti»: sono
   * tutti nella stella, ognuno col suo disegno, il suo nome e il suo stato. */
  const conta = {};
  const stella = stellaMarkup(impostazioni, ponte, breve, states, conta);
  return `<div class="dm-ic-testa" data-ic-rete="${breve.tipo}">
      <div><small>${esc(t("Rete di casa", "Home network"))}</small><strong>${esc(breve.titolo)}</strong></div>
      ${breve.pillola ? `<b class="dm-ic-pill">${esc(breve.pillola)}</b>` : ""}
    </div>
    ${riepilogoMarkup(conta)}
    <div class="dm-ic-schermo" data-ic-rete="${breve.tipo}">${stella}</div>
    ${detto ? `<p class="dm-ic-adesso" data-ic-fase="${esc(ponte?.fase || "")}">${esc(detto)}</p>` : ""}
    <div class="dm-ic-piede"><small class="dm-ic-regola">${esc(regola)}</small>${tastoDelRiavvio(
      ponte,
      assente,
    )}</div>`;
}

/* Il colpo d'occhio sopra la stella: quanti vanno, quanti no. */
export function riepilogoMarkup(conta = {}) {
  const voci = [
    ["su", conta.su, (n) => (n === 1 ? t("1 attivo", "1 up") : t(`${n} attivi`, `${n} up`))],
    [
      "giu",
      conta.giu,
      (n) => (n === 1 ? t("1 spento o fuori rete", "1 off or offline") : t(`${n} spenti o fuori rete`, `${n} off or offline`)),
    ],
    [
      "assente",
      conta.assente,
      (n) => (n === 1 ? t("1 non risponde", "1 not responding") : t(`${n} non rispondono`, `${n} not responding`)),
    ],
  ].filter(([, n]) => n > 0);
  if (!voci.length) return "";
  return `<div class="dm-ic-conta">${voci
    .map(([tipo, n, parola]) => `<span data-ic-detto="${tipo}">${esc(parola(n))}</span>`)
    .join("")}</div>`;
}

/* «Riavvia ora»: solo con l'add-on che risponde. Con un giro gia' in corso
 * il tasto resta, spento, a dire che la casa ci sta gia' pensando. */
export function tastoDelRiavvio(ponte, assente = false, riavviando = state.riavviando) {
  if (assente || !ponte) return "";
  const inCorso = riavviando || (ponte.fase && ponte.fase !== "calma");
  const parola = inCorso
    ? t("Riavvio in corso", "Restart in progress")
    : t("Riavvia ora", "Restart now");
  return `<button type="button" class="dm-ic-riavvia" data-ic-riavvia${
    inCorso ? " disabled" : ""
  }><span aria-hidden="true">↻</span> ${esc(parola)}</button>`;
}

function riquadroInPagina(pagina) {
  let riquadro = pagina.querySelector(":scope [data-dm-internet-caduto]");
  if (!riquadro) {
    riquadro = doc.createElement("section");
    riquadro.className = "dm-ic";
    riquadro.dataset.dmInternetCaduto = "true";
  }
  /* Sopra il server Proxmox e le fasce delle macchine: la rete prima di
   * quello che ci gira sopra. */
  const sotto = pagina.querySelector("#dm-proxmox") || pagina.querySelector("#dm-macchine-fasce");
  if (sotto) {
    if (riquadro.nextElementSibling !== sotto) sotto.before(riquadro);
  } else if (!riquadro.parentElement) pagina.append(riquadro);
  return riquadro;
}

export function disegnaIlRiquadro(impostazioni = leImpostazioni()) {
  const pagina = doc?.getElementById?.(PAGINA);
  if (!pagina) return false;
  const markup = riquadroMarkup(impostazioni, state.ponte, state.assente);
  if (!markup) {
    pagina.querySelector("[data-dm-internet-caduto]")?.remove();
    return false;
  }
  const riquadro = riquadroInPagina(pagina);
  /* Il colore della fascia in cima segue la rete: verde, ambra, rosso. */
  const rete = inBreve(state.ponte, impostazioni, state.assente).tipo;
  if (riquadro.dataset.icRete !== rete) riquadro.dataset.icRete = rete;
  if (riquadro.innerHTML !== markup) riquadro.innerHTML = markup;
  return true;
}

async function chiediAllaCasa(forza = false) {
  if (state.chiedendo || !siPuoFare(leImpostazioni())) return;
  if (!paginaVisibile(PAGINA) && !forza) return;
  const adesso = Date.now();
  if (!forza && adesso - state.chiestoIl < OGNI - 1000) return;
  state.chiedendo = true;
  state.chiestoIl = adesso;
  try {
    state.ponte = await chiediAHomeAssistant({ type: "ponte/internet-caduto/stato" }, 8000);
    state.assente = false;
  } catch (errore) {
    const detto = clean(errore?.message);
    state.assente = /non conosco|unknown/i.test(detto);
    if (detto === "socket") state.chiestoIl = adesso - OGNI + 5000;
  } finally {
    state.chiedendo = false;
  }
  schedule();
}

/* ── la scheda nel Config del Mini PC ──────────────────────────────────── */

function scelte(nome, valori, attuale, parola) {
  return `<select class="ed-input" data-ic-${nome}>${valori
    .map(
      (v) => `<option value="${v}"${v === attuale ? " selected" : ""}>${esc(parola(v))}</option>`,
    )
    .join("")}</select>`;
}

/* «Devi mettere i nomi non entità.» Accanto a ogni entita' c'e' il nome che
 * la pagina Mini PC mostra: «Router», «Ripetitore di sopra». Vuoto, resta il
 * nome che l'entita' ha in Home Assistant. */
function campoDelNome(attributo, valore, etichetta) {
  return `<input type="text" class="ed-input dm-ic-nome-in" ${attributo} value="${esc(
    valore,
  )}" maxlength="${NOME_MAX}" placeholder="${esc(
    t("Nome da mostrare (es. Router)", "Name to show (e.g. Router)"),
  )}" aria-label="${esc(etichetta)}" autocomplete="off">`;
}

/* «Dispositivi da riavviare non è come l'inserimento entità delle altre.»
 * Era una casella di testo con gli id separati da virgole. Adesso ogni
 * dispositivo e' un campo d'entita' della plancia, come la presa del modem:
 * `data-entity-input` e' il patto con cui la casella diventa la riga «Scegli
 * entità ›» con «Modifica» ed «Elimina» (`editor-slots-section.js`). Il campo
 * d'entita' sta da solo nella sua riga — e' li' che la plancia mette la
 * pastiglia — e il nome gli sta accanto, nella stessa voce. */
/* Il tipo decide il disegno nella stella. «Tipo automatico» lo legge dal nome:
 * «Switch della mansarda» e' uno switch senza doverlo dire. */
function sceltaDelTipo(attuale = "", attributo = "data-ic-tipo") {
  const voci = [
    ["", t("Tipo automatico", "Automatic type")],
    ...TIPI_DI_DISPOSITIVO.map((tipo) => [
      tipo,
      tipo === "altro" ? t("Altro", "Other") : parolaDelTipo(tipo),
    ]),
  ];
  return `<select class="ed-input dm-ic-tipo-in" ${attributo} aria-label="${esc(
    t("Tipo di dispositivo", "Device type"),
  )}">${voci
    .map(
      ([valore, parola]) =>
        `<option value="${valore}"${valore === attuale ? " selected" : ""}>${esc(parola)}</option>`,
    )
    .join("")}</select>`;
}

/* «E mettere che IP agli switch.» L'indirizzo si scrive a mano: la presa che
 * comanda uno switch non sa che indirizzo ha lo switch. */
function campoDellIndirizzo(attributo, valore) {
  return `<input type="text" class="ed-input mono dm-ic-ip-in" ${attributo} value="${esc(
    valore,
  )}" maxlength="45" placeholder="${esc(
    t("Indirizzo IP (facoltativo)", "IP address (optional)"),
  )}" aria-label="${esc(t("Indirizzo IP", "IP address"))}" autocomplete="off" autocapitalize="off" spellcheck="false">`;
}

let campiAltri = 0;
function rigaDelDispositivo(valore = "", nome = "", tipo = "", ip = "") {
  const id = `dm-ic-altro-${campiAltri++}`;
  return `<div class="dm-ic-voce dm-ic-altro" data-ic-altro><div class="dm-ic-voce-testa">${campoDelNome(
    "data-ic-nome",
    nome,
    t("Nome del dispositivo", "Device name"),
  )}${sceltaDelTipo(tipo)}${campoDellIndirizzo("data-ic-ip", ip)}</div><span class="ed-form-row"><input id="${id}" class="ed-input mono" data-ic-dispositivo data-entity-input="true" data-domain="${DOMINI_DEI_DISPOSITIVI.join(
    " ",
  )}" value="${esc(valore)}" placeholder="switch.presa_router" aria-label="${esc(
    t("Dispositivo da riavviare", "Device to restart"),
  )}" autocomplete="off" spellcheck="false"></span></div>`;
}

/* ── le diramazioni, nel Config ────────────────────────────────────────── */

/* A cosa si puo' collegare una diramazione: al modem, a un dispositivo da
 * riavviare, a un'altra diramazione. */
function collegamentiDi(impostazioni, states = allStates()) {
  const voci = [["", clean(impostazioni.nomi?.[impostazioni.modem]) || t("Modem", "Modem")]];
  for (const id of impostazioni.dispositivi)
    voci.push([id, nomeDi(id, states, impostazioni.nomi)]);
  for (const ramo of impostazioni.rami || []) voci.push([ramo.id, nomeDelRamo(ramo, states)]);
  return voci;
}

function vociDelCollegamento(voci, attuale, io) {
  return voci
    .filter(([valore]) => valore !== io)
    .map(([valore, nome]) => {
      const detto = t(`Collegato a ${nome}`, `Connected to ${nome}`);
      return `<option value="${esc(valore)}"${valore === attuale ? " selected" : ""}>${esc(detto)}</option>`;
    })
    .join("");
}

let campiRami = 0;
function rigaDelRamo(ramo, voci) {
  const campo = `dm-ic-ramo-${campiRami++}`;
  return `<div class="dm-ic-voce dm-ic-ramo" data-ic-ramo="${esc(ramo.id)}"><div class="dm-ic-voce-testa">${campoDelNome(
    "data-ic-ramo-nome",
    ramo.nome || "",
    t("Nome della diramazione", "Branch name"),
  )}${sceltaDelTipo(ramo.tipo || "", "data-ic-ramo-tipo")}<select class="ed-input dm-ic-sotto-in" data-ic-ramo-sotto aria-label="${esc(
    t("Collegato a", "Connected to"),
  )}">${vociDelCollegamento(voci, ramo.sotto || "", ramo.id)}</select>${campoDellIndirizzo(
    "data-ic-ramo-ip",
    ramo.ip || "",
  )}</div><small class="dm-ic-voce-nota">${esc(
    t(
      "Entità che dice se è connesso (facoltativa)",
      "Entity that tells whether it is connected (optional)",
    ),
  )}</small><span class="ed-form-row"><input id="${campo}" class="ed-input mono" data-ic-ramo-entita data-entity-input="true" data-domain="${DOMINI_DELLA_CONNESSIONE.join(
    " ",
  )}" value="${esc(ramo.entita || "")}" placeholder="binary_sensor.ap_soggiorno" aria-label="${esc(
    t(
      "Entità che dice se è connesso (facoltativa)",
      "Entity that tells whether it is connected (optional)",
    ),
  )}" autocomplete="off" spellcheck="false"></span><button type="button" class="ed-btn-add dm-ic-via" data-ic-ramo-via>✕ ${esc(
    t("Togli", "Drop"),
  )}</button></div>`;
}

function sensoreMarkup() {
  const sensore = ilSensore();
  if (!sensore)
    return `<p class="dm-ic-avviso">${esc(
      t(
        "Prima scegli il parametro «Internet» in «Monitoraggio server», nella voce del Mini PC qui a lato: è lui che dice alla casa quando internet manca. Meglio un sensore binario dell'integrazione Ping.",
        "First choose the “Internet” parameter under “Server monitoring”, in the Mini PC entry of the side menu: it tells the home when internet is down. A Ping integration binary sensor works best.",
      ),
    )}</p>`;
  return `<p class="dm-ic-sensore">${esc(t("Guarda", "Watches"))} <code>${esc(sensore)}</code>, ${esc(
    t(
      "il parametro «Internet» di «Monitoraggio server», nella voce del Mini PC.",
      "the “Internet” parameter under “Server monitoring”, in the Mini PC entry.",
    ),
  )}</p>`;
}

export function schedaMarkup(impostazioni) {
  const sec = (s) => (s < 60 ? `${s} s` : `${s / 60} min`);
  const min = (m) => `${m} min`;
  const volte = (n) => (n === 1 ? t("1 volta", "once") : t(`${n} volte`, `${n} times`));
  return `<div class="ed-sec-title">🌐 ${esc(t("Se cade internet", "If internet drops"))}</div>
    <p class="ed-intro dm-ic-intro">${esc(
      t(
        "Quando internet manca, la casa spegne e riaccende il modem e i dispositivi che scegli qui — prese da staccare e riattaccare, pulsanti «Riavvia» da premere — poi controlla il modem: se non si è spento lo rispegne, se non si è riacceso glielo ridice finché non è acceso. Se internet non torna riprova col solo modem, fino alle volte scelte. Lo fa l'add-on, anche a pagine chiuse.",
        "When internet is down, the home turns off and on the modem and the devices you choose here — plugs to switch off and on, “Restart” buttons to press — then checks the modem: if it did not turn off it turns it off again, if it did not turn back on it keeps telling it until it is on. If internet does not come back it retries with the modem alone, up to the chosen times. The add-on does it, even with no page open.",
      ),
    )}</p>
    <label class="dm-ic-attiva">
      <input type="checkbox" data-ic-attiva${impostazioni.attiva ? " checked" : ""}>
      <span class="dm-ic-attiva-testo">
        <b>${esc(t("Riavvia la rete quando cade internet", "Restart the network when internet drops"))}</b>
        <small>${esc(
          t(
            "Spento, la casa non tocca niente: quello che scegli resta scritto qui.",
            "When off, the home touches nothing: your choices stay written here.",
          ),
        )}</small>
      </span>
    </label>
    ${sensoreMarkup()}
    <div class="dm-ic-campo" role="group" aria-label="${esc(
      t("Presa del modem", "Modem plug"),
    )}"><span>${esc(t("Presa del modem", "Modem plug"))}</span>
      <div class="dm-ic-voce"><div class="dm-ic-voce-testa">${campoDelNome(
        "data-ic-nome-modem",
        impostazioni.nomi[impostazioni.modem] || "",
        t("Nome del modem", "Modem name"),
      )}${campoDellIndirizzo(
        "data-ic-ip-modem",
        impostazioni.indirizzi?.[impostazioni.modem] || "",
      )}</div><span class="ed-form-row"><input id="dm-ic-modem" class="ed-input mono" data-ic-modem data-entity-input="true" value="${esc(
        impostazioni.modem,
      )}" placeholder="switch.presa_modem" aria-label="${esc(
        t("Presa del modem", "Modem plug"),
      )}" autocomplete="off" spellcheck="false"></span></div>
      <small>${esc(
        t(
          "La presa comandata che dà corrente al modem principale. Meglio una presa Zigbee o con la riaccensione automatica: una presa in Wi-Fi, col modem spento, può non sentire il comando di riaccendersi.",
          "The smart plug that powers the main modem. A Zigbee plug or one with automatic power-on is best: a Wi-Fi plug may not hear the power-on command while the modem is off.",
        ),
      )}</small>
    </div>
    <div class="dm-ic-campo" role="group" aria-label="${esc(
      t("Altri dispositivi da riavviare", "Other devices to restart"),
    )}"><span>${esc(t("Altri dispositivi da riavviare", "Other devices to restart"))}</span>
      <div class="dm-ic-altri" data-ic-altri>${impostazioni.dispositivi
        .map((id) =>
          rigaDelDispositivo(
            id,
            impostazioni.nomi[id] || "",
            impostazioni.tipi[id] || "",
            impostazioni.indirizzi?.[id] || "",
          ),
        )
        .join("")}</div>
      <button type="button" class="ed-btn-add dm-ic-aggiungi" data-ic-piu>＋ ${esc(
        t("Aggiungi dispositivo", "Add device"),
      )}</button>
      <small>${esc(
        t(
          "Prese (switch.…) che si spengono e riaccendono col modem, e pulsanti (button.…) che si premono: router, ripetitori, NAS. Non mettere la presa del Mini PC: è lui che riaccende tutto.",
          "Plugs (switch.…) turned off and on with the modem, and buttons (button.…) that get pressed: router, extenders, NAS. Do not add the Mini PC's plug: it is what turns everything back on.",
        ),
      )}</small>
      <small>${esc(
        t(
          "La presa dice solo «Acceso» o «Spento», ed è quella che la casa comanda per riavviare. Se scrivi l'indirizzo IP, la casa guarda anche se il dispositivo risponde in rete e la stella dice «Connesso» o «Non connesso».",
          "The plug only says “On” or “Off”, and it is what the home commands to restart. If you write the IP address, the home also checks whether the device answers on the network and the star says “Connected” or “Not connected”.",
        ),
      )}</small>
    </div>
    <div class="dm-ic-campo" role="group" aria-label="${esc(
      t("Diramazioni della rete", "Network branches"),
    )}"><span>${esc(t("Diramazioni della rete", "Network branches"))}</span>
      <div class="dm-ic-altri" data-ic-rami>${(impostazioni.rami || [])
        .map((ramo) => rigaDelRamo(ramo, collegamentiDi(impostazioni)))
        .join("")}</div>
      <button type="button" class="ed-btn-add dm-ic-aggiungi" data-ic-ramo-piu>＋ ${esc(
        t("Aggiungi diramazione", "Add branch"),
      )}</button>
      <small>${esc(
        t(
          "Quello che sta dietro a uno switch o al modem: access point, ripetitori, NAS. La casa non li riavvia, li mostra nella stella. Scrivi l'indirizzo IP: è la casa a guardare se risponde, e la stella dice «Connesso» o «Non connesso». Se hai un'entità che lo dice puoi sceglierla, ma non serve.",
          "What sits behind a switch or the modem: access points, extenders, NAS. The home does not restart them, it shows them in the star. Write the IP address: the home checks whether it answers, and the star says “Connected” or “Not connected”. If you have an entity that tells it you can choose it, but it is not needed.",
        ),
      )}</small>
    </div>
    <div class="dm-ic-campi">
      <label class="dm-ic-campo"><span>${esc(t("Senza internet da", "Internet down for"))}</span>
        ${scelte("attesa", SCELTE.attesa, impostazioni.attesa, min)}</label>
      <label class="dm-ic-campo"><span>${esc(t("Spenti per", "Off for"))}</span>
        ${scelte("spento", SCELTE.spento, impostazioni.spento, sec)}</label>
      <label class="dm-ic-campo"><span>${esc(t("Attesa di internet", "Wait for internet"))}</span>
        ${scelte("prova", SCELTE.prova, impostazioni.prova, min)}</label>
      <label class="dm-ic-campo"><span>${esc(t("Riavvii del modem", "Modem restarts"))}</span>
        ${scelte("tentativi", SCELTE.tentativi, impostazioni.tentativi, volte)}</label>
    </div>
    <output class="dm-todo-ed-error" data-ic-error></output>
    <button type="button" class="ed-save-btn" data-ic-salva>💾 ${esc(t("Salva", "Save"))}</button>`;
}

/* Sotto il monitoraggio del server, nel Config del Mini PC. */
function doveVaLaScheda() {
  return doc?.querySelector?.("#ed-body [data-server-compact]") || null;
}

export function ensureSchedaInternetCaduto() {
  const sopra = doveVaLaScheda();
  let blocco = doc?.getElementById?.(BLOCK_ID);
  if (!sopra) {
    blocco?.remove();
    return false;
  }
  if (!blocco) {
    blocco = doc.createElement("section");
    blocco.id = BLOCK_ID;
    blocco.className = "ed-form dm-ic-scheda";
    blocco.setAttribute(SENZA_TESSERA, "");
  }
  if (blocco.previousElementSibling !== sopra) sopra.after(blocco);
  const impostazioni = leImpostazioni();
  const firma = JSON.stringify([impostazioni, ilSensore()]);
  const rifatta = blocco.dataset.firma !== firma;
  if (rifatta) {
    blocco.dataset.firma = firma;
    blocco.innerHTML = schedaMarkup(impostazioni);
  }
  vestiICampi(blocco);
  return rifatta;
}

/* «Continuo a vedere male i dati dei modem da riavviare.» Sul computer la
 * presa del modem e i dispositivi restavano caselle nude con l'id dentro:
 * a vestirle — la riga «Scegli entità ›» con «Modifica» ed «Elimina» — era
 * solo il giro dei campi d'entita' del Config, che passa quando si cambia
 * scheda. Questa scheda pero' si ridisegna da sola, dopo: quando arrivano le
 * impostazioni salvate, quando cambia il sensore. Chi arrivava dopo quel
 * giro restava nudo finche' non si toccava qualcosa. Adesso se le veste lei,
 * ogni volta che si disegna: non aspetta nessuno. */
function vestiICampi(blocco) {
  if (!blocco?.querySelector?.('input[data-entity-input="true"]:not(.dm-chip-raw)')) return;
  try {
    reconcileEntityPickers(blocco);
  } catch (_errore) {}
}

/* I dispositivi scritti nelle righe, nell'ordine: le righe vuote non contano
 * e lo stesso dispositivo non si riavvia due volte. */
const dispositiviScritti = (blocco) => [
  ...new Set(
    [...blocco.querySelectorAll("[data-ic-dispositivo]")]
      .map((campo) => clean(campo.value))
      .filter(Boolean),
  ),
];

/* I nomi scritti accanto alle entita': quello del modem e uno per riga. */
function nomiScritti(blocco, modem) {
  const nomi = {};
  const delModem = clean(blocco.querySelector("[data-ic-nome-modem]")?.value);
  if (modem && delModem) nomi[modem] = delModem;
  for (const campo of blocco.querySelectorAll("[data-ic-dispositivo]")) {
    const id = clean(campo.value);
    const nome = clean(
      campo.closest?.("[data-ic-altro]")?.querySelector?.("[data-ic-nome]")?.value,
    );
    if (id && nome && !nomi[id]) nomi[id] = nome;
  }
  return nomi;
}

/* Il tipo scelto in ogni riga; «Tipo automatico» non si scrive. */
function tipiScritti(blocco) {
  const tipi = {};
  for (const campo of blocco.querySelectorAll("[data-ic-dispositivo]")) {
    const id = clean(campo.value);
    const tipo = clean(
      campo.closest?.("[data-ic-altro]")?.querySelector?.("[data-ic-tipo]")?.value,
    );
    if (id && tipo && !tipi[id]) tipi[id] = tipo;
  }
  return tipi;
}

/* L'indirizzo scritto accanto a ogni dispositivo, e quello del modem. */
function indirizziScritti(blocco, modem) {
  const indirizzi = {};
  const delModem = clean(blocco.querySelector("[data-ic-ip-modem]")?.value);
  if (modem && delModem) indirizzi[modem] = delModem;
  for (const campo of blocco.querySelectorAll("[data-ic-dispositivo]")) {
    const id = clean(campo.value);
    const ip = clean(campo.closest?.("[data-ic-altro]")?.querySelector?.("[data-ic-ip]")?.value);
    if (id && ip && !indirizzi[id]) indirizzi[id] = ip;
  }
  return indirizzi;
}

/* Le diramazioni, una per riga. */
function ramiScritti(blocco) {
  return [...blocco.querySelectorAll("[data-ic-ramo]")].map((riga) => {
    const scritto = (campo) => clean(riga.querySelector?.(`[data-ic-ramo-${campo}]`)?.value);
    return {
      id: clean(riga.getAttribute?.("data-ic-ramo")),
      nome: scritto("nome"),
      tipo: scritto("tipo"),
      sotto: scritto("sotto"),
      entita: scritto("entita"),
      ip: scritto("ip"),
    };
  });
}

/** Le impostazioni come sono scritte nella scheda, o il primo errore. */
export function impostazioniDellaScheda(blocco) {
  const modem = clean(blocco.querySelector("[data-ic-modem]")?.value);
  const attiva = Boolean(blocco.querySelector("[data-ic-attiva]")?.checked);
  if (modem && !buonModem(modem))
    return {
      errore: t(
        `«${modem}» non è una presa: serve qualcosa come switch.presa_modem.`,
        `“${modem}” is not a plug: something like switch.modem_plug is needed.`,
      ),
    };
  if (attiva && !modem)
    return {
      errore: t(
        "Scegli la presa del modem: senza, la casa non può riavviare la rete.",
        "Choose the modem plug: without it, the home cannot restart the network.",
      ),
    };
  const dispositivi = dispositiviScritti(blocco);
  const strano = dispositivi.find((id) => !buonDispositivo(id));
  if (strano)
    return {
      errore: t(
        `«${strano}» non è una presa né un pulsante: servono switch.… o button.….`,
        `“${strano}” is neither a plug nor a button: switch.… or button.… are needed.`,
      ),
    };
  const indirizzi = indirizziScritti(blocco, modem);
  const rami = ramiScritti(blocco);
  /* Un indirizzo scritto male sparirebbe al salvataggio senza dire niente. */
  const storto = [...Object.values(indirizzi), ...rami.map((ramo) => ramo.ip)].find(
    (ip) => ip && !buonIndirizzo(ip),
  );
  if (storto)
    return {
      errore: t(
        `«${storto}» non sembra un indirizzo IP.`,
        `“${storto}” does not look like an IP address.`,
      ),
    };
  const numero = (nome) => Number(blocco.querySelector(`[data-ic-${nome}]`)?.value);
  return {
    impostazioni: impostazioniPulite({
      attiva,
      modem,
      dispositivi,
      nomi: nomiScritti(blocco, modem),
      tipi: tipiScritti(blocco),
      indirizzi,
      rami,
      attesa: numero("attesa"),
      spento: numero("spento"),
      prova: numero("prova"),
      tentativi: numero("tentativi"),
    }),
  };
}

function salva(impostazioni) {
  writeJsonIfChanged(CHIAVE_INTERNET_CADUTO, impostazioni);
  schedule();
  void chiediAllaCasa(true);
}

/* Il tasto chiede conferma con la finestra della plancia: spegnere la rete
 * di casa per sbaglio, con un dito, non deve succedere. */
function chiediIlRiavvio() {
  if (state.riavviando) return;
  const imp = leImpostazioni();
  const nomi = imp.nomi || {};
  const modem = nomeDi(imp.modem, allStates(), nomi);
  const altri = imp.dispositivi.length;
  const messaggio = t(
    `Si spegne ${modem}${altri ? ` e altri ${altri} dispositivi` : ""} per ${imp.spento} secondi, poi si riaccende tutto. Internet manca per qualche minuto.`,
    `${modem}${altri ? ` and ${altri} other devices` : ""} turn off for ${imp.spento} seconds, then everything turns back on. Internet is down for a few minutes.`,
  );
  const vai = () => void riavviaOra();
  if (typeof root.confermaAzione === "function") {
    try {
      root.confermaAzione({
        icon: "🔄",
        title: t("Riavviare la rete?", "Restart the network?"),
        message: messaggio,
        confirmLabel: t("Riavvia", "Restart"),
        cancelLabel: t("Annulla", "Cancel"),
        onConfirm: vai,
      });
      return;
    } catch (_errore) {}
  }
  /* Senza la finestra della plancia non si riavvia niente alla cieca. */
  root.edToast?.(t("Conferma non disponibile", "Confirmation not available"));
}

async function riavviaOra() {
  if (state.riavviando) return;
  state.riavviando = true;
  schedule();
  try {
    state.ponte = await chiediAHomeAssistant({ type: "ponte/internet-caduto/riavvia" }, 15000);
    state.assente = false;
    root.edToast?.(t("🔄 La casa riavvia la rete", "🔄 The home is restarting the network"));
  } catch (errore) {
    const detto = clean(errore?.message);
    root.edToast?.(
      detto && detto !== "socket"
        ? t(`Non riavviato: ${detto}`, `Not restarted: ${detto}`)
        : t("Non riavviato: la casa non risponde", "Not restarted: the home is not answering"),
    );
  } finally {
    state.riavviando = false;
    state.chiestoIl = Date.now();
    schedule();
  }
}

function onClick(event) {
  if (event.target?.closest?.("[data-dm-internet-caduto] [data-ic-riavvia]")) {
    event.preventDefault();
    chiediIlRiavvio();
    return;
  }
  const blocco = doc?.getElementById?.(BLOCK_ID);
  if (!blocco || !blocco.contains(event.target)) return;
  if (event.target.closest("[data-ic-piu]")) {
    event.preventDefault();
    aggiungiUnDispositivo(blocco);
    return;
  }
  if (event.target.closest("[data-ic-ramo-piu]")) {
    event.preventDefault();
    aggiungiUnRamo(blocco);
    return;
  }
  const via = event.target.closest("[data-ic-ramo-via]");
  if (via) {
    event.preventDefault();
    via.closest("[data-ic-ramo]")?.remove();
    aggiornaICollegamenti(blocco);
    return;
  }
  if (!event.target.closest("[data-ic-salva]")) return;
  event.preventDefault();
  const errore = blocco.querySelector("[data-ic-error]");
  const { impostazioni, errore: detto } = impostazioniDellaScheda(blocco);
  if (detto) {
    if (errore) errore.textContent = detto;
    return;
  }
  if (errore) errore.textContent = "";
  salva(impostazioni);
  ensureSchedaInternetCaduto();
  root.edToast?.(t("💾 Salvato", "💾 Saved"));
}

/* «＋ Aggiungi dispositivo»: una riga nuova, col selettore gia' aperto. Se
 * una riga vuota c'e' gia' si usa quella: toccare due volte non ne lascia due. */
function aggiungiUnDispositivo(blocco) {
  const elenco = blocco.querySelector("[data-ic-altri]");
  if (!elenco) return;
  let campo = [...elenco.querySelectorAll("[data-ic-dispositivo]")].find((c) => !clean(c.value));
  if (!campo) {
    const errore = blocco.querySelector("[data-ic-error]");
    if (elenco.querySelectorAll("[data-ic-dispositivo]").length >= DISPOSITIVI_MAX) {
      if (errore)
        errore.textContent = t(
          `Al massimo ${DISPOSITIVI_MAX} dispositivi.`,
          `At most ${DISPOSITIVI_MAX} devices.`,
        );
      return;
    }
    elenco.insertAdjacentHTML("beforeend", rigaDelDispositivo());
    campo = elenco.lastElementChild?.querySelector("[data-ic-dispositivo]");
    vestiICampi(blocco);
  }
  if (campo) root.wzPickEntity?.(campo);
}

/* Le tendine «Collegato a» seguono quello che c'e' scritto adesso nella
 * scheda, non quello che era salvato: un dispositivo appena aggiunto si puo'
 * scegliere subito, e una diramazione tolta non resta fra le scelte. */
function collegamentiScritti(blocco) {
  const states = allStates();
  const modem = clean(blocco.querySelector("[data-ic-modem]")?.value);
  const nomi = nomiScritti(blocco, modem);
  return collegamentiDi(
    { modem, nomi, dispositivi: dispositiviScritti(blocco), rami: ramiScritti(blocco) },
    states,
  );
}

function aggiornaICollegamenti(blocco) {
  const voci = collegamentiScritti(blocco);
  for (const riga of blocco.querySelectorAll("[data-ic-ramo]")) {
    const tendina = riga.querySelector("[data-ic-ramo-sotto]");
    if (!tendina) continue;
    const io = riga.getAttribute("data-ic-ramo");
    const scelto = voci.some(([valore]) => valore === tendina.value && valore !== io)
      ? tendina.value
      : "";
    const markup = vociDelCollegamento(voci, scelto, io);
    if (tendina.innerHTML !== markup) tendina.innerHTML = markup;
    tendina.value = scelto;
  }
}

/* «＋ Aggiungi diramazione»: una riga nuova, col nome da scrivere. */
function aggiungiUnRamo(blocco) {
  const elenco = blocco.querySelector("[data-ic-rami]");
  if (!elenco) return;
  const errore = blocco.querySelector("[data-ic-error]");
  const righe = [...elenco.querySelectorAll("[data-ic-ramo]")];
  if (righe.length >= RAMI_MAX) {
    if (errore)
      errore.textContent = t(
        `Al massimo ${RAMI_MAX} diramazioni.`,
        `At most ${RAMI_MAX} branches.`,
      );
    return;
  }
  const presi = new Set(righe.map((riga) => riga.getAttribute("data-ic-ramo")));
  let n = 1;
  while (presi.has(`ramo_${n}`)) n++;
  elenco.insertAdjacentHTML(
    "beforeend",
    rigaDelRamo({ id: `ramo_${n}` }, collegamentiScritti(blocco)),
  );
  vestiICampi(blocco);
  aggiornaICollegamenti(blocco);
  elenco.lastElementChild?.querySelector("[data-ic-ramo-nome]")?.focus?.();
}

/* «Elimina» svuota il campo: la riga vuota se ne va, non resta li' a chiedere
 * un'entita'. E lo stesso dispositivo scelto due volte resta una riga sola. */
function riordinaIDispositivi(campo, blocco) {
  const scelto = clean(campo.value);
  const riga = campo.closest("[data-ic-altro]");
  const doppio =
    scelto &&
    [...blocco.querySelectorAll("[data-ic-dispositivo]")].some(
      (altro) => altro !== campo && clean(altro.value) === scelto,
    );
  if (!scelto || doppio) riga?.remove();
  /* L'errore di prima parlava dell'elenco di prima. */
  const errore = blocco.querySelector("[data-ic-error]");
  if (errore) errore.textContent = "";
}

function onCambio(event) {
  const blocco = doc?.getElementById?.(BLOCK_ID);
  if (!blocco || !blocco.contains(event.target)) return;
  const dispositivo = event.target.closest?.("[data-ic-dispositivo]");
  if (dispositivo) riordinaIDispositivi(dispositivo, blocco);
  /* Un nome cambiato, un dispositivo in piu' o in meno: le tendine lo sanno. */
  if (!event.target.closest?.("[data-ic-ramo-sotto]")) aggiornaICollegamenti(blocco);
  /* L'interruttore si applica da solo; spegnerlo si puo' sempre, accenderlo
   * vuole la presa del modem. */
  const casella = event.target.closest?.("[data-ic-attiva]");
  if (!casella) return;
  const { impostazioni, errore: detto } = impostazioniDellaScheda(blocco);
  const errore = blocco.querySelector("[data-ic-error]");
  if (detto) {
    if (errore) errore.textContent = detto;
    if (casella.checked) {
      casella.checked = false;
      return;
    }
    salva({ ...leImpostazioni(), attiva: false });
    return;
  }
  if (errore) errore.textContent = "";
  const dopo = { ...leImpostazioni(), attiva: impostazioni.attiva };
  salva(dopo);
  blocco.dataset.firma = JSON.stringify([impostazioniPulite(dopo), ilSensore()]);
}

/* ── giro ──────────────────────────────────────────────────────────────── */

function repaint() {
  state.frame = 0;
  disegnaIlRiquadro();
  void chiediAllaCasa();
}

function schedule() {
  if (state.frame) return;
  state.frame = root.requestAnimationFrame?.(repaint) || root.setTimeout?.(repaint, 0) || 0;
}

export function installInternetCaduto() {
  if (!doc || state.installed) return false;
  state.installed = true;
  installStyle(STYLE_ID, css());
  doc.addEventListener("click", onClick);
  doc.addEventListener("change", onCambio, true);
  tieniIlBloccoNellaScheda("dmInternetCaduto", ensureSchedaInternetCaduto);
  for (const evento of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:persistence-restored",
    "dashboardmodern:config-reset",
  ])
    root.addEventListener?.(evento, schedule);
  /* Niente orologio suo: il riquadro si rifa' quando cambia uno stato (la
   * presa del modem, il sensore di internet) e la domanda alla casa resta al
   * piu' una al minuto, solo con la pagina davanti. */
  root.addEventListener?.("dashboardmodern:state-changed", () => {
    if (paginaVisibile(PAGINA)) schedule();
  });
  quandoSiCambiaPagina(schedule);
  schedule();
  return true;
}

/* ── stile ─────────────────────────────────────────────────────────────── */

function css() {
  const P = `#${PAGINA}`;
  return `
    ${P} .dm-ic{--r:#94a3b8;display:grid;gap:12px;margin:14px 0 0;padding:18px;position:relative;overflow:hidden;
      box-sizing:border-box;min-width:0;border-radius:22px;border:1px solid var(--card-border,#e2e8f0);
      background:radial-gradient(120% 120% at 0% 0%,color-mix(in srgb,var(--r) 11%,transparent),transparent 55%),var(--card-bg,#fff);
      box-shadow:var(--shadow-sculpted,0 6px 18px rgba(15,23,42,.07))}
    ${P} .dm-ic[data-ic-rete="su"]{--r:#16a34a}
    ${P} .dm-ic[data-ic-rete="lavoro"]{--r:#d97706}
    ${P} .dm-ic[data-ic-rete="giu"]{--r:#dc2626}
    ${P} .dm-ic::before{content:"";position:absolute;inset:0 0 auto 0;height:4px;
      background:linear-gradient(90deg,var(--r),color-mix(in srgb,var(--r) 55%,#38bdf8))}
    ${P} .dm-ic-testa{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px}
    ${P} .dm-ic-testa>div{display:grid;gap:1px;min-width:0}
    ${P} .dm-ic-testa>div>small{font-size:10.5px;font-weight:900;letter-spacing:1.2px;text-transform:uppercase;color:var(--text-dim,#64748b)}
    ${P} .dm-ic-testa>div>strong{font-family:'Oswald',system-ui,sans-serif;font-size:26px;font-weight:700;line-height:1.1;
      color:var(--text,#0f172a);overflow-wrap:anywhere}
    ${P} .dm-ic-pill{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:10.5px;font-weight:900;
      letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;color:color-mix(in srgb,var(--r) 80%,var(--text,#0f172a));
      background:color-mix(in srgb,var(--r) 14%,transparent)}
    ${P} .dm-ic-pill::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--r)}
    ${P} .dm-ic-adesso{margin:0;padding:9px 12px;border-radius:14px;font-size:12.5px;font-weight:700;line-height:1.45;
      color:var(--text,#0f172a);background:color-mix(in srgb,var(--r) 9%,var(--surface-2,#f8fafc))}

    /* Il colpo d'occhio: quanti vanno e quanti no, in pillole. */
    ${P} .dm-ic-conta{display:flex;flex-wrap:wrap;gap:6px;margin-top:-4px}
    ${P} .dm-ic-conta>span{--c:#94a3b8;display:inline-flex;align-items:center;gap:6px;padding:4px 10px 4px 8px;border-radius:999px;
      font-size:11.5px;font-weight:850;line-height:1.2;white-space:nowrap;color:color-mix(in srgb,var(--c) 78%,var(--text,#0f172a));
      background:color-mix(in srgb,var(--c) 11%,var(--card-bg,#fff));border:1px solid color-mix(in srgb,var(--c) 26%,transparent)}
    ${P} .dm-ic-conta>span::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--c);
      box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 20%,transparent)}
    ${P} .dm-ic-conta>[data-ic-detto="su"]{--c:#16a34a}
    ${P} .dm-ic-conta>[data-ic-detto="giu"]{--c:#dc2626}
    ${P} .dm-ic-conta>[data-ic-detto="assente"]{--c:#d97706}

    /* La stella: il modem al centro, internet in cima, i dispositivi intorno.
     * I posti sono in centesimi del riquadro, uguali per i nodi e per i raggi.
     * Sotto, un fondo a puntini che sfuma verso i bordi: la «sala macchine». */
    ${P} .dm-ic-stella{--d:58px;--w:112px;--h:460px;position:relative;width:100%;max-width:620px;
      height:calc(var(--h) * var(--alto,1));margin:0 auto;min-width:0;isolation:isolate}
    ${P} .dm-ic-stella::before{content:"";position:absolute;inset:-6px -18px;z-index:-1;pointer-events:none;border-radius:24px;
      background:radial-gradient(circle,color-mix(in srgb,var(--text-dim,#64748b) 30%,transparent) 1px,transparent 1.6px) 0 0/18px 18px;
      -webkit-mask:radial-gradient(closest-side,#000 35%,transparent 100%);mask:radial-gradient(closest-side,#000 35%,transparent 100%);opacity:.55}
    ${P} .dm-ic-stella[data-ic-folla="true"]{--h:560px}
    /* L'alone del modem: cerchi che si allargano piano, del colore della rete. */
    ${P} .dm-ic-alone{--c:#94a3b8;position:absolute;z-index:0;width:calc(var(--d) * 4.2);aspect-ratio:1;border-radius:50%;
      transform:translate(-50%,-50%);pointer-events:none;
      background:radial-gradient(closest-side,color-mix(in srgb,var(--c) 22%,transparent),color-mix(in srgb,var(--c) 7%,transparent) 55%,transparent 72%),
        repeating-radial-gradient(circle,transparent 0 calc(var(--d) * .62),color-mix(in srgb,var(--c) 14%,transparent) calc(var(--d) * .62) calc(var(--d) * .62 + 1px))}
    ${P} .dm-ic-alone::before,${P} .dm-ic-alone::after{content:"";position:absolute;inset:30%;border-radius:50%;
      border:2px solid color-mix(in srgb,var(--c) 45%,transparent);opacity:0}
    ${P} .dm-ic-alone[data-ic-stato="su"]{--c:#16a34a}
    ${P} .dm-ic-alone[data-ic-stato="giu"]{--c:#dc2626}
    ${P} .dm-ic-alone:is([data-ic-stato="assente"],[data-ic-stato="lavoro"]){--c:#d97706}
    ${P} .dm-ic-alone:not([data-ic-stato="muto"])::before{animation:dm-ic-onda 3.2s ease-out infinite}
    ${P} .dm-ic-alone:not([data-ic-stato="muto"])::after{animation:dm-ic-onda 3.2s ease-out 1.6s infinite}
    @keyframes dm-ic-onda{0%{transform:scale(.7);opacity:.75}100%{transform:scale(1.6);opacity:0}}
    ${P} .dm-ic-raggi{position:absolute;inset:0;z-index:0;width:100%;height:100%;overflow:visible;pointer-events:none}
    ${P} .dm-ic-raggio,${P} .dm-ic-scia{fill:none;vector-effect:non-scaling-stroke;stroke-linecap:round}
    /* Il binario: una fibra morbida; verde e piena dove la rete passa. */
    ${P} .dm-ic-raggio{--c:#94a3b8;stroke:color-mix(in srgb,var(--c) 30%,transparent);stroke-width:3.5}
    ${P} .dm-ic-raggio[data-ic-stato="su"]{--c:#16a34a;stroke:color-mix(in srgb,var(--c) 40%,transparent);stroke-width:4;
      filter:drop-shadow(0 0 3px color-mix(in srgb,#16a34a 45%,transparent))}
    ${P} .dm-ic-raggio[data-ic-stato="giu"]{--c:#dc2626;stroke:color-mix(in srgb,var(--c) 65%,transparent);stroke-dasharray:3 8}
    ${P} .dm-ic-raggio:is([data-ic-stato="assente"],[data-ic-stato="lavoro"]){--c:#d97706;stroke:color-mix(in srgb,var(--c) 65%,transparent);stroke-dasharray:3 8}
    /* La scia: un impulso di luce che corre dal modem verso chi e' connesso. */
    ${P} .dm-ic-scia{stroke:#4ade80;stroke-width:4;stroke-dasharray:16 84;stroke-dashoffset:100;
      filter:drop-shadow(0 0 4px #22c55e);animation:dm-ic-corre 1.8s cubic-bezier(.45,0,.55,1) infinite}
    @keyframes dm-ic-corre{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}
    @media (prefers-reduced-motion:reduce){${P} .dm-ic-scia,${P} .dm-ic-alone::before,${P} .dm-ic-alone::after{animation:none}
      ${P} .dm-ic-scia{stroke-dasharray:none;opacity:.35}}
    /* Le staffe delle diramazioni: un tronco sul lato esterno della colonna e
     * una stanga per ogni nodo. Le altezze sono centesimi come i nodi; di
     * lato si scostano di mezza larghezza del nodo, che cambia con lo schermo. */
    ${P} .dm-ic-staffe{position:absolute;inset:0;z-index:0;pointer-events:none}
    ${P} .dm-ic-tronco,${P} .dm-ic-stanga{--c:#94a3b8;position:absolute;display:block;border-radius:3px;
      background:color-mix(in srgb,var(--c) 36%,transparent)}
    ${P} .dm-ic-tronco{width:3.5px;
      left:calc(var(--x) * 1% + var(--s) * (var(--w) / 2 + 2px + var(--l) * 6px) - 1.75px)}
    ${P} .dm-ic-stanga{height:3.5px;margin-top:-1.75px;
      width:calc(var(--dx) * 1% + var(--w) / 2 + 2px + var(--l) * 6px - var(--d) / 2 + 1.75px)}
    ${P} .dm-ic-stanga[data-ic-lato="1"]{left:calc(var(--xn) * 1% + var(--d) / 2)}
    ${P} .dm-ic-stanga[data-ic-lato="-1"]{right:calc((100 - var(--xn)) * 1% + var(--d) / 2)}
    ${P} .dm-ic-stanga[data-ic-stato="su"]{--c:#16a34a}
    ${P} .dm-ic-stanga[data-ic-stato="giu"]{--c:#dc2626}
    ${P} .dm-ic-stanga[data-ic-stato="assente"]{--c:#d97706}
    ${P} .dm-ic-stanga:is([data-ic-stato="giu"],[data-ic-stato="assente"]){
      background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--c) 70%,transparent) 0 4px,transparent 4px 10px)}
    ${P} :is(.dm-ic-stanga,.dm-ic-tronco)[data-ic-stato="su"]{box-shadow:0 0 6px color-mix(in srgb,#16a34a 45%,transparent)}
    /* Dove la rete passa corre la luce, come sui raggi. */
    ${P} .dm-ic-stanga[data-ic-stato="su"]::after{content:"";position:absolute;inset:-.5px 0;border-radius:inherit;
      background:linear-gradient(90deg,transparent 0 30%,#4ade80 46%,#bbf7d0 50%,#4ade80 54%,transparent 70% 100%) 0 0/48px 100% repeat-x;
      animation:dm-ic-scorre 1.6s linear infinite}
    ${P} .dm-ic-stanga[data-ic-stato="su"][data-ic-lato="-1"]::after{animation-direction:reverse}
    /* La stanga dello switch: la luce esce da lui verso il tronco. */
    ${P} .dm-ic-stanga[data-ic-stato="su"][data-ic-verso="esce"]::after{animation-direction:reverse}
    ${P} .dm-ic-stanga[data-ic-stato="su"][data-ic-verso="esce"][data-ic-lato="-1"]::after{animation-direction:normal}
    @keyframes dm-ic-scorre{from{background-position-x:48px}to{background-position-x:0}}
    /* Il tronco verde, con la luce che va dallo switch alle diramazioni. */
    ${P} .dm-ic-tronco[data-ic-stato="su"]{--c:#16a34a}
    ${P} .dm-ic-tronco[data-ic-stato="su"]::after{content:"";position:absolute;inset:0 -.5px;border-radius:inherit;
      background:linear-gradient(180deg,transparent 0 30%,#4ade80 46%,#bbf7d0 50%,#4ade80 54%,transparent 70% 100%) 0 0/100% 48px repeat-y;
      animation:dm-ic-sale 1.6s linear infinite}
    ${P} .dm-ic-tronco[data-ic-stato="su"][data-ic-sale="0"]::after{animation-direction:reverse}
    /* Il passo della luce sul tronco: quello delle stanghe. */
    @keyframes dm-ic-sale{from{background-position-y:120px}to{background-position-y:0}}
    @media (prefers-reduced-motion:reduce){${P} .dm-ic-stanga::after,${P} .dm-ic-tronco::after{animation:none}}
    ${P} .dm-ic-nodo{--c:#94a3b8;position:absolute;z-index:1;display:grid;justify-items:center;gap:3px;width:var(--w);
      transform:translate(-50%,calc(var(--d) / -2));text-align:center;pointer-events:none}
    ${P} .dm-ic-nodo[data-ic-stato="su"]{--c:#16a34a}
    ${P} .dm-ic-nodo[data-ic-stato="giu"]{--c:#dc2626}
    ${P} .dm-ic-nodo:is([data-ic-stato="assente"],[data-ic-stato="lavoro"]){--c:#d97706}
    /* Il cerchio: vetro chiaro con l'anello del colore dello stato, e un
     * pallino in basso a destra che lo ripete anche da lontano. */
    ${P} .dm-ic-cerchio{box-sizing:border-box;position:relative;display:grid;place-items:center;width:var(--d);height:var(--d);border-radius:50%;
      border:2.5px solid var(--c);
      background:radial-gradient(circle at 30% 25%,#fff,color-mix(in srgb,var(--c) 6%,#f1f5f9) 62%,color-mix(in srgb,var(--c) 14%,#e2e8f0));
      box-shadow:0 0 0 5px color-mix(in srgb,var(--c) 13%,transparent),0 10px 22px -8px color-mix(in srgb,var(--c) 55%,rgba(15,23,42,.35)),
        inset 0 -6px 12px -6px color-mix(in srgb,var(--c) 30%,transparent)}
    ${P} .dm-ic-cerchio::after{content:"";position:absolute;right:calc(var(--d) * .02);bottom:calc(var(--d) * .02);
      width:calc(var(--d) * .2);height:calc(var(--d) * .2);min-width:11px;min-height:11px;border-radius:50%;background:var(--c);
      border:2.5px solid var(--card-bg,#fff);box-shadow:0 0 8px color-mix(in srgb,var(--c) 70%,transparent)}
    ${P} .dm-ic-nodo[data-ic-stato="muto"] .dm-ic-cerchio::after{display:none}
    ${P} .dm-ic-cerchio .dm-appliance-art{display:block;line-height:0}
    ${P} .dm-ic-cerchio svg{display:block;width:calc(var(--d) * .7);height:calc(var(--d) * .7);border-radius:50%}
    /* Chi e' spento o non risponde perde il colore: si vede prima di leggerlo. */
    ${P} .dm-ic-nodo:is([data-ic-stato="giu"],[data-ic-stato="assente"]) .dm-ic-cerchio svg{filter:grayscale(1);opacity:.55}
    /* La targhetta sotto il cerchio: vetro, tipo, nome, indirizzo, stati. */
    ${P} .dm-ic-etichetta{display:grid;justify-items:center;gap:0;max-width:100%;padding:2px 7px 3px;border-radius:12px;box-sizing:border-box;
      background:color-mix(in srgb,var(--card-bg,#fff) 82%,transparent);border:1px solid color-mix(in srgb,var(--c) 14%,var(--card-border,#e2e8f0));
      box-shadow:0 4px 12px -6px rgba(15,23,42,.18);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
    ${P} .dm-ic-etichetta small{font-size:8.5px;font-weight:900;letter-spacing:1px;text-transform:uppercase;line-height:1.3;
      color:color-mix(in srgb,var(--c) 45%,var(--text-dim,#64748b))}
    ${P} .dm-ic-nome{font-size:12.5px;font-weight:800;line-height:1.2;color:var(--text,#0f172a);overflow-wrap:anywhere;
      display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    /* L'indirizzo: una targhetta a cifre larghe uguali, su una riga sola. */
    ${P} .dm-ic-ip{font-style:normal;font-size:9.5px;font-weight:750;line-height:1.35;letter-spacing:.2px;white-space:nowrap;
      max-width:100%;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums;color:var(--text-dim,#64748b);
      font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;padding:0 5px;border-radius:6px;
      background:color-mix(in srgb,var(--text-dim,#64748b) 10%,transparent)}
    /* Lo stato, scritto, col suo pallino: il colore da solo non lo legge chi
     * non lo distingue. */
    ${P} .dm-ic-etichetta :is(i,.dm-ic-rete){display:inline-flex;align-items:center;gap:4px;font-style:normal;font-size:10.5px;
      font-weight:850;line-height:1.35;white-space:nowrap;color:color-mix(in srgb,var(--c) 82%,var(--text,#0f172a))}
    ${P} .dm-ic-etichetta :is(i,.dm-ic-rete)::before{content:"";width:6px;height:6px;border-radius:50%;flex:none;background:var(--c)}
    /* Ogni riga ha il suo colore: la presa puo' essere accesa e la rete no. */
    ${P} .dm-ic-etichetta [data-ic-detto="muto"]{--c:#94a3b8}
    ${P} .dm-ic-etichetta [data-ic-detto="su"]{--c:#16a34a}
    ${P} .dm-ic-etichetta [data-ic-detto="giu"]{--c:#dc2626}
    ${P} .dm-ic-etichetta :is([data-ic-detto="assente"],[data-ic-detto="lavoro"]){--c:#d97706}
    /* Il modem: il cuore della rete, piu' grande, con l'anello che gira. */
    ${P} .dm-ic-nodo-modem{--d:84px;z-index:2;width:132px}
    ${P} .dm-ic-nodo-modem .dm-ic-nome{font-size:14px}
    ${P} .dm-ic-nodo-modem .dm-ic-cerchio{border-width:3px;
      box-shadow:0 0 0 6px color-mix(in srgb,var(--c) 16%,transparent),0 0 0 12px color-mix(in srgb,var(--c) 7%,transparent),
        0 16px 30px -10px color-mix(in srgb,var(--c) 65%,rgba(15,23,42,.4)),inset 0 -8px 16px -8px color-mix(in srgb,var(--c) 35%,transparent)}
    ${P} .dm-ic-nodo-modem .dm-ic-cerchio::before{content:"";position:absolute;inset:-9px;border-radius:50%;
      background:conic-gradient(from 0deg,transparent 0 62%,color-mix(in srgb,var(--c) 85%,#fff) 78%,transparent 80%);
      -webkit-mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.5px));
      mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.5px));animation:dm-ic-gira 3.6s linear infinite}
    ${P} .dm-ic-nodo-modem[data-ic-stato="muto"] .dm-ic-cerchio::before{display:none}
    @keyframes dm-ic-gira{to{transform:rotate(1turn)}}
    @media (prefers-reduced-motion:reduce){${P} .dm-ic-nodo-modem .dm-ic-cerchio::before{animation:none}}
    /* Internet: il cielo, azzurro quando c'e'. */
    ${P} .dm-ic-nodo-internet{--d:62px}
    ${P} .dm-ic-nodo-internet[data-ic-stato="su"] .dm-ic-cerchio{
      background:radial-gradient(circle at 30% 25%,#fff,#e0f2fe 60%,#bae6fd)}
    /* Sul computer c'e' posto: cerchi e scritte piu' grandi. */
    @media (min-width:900px){
      ${P} .dm-ic-stella{--d:70px;--w:140px;--h:540px;max-width:760px}
      ${P} .dm-ic-stella[data-ic-folla="true"]{--h:640px}
      ${P} .dm-ic-ip{font-size:10.5px}
      ${P} .dm-ic-nodo-modem{--d:104px;width:160px}
      ${P} .dm-ic-nodo-internet{--d:76px}
      ${P} .dm-ic-etichetta small{font-size:9.5px}
      ${P} .dm-ic-nome{font-size:14px}
      ${P} .dm-ic-nodo-modem .dm-ic-nome{font-size:16px}
      ${P} .dm-ic-etichetta :is(i,.dm-ic-rete){font-size:12px}
    }
    @media (max-width:520px){
      ${P} .dm-ic-stella{--d:52px;--w:96px;--h:440px}
      ${P} .dm-ic-stella[data-ic-folla="true"]{--h:540px}
      ${P} .dm-ic-nodo-modem{--d:74px;width:116px}
      ${P} .dm-ic-nodo-internet{--d:56px}
      ${P} .dm-ic-etichetta{padding:2px 6px 3px}
    }

    /* La stella a schede. «Fai sempre la stessa cosa», «mi piaceva come era
     * fatto, pero' con una grafica migliore»: la stella resta, ma ogni
     * dispositivo e' una scheda sola — il disegno, il tipo, il nome,
     * l'indirizzo e lo stato tutti dentro, con la riga del colore dello stato
     * sul bordo. Sul computer la scheda e' distesa, il disegno a sinistra; sul
     * telefono e' in piedi. Le linee arrivano al centro delle schede. */
    ${P} .dm-ic-schermo{position:relative;padding:22px 8px 10px;--sg:14px}
    ${P} .dm-ic-schermo .dm-ic-stella::before,${P} .dm-ic-schermo .dm-ic-alone{display:none}
    /* Le linee: curve morbide e piene; dove la rete passa sono verdi, con
     * un'ombra di luce, e un lampo bianco corre dal modem al dispositivo. */
    ${P} .dm-ic-schermo .dm-ic-raggio{stroke:color-mix(in srgb,var(--c) 50%,transparent);stroke-width:3}
    ${P} .dm-ic-schermo .dm-ic-raggio[data-ic-stato="su"]{stroke:color-mix(in srgb,var(--c) 85%,transparent);stroke-width:5;
      filter:drop-shadow(0 0 4px rgba(34,197,94,.45))}
    ${P} .dm-ic-schermo .dm-ic-raggio:is([data-ic-stato="giu"],[data-ic-stato="assente"],[data-ic-stato="lavoro"]){
      stroke:color-mix(in srgb,var(--c) 80%,transparent);stroke-width:3;stroke-dasharray:6 7}
    ${P} .dm-ic-schermo .dm-ic-scia{stroke:#f0fdf4;stroke-width:3;stroke-dasharray:18 82;stroke-dashoffset:100;
      filter:drop-shadow(0 0 3px #86efac);animation:dm-ic-corre 2s linear infinite}
    ${P} .dm-ic-schermo :is(.dm-ic-stanga,.dm-ic-tronco){background:color-mix(in srgb,var(--c) 45%,transparent);box-shadow:none}
    ${P} .dm-ic-schermo :is(.dm-ic-stanga,.dm-ic-tronco)[data-ic-stato="su"]{background:color-mix(in srgb,var(--c) 85%,transparent);
      box-shadow:0 0 6px rgba(34,197,94,.4)}
    ${P} .dm-ic-schermo .dm-ic-stanga:is([data-ic-stato="giu"],[data-ic-stato="assente"]){
      background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--c) 75%,transparent) 0 4px,transparent 4px 10px)}
    ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-stato="su"]::after{inset:0;
      background:linear-gradient(90deg,transparent 0 40%,#f0fdf4 46% 54%,transparent 60% 100%) 0 0/120px 100% repeat-x;
      animation:dm-ic-scorre-p 2.4s linear infinite}
    ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-stato="su"][data-ic-lato="-1"]::after{animation-direction:reverse}
    ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-stato="su"][data-ic-verso="esce"]::after{animation-direction:reverse}
    ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-stato="su"][data-ic-verso="esce"][data-ic-lato="-1"]::after{animation-direction:normal}
    ${P} .dm-ic-schermo .dm-ic-tronco[data-ic-stato="su"]::after{inset:0;
      background:linear-gradient(180deg,transparent 0 40%,#f0fdf4 46% 54%,transparent 60% 100%) 50% 0/100% 120px repeat-y;
      animation-duration:2.4s}
    @keyframes dm-ic-scorre-p{from{background-position-x:120px}to{background-position-x:0}}
    /* Le staffe partono dal bordo della scheda, non da quello del cerchio. */
    ${P} .dm-ic-schermo .dm-ic-tronco{left:calc(var(--x) * 1% + var(--s) * (var(--w) / 2 + var(--sg) + var(--l) * 7px) - 1.75px)}
    ${P} .dm-ic-schermo .dm-ic-stanga{width:calc(var(--dx) * 1% + var(--sg) + var(--l) * 7px + 1.75px)}
    ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-lato="1"]{left:calc(var(--xn) * 1% + var(--w) / 2)}
    ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-lato="-1"]{right:calc((100 - var(--xn)) * 1% + var(--w) / 2)}
    /* La scheda: in piedi, col disegno sopra e la riga dello stato in cima. */
    ${P} .dm-ic-schermo .dm-ic-nodo{--d:42px;box-sizing:border-box;gap:5px;padding:10px 6px 9px;border-radius:18px;
      transform:translate(-50%,-50%);overflow:hidden;
      background:radial-gradient(120% 90% at 0% 0%,color-mix(in srgb,var(--c) 14%,var(--card-bg,#fff)),var(--card-bg,#fff) 62%);
      border:1px solid color-mix(in srgb,var(--c) 34%,var(--card-border,#e2e8f0));
      box-shadow:0 1px 2px rgba(15,23,42,.05),0 16px 32px -18px color-mix(in srgb,var(--c) 60%,rgba(15,23,42,.5))}
    ${P} .dm-ic-schermo .dm-ic-nodo::before{content:"";position:absolute;inset:0 0 auto 0;height:3px;background:var(--c)}
    ${P} .dm-ic-schermo .dm-ic-nodo[data-ic-stato="muto"]::before{background:color-mix(in srgb,var(--c) 45%,transparent)}
    /* Il disegno grande, su un cuscino sfumato del colore dello stato, col
     * pallino nell'angolo. */
    ${P} .dm-ic-schermo .dm-ic-cerchio{border:0;border-radius:30%;
      background:linear-gradient(145deg,color-mix(in srgb,var(--c) 26%,var(--card-bg,#fff)),color-mix(in srgb,var(--c) 8%,var(--card-bg,#fff)));
      box-shadow:inset 0 1px 0 rgba(255,255,255,.8),0 6px 14px -6px color-mix(in srgb,var(--c) 55%,transparent)}
    ${P} .dm-ic-schermo .dm-ic-cerchio::after{right:-3px;bottom:-3px;width:calc(var(--d) * .26);height:calc(var(--d) * .26);min-width:10px;min-height:10px;
      border:2.5px solid var(--card-bg,#fff);box-shadow:0 0 6px color-mix(in srgb,var(--c) 70%,transparent)}
    ${P} .dm-ic-schermo .dm-ic-cerchio svg{width:calc(var(--d) * .84);height:calc(var(--d) * .84);border-radius:0}
    ${P} .dm-ic-schermo .dm-ic-cerchio :is(.dm-art-panel,.dm-art-highlight){display:none}
    ${P} .dm-ic-schermo .dm-ic-nodo:is([data-ic-stato="giu"],[data-ic-stato="assente"]) .dm-ic-cerchio svg{filter:grayscale(1);opacity:.5}
    ${P} .dm-ic-schermo .dm-ic-etichetta{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:3px 4px;padding:0;
      border:0;border-radius:0;background:none;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none;min-width:0;width:100%}
    ${P} .dm-ic-schermo .dm-ic-etichetta>:is(small,.dm-ic-nome,.dm-ic-ip){flex:1 0 100%}
    ${P} .dm-ic-schermo .dm-ic-etichetta small{display:block;color:var(--text-dim,#64748b);font-size:8.5px}
    ${P} .dm-ic-schermo .dm-ic-nome{font-weight:850}
    ${P} .dm-ic-schermo .dm-ic-ip{flex:0 0 auto;padding:0 6px;border-radius:6px;color:var(--text-dim,#64748b);font-weight:650;
      background:color-mix(in srgb,var(--text-dim,#64748b) 10%,transparent)}
    /* L'indirizzo in una targhetta piccola, sulla stessa riga degli stati. */
    ${P} .dm-ic-schermo .dm-ic-etichetta>.dm-ic-ip{flex:0 0 auto}
    /* Gli stati sono pillole del loro colore. */
    ${P} .dm-ic-schermo .dm-ic-etichetta :is(i,.dm-ic-rete){padding:1px 8px 1px 6px;border-radius:999px;font-size:10px;
      background:color-mix(in srgb,var(--c) 15%,transparent);border:1px solid color-mix(in srgb,var(--c) 30%,transparent)}
    /* Il modem e internet: schede piu' grandi, col bordo pieno. */
    ${P} .dm-ic-schermo .dm-ic-nodo-modem{--d:54px;border:2px solid var(--c);
      background:radial-gradient(120% 100% at 50% 0%,color-mix(in srgb,var(--c) 16%,var(--card-bg,#fff)),var(--card-bg,#fff) 70%);
      box-shadow:0 0 0 5px color-mix(in srgb,var(--c) 12%,transparent),0 20px 40px -20px color-mix(in srgb,var(--c) 70%,rgba(15,23,42,.5))}
    ${P} .dm-ic-schermo .dm-ic-nodo-modem::before{display:none}
    ${P} .dm-ic-schermo .dm-ic-nodo-modem .dm-ic-cerchio::before{display:none}
    ${P} .dm-ic-schermo .dm-ic-nodo-internet{--d:44px}
    /* Sul computer la scheda si distende: il disegno a sinistra, le scritte
     * a destra, la riga dello stato sul bordo sinistro. */
    @media (min-width:900px){
      ${P} .dm-ic-schermo .dm-ic-stella{--w:200px;max-width:1000px}
      ${P} .dm-ic-schermo .dm-ic-nodo{--d:54px;grid-template-columns:auto minmax(0,1fr);justify-items:start;align-items:center;
        column-gap:11px;padding:10px 12px 10px 14px;text-align:left}
      ${P} .dm-ic-schermo .dm-ic-nodo::before{inset:0 auto 0 0;width:4px;height:auto}
      ${P} .dm-ic-schermo .dm-ic-etichetta{justify-content:flex-start}
      ${P} .dm-ic-schermo .dm-ic-nodo{background:radial-gradient(90% 120% at 0% 0%,color-mix(in srgb,var(--c) 14%,var(--card-bg,#fff)),var(--card-bg,#fff) 60%)}
      ${P} .dm-ic-schermo .dm-ic-nome{font-size:15px}
      ${P} .dm-ic-schermo .dm-ic-nodo-modem{--d:66px;width:240px;padding:12px 14px}
      ${P} .dm-ic-schermo .dm-ic-nodo-modem .dm-ic-nome{font-size:16px}
      ${P} .dm-ic-schermo .dm-ic-nodo-internet{--d:50px;width:180px}
    }
    @media (max-width:520px){
      ${P} .dm-ic-schermo{margin:0 -8px;padding:34px 0 8px;--sg:8px}
      ${P} .dm-ic-schermo .dm-ic-stella{--w:92px}
      ${P} .dm-ic-schermo .dm-ic-nodo{--d:34px;gap:3px;padding:8px 4px 7px}
      ${P} .dm-ic-schermo .dm-ic-nodo-modem{--d:42px}
      ${P} .dm-ic-schermo .dm-ic-nodo-internet{--d:36px}
      /* Sul telefono il tipo lo dice il disegno: la scheda resta bassa. */
      ${P} .dm-ic-schermo .dm-ic-etichetta>small{display:none}
      ${P} .dm-ic-schermo .dm-ic-nome{font-size:11.5px}
      ${P} .dm-ic-schermo .dm-ic-ip{font-size:9px}
      ${P} .dm-ic-schermo .dm-ic-etichetta :is(i,.dm-ic-rete){font-size:9.5px;padding:0 6px 0 5px}
    }
    /* La stella rifinita, per il telefono e per il computer. Meno scatole
     * dentro le scatole: gli stati sono scritti col loro pallino, sulla
     * stessa riga quando c'e' posto, e le schede hanno tutte la stessa
     * misura. Sotto, la carta a puntini sfuma verso i bordi e intorno al
     * modem respira un alone del colore della rete, con un'onda che parte da
     * lui. Le linee hanno tutte lo stesso spessore, con le punte arrotondate. */
    ${P} .dm-ic-schermo .dm-ic-stella::before{display:block;inset:-10px -8px;opacity:.5;
      -webkit-mask:radial-gradient(70% 60% at 50% 45%,#000 30%,transparent 100%);mask:radial-gradient(70% 60% at 50% 45%,#000 30%,transparent 100%)}
    ${P} .dm-ic-schermo .dm-ic-alone{display:block;width:calc(var(--w) * 2.4);
      background:radial-gradient(closest-side,color-mix(in srgb,var(--c) 24%,transparent),color-mix(in srgb,var(--c) 8%,transparent) 60%,transparent 80%)}
    ${P} .dm-ic-schermo .dm-ic-alone::before,${P} .dm-ic-schermo .dm-ic-alone::after{inset:28%;border-width:1.5px;
      border-color:color-mix(in srgb,var(--c) 30%,transparent)}
    ${P} .dm-ic-schermo .dm-ic-raggio[data-ic-stato="su"]{stroke-width:4}
    ${P} .dm-ic-schermo .dm-ic-raggio{stroke-linecap:round}
    ${P} .dm-ic-schermo :is(.dm-ic-tronco,.dm-ic-stanga){border-radius:999px}
    /* La scheda: piu' aria, angoli piu' morbidi, l'ombra che la stacca dalla
     * carta. */
    ${P} .dm-ic-schermo .dm-ic-nodo{border-radius:20px;
      box-shadow:0 1px 0 rgba(255,255,255,.9) inset,0 1px 3px rgba(15,23,42,.06),0 18px 36px -22px color-mix(in srgb,var(--c) 55%,rgba(15,23,42,.45))}
    /* Gli stati: niente pillole, il pallino e la parola. */
    ${P} .dm-ic-schermo .dm-ic-etichetta :is(i,.dm-ic-rete){padding:0;border:0;background:none;gap:4px;font-size:10.5px}
    ${P} .dm-ic-schermo .dm-ic-etichetta :is(i,.dm-ic-rete)::before{width:7px;height:7px;
      box-shadow:0 0 0 2.5px color-mix(in srgb,var(--c) 18%,transparent)}
    ${P} .dm-ic-schermo .dm-ic-etichetta{column-gap:9px;row-gap:3px}
    ${P} .dm-ic-schermo .dm-ic-etichetta>.dm-ic-ip{flex:1 0 100%;max-width:max-content;margin:1px auto 2px}
    @media (min-width:900px){
      ${P} .dm-ic-schermo .dm-ic-nodo:not(.dm-ic-nodo-internet){min-height:104px}
      ${P} .dm-ic-schermo .dm-ic-etichetta>.dm-ic-ip{margin:1px 0 2px}
      ${P} .dm-ic-schermo .dm-ic-etichetta :is(i,.dm-ic-rete){font-size:11.5px}
      ${P} .dm-ic-schermo .dm-ic-etichetta small{font-size:9px;letter-spacing:1.2px}
    }
    @media (max-width:520px){
      ${P} .dm-ic-schermo .dm-ic-nodo{border-radius:16px;padding:9px 4px 8px}
      ${P} .dm-ic-schermo .dm-ic-nodo:not(.dm-ic-nodo-internet){min-height:112px;align-content:center}
      ${P} .dm-ic-schermo .dm-ic-etichetta{column-gap:6px;row-gap:2px}
      ${P} .dm-ic-schermo .dm-ic-etichetta :is(i,.dm-ic-rete){font-size:9.5px;padding:0;gap:3px}
      ${P} .dm-ic-schermo .dm-ic-etichetta :is(i,.dm-ic-rete)::before{width:6px;height:6px;box-shadow:0 0 0 2px color-mix(in srgb,var(--c) 18%,transparent)}
      /* Le staffe dalla parte di dentro: lontane dal bordo del telefono. */
      ${P} .dm-ic-schermo .dm-ic-tronco{left:calc(var(--xi) * 1% - var(--s) * (var(--w) / 2 + var(--sg) + var(--l) * 7px) - 1.75px)}
      ${P} .dm-ic-schermo .dm-ic-stanga{width:calc(var(--di) * 1% + var(--sg) + var(--l) * 7px + 1.75px)}
      ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-lato="1"]{left:auto;right:calc((100 - var(--xn)) * 1% + var(--w) / 2)}
      ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-lato="-1"]{right:auto;left:calc(var(--xn) * 1% + var(--w) / 2)}
      ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-stato="su"][data-ic-lato="1"]::after{animation-direction:reverse}
      ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-stato="su"][data-ic-lato="-1"]::after{animation-direction:normal}
      ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-stato="su"][data-ic-verso="esce"][data-ic-lato="1"]::after{animation-direction:normal}
      ${P} .dm-ic-schermo .dm-ic-stanga[data-ic-stato="su"][data-ic-verso="esce"][data-ic-lato="-1"]::after{animation-direction:reverse}
    }
    @media (prefers-reduced-motion:reduce){${P} .dm-ic-schermo .dm-ic-alone::before,${P} .dm-ic-schermo .dm-ic-alone::after{animation:none}}
    ${P} .dm-ic-piede{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    ${P} .dm-ic-piede>.dm-ic-regola{flex:1 1 220px;min-width:0}
    ${P} .dm-ic-riavvia{display:inline-flex;align-items:center;gap:7px;padding:9px 16px;border-radius:999px;cursor:pointer;
      border:1px solid rgba(245,158,11,.45);background:rgba(245,158,11,.12);color:color-mix(in srgb,#f59e0b 70%,var(--text,#0f172a));font:inherit;font-size:12.5px;font-weight:850;
      letter-spacing:.2px;white-space:nowrap;transition:background .15s ease,transform .1s ease}
    ${P} .dm-ic-riavvia>span{font-size:15px;line-height:1}
    ${P} .dm-ic-riavvia:hover{background:rgba(245,158,11,.2)}
    ${P} .dm-ic-riavvia:active{transform:scale(.97)}
    ${P} .dm-ic-riavvia[disabled]{cursor:default;opacity:.6;transform:none}
    ${P} .dm-ic-regola{font-size:11.5px;font-weight:650;line-height:1.5;color:var(--text-dim,#64748b)}
    @media (max-width:520px){
      ${P} .dm-ic{padding:14px}
      ${P} .dm-ic-testa>div>strong{font-size:22px}
    }

    #ed-body .dm-ic-scheda{display:grid;gap:10px;margin:14px 0 4px}
    #ed-body .dm-ic-intro{margin:0}
    #ed-body .dm-ic-attiva{display:flex;align-items:flex-start;gap:11px;padding:11px 12px;min-width:0;
      border:1px solid var(--divider-color,#dbe4ee);border-radius:14px;
      background:var(--card-background-color,#fff);cursor:pointer}
    #ed-body .dm-ic-attiva input{flex:0 0 auto;width:19px;height:19px;margin-top:1px;
      accent-color:var(--primary-color,#0ea5e9)}
    #ed-body .dm-ic-attiva-testo{display:grid;gap:3px;min-width:0;flex:1 1 auto}
    #ed-body .dm-ic-attiva-testo b{font-size:13.5px;font-weight:750}
    #ed-body .dm-ic-attiva-testo small{font-size:11.5px;line-height:1.5;color:var(--secondary-text-color,#64748b)}
    #ed-body .dm-ic-sensore,#ed-body .dm-ic-avviso{margin:0;font-size:12px;line-height:1.5;color:var(--secondary-text-color,#64748b)}
    #ed-body .dm-ic-sensore code{font-size:11.5px;overflow-wrap:anywhere}
    #ed-body .dm-ic-avviso{padding:9px 12px;border-radius:12px;font-weight:700;color:#92400e;
      background:color-mix(in srgb,#f59e0b 14%,transparent)}
    #ed-body .dm-ic-campi{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:8px}
    /* Safari le tendine le disegna a modo suo, strette e grigie: qui hanno la
     * forma delle altre caselle, con la loro freccia. */
    #ed-body .dm-ic-campi select.ed-input{-webkit-appearance:none;appearance:none;min-height:44px;padding-right:34px;
      background-image:url("data:image/svg+xml;charset=utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
      background-repeat:no-repeat;background-position:right 13px center}
    #ed-body .dm-ic-campo{display:grid;gap:4px;min-width:0}
    #ed-body .dm-ic-campo > span:first-child{margin:0 2px;font-size:11px;font-weight:800;letter-spacing:.04em;
      text-transform:uppercase;color:var(--text-dim,#64748b)}
    #ed-body .dm-ic-campo > small{font-size:11.5px;line-height:1.5;color:var(--secondary-text-color,#64748b)}
    /* Una voce: il nome da mostrare e, accanto, l'entita' che lo comanda. */
    #ed-body .dm-ic-voce{display:grid;gap:6px;min-width:0;padding:8px;border-radius:16px;
      background:color-mix(in srgb,var(--primary-color,#0ea5e9) 6%,transparent)}
    #ed-body .dm-ic-voce .dm-ic-nome-in{min-width:0;min-height:44px;font-weight:700}
    /* Il nome e, accanto, il tipo: sul telefono uno sotto l'altro. */
    #ed-body .dm-ic-voce-testa{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:6px;min-width:0}
    #ed-body .dm-ic-voce select.ed-input{-webkit-appearance:none;appearance:none;min-width:0;min-height:44px;padding-right:34px;
      background-image:url("data:image/svg+xml;charset=utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
      background-repeat:no-repeat;background-position:right 13px center}
    #ed-body .dm-ic-campo .ed-form-row{display:flex;gap:6px;min-width:0}
    #ed-body .dm-ic-campo .ed-form-row > :first-child{flex:1 1 auto;min-width:0}
    #ed-body .dm-ic-altri{display:grid;gap:8px;min-width:0}
    #ed-body .dm-ic-altri:empty{display:none}
    #ed-body .dm-ic-aggiungi{justify-self:start;width:auto;margin:0;min-height:44px;padding:0 16px}
    #ed-body .dm-ic-voce .dm-ic-ip-in{min-width:0;min-height:44px}
    #ed-body .dm-ic-voce-nota{margin:2px 4px -2px;font-size:11px;font-weight:750;color:var(--text-dim,#64748b)}
    #ed-body .dm-ic-via{justify-self:end;width:auto;margin:0;min-height:40px;padding:0 14px}
  `;
}
