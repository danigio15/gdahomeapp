/**
 * LA RICEVUTA IN PDF.
 *
 * «Pulsante stampa e crea pdf non funziona su smartphone.» Il tasto della
 * carta chiedeva al browser di stampare, e il PDF lo faceva la finestra di
 * stampa: su un computer c'e' sempre, su un telefono dipende dal browser — e
 * dove non c'e', il tasto non fa niente.
 *
 * Qui il PDF lo fa **il quadro**, e la gestione lo scarica o lo passa a
 * un'altra app come un file qualunque. Niente librerie: un PDF di una pagina
 * di testo e' un elenco di oggetti numerati, e si scrive a mano.
 *
 * - I caratteri sono quelli che ogni lettore di PDF ha gia' (Helvetica,
 *   grassetto e corsivo): non si incorporano, e il file resta leggero.
 * - Le lettere sono quelle dell'Europa occidentale (WinAnsi): le accentate
 *   italiane, «€», «–», «’», «•» ci sono tutte. Una lettera che non c'e'
 *   perde l'accento; se nemmeno cosi' c'e', diventa «?».
 * - Il logo e' il PNG di `marchio/`, riletto e messo dentro col suo velo.
 *
 * La carta e' la stessa che si vede nella gestione, riga per riga: se cambia
 * la' (`laCarta` in `gestore/index.html`), cambia anche qui.
 */

import { deflateSync, inflateSync } from "node:zlib";

/* Quanto e' larga ogni lettera, in millesimi del corpo, dal codice 32 al 255
 * di WinAnsi. Sono le misure pubbliche dei caratteri di base dei PDF (file
 * AFM, Copyright (c) 1985, 1987, 1989, 1990, 1997 Adobe Systems Incorporated.
 * All Rights Reserved.): il corsivo e' largo come il tondo. */
const LARGHEZZE = {
  tondo: [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
    611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
    667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
    222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
    0, 556, 0, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0, 0, 222, 222,
    333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 0, 500, 667, 278, 333, 556, 556, 556, 556,
    260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278, 333,
    333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667,
    278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667,
    611, 556, 556, 556, 556, 556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556,
    556, 556, 556, 556, 556, 584, 611, 556, 556, 556, 556, 500, 556, 500,
  ],
  grassetto: [
    278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667,
    611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
    667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556,
    278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
    0, 556, 0, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000, 0, 611, 0, 0, 278, 278,
    500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 0, 500, 667, 278, 333, 556, 556, 556, 556,
    280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278, 333,
    333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667,
    278, 278, 278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667,
    611, 556, 556, 556, 556, 556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611,
    611, 611, 611, 611, 611, 584, 611, 611, 611, 611, 611, 556, 611, 556,
  ],
};

/* Le lettere di WinAnsi che non stanno dove le mette Unicode. */
const FUORI_POSTO = new Map(
  Object.entries({
    "€": 0x80,
    "‚": 0x82,
    ƒ: 0x83,
    "„": 0x84,
    "…": 0x85,
    "†": 0x86,
    "‡": 0x87,
    ˆ: 0x88,
    "‰": 0x89,
    Š: 0x8a,
    "‹": 0x8b,
    Œ: 0x8c,
    Ž: 0x8e,
    "‘": 0x91,
    "’": 0x92,
    "“": 0x93,
    "”": 0x94,
    "•": 0x95,
    "–": 0x96,
    "—": 0x97,
    "˜": 0x98,
    "™": 0x99,
    š: 0x9a,
    "›": 0x9b,
    œ: 0x9c,
    ž: 0x9e,
    Ÿ: 0x9f,
  }),
);

/** Un testo nei codici di WinAnsi, uno per lettera. */
export function iCodici(testo) {
  const fuori = [];
  for (const lettera of String(testo ?? "")) {
    const punto = lettera.codePointAt(0);
    if ((punto >= 32 && punto <= 126) || (punto >= 161 && punto <= 255)) fuori.push(punto);
    else if (FUORI_POSTO.has(lettera)) fuori.push(FUORI_POSTO.get(lettera));
    else if (punto === 9 || punto === 0xa0 || punto === 0x202f || punto === 0x2009) fuori.push(32);
    else if (punto < 32 || punto === 127) continue;
    else {
      const nuda = lettera.normalize("NFD").replace(/\p{M}/gu, "");
      if (nuda && nuda !== lettera) fuori.push(...iCodici(nuda));
      else fuori.push(63);
    }
  }
  return fuori;
}

