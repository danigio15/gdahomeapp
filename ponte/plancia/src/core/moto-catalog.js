/* Le moto e gli scooter, marca per marca.
 *
 * «Nella gestione auto prevedi di gestire anche le moto, con i modelli moto.»
 * Il mezzo si sceglieva gia' — Auto o Moto — ma scelta «Moto» le due tendine
 * restavano quelle delle automobili: chi ha uno scooter doveva scrivere la
 * marca a mano, o lasciarla vuota. Qui c'e' l'elenco che quelle tendine
 * mostrano quando il veicolo e' una moto.
 *
 * E' un elenco di comodo, non un listino: i modelli che si incontrano di piu'
 * sulle strade d'Europa, senza cilindrate ripetute e senza allestimenti. Un
 * modello gia' salvato che qui non c'e' resta scelto — lo garantisce chi
 * disegna la tendina — cosi' un elenco che cambia non rende immodificabile
 * una scheda.
 *
 * Solo dati e funzioni pure: si prova senza pagina.
 */

const pulito = (valore) => String(valore ?? "").trim();
const piatto = (valore) =>
  pulito(valore)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export const MOTO_MODELS = Object.freeze({
  Aprilia: [
    "RS 125",
    "RS 457",
    "RS 660",
    "RSV4",
    "Tuono 457",
    "Tuono 660",
    "Tuono V4",
    "Tuareg 660",
    "SR GT 125",
    "SR GT 200",
    "SX 125",
    "RX 125",
  ],
  Askoll: ["eS2", "eS3", "NGS2", "NGS3"],
  Benelli: [
    "BN 125",
    "Leoncino 125",
    "Leoncino 500",
    "Leoncino 800",
    "TRK 502",
    "TRK 502 X",
    "TRK 702",
    "TRK 702 X",
    "752 S",
    "Imperiale 400",
  ],
  Beta: ["RR 125", "RR 300", "RR 350", "RR 390", "Alp 4.0", "Alp X", "Evo 300"],
  BMW: [
    "G 310 R",
    "G 310 GS",
    "F 800 GS",
    "F 900 GS",
    "F 900 R",
    "F 900 XR",
    "R 1250 GS",
    "R 1300 GS",
    "R 1250 RT",
    "R 1300 RT",
    "R 12",
    "R nineT",
    "R 18",
    "S 1000 R",
    "S 1000 RR",
    "S 1000 XR",
    "K 1600 GT",
    "C 400 X",
    "C 400 GT",
    "CE 02",
    "CE 04",
  ],
  CFMoto: [
    "125 NK",
    "300 CL-X",
    "450 NK",
    "450 SR",
    "450 MT",
    "700 CL-X",
    "700 MT",
    "800 NK",
    "800 MT",
  ],
  Ducati: [
    "Monster",
    "Scrambler",
    "Hypermotard 698 Mono",
    "Hypermotard 950",
    "SuperSport 950",
    "DesertX",
    "Multistrada V2",
    "Multistrada V4",
    "Streetfighter V2",
    "Streetfighter V4",
    "Panigale V2",
    "Panigale V4",
    "Diavel V4",
    "XDiavel",
  ],
  Fantic: ["Caballero 125", "Caballero 500", "Caballero 700", "XMF 125", "XEF 125"],
  "Harley-Davidson": [
    "Nightster",
    "Sportster S",
    "Street Bob",
    "Low Rider S",
    "Fat Bob",
    "Fat Boy",
    "Breakout",
    "Heritage Classic",
    "Road King",
    "Street Glide",
    "Road Glide",
    "Pan America 1250",
  ],
  Honda: [
    "Vision 110",
    "SH 125i",
    "SH 150i",
    "SH 350i",
    "SH Mode 125",
    "PCX 125",
    "Forza 125",
    "Forza 350",
    "Forza 750",
    "ADV 350",
    "X-ADV 750",
    "Monkey 125",
    "Super Cub C125",
    "CB 125 R",
    "CB 500 Hornet",
    "CB 750 Hornet",
    "CB 1000 Hornet",
    "CB 650 R",
    "CBR 500 R",
    "CBR 650 R",
    "CBR 1000 RR-R Fireblade",
    "CL 500",
    "CMX 500 Rebel",
    "CMX 1100 Rebel",
    "NX 500",
    "NC 750 X",
    "NT 1100",
    "XL 750 Transalp",
    "CRF 1100 L Africa Twin",
    "GL 1800 Gold Wing",
  ],
  Husqvarna: [
    "Svartpilen 125",
    "Svartpilen 401",
    "Svartpilen 801",
    "Vitpilen 401",
    "Vitpilen 801",
    "Norden 901",
    "701 Enduro",
    "701 Supermoto",
  ],
  Kawasaki: [
    "Z 125",
    "Z 500",
    "Z 650",
    "Z 650 RS",
    "Z 900",
    "Z 900 RS",
    "Z H2",
    "Ninja 125",
    "Ninja 500",
    "Ninja 650",
    "Ninja ZX-6R",
    "Ninja ZX-10R",
    "Ninja 1100 SX",
    "Versys 650",
    "Versys 1100",
    "Vulcan S",
    "Eliminator 500",
  ],
  KTM: [
    "125 Duke",
    "390 Duke",
    "790 Duke",
    "990 Duke",
    "1390 Super Duke R",
    "RC 125",
    "RC 390",
    "390 Adventure",
    "790 Adventure",
    "890 Adventure",
    "1290 Super Adventure S",
    "1390 Super Adventure S",
    "690 SMC R",
    "690 Enduro R",
  ],
  Kymco: [
    "Agility 125",
    "Like 125",
    "People S 125",
    "Downtown 350",
    "DT X360",
    "Xciting S 400",
    "AK 550",
    "CV3",
  ],
  Lambretta: ["V125", "V200", "G350", "X300"],
  "Moto Guzzi": ["V7", "V85 TT", "V100 Mandello", "Stelvio"],
  "Moto Morini": ["Seiemmezzo", "Calibro 700", "X-Cape 650", "X-Cape 1200"],
  "MV Agusta": ["Brutale", "Dragster", "F3", "Superveloce", "Turismo Veloce", "Enduro Veloce"],
  NIU: ["MQi GT", "NQi GTS", "RQi"],
  Peugeot: ["Kisbee 50", "Tweet 125", "Django 125", "Pulsion 125", "XP400", "Metropolis 400"],
  Piaggio: [
    "Piaggio 1",
    "Liberty 125",
    "Medley 125",
    "Medley 150",
    "Beverly 300",
    "Beverly 400",
    "MP3 300",
    "MP3 400",
    "MP3 530",
  ],
  "QJ Motor": ["SRK 400", "SRT 550", "SRT 800"],
  "Royal Enfield": [
    "Hunter 350",
    "Classic 350",
    "Meteor 350",
    "Himalayan 450",
    "Guerrilla 450",
    "Interceptor 650",
    "Continental GT 650",
    "Super Meteor 650",
    "Shotgun 650",
    "Bear 650",
  ],
  Silence: ["S01", "S02"],
  Suzuki: [
    "Address 125",
    "Avenis 125",
    "Burgman 400",
    "SV 650",
    "GSX-8S",
    "GSX-8R",
    "GSX-S1000",
    "GSX-S1000GT",
    "Hayabusa",
    "V-Strom 650",
    "V-Strom 800",
    "V-Strom 1050",
    "DR-Z4S",
  ],
  SYM: ["Fiddle 125", "Symphony 125", "Jet 14", "ADX 125", "HD 300", "Joymax Z+", "Maxsym TL 508"],
  Triumph: [
    "Speed 400",
    "Scrambler 400 X",
    "Trident 660",
    "Tiger Sport 660",
    "Daytona 660",
    "Street Triple 765",
    "Speed Triple 1200",
    "Tiger 900",
    "Tiger 1200",
    "Bonneville T100",
    "Bonneville T120",
    "Speed Twin 900",
    "Speed Twin 1200",
    "Scrambler 900",
    "Scrambler 1200",
    "Rocket 3",
  ],
  Vespa: [
    "Primavera 50",
    "Primavera 125",
    "Primavera 150",
    "Sprint 125",
    "Sprint 150",
    "GTS 125",
    "GTS 300",
    "GTV 300",
    "Elettrica",
  ],
  Voge: ["SR4 Max", "Valico 525 DSX", "Valico 900 DSX"],
  Yamaha: [
    "D'elight 125",
    "RayZR",
    "NMAX 125",
    "NMAX 155",
    "XMAX 125",
    "XMAX 300",
    "TMAX",
    "Tricity 125",
    "Tricity 300",
    "MT-125",
    "MT-03",
    "MT-07",
    "MT-09",
    "MT-10",
    "R125",
    "R3",
    "R7",
    "R9",
    "R1",
    "XSR 125",
    "XSR 700",
    "XSR 900",
    "Tracer 7",
    "Tracer 9",
    "Ténéré 700",
    "Niken GT",
  ],
  Zero: ["S", "SR", "SR/F", "SR/S", "DSR/X", "FX", "FXE"],
  Zontes: [
    "125M",
    "310M",
    "350D",
    "350E",
    "350T",
    "350X",
    "350R",
    "350GK",
    "368D",
    "368E",
    "368G",
    "703F",
    "703RR",
  ],
});

