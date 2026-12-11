/* Il server Proxmox, per intero.
 *
 * «Proxmox non lo aggiunge correttamente: o lo aggiungi come macchina e mi fai
 * vedere tutti i dati, o lo aggiungi come nodi», e «più cose per il nodo
 * principale, anche aggiornamenti da fare».
 *
 * Il server e' quello dell'integrazione Proxmox VE 4.0.2 di HACS, con i nomi
 * di dispositivo e le chiavi di traduzione che crea lei (vedi
 * `fixtures/proxmox-pve.js`).
 */
import assert from "node:assert/strict";
import test from "node:test";

import {
  entitaRaccontate,
  quantita,
  serverProxmox,
  tipoDelDispositivo,
} from "../src/core/proxmox.js";
import { DISPOSITIVI, ENTITA, MORTE, stati } from "./fixtures/proxmox-pve.js";

const ADESSO = Date.parse("2026-10-25T11:05:00Z");
const server = () =>
  serverProxmox({ dispositivi: DISPOSITIVI, entita: ENTITA, states: stati(ADESSO) });

test("ognuno e' quello che e': nodo, VM, container, disco, storage; la lavatrice no", () => {
  const tipo = (id) =>
    tipoDelDispositivo(
      DISPOSITIVI.find((d) => d.id === id),
      ENTITA[id],
    );
  assert.equal(tipo("dev-node"), "nodo");
  assert.equal(tipo("dev-qemu100"), "qemu");
  assert.equal(tipo("dev-lxc101"), "lxc");
  assert.equal(tipo("dev-disk1"), "disco");
  assert.equal(tipo("dev-storage"), "storage");
  /* Un nodo rinominato a mano resta un nodo: lo dicono le sue entita'. */
  assert.equal(
    tipoDelDispositivo({ name: "Il mio server", model: "Intel(R) N100" }, ENTITA["dev-node"]),
    "nodo",
  );
  const { nodi } = server();
  assert.equal(nodi.length, 1);
  assert.ok(!JSON.stringify(nodi).includes("Lavatrice"));
});

test("il nodo principale: stato, CPU, memoria, disco, swap, da quando e' acceso, quante VM e container", () => {
  const [pve] = server().nodi;
  assert.equal(pve.nome, "pve");
  assert.equal(pve.processore, "Intel(R) N100");
  assert.equal(pve.stato, "su");
  assert.equal(pve.cpu, 14.6);
  assert.equal(pve.memoria.perc, 60.95);
  assert.equal(quantita(pve.memoria.usata, "it"), "20,3 GB");
  assert.equal(pve.disco.perc, 33.3);
  assert.equal(pve.swap, 4.1);
  assert.equal(pve.vmAccese, 1);
  assert.equal(pve.ctAccesi, 2);
  assert.ok(Math.abs(Date.parse(pve.avvio) - (ADESSO - 21.3 * 86_400_000)) < 1000);
});

test("gli aggiornamenti da fare: quanti, e quali pacchetti", () => {
  const [pve] = server().nodi;
  assert.equal(pve.aggiornamenti.quanti, 118);
  assert.equal(pve.aggiornamenti.ci, true);
  assert.ok(pve.aggiornamenti.pacchetti.includes("pve-manager 8.4.14"));
  /* Senza il conto basta il sensore «ci sono aggiornamenti». */
  const senzaConto = {
    ...ENTITA,
    "dev-node": ENTITA["dev-node"].filter((e) => e.translation_key !== "updates_total"),
  };
  const [n] = serverProxmox({
    dispositivi: DISPOSITIVI,
    entita: senzaConto,
    states: stati(ADESSO),
  }).nodi;
  assert.equal(n.aggiornamenti.quanti, null);
  assert.equal(n.aggiornamenti.ci, true);
});

