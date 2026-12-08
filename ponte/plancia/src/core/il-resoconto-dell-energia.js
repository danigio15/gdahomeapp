/* Il resoconto del mese dell'energia (Energia 2.0).
 *
 * «Lo storico salvato dall'add-on invece che chiesto ogni volta a Home
 * Assistant, quindi veloce e senza timeout. In più un resoconto mensile, il
 * confronto col mese prima e i consigli («la lavatrice costa meno dopo le
 * 19»).»
 *
 * I giorni li tiene il taccuino dell'energia del ponte
 * (`ponte/src/l-energia-di-casa.js`, `giornoDaTenere`), che gira sempre,
 * anche a plance chiuse: ogni mezzo minuto annota sole, rete, casa e ogni
 * carico misurato, e a mezzanotte mette da parte il giorno. La plancia li
 * chiede con un comando solo (`ponte/energia/storico`) e qui se ne fanno i
 * conti: niente rete, niente orologio, niente parole. Le parole le mette la
 * sezione (`sections/il-resoconto-dell-energia-section.js`), perché le
 * traduzioni si trovano solo scritte per esteso.
 *
 * Un giorno, com'è sul disco:
 *   `{d, casa, pk, eur, ris, top, rete?, ced?, cp?, fasce?, c?, car?}`
 * — i campi col punto di domanda sono arrivati con l'Energia 2.0, e i giorni
 * messi da parte prima non li hanno. Chi legge qui lo sa: un consiglio che ha
 * bisogno di un numero che non c'è non si dà, invece di darlo sbagliato.
 */

import { normalizzaLeFasce, nomeDellaFascia, oraDeiMinuti } from "./fasce-della-tariffa.js";

export const COMANDO_DELLO_STORICO_DELL_ENERGIA = "ponte/energia/storico";

const MESE = /^(\d{4})-(\d{2})$/;
const GIORNO = /^\d{4}-\d{2}-\d{2}$/;

const numero = (valore) => {
  const n = Number(valore);
  return Number.isFinite(n) ? n : null;
};
const arrotonda = (valore, cifre = 1) => {
  if (valore === null || valore === undefined || !Number.isFinite(valore)) return null;
  const f = 10 ** cifre;
  return Math.round(valore * f) / f;
};
const somma = (righe, campo) => righe.reduce((s, r) => s + (numero(r?.[campo]) || 0), 0);

/** Il mese di un istante, «2026-11», nell'ora di casa. */
export function meseDi(istante) {
  const d = new Date(istante);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Il mese spostato di `passi` (anche negativi). */
export function spostaIlMese(mese, passi = 0) {
  const m = MESE.exec(String(mese || ""));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1 + passi, 1);
  return meseDi(d.getTime());
}

/** Quanti giorni ha il mese. */
export function giorniDelMese(mese) {
  const m = MESE.exec(String(mese || ""));
  if (!m) return 0;
  return new Date(Number(m[1]), Number(m[2]), 0).getDate();
}

/** Il primo e l'ultimo giorno da chiedere al ponte: il mese e quello prima. */
export function giorniDaChiedere(mese) {
  const prima = spostaIlMese(mese, -1);
  if (!prima) return null;
  return { da: `${prima}-01`, a: `${mese}-${String(giorniDelMese(mese)).padStart(2, "0")}` };
}

/* I giorni buoni della risposta del ponte, oggi compreso, uno per data. */
export function giorniDellaRisposta(risposta) {
  const fuori = new Map();
  const tutti = [
    ...(Array.isArray(risposta?.giorni) ? risposta.giorni : []),
    ...(risposta?.oggi ? [{ ...risposta.oggi, inCorso: true }] : []),
  ];
  for (const g of tutti) if (g && GIORNO.test(String(g.d || ""))) fuori.set(g.d, g);
  return [...fuori.values()].sort((a, b) => (a.d < b.d ? -1 : 1));
}

/* Quanto la casa ha preso dal sole (e dalla batteria) in un giorno: la casa
 * meno la rete. Senza la rete scritta non si sa. */
const dalSole = (g) => {
  const casa = numero(g?.casa);
  const rete = numero(g?.rete);
  if (casa === null || rete === null) return null;
  return Math.max(0, casa - rete);
};

