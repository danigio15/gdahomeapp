/* Dall'integrazione alla plancia, senza passare dalle schede.
 *
 * «Se inserisco un'integrazione dalla nostra gestione, in automatico va anche
 *  nella plancia: mi dice che tipo di dispositivo è, dove va inserito, e in
 *  automatico popola tutto.»
 *
 * Collegata una marca, si aspetta che i suoi dispositivi arrivino, si decide
 * dove va ognuno (`core/dalla-integrazione-alla-plancia.js`), si scrive e si
 * racconta. Niente da confermare: quello che c'era non si tocca, e quello che
 * non si riconosce resta fuori col suo tasto «Scegli dove».
 *
 * La pagina non è qui: la mostra la finestra delle Integrazioni, che chiama
 * `mettiNellaPlancia` e disegna `esitoMarkup`.
 */
import {
  CHIAVI_LETTE,
  comeEAndata,
  giaMessaAMano,
  ilPiano,
} from "../core/dalla-integrazione-alla-plancia.js";
import { nomeDellaSezione } from "../core/lelenco-delle-sezioni.js";
import { collegaLaWallbox, creaAutoDaDispositivo } from "./auto-integrazione-section.js";
import {
  accendiLeSezioniCheLeggonoLaCasa,
  ensureConfiguredSectionsVisible,
} from "./beta26-real-device-stability-section.js";
import { mettiLaCentrale } from "./centrale-tecnoalarm-section.js";
import { apriIlPopupDelDispositivo } from "./dove-lo-metto-section.js";
import { caselleDellEnergia, writeEnergyAssignments } from "./entity-autodetect-section.js";
import { ridisegnaMediaPlayer } from "./media-player-section.js";
import {
  activeLocale,
  allStates,
  chiediAHomeAssistant,
  clean,
  esc,
  readJson,
  root,
  t,
  writeJsonIfChanged,
} from "./shared.js";

const B = "dm-int";
/* I dispositivi arrivano qualche istante dopo il «collegata»: si guarda ogni
 * secondo e mezzo, finché due letture di fila dicono lo stesso numero. */
const PASSO = 1500;
const GIRI = 16;
const CON_LE_CASELLE = new Set(["energia", "contatori", "ricarica"]);
const SI_APRE = new Set(["door", "window", "garage_door", "opening", "motion"]);

const dorme = (quanto) => new Promise((fatto) => root.setTimeout(fatto, quanto));
const conN = (frase, n) => frase.replace("{n}", String(n));

/* Come si chiama un dispositivo di quel genere. */
function tipoDi(genere) {
  switch (genere) {
    case "antifurto":
      return t("Centrale antifurto", "Alarm panel");
    case "auto":
      return t("Auto o moto", "Car or motorbike");
    case "colonnina":
      return t("Colonnina", "Charger");
    case "energia":
      return t("Energia di casa", "Home energy");
    case "accumulo":
      return t("Batteria", "Battery");
    case "contatore":
      return t("Contatore", "Meter");
    case "robot":
      return t("Robot", "Robots");
    case "animale":
      return t("Animale", "Pet");
    case "elettrodomestico":
      return t("Elettrodomestico", "Appliance");
    case "media":
      return t("Lettore", "Player");
    case "clima":
      return t("Clima", "Climate");
    case "scaldabagno":
      return t("Scaldabagno", "Water heater");
    case "deumidificatore":
      return t("Deumidificatore", "Dehumidifier");
    case "luce":
      return t("Luce", "Light");
    case "tapparella":
      return t("Tapparella", "Shutter");
    case "apertura":
      return t("Serratura", "Lock");
    case "varco":
      return t("Porta o finestra", "Door or window");
    case "presenza":
      return t("Movimento", "Motion");
    case "telecamera":
      return t("Telecamera", "Camera");
    case "citofono":
      return t("Citofono", "Intercom");
    case "presa":
      return t("Presa", "Plug");
    case "temperatura":
      return t("Temperatura", "Temperature");
    case "aria":
      return t("Qualità dell'aria", "Air quality");
    case "irrigazione":
      return t("Irrigazione", "Irrigation");
    case "ups":
      return t("UPS", "UPS");
    case "stampante":
      return t("Stampante", "Printer");
    case "tua":
      return t("Scelto da te", "Chosen by you");
    default:
      return t("Server e rete", "Machines and network");
  }
}