/** Le marche, in ordine d'alfabeto. */
export const MOTO_BRANDS = Object.freeze(
  Object.keys(MOTO_MODELS).sort((a, b) => a.localeCompare(b, "it", { sensitivity: "base" })),
);

/** I modelli di una marca; una marca che non c'e' non ne ha. */
export function modelliDellaMoto(marca) {
  const cercata = piatto(marca);
  if (!cercata) return [];
  const nome = MOTO_BRANDS.find((una) => piatto(una) === cercata);
  return nome ? MOTO_MODELS[nome] : [];
}

/** La marca scritta com'e' in elenco, o vuoto se non c'e'. */
export function marcaDiMoto(marca) {
  const cercata = piatto(marca);
  return (cercata && MOTO_BRANDS.find((una) => piatto(una) === cercata)) || "";
}

/** Il modello appartiene a quella marca? Per intero, non per pezzi. */
export function eUnModelloDellaMarca(marca, modello) {
  const cercato = piatto(modello);
  return Boolean(cercato) && modelliDellaMoto(marca).some((uno) => piatto(uno) === cercato);
}

/* Quelle che vanno a corrente.
 *
 * «Se la moto non e' elettrica non deve prendere i dati di evcc.» Una moto di
 * cui nessuno ha detto il motore la pagina la trattava da elettrica, come
 * un'auto: ma le auto in garage oggi sono quasi tutte a batteria, le moto
 * quasi tutte a benzina. Chi ha scelto marca e modello l'ha gia' detto senza
 * saperlo, e qui sta scritto quali vogliono dire «elettrica»: le marche che
 * fanno solo quello, e i pochi modelli a batteria delle altre. */
const MARCHE_ELETTRICHE = Object.freeze(["Askoll", "NIU", "Silence", "Zero"]);
const MODELLI_ELETTRICI = Object.freeze({
  BMW: ["CE 02", "CE 04"],
  Piaggio: ["Piaggio 1"],
  Vespa: ["Elettrica"],
});

/** Questa moto va a corrente? Lo dicono la marca, o la marca col modello. */
export function eUnaMotoElettrica(marca, modello) {
  const laMarca = piatto(marca);
  if (!laMarca) return false;
  if (MARCHE_ELETTRICHE.some((una) => piatto(una) === laMarca)) return true;
  const ilModello = piatto(modello);
  if (!ilModello) return false;
  const voce = Object.entries(MODELLI_ELETTRICI).find(([una]) => piatto(una) === laMarca);
  return Boolean(voce) && voce[1].some((uno) => piatto(uno) === ilModello);
}
