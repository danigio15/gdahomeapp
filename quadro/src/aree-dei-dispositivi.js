/* I dispositivi «figli» stanno nella stanza del padre.
 *
 * Da Home Assistant 2026.12 le prese multiple e gli interruttori a piu' canali
 * (Zigbee, Matter, HomeKit, UniFi) sono un dispositivo per presa, figlio di
 * quello vero: `config/device_registry/list` li elenca con `parent_device_id`.
 * Un figlio senza un'area sua sta in quella del padre: e' la regola di Home
 * Assistant (`async_get_effective_area_id`). Chi leggeva solo `area_id` del
 * dispositivo lasciava fuori dalla loro stanza le luci di un interruttore a
 * due canali.
 *
 * Torna lo stesso elenco, con l'area del padre scritta sui figli che non ne
 * hanno una; gli altri restano gli stessi oggetti. */
export function conLAreaDelPadre(dispositivi) {
  const tutti = Array.isArray(dispositivi) ? dispositivi : [];
  const areaDi = new Map();
  for (const d of tutti) if (d?.id && d.area_id) areaDi.set(d.id, d.area_id);
  return tutti.map((d) => {
    if (!d || d.area_id || !d.parent_device_id || !areaDi.has(d.parent_device_id)) return d;
    return { ...d, area_id: areaDi.get(d.parent_device_id) };
  });
}