/* I carichi di un giorno: tutti (`car`) se ci sono, i cinque piu' grossi
 * (`top`) per i giorni messi da parte prima. */
const carichiDi = (g) => (Array.isArray(g?.car) ? g.car : Array.isArray(g?.top) ? g.top : []);

/* La percentuale intera, o `null` senza con cosa confrontare. */
const pct = (ora, prima) =>
  ora !== null && prima !== null && prima > 0 ? Math.round(((ora - prima) / prima) * 100) : null;

/**
 * Il resoconto di un mese.
 *
 * `giorni`: i giorni del ponte (`giorniDellaRisposta`), anche di altri mesi.
 * `fasce`: la configurazione delle fasce della plancia (`cd_fasce_kwh`), per
 * i consigli sulle ore. `oggi`: la data di oggi, «2026-12-08», per sapere se
 * il mese e' finito e per confrontarlo coi giorni giusti del mese prima.
 *
 * Esce `null` se del mese non c'e' nemmeno un giorno.
 */
export function resocontoDelMese(giorni = [], mese = "", { fasce = null, oggi = "" } = {}) {
  if (!MESE.test(String(mese || ""))) return null;
  const tutti = Array.isArray(giorni) ? giorni.filter((g) => GIORNO.test(String(g?.d || ""))) : [];
  const delMese = tutti.filter((g) => g.d.startsWith(`${mese}-`));
  if (!delMese.length) return null;
  const quanti = giorniDelMese(mese);
  const oggiNelMese = String(oggi || "").startsWith(`${mese}-`) ? Number(oggi.slice(8, 10)) : 0;
  const finito = !oggiNelMese && String(oggi || "") > `${mese}-${String(quanti).padStart(2, "0")}`;
  const perGiorno = new Map(delMese.map((g) => [Number(g.d.slice(8, 10)), g]));

  const barre = [];
  for (let giorno = 1; giorno <= quanti; giorno += 1) {
    const g = perGiorno.get(giorno);
    barre.push({
      giorno,
      kwh: g ? arrotonda(numero(g.casa) ?? 0, 1) : null,
      futuro: oggiNelMese > 0 && giorno > oggiNelMese,
      oggi: giorno === oggiNelMese,
    });
  }

  const kwh = somma(delMese, "casa");
  const conPrezzo = delMese.some((g) => g.cp === true || (g.cp === undefined && numero(g.eur) > 0));
  const eur = conPrezzo ? somma(delMese, "eur") : null;
  const conSole = delMese.some((g) => numero(g.pk) > 0);
  const soli = delMese.map(dalSole).filter((x) => x !== null);
  const sole = conSole && soli.length ? soli.reduce((s, x) => s + x, 0) : null;
  const prodotto = conSole ? somma(delMese, "pk") : null;
  const risparmio = conSole && conPrezzo ? somma(delMese, "ris") : null;

  /* Il confronto col mese prima. A mese in corso, sugli stessi giorni: il 8
   * dicembre si confronta con l'1–8 novembre, non con novembre intero. */
  const prima = spostaIlMese(mese, -1);
  /* A mese chiuso, i due mesi interi. */
  const fino = oggiNelMese || 31;
  const delMesePrima = tutti.filter(
    (g) => g.d.startsWith(`${prima}-`) && Number(g.d.slice(8, 10)) <= fino,
  );
  const questi = delMese.filter((g) => Number(g.d.slice(8, 10)) <= fino);
  const confronto =
    delMesePrima.length >= 3 && questi.length >= 3
      ? {
          mese: prima,
          kwh: arrotonda(somma(delMesePrima, "casa"), 1),
          pct: pct(somma(questi, "casa"), somma(delMesePrima, "casa")),
          eurPct: conPrezzo ? pct(somma(questi, "eur"), somma(delMesePrima, "eur")) : null,
          stessiGiorni: Boolean(oggiNelMese),
        }
      : null;

  /* Chi consuma di piu': i carichi del mese, sommati. */
  const perCarico = new Map();
  for (const g of delMese)
    for (const riga of carichiDi(g)) {
      const [id, kwhCarico, eurCarico] = Array.isArray(riga) ? riga : [];
      if (!id || !(numero(kwhCarico) > 0)) continue;
      const c = perCarico.get(id) || { id, kwh: 0, eur: 0, conPrezzo: false };
      c.kwh += numero(kwhCarico);
      if (numero(eurCarico) !== null) {
        c.eur += numero(eurCarico);
        c.conPrezzo = true;
      }
      perCarico.set(id, c);
    }
  const carichi = [...perCarico.values()]
    .sort((a, b) => b.kwh - a.kwh || a.id.localeCompare(b.id))
    .slice(0, 5)
    .map((c) => ({
      id: c.id,
      kwh: arrotonda(c.kwh, 1),
      eur: c.conPrezzo ? arrotonda(c.eur, 2) : null,
      quota: kwh > 0 ? arrotonda(c.kwh / kwh, 2) : null,
    }));

  const resoconto = {
    mese,
    finito,
    giorniConDati: delMese.length,
    giorni: quanti,
    kwh: arrotonda(kwh, 1),
    eur: eur === null ? null : arrotonda(eur, 2),
    sole: sole === null ? null : arrotonda(sole, 1),
    prodotto: prodotto === null ? null : arrotonda(prodotto, 1),
    risparmio: risparmio === null ? null : arrotonda(risparmio, 2),
    ceduti: delMese.some((g) => numero(g.ced) !== null)
      ? arrotonda(somma(delMese, "ced"), 1)
      : null,
    barre,
    confronto,
    carichi,
  };
  resoconto.consigli = consigliDelMese(resoconto, delMese, { fasce });
  return resoconto;
}