const doveSta = (posto) => {
  if (posto.genere === "tua") return t("Le tue entità", "Your entities");
  const nome = nomeDellaSezione(posto.sezione);
  return nome ? t(nome.it, nome.en) : t("Prese", "Sockets");
};

const laCasa = () =>
  Object.fromEntries(CHIAVI_LETTE.map((chiave) => [chiave, readJson(chiave, undefined)]));

async function iDispositivi(voce) {
  return chiediAHomeAssistant(
    { type: "ponte/collega/dispositivi", voce, lingua: clean(activeLocale()) || "it" },
    20_000,
  );
}

/* Aspetta che ci siano tutti: stesso conto due volte, e coi loro valori. */
async function aspettaIDispositivi(voce, { subito }) {
  let prima = -1;
  let ultimo = null;
  for (let giro = 0; giro < GIRI; giro += 1) {
    ultimo = await iDispositivi(voce).catch((errore) => {
      if (giro === GIRI - 1 || subito) throw errore;
      return ultimo;
    });
    const quante = ultimo?.entita?.length || 0;
    const live = allStates();
    const vive = (ultimo?.entita || []).filter((v) => !v.disabled);
    const pronte = !vive.length || vive.some((v) => live?.[v.entity_id]);
    if (quante && (subito || (quante === prima && pronte))) return ultimo;
    if (subito && giro > 1) return ultimo;
    prima = quante;
    await dorme(PASSO);
  }
  return ultimo;
}

/* Quello che ha una sezione sua a scriverlo. Torna quello che non è riuscito. */
async function fallo({ cosa, device, entities, integration, entita, nome }, { voce, dominio }) {
  if (cosa === "auto")
    await creaAutoDaDispositivo({ device, entities, integration, comeNuova: true });
  else if (cosa === "colonnina") collegaLaWallbox({ device, entities, integration });
  else if (cosa === "antifurto")
    await mettiLaCentrale({
      dominio,
      voce,
      entita,
      nome,
      zone: entities
        .filter((v) => v.entity_id.startsWith("binary_sensor.") && SI_APRE.has(v.device_class))
        .map((v) => ({ entity_id: v.entity_id, genere: "zona" })),
    });
}

/**
 * Mette nella plancia quello che questa integrazione ha portato.
 *
 * `voce` è quella di Home Assistant. Torna `{nome, righe, conti, storto}`:
 * `righe` una per dispositivo, `storto` quello che non si è riuscito a
 * scrivere. Lancia se il ponte non risponde.
 */
export async function mettiNellaPlancia(voce, { nome = "", famiglia = "", subito = false } = {}) {
  const arrivati = await aspettaIDispositivi(voce, { subito });
  const quale = clean(arrivati?.famiglia) || famiglia;
  const utili = (arrivati?.entita || []).filter((v) => !v.disabled && !v.hidden);
  const energia = CON_LE_CASELLE.has(quale) ? caselleDellEnergia(utili) : [];
  const piano = ilPiano({
    dispositivi: arrivati?.dispositivi || [],
    entita: arrivati?.entita || [],
    famiglia: quale,
    integrazione: arrivati?.integrazione || {},
    states: allStates(),
    casa: laCasa(),
    energia,
  });

  let storto = "";
  const prova = async (lavoro) => {
    try {
      await lavoro();
    } catch (errore) {
      storto ||= clean(errore?.message) || t("Non ha funzionato.", "That did not work.");
    }
  };
  for (const [chiave, valore] of Object.entries(piano.scritture))
    await prova(() => writeJsonIfChanged(chiave, valore, { sync: false }));
  if (energia.length) await prova(() => writeEnergyAssignments(energia));
  for (const lavoro of piano.daFare)
    await prova(() => fallo(lavoro, { voce, dominio: clean(arrivati?.dominio) }));
  await prova(() => ridisegnaTutto(piano));
  return {
    nome: nome || clean(arrivati?.titolo),
    righe: piano.righe,
    conti: comeEAndata(piano.righe),
    storto,
  };
}

/* Il contenuto accende la sua sezione, la configurazione va agli altri
 * dispositivi, e la pagina si rifà. */