/** Quanto e' largo un testo, in punti. */
export function quantoELargo(testo, corpo, grassetto = false) {
  const misure = grassetto ? LARGHEZZE.grassetto : LARGHEZZE.tondo;
  let somma = 0;
  for (const codice of iCodici(testo)) somma += misure[codice - 32] || 0;
  return (somma * corpo) / 1000;
}

/** Un testo spezzato in righe che stanno in `larga` punti. */
export function aCapo(testo, larga, corpo, grassetto = false) {
  const righe = [];
  for (const capoverso of String(testo ?? "").split("\n")) {
    let riga = "";
    for (let parola of capoverso.split(/\s+/).filter(Boolean)) {
      /* Una parola piu' lunga della riga si spezza dove serve. */
      while (quantoELargo(parola, corpo, grassetto) > larga) {
        /* Almeno una lettera per volta: una riga stretta quanto una lettera
         * non deve fermare tutto. */
        if (parola.length < 2) break;
        let quante = parola.length - 1;
        while (quante > 1 && quantoELargo(parola.slice(0, quante), corpo, grassetto) > larga)
          quante -= 1;
        if (riga) righe.push(riga);
        righe.push(parola.slice(0, quante));
        riga = "";
        parola = parola.slice(quante);
      }
      const provata = riga ? `${riga} ${parola}` : parola;
      if (riga && quantoELargo(provata, corpo, grassetto) > larga) {
        righe.push(riga);
        riga = parola;
      } else riga = provata;
    }
    righe.push(riga);
  }
  return righe;
}

/* Un testo come lo vuole il PDF: fra parentesi, con le sue barre. */
function traParentesi(testo) {
  let fuori = "(";
  for (const codice of iCodici(testo)) {
    if (codice === 40 || codice === 41 || codice === 92)
      fuori += `\\${String.fromCharCode(codice)}`;
    else if (codice > 126) fuori += `\\${codice.toString(8).padStart(3, "0")}`;
    else fuori += String.fromCharCode(codice);
  }
  return `${fuori})`;
}

/* Un titolo che puo' avere qualunque lettera: UTF-16, in esadecimale. */
function inSedici(testo) {
  let fuori = "FEFF";
  for (const lettera of String(testo)) {
    const punto = lettera.codePointAt(0);
    const pezzi =
      punto > 0xffff
        ? [0xd800 + ((punto - 0x10000) >> 10), 0xdc00 + ((punto - 0x10000) & 0x3ff)]
        : [punto];
    for (const pezzo of pezzi) fuori += pezzo.toString(16).toUpperCase().padStart(4, "0");
  }
  return `<${fuori}>`;
}

const n = (quanto) => String(Math.round(quanto * 100) / 100);

/* ─── Il logo ────────────────────────────────────────────────────────────── */

const FIRMA_DEL_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Un PNG a otto bit, a colori, senza intreccio — col velo o senza — riletto
 * punto per punto: i colori da una parte, la trasparenza dall'altra, come li
 * vuole un PDF. Un file fatto in un altro modo torna `null`, e la carta esce
 * senza logo invece che storta.
 */