test("le VM e i container stanno sotto il loro nodo, coi loro numeri e i loro tasti", () => {
  const [pve] = server().nodi;
  assert.deepEqual(
    pve.guest.map((g) => `${g.tipo} ${g.vmid} ${g.nome}`),
    ["qemu 100 homeassistant", "lxc 101 cloudflared", "lxc 102 docker-frigate"],
  );
  const frigate = pve.guest.find((g) => g.vmid === "102");
  assert.equal(frigate.stato, "su");
  assert.equal(frigate.cpu, 37.9);
  assert.equal(frigate.memoria.perc, 83.5);
  assert.equal(frigate.disco.perc, 92.4);
  assert.deepEqual(Object.keys(frigate.tasti).sort(), ["shutdown", "start"]);
  const ha = pve.guest.find((g) => g.vmid === "100");
  assert.equal(quantita(ha.reteIn, "it"), "1834 MB");
  assert.equal(ha.problema, false);
});

test("i dischi con la salute, la temperatura e la vita che resta; lo storage pieno quanto", () => {
  const [pve] = server().nodi;
  assert.deepEqual(
    pve.dischi.map((d) => [d.nome, d.sano, d.temperatura, d.vita]),
    [
      ["CT1000P3PSSD8", true, 41, 97],
      ["WD BLACK SN850X 1000GB", true, 38, 98],
    ],
  );
  assert.equal(pve.storage[0].nome, "local-lvm");
  assert.equal(pve.storage[0].perc, 47.6);
});

test("un disco che si guasta lo dice", () => {
  const states = stati(ADESSO);
  states["binary_sensor.disk_pve_ct1000p3pssd8_health"].state = "on";
  const [pve] = serverProxmox({ dispositivi: DISPOSITIVI, entita: ENTITA, states }).nodi;
  assert.equal(pve.dischi.find((d) => d.nome === "CT1000P3PSSD8").sano, false);
});

test("una VM ferma e un nodo che non risponde non inventano numeri", () => {
  const states = stati(ADESSO);
  states["binary_sensor.qemu_homeassistant_100_status"].state = "off";
  states["sensor.node_pve_cpu_used"].state = "unavailable";
  states["binary_sensor.node_pve_status"].state = "unavailable";
  const [pve] = serverProxmox({ dispositivi: DISPOSITIVI, entita: ENTITA, states }).nodi;
  assert.equal(pve.stato, "");
  assert.equal(pve.cpu, null);
  const ha = pve.guest.find((g) => g.vmid === "100");
  assert.equal(ha.stato, "giu");
  /* Chi e' acceso viene prima di chi e' fermo. */
  assert.equal(pve.guest.at(-1).vmid, "100");
});

test("finche' le entita' non arrivano il server c'e' lo stesso, coi nomi", () => {
  const [pve] = serverProxmox({ dispositivi: DISPOSITIVI, entita: {}, states: {} }).nodi;
  assert.equal(pve.nome, "pve");
  assert.equal(pve.guest.length, 3);
  assert.equal(pve.cpu, null);
});

test("le fasce delle macchine non ripetono quello che racconta il pannello", () => {
  const raccontate = entitaRaccontate(server());
  assert.ok(raccontate.has("binary_sensor.lxc_cloudflared_101_status"));
  assert.ok(raccontate.has("binary_sensor.node_pve_status"));
  for (const morta of MORTE) assert.ok(!raccontate.has(morta));
});

test("senza Proxmox non c'e' niente", () => {
  assert.deepEqual(
    serverProxmox({ dispositivi: [DISPOSITIVI.at(-1)], entita: {}, states: {} }).nodi,
    [],
  );
});

test("il nodo dice il disco piu' caldo, e senza una sua temperatura non ne inventa", () => {
  const [pve] = server().nodi;
  assert.equal(pve.discoPiuCaldo.nome, "CT1000P3PSSD8");
  assert.equal(pve.discoPiuCaldo.temperatura, 41);
  assert.equal(pve.discoPiuCaldo.temperaturaEntita, "sensor.disk_pve_ct1000p3pssd8_temperature");
  /* L'integrazione di Proxmox la temperatura del nodo non la da'. */
  assert.equal(pve.temperatura, null);
});

