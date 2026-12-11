/* Il server Proxmox, per intero.
 *
 * Dal campo: «proxmox non lo aggiunge correttamente: o lo aggiungi come
 * macchina e mi fai vedere tutti i dati, o lo aggiungi come nodi e mi fai
 * vedere tutti i dati», e poi «mi devi far vedere più cose per il nodo
 * principale, anche aggiornamenti da fare».
 *
 * Le fasce delle macchine guardano un sensore per riga: acceso o spento. Per
 * Proxmox e' poco, e anche sbagliato: il nodo — la macchina vera — non
 * compariva, i container si, e accanto restavano le righe morte di
 * un'integrazione di prima («pve_cloudflared · non risponde»).
 *
 * Qui si legge il server come lo racconta l'integrazione Proxmox VE
 * (`proxmoxve`, anche quella di HACS che sostituisce quella di Home
 * Assistant): un DISPOSITIVO per nodo, uno per ogni VM e container, uno per
 * disco e per storage. Chi e' chi lo dice il nome che l'integrazione gli da'
 * — «Node pve», «QEMU homeassistant (100)», «LXC cloudflared (101)», «Disk
 * pve: …» — e il modello. Cosa dice ogni entita' lo dice la sua chiave di
 * traduzione (`cpu_used`, `memory_used_perc`, `updates_total`…), che non
 * cambia con la lingua e nemmeno se uno rinomina l'entita'.
 *
 * Nel 2026 Home Assistant ha riscritto la sua integrazione: i dispositivi si
 * chiamano col solo nome («pve», «homeassistant», «Storage (local-lvm)») e
 * il modello dice cosa sono («Node», «VM», «Container», «Storage»); le
 * chiavi sono nuove (`node_cpu`, `vm_memory_percentage`,
 * `storage_used_percentage`…) e chi sta su quale nodo lo dice il dispositivo
 * padre (`via_device`), non un sensore. Si leggono tutte e due: chi non ha
 * ancora aggiornato non deve perdere niente.
 *
 * Il modello non chiede niente: riceve i dispositivi, le loro entita' e gli
 * stati, e restituisce i nodi con dentro tutto. Si prova a tavolino.
 */

export const DOMINIO_PROXMOX = "proxmoxve";

const clean = (valore) => String(valore ?? "").trim();
const MUTI = new Set(["unavailable", "unknown", "none", ""]);

