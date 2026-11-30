/* Il logo dell'accensione: SONOFF via, GdAHome al suo posto.
 *
 * «Esce ancora il logo SONOFF.» Lo disegna il bootloader, prima di Android,
 * da una BMP a 256 colori nella partizione «resource» dei Rockchip
 * (`tabellaRsce` in `installatore-pannelli.js`). Sul 120 ce ne sono quattro:
 * `logo.bmp` e `logo2.bmp` (750x1334, la seconda e' la prima capovolta) e
 * `logo1.bmp` e `logo3.bmp` (750x750, la stessa coppia).
 *
 * Qui solo conti, niente pannello: il disegno GdAHome arriva come «timbro»
 * gia' a 256 colori (`logo-gdahome.bin`, lo prepara GdAHome OS:
 * `os/make_logo.py`), e ogni BMP nuova si costruisce **sullo stampo di quella
 * originale**: stessa intestazione, stessa misura al byte, cambiano solo i
 * colori e i pixel. Cosi' al posto suo ci sta esattamente, e niente intorno
 * si sposta — nella stessa partizione c'e' l'albero dei dispositivi, senza il
 * quale il pannello non parte.
 *
 * ── Il verso ────────────────────────────────────────────────────────────
 *
 * Lo schermo del 120 e' verticale di suo (750x1334) e il pannello sta in
 * orizzontale: Android lo gira (`ro.sf.hwrotation`), il bootloader no. Il
 * disegno si prepara in orizzontale e si gira come lo gira Android: 90 vuol
 * dire un quarto in senso orario. Le gemelle capovolte dell'originale (si
 * riconoscono confrontando i disegni) si fanno capovolte anche loro. E se sul
 * pannello esce a testa in giu', `capovolto` lo gira di mezzo giro.
 */
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";

/* Dove va il centro del marchio, come nell'animazione d'avvio: a meta' della
 * larghezza e al 42% dell'altezza. Logo e animazione combaciano. */
const ALTEZZA_DEL_CENTRO = 0.42;

/** Il timbro di `logo-gdahome.bin` (gzip), o `null` se non e' un timbro. */
export function leggiIlTimbro(compresso) {
  let dati;
  try {
    dati = gunzipSync(compresso);
  } catch (_e) {
    return null;
  }
  if (dati.length < 14 + 768 || dati.toString("latin1", 0, 4) !== "GDAL") return null;
  const larga = dati.readUInt16LE(4);
  const alta = dati.readUInt16LE(6);
  const lato = dati.readUInt16LE(8);
  const cx = dati.readUInt16LE(10);
  const cy = dati.readUInt16LE(12);
  const tavolozza = dati.subarray(14, 14 + 768);
  const indici = dati.subarray(14 + 768);
  if (!larga || !alta || !lato || indici.length !== larga * alta) return null;
  return { larga, alta, lato, cx, cy, tavolozza, indici };
}

/** Il giro dello schermo da `ro.sf.hwrotation`: 0, 90, 180 o 270. */
export function giroDelloSchermo(detto) {
  const n = Number.parseInt(String(detto ?? "").trim(), 10);
  return [0, 90, 180, 270].includes(n) ? n : 0;
}

/* Le misure di una BMP a 256 colori non compressa, o il perche' no. */
function laForma(bmp) {
  if (!Buffer.isBuffer(bmp) || bmp.length < 54 || bmp.toString("latin1", 0, 2) !== "BM")
    return { perche: "non e' una BMP" };
  const dati = bmp.readUInt32LE(10);
  const testa = bmp.readUInt32LE(14);
  const larga = bmp.readInt32LE(18);
  const altaDetta = bmp.readInt32LE(22);
  const bit = bmp.readUInt16LE(28);
  const compressione = bmp.readUInt32LE(30);
  /* Quanti colori ha la sua tavolozza: 256, o meno — quelle dell'86 ne
   * hanno 239 e 210, e la BMP e' piu' corta di conseguenza. */
  const colori = (testa >= 40 ? bmp.readUInt32LE(46) : 0) || 256;
  const alta = Math.abs(altaDetta);
  if (bit !== 8 || compressione !== 0) return { perche: "non e' a 256 colori non compressa" };
  if (colori < 2 || colori > 256) return { perche: `ha ${colori} colori` };
  if (larga <= 0 || !alta) return { perche: "misure strane" };
  const tavolozza = 14 + testa;
  const passo = Math.ceil(larga / 4) * 4;
  if (tavolozza + colori * 4 > dati || dati + passo * alta > bmp.length)
    return { perche: "l'intestazione non torna con la misura" };
  return { larga, alta, dalBasso: altaDetta > 0, dati, tavolozza, passo, colori };
}

/* Il pixel (x, y) di un'immagine girata di `giro` gradi in senso orario,
 * tradotto nel punto dell'immagine diritta (larga `lw`, alta `lh`). */
function dalDiritto(x, y, giro, lw, lh) {
  if (giro === 90) return [y, lh - 1 - x];
  if (giro === 180) return [lw - 1 - x, lh - 1 - y];
  if (giro === 270) return [lw - 1 - y, x];
  return [x, y];
}

