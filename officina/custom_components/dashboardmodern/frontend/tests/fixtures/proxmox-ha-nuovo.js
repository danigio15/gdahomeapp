/* Lo stesso server, come lo racconta l'integrazione Proxmox VE di Home
 * Assistant riscritta nel 2026: i dispositivi col solo nome e il modello che
 * dice cosa sono («Node», «VM», «Container», «Storage»), le chiavi nuove
 * (`node_cpu`, `vm_memory_percentage`, `storage_used_percentage`…), chi sta
 * su quale nodo nel dispositivo padre (`via_device`). L'ora dell'avvio e il
 * tasto per riavviare non hanno chiave: lo dice la loro classe. */

const nuovo = (id, name, model, via_device = "") => ({
  id,
  name,
  model,
  via_device,
  integration: "proxmoxve",
  integrations: ["proxmoxve"],
});

export const DISPOSITIVI = [
  nuovo("n-pve", "pve", "Node"),
  nuovo("n-vm100", "homeassistant", "VM", "n-pve"),
  nuovo("n-ct101", "cloudflared", "Container", "n-pve"),
  nuovo("n-ct102", "docker-frigate", "Container", "n-pve"),
  nuovo("n-st-lvm", "Storage (local-lvm)", "Storage", "n-pve"),
  nuovo("n-st-local", "Storage (local)", "Storage", "n-pve"),
];

const riga = (device_id, entity_id, translation_key = null) => ({
  entity_id,
  device_id,
  platform: "proxmoxve",
  translation_key,
});

const ospite = (dev, slug, p) => [
  riga(dev, `binary_sensor.${slug}_status`, "status"),
  riga(dev, `sensor.${slug}_cpu`, `${p}_cpu`),
  riga(dev, `sensor.${slug}_memory`, `${p}_memory`),
  riga(dev, `sensor.${slug}_max_memory`, `${p}_max_memory`),
  riga(dev, `sensor.${slug}_memory_percentage`, `${p}_memory_percentage`),
  riga(dev, `sensor.${slug}_disk`, `${p}_disk`),
  riga(dev, `sensor.${slug}_max_disk`, `${p}_max_disk`),
  riga(dev, `sensor.${slug}_status_2`, `${p}_status`),
  riga(dev, `sensor.${slug}_uptime`),
  riga(dev, `button.${slug}_start`, "start"),
  riga(dev, `button.${slug}_stop`, "stop"),
  riga(dev, `button.${slug}_restart`),
  riga(dev, `button.${slug}_shutdown`, "shutdown"),
];

const spazio = (dev, slug) => [
  riga(dev, `sensor.${slug}_used`, "storage_used"),
  riga(dev, `sensor.${slug}_total`, "storage_total"),
  riga(dev, `sensor.${slug}_available`, "storage_available"),
  riga(dev, `sensor.${slug}_used_percentage`, "storage_used_percentage"),
  riga(dev, `binary_sensor.${slug}_active`, "storage_active"),
];

export const ENTITA = {
  "n-pve": [
    riga("n-pve", "binary_sensor.pve_status", "status"),
    riga("n-pve", "sensor.pve_cpu", "node_cpu"),
    riga("n-pve", "sensor.pve_max_cpu", "node_max_cpu"),
    riga("n-pve", "sensor.pve_memory", "node_memory"),
    riga("n-pve", "sensor.pve_max_memory", "node_max_memory"),
    riga("n-pve", "sensor.pve_memory_percentage", "node_memory_percentage"),
    riga("n-pve", "sensor.pve_disk", "node_disk"),
    riga("n-pve", "sensor.pve_max_disk", "node_max_disk"),
    riga("n-pve", "sensor.pve_status_2", "node_status"),
    riga("n-pve", "sensor.pve_uptime"),
    riga("n-pve", "button.pve_restart"),
    riga("n-pve", "button.pve_shutdown", "shutdown"),
    riga("n-pve", "button.pve_start_all", "start_all"),
    riga("n-pve", "button.pve_stop_all", "stop_all"),
    riga("n-pve", "update.pve_software", "node_update"),
  ],
  "n-vm100": ospite("n-vm100", "homeassistant", "vm"),
  "n-ct101": ospite("n-ct101", "cloudflared", "container"),
  "n-ct102": ospite("n-ct102", "docker_frigate", "container"),
  "n-st-lvm": spazio("n-st-lvm", "storage_local_lvm"),
  "n-st-local": spazio("n-st-local", "storage_local"),
};

