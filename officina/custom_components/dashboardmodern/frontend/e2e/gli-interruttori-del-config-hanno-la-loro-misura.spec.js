import { expect, test } from "@playwright/test";
import { nellaCasaDemo } from "./helpers/casa-demo.js";

/* «Vedo un puntino bianco sulla scritta»: nel Config del Mini PC, le
 * integrazioni (Proxmox VE, MQTT, Glances…) hanno una spunta a sinistra del
 * nome. Il Config nuovo disegna ogni spunta come interruttore, 44×26, ma
 * quella riga fissava la casella a 18px con !important: la pista restava
 * piccola e la pallina, spostata di 18px, finiva sopra il nome.
 *
 * Qui, in tutte le schede della casa demo e nella riga delle integrazioni,
 * ogni interruttore ha la sua misura e non copre niente accanto. */

test.setTimeout(240_000);

function misura() {
  const out = [];
  for (const n of document.querySelectorAll(
    '#ed-body input[type="checkbox"]:not([hidden]):not(.dm-cn-libera)',
  )) {
    const r = n.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const accanto = [...(n.parentElement?.children || [])]
      .filter((f) => f !== n)
      .filter((f) => {
        const q = f.getBoundingClientRect();
        const x = Math.min(r.right, q.right) - Math.max(r.left, q.left);
        const y = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
        return q.width > 0 && x > 1 && y > 1;
      })
      .map((f) => (f.textContent || f.className || f.tagName).trim().slice(0, 30));
    if (Math.round(r.width) !== 44 || Math.round(r.height) !== 26 || accanto.length)
      out.push({
        dove: n.parentElement?.className || n.parentElement?.tagName,
        w: Math.round(r.width),
        h: Math.round(r.height),
        accanto,
      });
  }
  return out;
}

test("ogni interruttore del Config è 44×26 e non copre la sua scritta", async ({ page }) => {
  page.on("dialog", (d) => d.accept().catch(() => {}));
  await nellaCasaDemo(page);
  const apri = () =>
    page.evaluate(() => {
      if (!document.getElementById("editor-modal")?.classList.contains("show"))
        window.apriConfigEntita();
    });
  await apri();
  await expect(page.locator("#editor-modal .ed-tab[data-tab]").first()).toBeAttached({
    timeout: 30_000,
  });
  const schede = await page.evaluate(() =>
    [...document.querySelectorAll("#editor-modal .ed-tab[data-tab]")].map((n) => n.dataset.tab),
  );
  const storti = [];
  for (const scheda of schede) {
    await apri();
    await page.evaluate(
      (s) => document.querySelector(`#editor-modal .ed-tab[data-tab="${s}"]`)?.click(),
      scheda,
    );
    await page.waitForTimeout(900);
    await page.evaluate(() =>
      document.querySelectorAll("#ed-body details").forEach((d) => (d.open = true)),
    );
    for (const q of await page.evaluate(misura)) storti.push({ scheda, ...q });
  }

  /* La riga delle integrazioni del Mini PC, come la disegna la sua scheda:
   * nella casa demo Home Assistant non dichiara integrazioni, quindi la si
   * mette accanto alle altre con lo stesso markup. */
  await page.evaluate(() => {
    const riga = document.createElement("div");
    riga.className = "dm-macchina-ed-fascia";
    riga.innerHTML = `<label class="dm-macchina-ed-int">
        <input type="checkbox" checked>
        <span class="dm-macchina-ed-int-nome">Proxmox VE<small class="mono">proxmoxve</small></span>
        <span class="dm-macchina-ed-int-conto">7 macchine</span>
      </label><label class="dm-macchina-ed-int">
        <input type="checkbox">
        <span class="dm-macchina-ed-int-nome">MQTT<small class="mono">mqtt</small></span>
        <span class="dm-macchina-ed-int-conto">3 di rete</span>
      </label>`;
    document.getElementById("ed-body").prepend(riga);
  });
  const integrazioni = await page.evaluate(misura);
  expect(integrazioni.filter((q) => q.dove === "dm-macchina-ed-int")).toEqual([]);
  expect(storti).toEqual([]);
});