/* ── i consigli ──────────────────────────────────────────────────────────
 *
 * Ognuno viene dai numeri di questa casa, e si da' solo se il numero c'e' e
 * pesa: un consiglio generico («spegni le luci») lo sa gia' chiunque, e un
 * consiglio con un numero inventato fa piu' danno di nessun consiglio.
 *
 * Escono strutturati — il tipo e i numeri — e la sezione li scrive. Al piu'
 * tre, dal piu' grosso in euro (o in kWh, dove il prezzo non c'e').
 */

/* Quanta parte della rete presa nella fascia cara si puo' spostare davvero:
 * lavatrice, lavastoviglie, asciugatrice e la ricarica dell'auto, non il
 * frigorifero ne' la cena. Un terzo e' quanto una casa normale riesce a
 * spostare senza cambiare vita. */
export const QUOTA_CHE_SI_SPOSTA = 1 / 3;

/* Sotto questi numeri il consiglio non vale la pena. */
const RISPARMIO_MINIMO_EUR = 1;
const CARICO_DI_NOTTE_MINIMO_W = 120;
const CEDUTI_MINIMI_KWH = 20;
const QUOTA_DI_UN_CARICO = 0.25;

/* Le ore della notte in cui una casa dorme: quello che consuma li' resta
 * acceso sempre. */
const ORE_DELLA_NOTTE = [1, 2, 3, 4];