export function ilPngPerIlPdf(byte) {
  try {
    if (!Buffer.isBuffer(byte) || !byte.subarray(0, 8).equals(FIRMA_DEL_PNG)) return null;
    let larga = 0;
    let alta = 0;
    let canali = 0;
    const pezzi = [];
    for (let dove = 8; dove + 8 <= byte.length;) {
      const lungo = byte.readUInt32BE(dove);
      const nome = byte.toString("latin1", dove + 4, dove + 8);
      const dati = byte.subarray(dove + 8, dove + 8 + lungo);
      if (nome === "IHDR") {
        larga = dati.readUInt32BE(0);
        alta = dati.readUInt32BE(4);
        const tipo = dati[9];
        if (dati[8] !== 8 || (tipo !== 2 && tipo !== 6) || dati[12] !== 0) return null;
        canali = tipo === 6 ? 4 : 3;
      } else if (nome === "IDAT") pezzi.push(dati);
      else if (nome === "IEND") break;
      dove += 12 + lungo;
    }
    if (!larga || !alta || larga > 2048 || alta > 2048 || !pezzi.length) return null;
    const grezzo = inflateSync(Buffer.concat(pezzi));
    const passo = larga * canali;
    if (grezzo.length < (passo + 1) * alta) return null;
    const punti = Buffer.alloc(passo * alta);
    for (let riga = 0; riga < alta; riga += 1) {
      const filtro = grezzo[riga * (passo + 1)];
      const da = riga * (passo + 1) + 1;
      const a = riga * passo;
      for (let i = 0; i < passo; i += 1) {
        const sinistra = i >= canali ? punti[a + i - canali] : 0;
        const sopra = riga ? punti[a - passo + i] : 0;
        const angolo = riga && i >= canali ? punti[a - passo + i - canali] : 0;
        let previsto = 0;
        if (filtro === 1) previsto = sinistra;
        else if (filtro === 2) previsto = sopra;
        else if (filtro === 3) previsto = (sinistra + sopra) >> 1;
        else if (filtro === 4) {
          const p = sinistra + sopra - angolo;
          const pa = Math.abs(p - sinistra);
          const pb = Math.abs(p - sopra);
          const pc = Math.abs(p - angolo);
          previsto = pa <= pb && pa <= pc ? sinistra : pb <= pc ? sopra : angolo;
        } else if (filtro !== 0) return null;
        punti[a + i] = (grezzo[da + i] + previsto) & 0xff;
      }
    }
    const colori = Buffer.alloc(larga * alta * 3);
    const velo = canali === 4 ? Buffer.alloc(larga * alta) : null;
    for (let i = 0; i < larga * alta; i += 1) {
      colori[i * 3] = punti[i * canali];
      colori[i * 3 + 1] = punti[i * canali + 1];
      colori[i * 3 + 2] = punti[i * canali + 2];
      if (velo) velo[i] = punti[i * canali + 3];
    }
    return {
      larga,
      alta,
      colori: deflateSync(colori),
      velo: velo && velo.some((uno) => uno !== 255) ? deflateSync(velo) : null,
    };
  } catch (_storto) {
    return null;
  }
}

/* ─── Le parole della carta ──────────────────────────────────────────────── */

/** «2026-12-30» → «30/12/2026». */
const ilGiorno = (giorno) => {
  const pezzi = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(giorno ?? ""));
  return pezzi ? `${pezzi[3]}/${pezzi[2]}/${pezzi[1]}` : String(giorno ?? "");
};

/** I centesimi come stanno sulla carta: «€ 1.234,50». */
export function gliEuro(centesimi) {
  const tutti = Math.round(Number(centesimi) || 0);
  const interi = String(Math.floor(Math.abs(tutti) / 100)).replace(/\B(?=(\d{3})+$)/g, ".");
  return `€ ${tutti < 0 ? "-" : ""}${interi},${String(Math.abs(tutti) % 100).padStart(2, "0")}`;
}

/** Il nome del file: «Ricevuta n. 3 del 30-12-2026.pdf», senza lettere strane. */
export function ilNomeDelFile(una) {
  const numero = String(una?.numero ?? "").replace(/[^0-9A-Za-z_-]+/g, "-") || "0";
  return `Ricevuta n. ${numero} del ${ilGiorno(una?.del).replace(/\//g, "-")}.pdf`;
}

/* ─── Il foglio ──────────────────────────────────────────────────────────── */

const LARGO = 595.28;
const ALTO = 841.89;
const AI_LATI = 51;
const SOPRA = 42;
const SOTTO = 44;
const UTILE = LARGO - AI_LATI * 2;

const BLU = "0.122 0.22 0.392";
const NERO = "0.106 0.106 0.106";
const GRIGIO = "0.42 0.42 0.42";
const CELESTE = "0.91 0.933 0.969";

const CARATTERI = { tondo: "F1", grassetto: "F2", corsivo: "F3" };

class Foglio {
  constructor() {
    this.pagine = [[]];
    this.giu = SOPRA;
  }

  /* Se non ci sta, si gira pagina. */
  serve(alto) {
    if (this.giu + alto <= ALTO - SOTTO) return;
    this.pagine.push([]);
    this.giu = SOPRA;
  }

  metti(riga) {
    this.pagine.at(-1).push(riga);
  }