/* La tavolozza del timbro portata a `n` colori, per gli stampi che ne hanno
 * meno di 256: si tengono il fondo (indice 0) e i colori piu' usati, e gli
 * altri vanno sul piu' vicino di quelli tenuti. `mappa` porta un indice del
 * timbro a quello nuovo. Con 256 colori resta tutto com'e'. */
export function tavolozzaRidotta(timbro, n = 256) {
  if (n >= 256)
    return { colori: timbro.tavolozza, mappa: Uint8Array.from({ length: 256 }, (_, i) => i) };
  const usati = new Array(256).fill(0);
  for (const i of timbro.indici) usati[i] += 1;
  const tenuti = [
    0,
    ...[...Array(256).keys()]
      .filter((i) => i !== 0)
      .sort((a, b) => usati[b] - usati[a] || a - b)
      .slice(0, n - 1),
  ];
  const rgb = (i) => [
    timbro.tavolozza[i * 3],
    timbro.tavolozza[i * 3 + 1],
    timbro.tavolozza[i * 3 + 2],
  ];
  const mappa = new Uint8Array(256);
  const dove = new Map(tenuti.map((i, k) => [i, k]));
  for (let i = 0; i < 256; i += 1) {
    if (dove.has(i)) {
      mappa[i] = dove.get(i);
      continue;
    }
    const [r, g, b] = rgb(i);
    let meglio = 0;
    let distanza = Infinity;
    tenuti.forEach((j, k) => {
      const [r2, g2, b2] = rgb(j);
      const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
      if (d < distanza) {
        distanza = d;
        meglio = k;
      }
    });
    mappa[i] = meglio;
  }
  const colori = Buffer.alloc(n * 3);
  tenuti.forEach((i, k) => colori.set(rgb(i), k * 3));
  return { colori, mappa };
}

/**
 * La BMP GdAHome sullo stampo di `originale`: stessa lunghezza, stessa
 * intestazione, i colori e i pixel del timbro girati di `giro` gradi.
 * Lancia se lo stampo non e' una BMP che si sa riempire.
 */
export function bmpDelLogo(originale, timbro, { giro = 0 } = {}) {
  const forma = laForma(originale);
  if (forma.perche) throw new Error(`stampo non buono: ${forma.perche}`);
  if (!timbro) throw new Error("manca il disegno GdAHome");
  const { larga, alta, dalBasso, dati, tavolozza, passo, colori } = forma;
  const uscita = Buffer.from(originale);
  const { colori: suoi, mappa } = tavolozzaRidotta(timbro, colori);
  for (let i = 0; i < colori; i += 1) {
    uscita[tavolozza + i * 4] = suoi[i * 3 + 2];
    uscita[tavolozza + i * 4 + 1] = suoi[i * 3 + 1];
    uscita[tavolozza + i * 4 + 2] = suoi[i * 3];
    uscita[tavolozza + i * 4 + 3] = 0;
  }
  /* L'immagine diritta: quella del pannello in orizzontale. */
  const quarto = giro === 90 || giro === 270;
  const lw = quarto ? alta : larga;
  const lh = quarto ? larga : alta;
  const scala = Math.min(lw, lh) / timbro.lato;
  const centroX = lw / 2;
  const centroY = lh * ALTEZZA_DEL_CENTRO;
  for (let y = 0; y < alta; y += 1) {
    const fila = dati + (dalBasso ? alta - 1 - y : y) * passo;
    for (let x = 0; x < passo; x += 1) {
      if (x >= larga) {
        uscita[fila + x] = 0;
        continue;
      }
      const [dx, dy] = dalDiritto(x, y, giro, lw, lh);
      const tx = Math.floor((dx + 0.5 - centroX) / scala + timbro.cx);
      const ty = Math.floor((dy + 0.5 - centroY) / scala + timbro.cy);
      uscita[fila + x] =
        tx >= 0 && ty >= 0 && tx < timbro.larga && ty < timbro.alta
          ? mappa[timbro.indici[ty * timbro.larga + tx]]
          : 0;
    }
  }
  return uscita;
}

/* Il disegno di una BMP ridotto a una griglia di luminosita' (diritta, dall'alto). */
function griglia(bmp, lato = 24) {
  const f = laForma(bmp);
  if (f.perche) return null;
  const luce = (i) =>
    i >= f.colori
      ? 0
      : 0.114 * bmp[f.tavolozza + i * 4] +
        0.587 * bmp[f.tavolozza + i * 4 + 1] +
        0.299 * bmp[f.tavolozza + i * 4 + 2];
  const valori = [];
  for (let r = 0; r < lato; r += 1)
    for (let c = 0; c < lato; c += 1) {
      const y = Math.floor(((r + 0.5) * f.alta) / lato);
      const x = Math.floor(((c + 0.5) * f.larga) / lato);
      const fila = f.dalBasso ? f.alta - 1 - y : y;
      valori.push(luce(bmp[f.dati + fila * f.passo + x]));
    }
  return valori;
}

