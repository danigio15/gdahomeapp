/* La centrale Tecnoalarm appena collegata, messa nella Sicurezza.
 *
 * «Aggiungi centrale Tecnoalarm», dal Config della Sicurezza: il ponte copia
 * l'integrazione in Home Assistant, Home Assistant fa la sua procedura
 * guidata (indirizzo, passphrase, codice) e crea il pannello della centrale e
 * un sensore per ogni zona (`ponte/src/centrale-tecnoalarm.js`). Qui si
 * decide dove va a finire nella Sicurezza, con le stesse regole delle aree:
 *
 *  - se la casa non ha ancora una centrale, diventa LA centrale — la casella
 *    di sempre, quella da cui parte il comando del tastierino;
 *  - se una centrale c'e' gia', non la si sposta: la Tecnoalarm nasce come
 *    un'area accanto, e quella in pagina resta quella che era (la regola di
 *    `piu-di-uno.js`: non si sposta niente);
 *  - se e' gia' in elenco, non la si raddoppia.
 *
 * E le zone. La regola delle aree e' che una centrale ha SOLO le zone che ha
 * dichiarato, e che non le dichiariamo noi al posto di chi abita
 * (`le-zone-della-centrale.js`). Qui pero' non si adotta niente: le zone di
 * una Tecnoalarm sono le zone che la centrale stessa dice di avere. I
 * contatti (porte, finestre, basculanti) vanno fra gli ingressi, tutte le
 * altre fra le zone — anche fumo, gas, e quelle che dal nome non si capisce
 * cosa siano: «voglio vedere nella sezione sicurezza tutta la centrale con
 * tutte le zone». Da li' si tolgono e si aggiungono come sempre.
 *
 * Con `tutte`, una centrale gia' in elenco riprende tutte le sue zone: e' il
 * tasto «Tutte le zone nella Sicurezza», per chi l'ha collegata quando le zone
 * dal nome incerto restavano fuori, o ne ha tolte e le rivuole. Le entita'
 * aggiunte a mano che non sono della centrale restano.
 *
 * E' puro: niente pagina, niente memoria.
 */
import { PRIMA_CENTRALE, RIF_CENTRALE, entitaDellaCentrale } from "./alarm-panel.js";
import { CAMPO_INGRESSI, CAMPO_ZONE } from "./le-zone-della-centrale.js";

const pulito = (v) => String(v ?? "").trim();

/* La riga di una centrale come la scrive l'elenco: id, nome, la sua casella,
 * e le zone e gli ingressi solo se ce ne sono. */
function rigaPulita(riga) {
  const scritta = {
    id: pulito(riga?.id),
    nome: pulito(riga?.nome),
    caselle: { [RIF_CENTRALE]: entitaDellaCentrale(riga) },
  };
  for (const campo of [CAMPO_ZONE, CAMPO_INGRESSI])
    if (Array.isArray(riga?.[campo]) && riga[campo].length) scritta[campo] = [...riga[campo]];
  return scritta;
}

/** Le zone e gli ingressi di una centrale, dalle sue zone col loro genere. */
export function zoneEIngressi(zone = []) {
  const di = (genere) => [
    ...new Set(
      (Array.isArray(zone) ? zone : [])
        .filter((z) => z?.genere === genere && pulito(z?.entity_id))
        .map((z) => pulito(z.entity_id)),
    ),
  ];
  return { [CAMPO_ZONE]: di("zona"), [CAMPO_INGRESSI]: di("ingresso") };
}

/** Dove va la centrale Tecnoalarm appena collegata.
 *
 * `lista` sono le centrali di adesso (`centraliAllarme`), `mappata` l'entita'
 * della casella della centrale, `entita` il pannello della Tecnoalarm, `zone`
 * le sue zone col loro genere. Torna le righe da salvare e quale mettere in
 * pagina — oppure `null` se non c'e' niente da fare. */