const s = (state, attributes = {}) => ({ state: String(state), attributes });
const giorniFa = (adesso, giorni) => new Date(adesso - giorni * 86_400_000).toISOString();
const GiB = { unit_of_measurement: "GiB" };
const PERC = { unit_of_measurement: "%" };

function statiDellOspite(slug, adesso, { su, cpu, mem, max, disco, maxDisco, giorni }) {
  return {
    [`binary_sensor.${slug}_status`]: s(su ? "on" : "off", { device_class: "running" }),
    [`sensor.${slug}_cpu`]: s(cpu, PERC),
    [`sensor.${slug}_memory`]: s(mem, GiB),
    [`sensor.${slug}_max_memory`]: s(max, GiB),
    [`sensor.${slug}_memory_percentage`]: s(((mem / max) * 100).toFixed(1), PERC),
    [`sensor.${slug}_disk`]: s(disco, GiB),
    [`sensor.${slug}_max_disk`]: s(maxDisco, GiB),
    [`sensor.${slug}_status_2`]: s(su ? "running" : "stopped"),
    [`sensor.${slug}_uptime`]: s(su ? giorniFa(adesso, giorni) : "unknown", {
      device_class: "timestamp",
    }),
  };
}

/** Gli stati di quel momento. */
export function stati(adesso = Date.parse("2026-12-09T11:05:00Z")) {
  return {
    "binary_sensor.pve_status": s("on", { device_class: "running" }),
    "sensor.pve_cpu": s(23.4, PERC),
    "sensor.pve_max_cpu": s(4),
    "sensor.pve_memory": s(14.1, GiB),
    "sensor.pve_max_memory": s(31.2, GiB),
    "sensor.pve_memory_percentage": s(45.2, PERC),
    "sensor.pve_disk": s(25.3, GiB),
    "sensor.pve_max_disk": s(93.9, GiB),
    "sensor.pve_status_2": s("online"),
    /* Gli aggiornamenti del nodo: un'entita' `update`, il conto nel riassunto. */
    "update.pve_software": s("on", {
      installed_version: "9.1.1",
      latest_version: "9.1.2",
      release_summary:
        "A total of 12 package update(s) are pending installation: of these 3 relate to Proxmox and 9 to other updates. Please visit the [Proxmox VE node](https://pve.invalid:8006) for details on the pending updates and to upgrade to 9.1.2.",
    }),
    "sensor.pve_uptime": s(giorniFa(adesso, 8.4), { device_class: "timestamp" }),
    ...statiDellOspite("homeassistant", adesso, {
      su: true,
      cpu: 6.8,
      mem: 3.1,
      max: 8,
      disco: 18.2,
      maxDisco: 64,
      giorni: 3.2,
    }),
    ...statiDellOspite("cloudflared", adesso, {
      su: true,
      cpu: 0.4,
      mem: 0.12,
      max: 0.5,
      disco: 1.4,
      maxDisco: 4,
      giorni: 8.3,
    }),
    ...statiDellOspite("docker_frigate", adesso, {
      su: true,
      cpu: 31.5,
      mem: 3.7,
      max: 4,
      disco: 22,
      maxDisco: 40,
      giorni: 8.3,
    }),
    "sensor.storage_local_lvm_used": s(140.2, GiB),
    "sensor.storage_local_lvm_total": s(337.9, GiB),
    "sensor.storage_local_lvm_available": s(197.7, GiB),
    "sensor.storage_local_lvm_used_percentage": s(41.5, PERC),
    "binary_sensor.storage_local_lvm_active": s("on"),
    "sensor.storage_local_used": s(12.6, GiB),
    "sensor.storage_local_total": s(93.9, GiB),
    "sensor.storage_local_available": s(81.3, GiB),
    "sensor.storage_local_used_percentage": s(13.4, PERC),
    "binary_sensor.storage_local_active": s("on"),
  };
}