  /* Una riga di testo, con la base a `giu` punti dal bordo alto. */
  scrivi(testo, x, giu, { corpo = 10, carattere = "tondo", colore = NERO } = {}) {
    if (!iCodici(testo).length) return;
    this.metti(
      `BT /${CARATTERI[carattere]} ${n(corpo)} Tf ${colore} rg ${n(x)} ${n(ALTO - giu)} Td ${traParentesi(testo)} Tj ET`,
    );
  }

  linea(x1, x2, giu, spesso, colore) {
    this.metti(
      `${colore} RG ${n(spesso)} w ${n(x1)} ${n(ALTO - giu)} m ${n(x2)} ${n(ALTO - giu)} l S`,
    );
  }

  /* Un capoverso: va a capo da solo, e gira pagina riga per riga. */
  capoverso(testo, { corpo = 10, carattere = "tondo", colore = NERO, rientro = 0, dopo = 3 } = {}) {
    const passo = corpo * 1.38;
    for (const riga of aCapo(testo, UTILE - rientro, corpo, carattere === "grassetto")) {
      this.serve(passo);
      this.scrivi(riga, AI_LATI + rientro, this.giu + corpo, { corpo, carattere, colore });
      this.giu += passo;
    }
    this.giu += dopo;
  }

  /* Un titolo di paragrafo: blu, col suo filo sotto. */
  titolo(testo) {
    this.serve(52);
    this.giu += 13;
    this.scrivi(testo, AI_LATI, this.giu + 10, { carattere: "grassetto", colore: BLU });
    this.giu += 14.5;
    this.linea(AI_LATI, LARGO - AI_LATI, this.giu, 0.9, BLU);
    this.giu += 7;
  }
}

/**
 * La carta di una ricevuta, in PDF.
 *
 * @param {object} una   la ricevuta come la da' `Ricevute.vestita`
 * @param {object} [con]
 * @param {Buffer|null} [con.logo]   il PNG del logo, o niente
 * @returns {Buffer}
 */