export function conLaCentraleTecnoalarm({
  lista = [],
  mappata = "",
  entita = "",
  zone = [],
  nome = "",
  voce = "",
  tutte = false,
} = {}) {
  const pannello = pulito(entita);
  if (!/^alarm_control_panel\.[a-z0-9_]+$/i.test(pannello)) return null;
  const righe = (Array.isArray(lista) ? lista : []).map(rigaPulita);
  const corrente = pulito((Array.isArray(lista) ? lista : []).find((r) => r?.corrente)?.id);
  const sue = zoneEIngressi(zone);
  const conLeSue = (riga) => {
    const nuova = { ...riga };
    for (const campo of [CAMPO_ZONE, CAMPO_INGRESSI])
      if (sue[campo].length) nuova[campo] = sue[campo];
    return nuova;
  };
  /* Tutte le sue, piu' quelle d'altri scritte a mano. Una zona della centrale
   * che cambia genere (da zona a ingresso) passa di la', non resta in tutti e
   * due gli elenchi. */
  const tutteLeSue = new Set([...sue[CAMPO_ZONE], ...sue[CAMPO_INGRESSI]]);
  const conTutteLeSue = (riga) => {
    const nuova = { ...riga };
    for (const campo of [CAMPO_ZONE, CAMPO_INGRESSI]) {
      const altre = (Array.isArray(riga?.[campo]) ? riga[campo] : []).filter(
        (id) => !tutteLeSue.has(pulito(id)),
      );
      const elenco = [...new Set([...sue[campo], ...altre])];
      if (elenco.length) nuova[campo] = elenco;
      else delete nuova[campo];
    }
    return nuova;
  };

  /* Gia' in elenco: non si raddoppia. Le zone le prende solo se non ne ha —
   * quelle scelte a mano non si riscrivono — o se si chiedono `tutte`. */
  const gia = righe.findIndex((r) => entitaDellaCentrale(r) === pannello);
  if (gia >= 0 || pulito(mappata) === pannello) {
    const posto = gia >= 0 ? gia : 0;
    const senza = !righe[posto]?.[CAMPO_ZONE] && !righe[posto]?.[CAMPO_INGRESSI];
    if (!righe.length)
      righe.push({ id: PRIMA_CENTRALE, nome: "", caselle: { [RIF_CENTRALE]: pannello } });
    if (tutte) righe[posto] = conTutteLeSue(righe[posto]);
    else if (senza) righe[posto] = conLeSue(righe[posto]);
    return { righe, scelta: corrente || righe[posto].id, nuova: false };
  }

  /* Nessuna centrale: diventa la centrale. */
  if (!pulito(mappata) && righe.length <= 1 && !entitaDellaCentrale(righe[0])) {
    const prima = conLeSue({
      id: pulito(righe[0]?.id) || PRIMA_CENTRALE,
      nome: pulito(righe[0]?.nome),
      caselle: { [RIF_CENTRALE]: pannello },
    });
    return { righe: [prima], scelta: prima.id, nuova: true };
  }

  /* Una centrale c'e' gia': la Tecnoalarm nasce accanto, come area. */
  if (!righe.length)
    righe.push({ id: PRIMA_CENTRALE, nome: "", caselle: { [RIF_CENTRALE]: pulito(mappata) } });
  const suffisso =
    pulito(voce)
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(-8)
      .toLowerCase() || "nuova";
  righe.push(
    conLeSue({
      id: `${PRIMA_CENTRALE}-tecnoalarm-${suffisso}`,
      nome: pulito(nome) || "Tecnoalarm",
      caselle: { [RIF_CENTRALE]: pannello },
    }),
  );
  return { righe, scelta: corrente || righe[0].id, nuova: true };
}

/** Come sta una centrale collegata, in due parole. */
export function statoDellaVoceTecnoalarm(voce) {
  if (voce?.disattivata) return "disattivata";
  const stato = pulito(voce?.stato);
  if (stato === "loaded") return "collegata";
  if (stato === "setup_retry") return "non-risponde";
  if (stato === "setup_in_progress" || stato === "not_loaded") return "in-avvio";
  return "errore";
}