function ridisegnaTutto(piano) {
  const ha = (...generi) =>
    piano.righe.some((r) => r.posti.some((p) => generi.includes(p.genere) && p.nuovi));
  if (ha("varco", "presenza")) accendiLeSezioniCheLeggonoLaCasa({ sync: false });
  ensureConfiguredSectionsVisible({ sync: false, render: false });
  root.cdMarkDirty?.();
  root.cdSyncPush?.();
  if (ha("media")) ridisegnaMediaPlayer();
  if (ha("elettrodomestico")) {
    root.renderApplianceSection?.(true);
    root.cdRebuildReportDevices?.();
  }
  root.cdApplyNavVis?.();
  root.render?.();
}

/* ── quello che si vede ───────────────────────────────────────────────── */

const dato = (quante) =>
  conN(quante === 1 ? t("{n} dato", "{n} reading") : t("{n} dati", "{n} readings"), quante);

function postoMarkup(posto) {
  return `<div class="${B}-posto">
    <span><b>${esc(tipoDi(posto.genere))}</b><small>${esc(
      t("Sta in «{dove}»", "It is in “{dove}”").replace("{dove}", doveSta(posto)),
    )} · ${esc(posto.nuovi ? dato(posto.quante) : t("C'era già", "Already there"))}</small></span>
    <button type="button" class="${B}-tasto" data-dm-int-scheda="${esc(posto.scheda)}">${esc(t("Apri", "Open"))}</button>
  </div>`;
}

function rigaMarkup(riga, indice) {
  const [primo] = riga.posti;
  const sotto = [riga.modello, riga.area].filter(Boolean).join(" · ");
  return `<div class="${B}-messo"${primo ? "" : " data-fuori"}>
    <div class="${B}-messo-testa"><span class="${B}-glifo" aria-hidden="true">${primo ? primo.glifo : "❔"}</span>
      <span class="${B}-riga-testo"><b>${esc(riga.nome)}</b>${sotto ? `<small>${esc(sotto)}</small>` : ""}</span>
      ${
        primo
          ? `<span class="${B}-spunta" aria-hidden="true">✓</span>`
          : `<button type="button" class="${B}-tasto ${B}-pieno" data-dm-int-dove="${indice}">${esc(t("Scegli dove", "Choose where"))}</button>`
      }</div>
    ${riga.posti.map(postoMarkup).join("")}
  </div>`;
}

/** La pagina dell'esito. `null` come righe vuol dire che si sta ancora
 * guardando cosa è arrivato. */
export function esitoMarkup(esito) {
  const testa = (glifo, titolo, sotto, colore) =>
    `<div class="${B}-testa" style="--c:${colore}" role="status"><span class="${B}-glifo${esito.righe || esito.errore ? "" : ` ${B}-gira`}" aria-hidden="true">${glifo}</span><div><b>${esc(titolo)}</b><small>${esc(sotto)}</small></div></div>`;
  const tasti = (...quali) => `<div class="${B}-tasti ${B}-in-fondo">${quali.join("")}</div>`;
  const fatto = `<button type="button" class="${B}-tasto ${B}-pieno" data-dm-int-esito="chiudi">${esc(t("Fatto", "Done"))}</button>`;
  const ancora = `<button type="button" class="${B}-tasto" data-dm-int-esito="ancora">${esc(t("Cerca di nuovo", "Look again"))}</button>`;
  const collegata = t("«{nome}» è collegata.", "“{nome}” is connected.").replace(
    "{nome}",
    esito.nome,
  );
  if (esito.errore) return testa("⚠️", collegata, esito.errore, "#f59e0b") + tasti(ancora, fatto);
  if (!esito.righe)
    return testa(
      "⏳",
      collegata,
      t(
        "Guardo quali dispositivi ha portato e li metto al loro posto…",
        "Looking at which devices it brought and putting them in place…",
      ),
      "#0ea5e9",
    );
  const { messi, daScegliere, muti } = esito.conti;
  if (!messi && !daScegliere)
    return (
      testa(
        "🔎",
        collegata,
        t(
          "Non ha ancora portato dispositivi da mostrare. A volte servono un paio di minuti.",
          "It has not brought any device to show yet. Sometimes it takes a couple of minutes.",
        ),
        "#f59e0b",
      ) + tasti(ancora, fatto)
    );
  const righe = esito.righe.map((riga, indice) => ({ riga, indice }));
  const blocco = (titolo, quali) =>
    quali.length
      ? `<h3 class="${B}-titolo">${esc(titolo)}</h3><div class="${B}-messi">${quali
          .map(({ riga, indice }) => rigaMarkup(riga, indice))
          .join("")}</div>`
      : "";
  const sotto = [
    messi
      ? conN(
          messi === 1
            ? t("{n} dispositivo è nella plancia.", "{n} device is in the dashboard.")
            : t("{n} dispositivi sono nella plancia.", "{n} devices are in the dashboard."),
          messi,
        )
      : "",
    daScegliere
      ? conN(
          daScegliere === 1
            ? t("Per {n} scegli tu dove va.", "You choose where {n} goes.")
            : t("Per {n} scegli tu dove vanno.", "You choose where {n} go."),
          daScegliere,
        )
      : "",
  ];
  return [
    testa(
      messi ? "✅" : "🧩",
      esito.nome,
      sotto.filter(Boolean).join(" "),
      messi ? "#10b981" : "#0ea5e9",
    ),
    esito.storto ? `<div class="${B}-avviso" data-tono="male">${esc(esito.storto)}</div>` : "",
    blocco(
      t("Nella plancia", "In the dashboard"),
      righe.filter(({ riga }) => riga.posti.length),
    ),
    blocco(
      t("Da scegliere", "To choose"),
      righe.filter(({ riga }) => !riga.posti.length && !riga.muto),
    ),
    muti
      ? `<p class="${B}-nota">${esc(
          conN(
            muti === 1
              ? t(
                  "{n} dispositivo di servizio (ponte, ripetitore) non ha niente da mostrare.",
                  "{n} service device (bridge, repeater) has nothing to show.",
                )
              : t(
                  "{n} dispositivi di servizio (ponti, ripetitori) non hanno niente da mostrare.",
                  "{n} service devices (bridges, repeaters) have nothing to show.",
                ),
            muti,
          ),
        )}</p>`
      : "",
    tasti(fatto, ancora),
  ].join("");
}