test("sul nodo principale la temperatura della CPU e' quella del mini PC", async () => {
  const { proxmoxMarkup } = await import("../src/sections/proxmox-section.js");
  const html = proxmoxMarkup(server(), {
    miniPc: { valore: 78.4, entita: "sensor.minipc_cpu_temperatura" },
  });
  assert.match(html, /data-dm-storico="sensor\.minipc_cpu_temperatura"/);
  assert.match(html, /78 °C/);
  /* Sopra i 75 °C si fa vedere. */
  assert.match(
    html,
    /dm-px-cifra dm-px-avviso"[^>]*data-dm-storico="sensor\.minipc_cpu_temperatura"/,
  );
  assert.match(html, /41 °C<\/b><span>Disco più caldo/);
  /* Senza il mini PC nel Config, la temperatura della CPU non c'e'. */
  assert.doesNotMatch(proxmoxMarkup(server()), /Temperatura CPU/);
});

/* «È cambiata integrazione proxmox ma non si vedono più i dati.» L'integrazione
 * di Home Assistant riscritta: il nodo si chiama col suo nome e il modello e'
 * «Node», le chiavi sono nuove, lo storage e' «Storage (local-lvm)» e chi sta
 * su quale nodo lo dice il dispositivo padre. */
test("l'integrazione nuova di Home Assistant: CPU, memoria, disco e storage si leggono", () => {
  const voce = (dev, entity_id, translation_key = "") => ({ entity_id, translation_key, dev });
  const righe = [
    voce("n", "binary_sensor.pve_status", "status"),
    voce("n", "sensor.pve_cpu", "node_cpu"),
    voce("n", "sensor.pve_memory_used", "node_memory"),
    voce("n", "sensor.pve_max_memory", "node_max_memory"),
    voce("n", "sensor.pve_memory_used_percentage", "node_memory_percentage"),
    voce("n", "sensor.pve_disk_used", "node_disk"),
    voce("n", "sensor.pve_max_disk", "node_max_disk"),
    voce("n", "sensor.pve_uptime"),
    voce("n", "button.pve_restart"),
    voce("n", "button.pve_shutdown", "shutdown"),
    voce("v", "binary_sensor.homeassistant_status", "status"),
    voce("v", "sensor.homeassistant_cpu", "vm_cpu"),
    voce("v", "sensor.homeassistant_memory", "vm_memory"),
    voce("v", "sensor.homeassistant_max_memory", "vm_max_memory"),
    voce("v", "button.homeassistant_restart"),
    voce("c", "binary_sensor.cloudflared_status", "status"),
    voce("c", "sensor.cloudflared_memory_percentage", "container_memory_percentage"),
    voce("s", "sensor.storage_local_lvm_used_percentage", "storage_used_percentage"),
    voce("s", "sensor.storage_local_lvm_used", "storage_used"),
    voce("s", "sensor.storage_local_lvm_total", "storage_total"),
  ];
  const dispositivi = [
    { id: "n", name: "pve", model: "Node", integrations: ["proxmoxve"] },
    { id: "v", name: "homeassistant", model: "VM", via_device: "n", integrations: ["proxmoxve"] },
    {
      id: "c",
      name: "cloudflared",
      model: "Container",
      via_device: "n",
      integrations: ["proxmoxve"],
    },
    {
      id: "s",
      name: "Storage (local-lvm)",
      model: "Storage",
      via_device: "n",
      integrations: ["proxmoxve"],
    },
  ];
  const entita = {};
  for (const r of righe) (entita[r.dev] ||= []).push(r);
  const s = (state, unit_of_measurement = "") => ({ state, attributes: { unit_of_measurement } });
  const states = {
    "binary_sensor.pve_status": s("on"),
    "sensor.pve_cpu": s("23.4", "%"),
    "sensor.pve_memory_used": s("14.1", "GiB"),
    "sensor.pve_max_memory": s("31.2", "GiB"),
    "sensor.pve_memory_used_percentage": s("45.2", "%"),
    "sensor.pve_disk_used": s("25", "GiB"),
    "sensor.pve_max_disk": s("100", "GiB"),
    "sensor.pve_uptime": s("2026-12-01T08:00:00+00:00"),
    "binary_sensor.homeassistant_status": s("on"),
    "sensor.homeassistant_cpu": s("3.5", "%"),
    "sensor.homeassistant_memory": s("2", "GiB"),
    "sensor.homeassistant_max_memory": s("8", "GiB"),
    "binary_sensor.cloudflared_status": s("off"),
    "sensor.cloudflared_memory_percentage": s("12", "%"),
    "sensor.storage_local_lvm_used_percentage": s("41.5", "%"),
    "sensor.storage_local_lvm_used": s("140", "GiB"),
    "sensor.storage_local_lvm_total": s("337", "GiB"),
  };
  const { nodi } = serverProxmox({ dispositivi, entita, states });
  assert.equal(nodi.length, 1);
  const [pve] = nodi;
  assert.equal(pve.nome, "pve");
  assert.equal(pve.processore, "");
  assert.equal(pve.stato, "su");
  assert.equal(pve.cpu, 23.4);
  assert.equal(pve.memoria.perc, 45.2);
  assert.equal(quantita(pve.memoria.usata, "it"), "14,1 GiB");
  assert.equal(pve.disco.perc, 25);
  assert.equal(pve.avvio, "2026-12-01T08:00:00.000Z");
  assert.deepEqual(pve.tasti, { reboot: "button.pve_restart", shutdown: "button.pve_shutdown" });
  const vm = pve.guest.find((g) => g.nome === "homeassistant");
  assert.equal(vm.tipo, "qemu");
  assert.equal(vm.cpu, 3.5);
  assert.equal(vm.memoria.perc, 25);
  assert.equal(vm.tasti.reboot, "button.homeassistant_restart");
  const ct = pve.guest.find((g) => g.nome === "cloudflared");
  assert.equal(ct.tipo, "lxc");
  assert.equal(ct.stato, "giu");
  assert.equal(ct.memoria.perc, 12);
  assert.equal(pve.storage.length, 1);
  assert.equal(pve.storage[0].nome, "local-lvm");
  assert.equal(pve.storage[0].perc, 41.5);
});