export function laCartaInPdf(una, { logo = null } = {}) {
  const mio = una?.da || {};
  const suo = una?.a || {};
  const foglio = new Foglio();
  const disegno = logo ? ilPngPerIlPdf(logo) : null;

  /* La testata: il logo, l'insegna, e il filo blu. */
  const LATO = 46;
  if (disegno) {
    /* Gli angoli tondi dell'icona: il logo si disegna dentro una sagoma. */
    const x = AI_LATI;
    const y = ALTO - SOPRA - LATO;
    const r = 7;
    const k = r * 0.5523;
    foglio.metti(
      [
        "q",
        `${n(x + r)} ${n(y)} m ${n(x + LATO - r)} ${n(y)} l`,
        `${n(x + LATO - r + k)} ${n(y)} ${n(x + LATO)} ${n(y + r - k)} ${n(x + LATO)} ${n(y + r)} c`,
        `${n(x + LATO)} ${n(y + LATO - r)} l`,
        `${n(x + LATO)} ${n(y + LATO - r + k)} ${n(x + LATO - r + k)} ${n(y + LATO)} ${n(x + LATO - r)} ${n(y + LATO)} c`,
        `${n(x + r)} ${n(y + LATO)} l`,
        `${n(x + r - k)} ${n(y + LATO)} ${n(x)} ${n(y + LATO - r + k)} ${n(x)} ${n(y + LATO - r)} c`,
        `${n(x)} ${n(y + r)} l`,
        `${n(x)} ${n(y + r - k)} ${n(x + r - k)} ${n(y)} ${n(x + r)} ${n(y)} c`,
        "W n",
        `${LATO} 0 0 ${LATO} ${n(x)} ${n(y)} cm /Logo Do`,
        "Q",
      ].join(" "),
    );
  }
  if (mio.insegna) {
    /* Un'insegna lunga si scrive piu' piccola, quanto basta per stare nel
     * foglio: non esce dal margine e non va a capo sopra il filo. */
    const daDove = AI_LATI + (disegno ? LATO + 13 : 0);
    const posto = LARGO - AI_LATI - daDove;
    const larga = quantoELargo(mio.insegna, 18.5, true);
    foglio.scrivi(mio.insegna, daDove, SOPRA + LATO / 2 + 6.5, {
      corpo: larga > posto ? Math.floor(((18.5 * posto) / larga) * 10) / 10 : 18.5,
      carattere: "grassetto",
      colore: BLU,
    });
  }
  foglio.giu = SOPRA + (disegno || mio.insegna ? LATO + 12 : 0);
  foglio.linea(AI_LATI, LARGO - AI_LATI, foglio.giu, 1.7, BLU);

  /* Il titolo e il numero, al centro. */
  const alCentro = (testo, giu, come) => {
    for (const riga of aCapo(testo, UTILE, come.corpo, come.carattere === "grassetto")) {
      const larga = quantoELargo(riga, come.corpo, come.carattere === "grassetto");
      foglio.scrivi(riga, (LARGO - larga) / 2, giu, come);
      giu += come.corpo * 1.3;
    }
    return giu;
  };
  foglio.giu = alCentro(mio.titolo || "RICEVUTA", foglio.giu + 28, {
    corpo: 13.2,
    carattere: "grassetto",
    colore: BLU,
  });
  foglio.giu = alCentro(`N. ${una?.numero ?? ""} del ${ilGiorno(una?.del)}`, foglio.giu - 1, {
    corpo: 10,
  });
  foglio.giu -= 8;

  const riga = (nome, valore) => {
    if (valore) foglio.capoverso(`${nome}: ${valore}`);
  };

  foglio.titolo("PRESTATORE");
  riga("Nome e cognome", mio.nome);
  if (mio.natoA || mio.natoIl)
    foglio.capoverso(
      `Nato a ${mio.natoA || "…"}${mio.natoIl ? ` il ${ilGiorno(mio.natoIl)}` : ""}`,
    );
  if (mio.residenza) foglio.capoverso(`Residente in ${mio.residenza}`);
  riga("Codice fiscale", mio.codiceFiscale);
  riga("P. IVA", mio.partitaIva);

  foglio.titolo("COMMITTENTE");
  riga("Ragione Sociale", suo.nome);
  riga("Indirizzo", suo.indirizzo);
  if (suo.codiceFiscale && suo.partitaIva && suo.codiceFiscale !== suo.partitaIva) {
    riga("Codice fiscale", suo.codiceFiscale);
    riga("P. IVA", suo.partitaIva);
  } else if (suo.partitaIva) riga("Codice fiscale e P. IVA", suo.partitaIva);
  else riga("Codice fiscale", suo.codiceFiscale);

  foglio.titolo("DESCRIZIONE DELLA PRESTAZIONE");
  foglio.capoverso(una?.descrizione || "");

  /* Gli importi: una tabella di due colonne, e il netto in evidenza. */
  foglio.titolo("IMPORTI");
  const percento = String(Number(una?.ritenuta) || 0).replace(".", ",");
  const conti = [
    ["Compenso lordo", gliEuro(una?.lordo), false],
    ...(Number(una?.ritenuta)
      ? [[`Ritenuta d'acconto ${percento}%`, gliEuro(una?.trattenuta), false]]
      : []),
    ["NETTO A PAGARE", gliEuro(una?.netto), true],
  ];
  const ALTA = 21;
  const seconda = AI_LATI + UTILE * 0.69;
  foglio.serve(ALTA * conti.length + 4);
  foglio.giu += 1;
  for (const [nome, quanto, forte] of conti) {
    const y = ALTO - foglio.giu - ALTA;
    if (forte) foglio.metti(`${CELESTE} rg ${n(AI_LATI)} ${n(y)} ${n(UTILE)} ${ALTA} re f`);
    foglio.metti(
      `${NERO} RG 0.7 w ${n(AI_LATI)} ${n(y)} ${n(UTILE)} ${ALTA} re S ${n(seconda)} ${n(y)} m ${n(seconda)} ${n(y + ALTA)} l S`,
    );
    const come = { carattere: forte ? "grassetto" : "tondo" };
    foglio.scrivi(nome, AI_LATI + 8.5, foglio.giu + 14.3, come);
    foglio.scrivi(
      quanto,
      LARGO - AI_LATI - 8.5 - quantoELargo(quanto, 10, forte),
      foglio.giu + 14.3,
      come,
    );
    foglio.giu += ALTA;
  }
  foglio.giu += 4;

  const dichiarazioni = String(mio.dichiarazioni || "")
    .split("\n")
    .map((detta) => detta.replace(/^[•\-–]\s*/, "").trim())
    .filter(Boolean);
  if (dichiarazioni.length) {
    foglio.titolo("DICHIARAZIONI DEL PRESTATORE");
    foglio.capoverso("Il/La sottoscritto/a dichiara che:");
    for (const detta of dichiarazioni) foglio.capoverso(`• ${detta}`, { rientro: 16 });
  }
  if (una?.bollo && mio.bollo)
    foglio.capoverso(mio.bollo, { corpo: 8.6, carattere: "corsivo", colore: GRIGIO });

  const pagamento = String(mio.pagamento || "")
    .split("\n")
    .filter(Boolean);
  if (pagamento.length) {
    foglio.titolo("MODALITÀ DI PAGAMENTO");
    for (const detta of pagamento) foglio.capoverso(detta);
  }

  foglio.giu += 26;
  foglio.capoverso([mio.luogo, ilGiorno(una?.del)].filter(Boolean).join(", "));

  /* ── Gli oggetti del PDF, uno dopo l'altro, e l'indice in fondo ── */
  const oggetti = [];
  const nuovo = (corpo) => oggetti.push(corpo);
  const unFlusso = (testa, byte) =>
    Buffer.concat([
      Buffer.from(`<< ${testa} /Length ${byte.length} >>\nstream\n`, "latin1"),
      byte,
      Buffer.from("\nendstream", "latin1"),
    ]);
  nuovo("<< /Type /Catalog /Pages 2 0 R >>");
  nuovo(null); /* l'elenco delle pagine: si scrive quando si sa quante sono */
  for (const nome of ["Helvetica", "Helvetica-Bold", "Helvetica-Oblique"])
    nuovo(`<< /Type /Font /Subtype /Type1 /BaseFont /${nome} /Encoding /WinAnsiEncoding >>`);
  let ilLogo = "";
  if (disegno) {
    const immagine = `/Type /XObject /Subtype /Image /Width ${disegno.larga} /Height ${disegno.alta} /BitsPerComponent 8 /Filter /FlateDecode`;
    if (disegno.velo) {
      nuovo(unFlusso(`${immagine} /ColorSpace /DeviceGray`, disegno.velo));
      nuovo(
        unFlusso(`${immagine} /ColorSpace /DeviceRGB /SMask ${oggetti.length} 0 R`, disegno.colori),
      );
    } else nuovo(unFlusso(`${immagine} /ColorSpace /DeviceRGB`, disegno.colori));
    ilLogo = ` /XObject << /Logo ${oggetti.length} 0 R >>`;
  }
  const risorse = `<< /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >>${ilLogo} >>`;
  const pagine = [];
  for (const righe of foglio.pagine) {
    nuovo(unFlusso("", Buffer.from(righe.join("\n"), "latin1")));
    nuovo(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${LARGO} ${ALTO}] /Resources ${risorse} /Contents ${oggetti.length} 0 R >>`,
    );
    pagine.push(`${oggetti.length} 0 R`);
  }
  oggetti[1] = `<< /Type /Pages /Kids [${pagine.join(" ")}] /Count ${pagine.length} >>`;
  nuovo(
    `<< /Title ${inSedici(`Ricevuta n. ${una?.numero ?? ""} del ${ilGiorno(una?.del)}`)} /Producer (GdAHome) >>`,
  );

  const pezzi = [Buffer.from("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n", "latin1")];
  const dove = [];
  let lungo = pezzi[0].length;
  oggetti.forEach((corpo, i) => {
    dove.push(lungo);
    const dentro = Buffer.isBuffer(corpo) ? corpo : Buffer.from(corpo, "latin1");
    const pezzo = Buffer.concat([
      Buffer.from(`${i + 1} 0 obj\n`, "latin1"),
      dentro,
      Buffer.from("\nendobj\n", "latin1"),
    ]);
    pezzi.push(pezzo);
    lungo += pezzo.length;
  });
  pezzi.push(
    Buffer.from(
      `xref\n0 ${oggetti.length + 1}\n0000000000 65535 f \n${dove
        .map((uno) => `${String(uno).padStart(10, "0")} 00000 n \n`)
        .join(
          "",
        )}trailer\n<< /Size ${oggetti.length + 1} /Root 1 0 R /Info ${oggetti.length} 0 R >>\nstartxref\n${lungo}\n%%EOF\n`,
      "latin1",
    ),
  );
  return Buffer.concat(pezzi);
}