function somiglianza(a, b) {
  const n = a.length;
  const ma = a.reduce((s, v) => s + v, 0) / n;
  const mb = b.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i += 1) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/* Una griglia quadrata girata di `giro` gradi in senso orario. */
function girata(g, lato, giro) {
  const fuori = new Array(g.length);
  for (let r = 0; r < lato; r += 1)
    for (let c = 0; c < lato; c += 1) {
      const [sr, sc] =
        giro === 90
          ? [lato - 1 - c, r]
          : giro === 180
            ? [lato - 1 - r, lato - 1 - c]
            : giro === 270
              ? [c, lato - 1 - r]
              : [r, c];
      fuori[r * lato + c] = g[sr * lato + sc];
    }
  return fuori;
}

/**
 * Di quanto e' girato il disegno di `b` rispetto a quello di `a` (in senso
 * orario: `b` e' `a` girata di tanto), o `null` se non e' lo stesso disegno.
 * Il quarto di giro solo fra immagini quadrate: sull'86 le tre icone SONOFF
 * sono la stessa, in tre versi.
 */
export function giroRispetto(a, b) {
  const fa = laForma(a);
  const fb = laForma(b);
  if (fa.perche || fb.perche || fa.larga !== fb.larga || fa.alta !== fb.alta) return null;
  const lato = 24;
  const ga = griglia(a, lato);
  const gb = griglia(b, lato);
  const giri = fa.larga === fa.alta ? [0, 90, 180, 270] : [0, 180];
  let meglio = null;
  let quanto = 0.5;
  for (const giro of giri) {
    const s = somiglianza(girata(ga, lato, giro), gb);
    if (s > quanto) {
      quanto = s;
      meglio = giro;
    }
  }
  return meglio;
}

/** Se il disegno di `b` e' quello di `a` capovolto (mezzo giro). */
export function eCapovolta(a, b) {
  return giroRispetto(a, b) === 180;
}

/**
 * Cosa scrivere: per ogni logo della tabella che si sa riempire,
 * `{ nome, blocco, byte, dati, giro }`. `originali` sono le BMP di SONOFF
 * (nome → Buffer), dalla copia di sicurezza. `giro` e' quello dello schermo;
 * `capovolto` aggiunge mezzo giro a tutti. I loghi che non si sanno
 * riempire restano fuori, col perche' in `saltati`.
 *
 * Ogni logo si confronta con quelli gia' visti: se e' lo stesso disegno girato
 * (la gemella capovolta del 120, le tre icone dell'86), il nostro si gira allo
 * stesso modo; se no fa da riferimento lui, diritto. `logo.bmp`, quello del
 * bootloader, si guarda per primo.
 */
export function pianoDelLogo(voci, originali, timbro, { giro = 0, capovolto = false } = {}) {
  const loghi = (voci || [])
    .filter((v) => /^logo[^/]*\.bmp$/i.test(v.nome))
    .sort((a, b) => (b.nome.toLowerCase() === "logo.bmp") - (a.nome.toLowerCase() === "logo.bmp"));
  const scrivere = [];
  const saltati = [];
  const riferimenti = [];
  for (const voce of loghi) {
    const bmp = originali.get(voce.nome);
    const forma = bmp ? laForma(bmp) : { perche: "non letta" };
    if (forma.perche || bmp.length !== voce.byte) {
      saltati.push({ nome: voce.nome, perche: forma.perche || "misura diversa dalla tabella" });
      continue;
    }
    let suo = null;
    for (const rif of riferimenti) {
      suo = giroRispetto(rif, bmp);
      if (suo !== null) break;
    }
    if (suo === null) {
      suo = 0;
      riferimenti.push(bmp);
    }
    const totale = (giro + suo + (capovolto ? 180 : 0)) % 360;
    scrivere.push({
      nome: voce.nome,
      blocco: voce.blocco,
      byte: voce.byte,
      giro: totale,
      dati: bmpDelLogo(bmp, timbro, { giro: totale }),
    });
  }
  return { scrivere, saltati };
}

/**
 * Il blocco della voce nella tabella, con l'impronta del file nuovo, se la
 * voce ne porta una (`hashSize` 20: SHA-1, 32: SHA-256). `null` se la voce
 * non ha impronta e il blocco resta com'e'. Lancia per un'impronta che non si
 * sa fare: meglio non scrivere che lasciare un'impronta sbagliata.
 */
export function bloccoDellaVoce(bloccoOriginale, voce, dati) {
  const misura = voce.hashSize || 0;
  if (!misura) return null;
  const algoritmo = misura === 20 ? "sha1" : misura === 32 ? "sha256" : null;
  if (!algoritmo) throw new Error(`impronta di ${misura} byte: non so farla`);
  const blocco = Buffer.from(bloccoOriginale);
  blocco.fill(0, 224, 256);
  createHash(algoritmo).update(dati).digest().copy(blocco, 224);
  return blocco;
}

/** L'impronta MD5 di un pezzo, per confrontarla con quella del pannello. */
export function md5(dati) {
  return createHash("md5").update(dati).digest("hex");
}