/* L'integrazione nuova di Home Assistant da' gli aggiornamenti del nodo con
 * un'entita' `update` («node_update»): accesa se ce ne sono, il conto solo
 * nel riassunto. */
test("l'integrazione nuova: gli aggiornamenti del nodo dall'entita' update", () => {
  const dispositivi = [{ id: "n", name: "pve", model: "Node", integrations: ["proxmoxve"] }];
  const entita = {
    n: [
      { entity_id: "binary_sensor.pve_status", translation_key: "status" },
      { entity_id: "update.pve_software", translation_key: "node_update" },
    ],
  };
  const conRiassunto = (state, release_summary) => ({
    "binary_sensor.pve_status": { state: "on", attributes: {} },
    "update.pve_software": {
      state,
      attributes: { installed_version: "9.1.1", latest_version: "9.1.2", release_summary },
    },
  });
  const nodo = (states) => serverProxmox({ dispositivi, entita, states }).nodi[0];

  const con = nodo(
    conRiassunto(
      "on",
      "A total of 12 package update(s) are pending installation: of these 3 relate to Proxmox and 9 to other updates.",
    ),
  );
  assert.equal(con.aggiornamenti.quanti, 12);
  assert.equal(con.aggiornamenti.ci, true);
  assert.ok(con.entita.includes("update.pve_software"));

  /* Senza riassunto si sa solo che ce ne sono. */
  const senzaConto = nodo(conRiassunto("on", null));
  assert.equal(senzaConto.aggiornamenti.quanti, null);
  assert.equal(senzaConto.aggiornamenti.ci, true);

  /* Spenta: niente da fare. */
  const niente = nodo(conRiassunto("off", null));
  assert.equal(niente.aggiornamenti.quanti, 0);
  assert.equal(niente.aggiornamenti.ci, false);

  /* Un nodo che non risponde non inventa niente. */
  const muto = nodo(conRiassunto("unavailable", null));
  assert.equal(muto.aggiornamenti.quanti, null);
  assert.equal(muto.aggiornamenti.ci, null);
});