/** «Scegli dove»: il foglietto di sempre, col dispositivo già dentro. */
export function scegliDove(riga) {
  if (!riga?.entita?.length) return;
  apriIlPopupDelDispositivo({
    entity: riga.entita[0].entity,
    nome: riga.nome,
    entities: riga.entita,
  });
}

/** Dopo «Scegli dove»: la riga appena messa passa fra quelle a posto. */
export function rileggiLEsito(esito) {
  if (!esito?.righe) return false;
  const casa = laCasa();
  let cambiato = false;
  for (const riga of esito.righe) {
    if (riga.posti.length) continue;
    const messa = giaMessaAMano(riga.entita, casa);
    if (!messa) continue;
    riga.posti.push({ ...messa, nuovi: 1 });
    cambiato = true;
  }
  if (cambiato) esito.conti = comeEAndata(esito.righe);
  return cambiato;
}

export const STILI_DELL_ESITO = (Q) => `
    ${Q} .${B}-messi{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(340px,100%),1fr));gap:10px;align-items:start}
    ${Q} .${B}-messo{border-radius:18px;border:1px solid var(--card-border,#e2e8f0);background:var(--card-bg,#fff);padding:13px 14px}
    ${Q} .${B}-messo[data-fuori]{border-style:dashed}
    ${Q} .${B}-messo-testa{display:flex;align-items:center;gap:12px}
    ${Q} .${B}-messo:not([data-fuori]) .${B}-glifo{--c:#10b981}
    ${Q} .${B}-spunta{display:grid;place-items:center;flex:0 0 auto;width:26px;height:26px;border-radius:50%;font-size:14px;font-weight:900;background:#dcfce7;color:#166534}
    ${Q} .${B}-posto{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;padding-top:10px;border-top:1px solid var(--card-border,#e2e8f0)}
    ${Q} .${B}-posto b{display:block;font-size:14px;font-weight:800;color:var(--text,#0f172a)}
    ${Q} .${B}-posto small{display:block;margin-top:2px;font-size:12.5px!important;font-weight:600!important;color:var(--text-dim,#64748b)!important}
    ${Q} .${B}-in-fondo{margin-top:20px}
    ${Q} .${B}-gira{animation:${B}-gira 1.6s ease-in-out infinite}
    @keyframes ${B}-gira{50%{transform:rotate(180deg)}}
    @media (prefers-reduced-motion:reduce){${Q} .${B}-gira{animation:none}}
    html[data-theme="dark"] ${Q} .${B}-spunta{background:rgba(16,185,129,.18);color:#6ee7b7}
`;