/** I consigli del mese: `[{tipo, ...numeri}]`. */
export function consigliDelMese(resoconto, delMese = [], { fasce = null } = {}) {
  if (!resoconto) return [];
  const consigli = [];
  const giorniDelConto = Math.max(1, resoconto.giorniConDati);
  /* Il prezzo medio della rete di questo mese, per dare un euro anche ai
   * consigli che parlano di kWh. */
  const reteDelMese = somma(delMese, "rete");
  const prezzoMedio =
    resoconto.eur !== null && reteDelMese > 0 ? resoconto.eur / reteDelMese : null;

  /* 1. Le fasce: quanta rete si e' presa in quella cara, e quanto si
   * risparmierebbe spostandone un terzo in quella che costa meno. */
  const normali = normalizzaLeFasce(
    typeof fasce === "string" ? leggi(fasce) : fasce && typeof fasce === "object" ? fasce : {},
  );
  const conPrezzi = normali.voci
    .map((voce, indice) => ({ ...voce, indice }))
    .filter((voce) => voce.prezzo !== null);
  if (conPrezzi.length >= 2) {
    const perFascia = {};
    for (const g of delMese)
      for (const [k, v] of Object.entries(g?.fasce || {}))
        perFascia[k] = (perFascia[k] || 0) + (numero(v) || 0);
    const totale = Object.values(perFascia).reduce((s, v) => s + v, 0);
    const cara = conPrezzi.reduce((a, b) => (b.prezzo > a.prezzo ? b : a));
    const economica = conPrezzi.reduce((a, b) => (b.prezzo < a.prezzo ? b : a));
    const inCara = perFascia[cara.indice] || 0;
    if (totale > 0 && cara.indice !== economica.indice) {
      const quota = inCara / totale;
      const risparmio = inCara * QUOTA_CHE_SI_SPOSTA * (cara.prezzo - economica.prezzo);
      /* Sul mese intero, anche se il mese e' a meta'. */
      const sulMese = (risparmio / giorniDelConto) * resoconto.giorni;
      if (quota >= 0.4 && sulMese >= RISPARMIO_MINIMO_EUR)
        consigli.push({
          tipo: "fascia",
          cara: nomeDellaFascia(cara.indice),
          economica: nomeDellaFascia(economica.indice),
          dalle: oraDeiMinuti(economica.dalle),
          weekend: normali.festivi === economica.indice,
          quota: arrotonda(quota, 2),
          kwh: arrotonda(inCara, 1),
          eur: arrotonda(sulMese, 2),
          peso: sulMese,
        });
    }
  }

  /* 2. Quello che resta acceso di notte: la casa fra l'una e le cinque,
   * la mediana delle notti. Sono watt che si pagano ventiquattro ore al
   * giorno. */
  const notti = delMese
    .map((g) => {
      const ore = Array.isArray(g?.c) ? g.c : null;
      if (!ore || ore.length < 24) return null;
      const valori = ORE_DELLA_NOTTE.map((h) => numero(ore[h])).filter((v) => v !== null);
      if (valori.length < ORE_DELLA_NOTTE.length) return null;
      /* Decimi di kWh in un'ora: per cento fanno watt medi. */
      return Math.min(...valori) * 100;
    })
    .filter((w) => w !== null && w > 0)
    .sort((a, b) => a - b);
  if (notti.length >= 3) {
    const watt = notti[Math.floor(notti.length / 2)];
    if (watt >= CARICO_DI_NOTTE_MINIMO_W) {
      const kwhMese = (watt * 24 * resoconto.giorni) / 1000;
      const eurMese = prezzoMedio !== null ? kwhMese * prezzoMedio : null;
      consigli.push({
        tipo: "notte",
        watt: Math.round(watt / 10) * 10,
        kwh: arrotonda(kwhMese, 0),
        eur: eurMese === null ? null : arrotonda(eurMese, 2),
        peso: eurMese ?? kwhMese * 0.25,
      });
    }
  }

  /* 3. Il sole regalato alla rete: con la lavatrice a mezzogiorno resterebbe
   * in casa. */
  if (
    resoconto.ceduti !== null &&
    resoconto.prodotto > 0 &&
    resoconto.ceduti >= CEDUTI_MINIMI_KWH &&
    resoconto.ceduti / resoconto.prodotto >= 0.25
  ) {
    const eur = prezzoMedio !== null ? resoconto.ceduti * QUOTA_CHE_SI_SPOSTA * prezzoMedio : null;
    consigli.push({
      tipo: "sole",
      kwh: arrotonda(resoconto.ceduti, 0),
      quota: arrotonda(resoconto.ceduti / resoconto.prodotto, 2),
      eur: eur === null ? null : arrotonda(eur, 2),
      peso: eur ?? resoconto.ceduti * QUOTA_CHE_SI_SPOSTA * 0.25,
    });
  }

  /* 4. Un carico che da solo fa un quarto della casa. */
  const primo = resoconto.carichi?.[0];
  if (primo && primo.quota !== null && primo.quota >= QUOTA_DI_UN_CARICO)
    consigli.push({
      tipo: "carico",
      id: primo.id,
      quota: primo.quota,
      kwh: primo.kwh,
      eur: primo.eur,
      peso: (primo.eur ?? primo.kwh * 0.25) * 0.2,
    });

  return consigli
    .sort((a, b) => b.peso - a.peso)
    .slice(0, 3)
    .map(({ peso: _peso, ...consiglio }) => consiglio);
}

function leggi(testo) {
  try {
    return JSON.parse(testo);
  } catch (_errore) {
    return {};
  }
}