const numero = (stato) => {
  const s = clean(stato?.state);
  if (MUTI.has(s.toLowerCase())) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/** Se il dispositivo e' di Proxmox. */
export function eProxmox(dispositivo) {
  const domini = Array.isArray(dispositivo?.integrations)
    ? dispositivo.integrations.map(clean)
    : [clean(dispositivo?.integration)];
  return domini.includes(DOMINIO_PROXMOX);
}

/* Le chiavi che l'integrazione da' alle entita' di un nodo: se ce n'e' una,
 * e' un nodo anche se qualcuno l'ha rinominato. */
const CHIAVI_DEL_NODO = new Set([
  "qemu_on",
  "lxc_on",
  "updates_total",
  "update_avail",
  "start_all",
  "node_update",
]);

/**
 * Che cos'e' un dispositivo di Proxmox: `"nodo"`, `"qemu"`, `"lxc"`,
 * `"disco"`, `"storage"` o `""`.
 */
export function tipoDelDispositivo(dispositivo, entita = []) {
  const nome = clean(dispositivo?.name);
  const modello = clean(dispositivo?.model).toUpperCase();
  if (/^QEMU\s/i.test(nome) || modello === "QEMU" || modello === "VM") return "qemu";
  if (/^LXC\s/i.test(nome) || modello === "LXC" || modello === "CONTAINER") return "lxc";
  if (/^Disk\s/i.test(nome)) return "disco";
  if (modello === "STORAGE" || /^Storage\s/i.test(nome)) return "storage";
  if (/^ZFS\s/i.test(nome)) return "storage";
  if (/^Node\s/i.test(nome) || modello === "NODE") return "nodo";
  if ((entita || []).some((e) => CHIAVI_DEL_NODO.has(clean(e?.translation_key)))) return "nodo";
  return "";
}

/* Le entita' di un dispositivo per chiave di traduzione. Quando la chiave
 * manca (il sensore «Node» dei container non ce l'ha) si guarda come finisce
 * il suo nome d'oggetto. */
function perChiave(entita = []) {
  const mappa = new Map();
  for (const e of entita || []) {
    if (!e || e.disabled) continue;
    const id = clean(e.entity_id);
    if (!id.includes(".")) continue;
    const dominio = id.split(".")[0];
    let chiave = clean(e.translation_key);
    if (!chiave && /_node$/.test(id)) chiave = "node";
    /* L'integrazione nuova non da' una chiave a quello che dice gia' la sua
     * classe: l'ora dell'avvio e il tasto per riavviare. */
    if (!chiave && dominio === "sensor" && /_uptime$/.test(id)) chiave = "uptime";
    if (!chiave && dominio === "button" && /_(restart|reboot)$/.test(id)) chiave = "reboot";
    if (!chiave) continue;
    /* La stessa chiave vale per un sensore e un pulsante («reboot»,
     * «shutdown»): si tiene distinta per dominio. */
    const k = dominio === "button" ? `tasto:${chiave}` : chiave;
    if (!mappa.has(k)) mappa.set(k, id);
  }
  return mappa;
}

/* Un valore letto, con la sua unita' come la dice Home Assistant. */
function lettura(mappa, chiave, states) {
  const id = mappa.get(chiave);
  if (!id) return null;
  const stato = states?.[id];
  if (!stato) return null;
  return {
    entity: id,
    valore: numero(stato),
    testo: clean(stato.state),
    unita: clean(stato.attributes?.unit_of_measurement),
    attributi: stato.attributes || {},
    muto: MUTI.has(clean(stato.state).toLowerCase()),
  };
}

const percento = (l) => (l && l.valore != null ? Math.max(0, Math.min(100, l.valore)) : null);

/* La percentuale quando l'integrazione da' solo l'usato e il totale. */
const quota = (usato, totale) =>
  usato?.valore != null && totale?.valore > 0
    ? Math.max(0, Math.min(100, (usato.valore / totale.valore) * 100))
    : null;

/* Acceso, spento o non risponde, da un `binary_sensor` di stato. */
function statoDi(l) {
  if (!l || l.muto) return "";
  return l.testo === "on" ? "su" : "giu";
}

/* Da quando e' acceso: l'integrazione da' l'ora dell'ultimo avvio. */
function avvioDi(l) {
  if (!l || l.muto) return "";
  const quando = Date.parse(l.testo);
  return Number.isFinite(quando) ? new Date(quando).toISOString() : "";
}

/* I tasti che ci sono davvero, e basta. */
function tasti(mappa, chiavi) {
  const fuori = {};
  for (const chiave of chiavi) {
    const id = mappa.get(`tasto:${chiave}`);
    if (id) fuori[chiave] = id;
  }
  return fuori;
}

/* L'elenco dei pacchetti da aggiornare: l'integrazione lo mette in un
 * attributo del conto, come testo o come elenco. */
function pacchettiDa(l) {
  const grezzo = l?.attributi?.updates_list;
  const elenco = Array.isArray(grezzo)
    ? grezzo
    : typeof grezzo === "string"
      ? grezzo.split(/[\n,]+/)
      : [];
  return elenco.map(clean).filter(Boolean).slice(0, 200);
}

/* Gli aggiornamenti del nodo come li da' l'integrazione nuova di Home
 * Assistant: un'entita' `update` («node_update»), accesa se ce ne sono, e il
 * conto solo dentro il riassunto — «A total of 118 package update(s) are
 * pending installation: …». Il riassunto e' in inglese e non cambia con la
 * lingua; se un giorno cambia forma, resta il «ci sono» dall'acceso. */
function aggiornamentiDelNodoNuovo(l) {
  if (!l || l.muto) return { quanti: null, ci: null };
  const riassunto = clean(l.attributi?.release_summary);
  const conto = riassunto.match(/\btotal of\s+(\d+)\s+package/i);
  const quanti = conto ? Number(conto[1]) : null;
  const ci = l.testo === "on" ? true : l.testo === "off" ? false : null;
  return { quanti: ci === false ? 0 : quanti, ci };
}

/* La prima lettura che c'e', fra la chiave di prima e quella nuova. */
function laPrima(l, ...chiavi) {
  for (const chiave of chiavi) {
    const una = l(chiave);
    if (una) return una;
  }
  return null;
}

function nomeDelNodo(dispositivo) {
  return clean(dispositivo?.name).replace(/^Node\s+/i, "") || clean(dispositivo?.name);
}

/* «QEMU homeassistant (100)» → {nome: "homeassistant", vmid: "100"}. */
function nomeDelGuest(dispositivo) {
  const nome = clean(dispositivo?.name);
  const m = /^(?:QEMU|LXC)\s+(.*?)\s*\((\d+)\)\s*$/i.exec(nome);
  if (m) return { nome: m[1], vmid: m[2] };
  return { nome: nome.replace(/^(?:QEMU|LXC)\s+/i, ""), vmid: "" };
}

/* «Disk pve: CT1000P3PSSD8» → nodo «pve», nome «CT1000P3PSSD8». */
function nomeDelDisco(dispositivo) {
  const nome = clean(dispositivo?.name);
  const m = /^Disk\s+([^:]+):\s*(.*)$/i.exec(nome);
  return m ? { nodo: m[1].trim(), nome: m[2].trim() } : { nodo: "", nome };
}

/**
 * Il server Proxmox: i nodi, ognuno con le sue VM, i suoi container, i suoi
 * dischi e i suoi storage.
 *
 * `dispositivi` sono quelli del catalogo; `entita` per ogni dispositivo le sue
 * righe (`entity_id`, `translation_key`); `states` gli stati di adesso. Un
 * dispositivo di cui non si sanno ancora le entita' entra lo stesso col nome,
 * e i numeri arrivano quando arrivano.
 */
export function serverProxmox({ dispositivi = [], entita = {}, states = {} } = {}) {
  const nodi = [];
  const guest = [];
  const dischi = [];
  const storage = [];
  for (const dispositivo of dispositivi || []) {
    if (!eProxmox(dispositivo) || dispositivo.disabled) continue;
    const sue = entita?.[clean(dispositivo.id)] || [];
    const tipo = tipoDelDispositivo(dispositivo, sue);
    const m = perChiave(sue);
    const l = (chiave) => lettura(m, chiave, states);
    const ids = sue.map((e) => clean(e?.entity_id)).filter(Boolean);
    if (tipo === "nodo") {
      const conto = l("updates_total");
      const nuovo = aggiornamentiDelNodoNuovo(l("node_update"));
      const ci =
        l("update_avail") || (nuovo.ci == null ? null : { testo: nuovo.ci ? "on" : "off" });
      const quanti = conto?.valore ?? nuovo.quanti;
      nodi.push({
        id: clean(dispositivo.id),
        nome: nomeDelNodo(dispositivo),
        /* Il modello del processore; «Node» e' solo cosa e', non lo si scrive. */
        processore: /^node$/i.test(clean(dispositivo.model)) ? "" : clean(dispositivo.model),
        stato: statoDi(l("status")),
        cpu: percento(laPrima(l, "cpu_used", "node_cpu")),
        memoria: {
          perc:
            percento(laPrima(l, "memory_used_perc", "node_memory_percentage")) ??
            quota(l("node_memory"), l("node_max_memory")),
          usata: laPrima(l, "memory_used", "node_memory"),
          libera: l("memory_free"),
          totale: laPrima(l, "memory_total", "node_max_memory"),
        },
        disco: {
          perc: percento(l("disk_used_perc")) ?? quota(l("node_disk"), l("node_max_disk")),
          usato: laPrima(l, "disk_used", "node_disk"),
          totale: laPrima(l, "disk_total", "node_max_disk"),
        },
        swap: percento(l("swap_used_perc")),
        /* La temperatura del nodo, se l'integrazione la da' (non tutte):
         * altrimenti la plancia ci mette quella del mini PC. */
        temperatura: l("cpu_temperature")?.valore ?? l("temperature")?.valore ?? null,
        temperaturaEntita: clean((l("cpu_temperature") || l("temperature"))?.entity),
        avvio: avvioDi(l("uptime")),
        vmAccese: l("qemu_on")?.valore ?? null,
        ctAccesi: l("lxc_on")?.valore ?? null,
        aggiornamenti: {
          quanti,
          ci: quanti != null ? quanti > 0 : ci ? ci.testo === "on" : null,
          pacchetti: pacchettiDa(conto),
        },
        tasti: tasti(m, ["start_all", "stop_all", "reboot", "shutdown"]),
        entita: ids,
        guest: [],
        dischi: [],
        storage: [],
      });
    } else if (tipo === "qemu" || tipo === "lxc") {
      const { nome, vmid } = nomeDelGuest(dispositivo);
      const salute = l("health");
      const p = tipo === "qemu" ? "vm" : "container";
      guest.push({
        id: clean(dispositivo.id),
        tipo,
        nome,
        vmid,
        nodo: clean(l("node")?.testo),
        nodoId: clean(dispositivo.via_device),
        stato: statoDi(l("status")),
        dettaglio: clean(laPrima(l, "status_raw", `${p}_status`)?.testo),
        problema: salute && !salute.muto ? salute.testo === "on" : false,
        cpu: percento(laPrima(l, "cpu_used", `${p}_cpu`)),
        memoria: {
          perc:
            percento(laPrima(l, "memory_used_perc", `${p}_memory_percentage`)) ??
            quota(l(`${p}_memory`), l(`${p}_max_memory`)),
          usata: laPrima(l, "memory_used", `${p}_memory`),
        },
        disco: {
          perc: percento(l("disk_used_perc")) ?? quota(l(`${p}_disk`), l(`${p}_max_disk`)),
          usato: laPrima(l, "disk_used", `${p}_disk`),
        },
        reteIn: laPrima(l, "network_in", `${p}_netin`),
        reteOut: laPrima(l, "network_out", `${p}_netout`),
        avvio: avvioDi(l("uptime")),
        tasti: tasti(m, ["start", "shutdown", "stop", "reboot"]),
        entita: ids,
      });
    } else if (tipo === "disco") {
      const { nodo, nome } = nomeDelDisco(dispositivo);
      const salute = l("health");
      dischi.push({
        id: clean(dispositivo.id),
        nodo,
        nome,
        modello: clean(dispositivo.model),
        /* «health» e' un sensore di problema: acceso vuol dire guasto. */
        sano: salute && !salute.muto ? salute.testo !== "on" : null,
        temperatura: l("temperature")?.valore ?? l("temperature_air")?.valore ?? null,
        temperaturaEntita: clean((l("temperature") || l("temperature_air"))?.entity),
        vita:
          l("life_left")?.valore ??
          (l("disk_wearout")?.valore != null ? 100 - l("disk_wearout").valore : null),
        ore: l("power_hours")?.valore ?? null,
        entita: ids,
      });
    } else if (tipo === "storage") {
      storage.push({
        id: clean(dispositivo.id),
        nodo: clean(l("node")?.testo),
        nodoId: clean(dispositivo.via_device),
        /* «Storage local-lvm» di prima, «Storage (local-lvm)» di adesso. */
        nome: clean(dispositivo.name)
          .replace(/^(Storage|ZFS)\s*/i, "")
          .replace(/^\((.*)\)$/, "$1")
          .trim(),
        perc:
          percento(l("disk_used_perc")) ??
          percento(l("zfs_used_perc")) ??
          percento(l("storage_used_percentage")) ??
          quota(l("storage_used"), l("storage_total")),
        usato: l("disk_used") || l("zfs_used") || l("storage_used"),
        totale: l("disk_total") || l("zfs_total") || l("storage_total"),
        entita: ids,
      });
    }
  }
  nodi.sort((a, b) => a.nome.localeCompare(b.nome));
  /* Ognuno al suo nodo; chi non lo dice va al primo, che con un nodo solo
   * — il caso di quasi tutti — e' quello giusto. */
  const doveVa = (nome, id = "") =>
    (id && nodi.find((n) => n.id === id)) || nodi.find((n) => n.nome === nome) || nodi[0];
  for (const g of guest) doveVa(g.nodo, g.nodoId)?.guest.push(g);
  for (const d of dischi) doveVa(d.nodo)?.dischi.push(d);
  for (const s of storage) doveVa(s.nodo, s.nodoId)?.storage.push(s);
  const peso = (g) => (g.stato === "su" ? 0 : g.stato === "giu" ? 1 : 2);
  for (const n of nodi) {
    n.guest.sort(
      (a, b) =>
        peso(a) - peso(b) ||
        Number(a.vmid || 0) - Number(b.vmid || 0) ||
        a.nome.localeCompare(b.nome),
    );
    n.dischi.sort((a, b) => a.nome.localeCompare(b.nome));
    /* Il disco piu' caldo, da dire accanto al nodo. */
    const caldi = n.dischi.filter((d) => d.temperatura != null);
    n.discoPiuCaldo = caldi.length
      ? caldi.reduce((a, b) => (b.temperatura > a.temperatura ? b : a))
      : null;
    n.storage.sort((a, b) => a.nome.localeCompare(b.nome));
  }
  /* Senza nodi — un'integrazione senza permessi sul nodo — le VM restano
   * comunque da qualche parte: in un nodo senza nome. */
  if (!nodi.length && guest.length)
    return {
      nodi: [
        {
          id: "",
          nome: "",
          processore: "",
          stato: "",
          cpu: null,
          memoria: { perc: null },
          disco: { perc: null },
          swap: null,
          avvio: "",
          vmAccese: null,
          ctAccesi: null,
          aggiornamenti: { quanti: null, ci: null, pacchetti: [] },
          tasti: {},
          entita: [],
          guest,
          dischi,
          storage,
        },
      ],
    };
  return { nodi };
}

/** Tutte le entita' che il pannello di Proxmox racconta: le fasce delle
 * macchine non le ripetono. */
export function entitaRaccontate(server) {
  const fuori = new Set();
  for (const n of server?.nodi || []) {
    for (const id of n.entita) fuori.add(id);
    for (const parte of [n.guest, n.dischi, n.storage])
      for (const x of parte) for (const id of x.entita) fuori.add(id);
  }
  return fuori;
}

/* Una quantita' con la sua unita', come la scrive Home Assistant: 20,34 GB. */
export function quantita(l, lingua = "it") {
  if (!l || l.valore == null) return "";
  const cifre = Math.abs(l.valore) >= 100 ? 0 : Math.abs(l.valore) >= 10 ? 1 : 2;
  const testo = l.valore.toLocaleString(lingua, { maximumFractionDigits: cifre });
  return l.unita ? `${testo} ${l.unita}` : testo;
}
