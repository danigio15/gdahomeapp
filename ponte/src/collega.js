/* «Integrazioni», la prima pagina del Config: tutto quello che e' collegato
 * alla casa, e tutto quello che si puo' collegare, per famiglia.
 *
 * «Nella parte iniziale del config metterei una nuova sezione chiamata
 * integrazioni… struttura anche le integrazioni per inverter, elettrodomestici,
 * per tutto.»
 *
 * Chi guarda sceglie «Inverter» e poi la marca; chi serve quella marca lo sa
 * questo modulo. Oggi sono in due:
 *
 *  - le integrazioni scritte da GdAHome, che viaggiano nell'add-on
 *    (`NOSTRE` in `famiglie-delle-integrazioni.js`): auto e moto, antifurto,
 *    navigatore, audio. Si mettono, si riavviano e si collegano dalle loro
 *    porte di sempre (`ponte/gdaauto/*`, `ponte/antifurto/*`…), che questa
 *    pagina usa senza rifarle;
 *  - quelle di Home Assistant, con la sua stessa procedura guidata.
 *
 * Una marca passa dalla seconda fila alla prima senza che la pagina cambi.
 * Dove si va, e cosa manca per arrivarci, e' scritto in `docs/AUTONOMIA.md`.
 *
 * ── Le porte ──────────────────────────────────────────────────────────────
 *
 *  - `ponte/collega/stato`: le famiglie con quello che c'e' dentro, le nostre
 *    integrazioni e come stanno, quelle trovate in rete, quelle da riparare;
 *  - `ponte/collega/catalogo`: tutte le marche che si possono aggiungere;
 *  - `ponte/collega/avvia|passo|leggi|annulla`: la procedura guidata;
 *  - `ponte/collega/ricarica|elimina`: una voce;
 *  - `ponte/collega/dispositivi`: cosa ha portato una voce — i dispositivi con
 *    le loro entita', riletti adesso. «Se inserisco un'integrazione in
 *    automatico va anche nella plancia»: la plancia lo chiede appena la
 *    procedura finisce, e da qui capisce che cosa e' arrivato e dove va;
 *  - `ponte/collega/logo`: il logo di una marca (`commissioni.js`).
 *
 * ── Chi puo' cosa ─────────────────────────────────────────────────────────
 *
 * Solo chi amministra Home Assistant, e mai un ospite: lo guarda
 * `commissioni.js`, come per le centrali. Anche dalla plancia dentro Home
 * Assistant, perche' il Config si apre anche da li'. Guardare e cercare e'
 * libero; le nostre integrazioni sono gratis; aggiungere, ricaricare o
 * togliere quelle di Home Assistant e' di GdAHome Premium, come nella pagina
 * Dispositivi dell'app (`integrazioni.js`).
 *
 * Niente esce di casa: si parla solo con Home Assistant. Quello che si scrive
 * in una procedura gli passa e basta: non si tiene e non va nei registri.
 */
import { ENTITA_MASSIME, costruisciIlCatalogo } from "./catalogo.js";
import {
  ALTRO,
  NOSTRE,
  ORDINE,
  eNostra,
  famigliaDelDominio,
  tutteLeIntegrazioni,
} from "./famiglie-delle-integrazioni.js";

const no = (id, code, message) => ({
  id,
  type: "result",
  success: false,
  error: { code, message },
});
const si = (id, result) => ({ id, type: "result", success: true, result });
const pulito = (v) => String(v ?? "").trim();

const NUMERO_BUONO = /^[A-Za-z0-9_-]{6,64}$/;
const DOMINIO_BUONO = /^[a-z0-9_]{1,64}$/;
const RISPOSTA_AL_PIU = 32 * 1024;
/* L'elenco di quello che si puo' aggiungere cambia solo quando Home Assistant
 * si aggiorna o riparte: si tiene dieci minuti. */
const CATALOGO_PER = 10 * 60_000;

export const COMANDI_COLLEGA = Object.freeze([
  "ponte/collega/stato",
  "ponte/collega/catalogo",
  "ponte/collega/logo",
  "ponte/collega/avvia",
  "ponte/collega/passo",
  "ponte/collega/leggi",
  "ponte/collega/annulla",
  "ponte/collega/ricarica",
  "ponte/collega/elimina",
  "ponte/collega/dispositivi",
]);

export class Collega {
  /**
   * @param {object} cosa
   * @param {object} cosa.casa
   * @param {import("./integrazioni.js").Integrazioni} cosa.integrazioni
   * @param {Record<string, object>} cosa.nostre le nostre, per chiave
   *   (`gdaauto`, `gdanav`, `tecnoalarm`, `antifurto`, `audio`)
   */
  constructor({
    casa,
    integrazioni,
    nostre = {},
    registro = null,
    adesso = () => Date.now(),
  } = {}) {
    this.casa = casa;
    this.integrazioni = integrazioni;
    this.nostre = nostre;
    this.registro = registro ?? { info() {}, attenzione() {}, errore() {} };
    this.adesso = adesso;
    /* Le procedure passate di qui: numero → dominio. Serve a sapere se una e'
     * di una nostra, che non vuole Premium. */
    this._flussi = new Map();
    this._catalogo = { quando: 0, chiede: null, tutte: [], aiutanti: new Set(), nomi: {} };
  }

  riconosce(tipo) {
    return COMANDI_COLLEGA.includes(tipo);
  }

  get premium() {
    return this.integrazioni?.sbloccato === true;
  }

  /* Quello che Home Assistant sa aggiungere, piatto. Due domande insieme ne
   * fanno una sola. */
  async _descrizioni() {
    const c = this._catalogo;
    if (c.tutte.length && this.adesso() - c.quando < CATALOGO_PER) return c;
    c.chiede ||= this.casa
      .chiedi({ type: "integration/descriptions" })
      .then((d) => {
        c.grezze = d;
        c.nomi = {};
        c.tutte = tutteLeIntegrazioni(d);
        c.aiutanti = new Set([
          ...Object.keys(d?.core?.helper || {}),
          ...Object.keys(d?.custom?.helper || {}),
        ]);
        c.quando = this.adesso();
      })
      .finally(() => {
        c.chiede = null;
      });
    try {
      await c.chiede;
    } catch (errore) {
      /* Con quello di prima si va avanti lo stesso. */
      if (!c.tutte.length) throw errore;
    }
    return c;
  }

  async stato(lingua = "it") {
    const [elenco, catalogo] = await Promise.all([
      this.integrazioni.elenco({ lingua }),
      this._descrizioni().catch(() => this._catalogo),
    ]);
    const tipoDi = new Map(catalogo.tutte.map((i) => [i.dominio, i.tipo]));
    const nostre = [];
    for (const una of NOSTRE) {
      const chi = this.nostre[una.chiave];
      if (!chi) continue;
      const quante = elenco.voci.filter((v) => v.dominio === una.dominio).length;
      const breve = await chi.inBreve(quante, lingua);
      /* Una che l'add-on non porta e che in casa non c'e' non esiste. */
      if (!breve.portata && !breve.installata) continue;
      nostre.push({ ...breve, chiave: una.chiave, famiglia: una.famiglia });
    }
    const marcheAuto = this._marcheAuto(nostre);
    const nomeNostro = new Map(nostre.map((n) => [n.dominio, n.nome]));
    const nomeDi = (v) => nomeNostro.get(v.dominio) || v.integrazione;
    const famiglia = (dominio) => famigliaDelDominio(dominio, tipoDi.get(dominio), marcheAuto);
    const voci = elenco.voci
      .filter((v) => !catalogo.aiutanti.has(v.dominio))
      .map((v) => ({
        ...v,
        integrazione: nomeDi(v),
        famiglia: famiglia(v.dominio),
        nostra: eNostra(v.dominio),
      }));
    const passata = (f) => {
      this._flussi.set(f.flow_id, f.dominio);
      return {
        ...f,
        integrazione: nomeDi(f),
        famiglia: famiglia(f.dominio),
        nostra: eNostra(f.dominio),
      };
    };
    const quante = {};
    for (const i of catalogo.tutte) {
      const dove = famiglia(i.dominio);
      if (!eNostra(i.dominio)) quante[dove] = (quante[dove] || 0) + 1;
    }
    return {
      premium: this.premium,
      famiglie: ORDINE.map((chiave) => ({ chiave, marche: quante[chiave] || 0 })),
      nostre,
      voci,
      trovate: elenco.trovate.map(passata),
      riparazioni: elenco.riparazioni.map(passata),
    };
  }

  _marcheAuto(nostre) {
    return (nostre.find((n) => n.chiave === "gdaauto")?.marche || []).map((m) => m.id);
  }

  async catalogo(lingua = "it") {
    /* I nomi nella lingua di chi guarda: nelle descrizioni qualcuno manca. */
    const c = await this._descrizioni();
    const { tutte } = c;
    const [nomi, auto] = await Promise.all([
      (c.nomi[lingua] ||= this.integrazioni._nomi(lingua, c.grezze)),
      this.nostre.gdaauto?.inBreve(0, lingua).catch(() => null),
    ]);
    const marcheAuto = this._marcheAuto(auto ? [{ ...auto, chiave: "gdaauto" }] : []);
    return {
      marche: tutte
        .filter((i) => !eNostra(i.dominio))
        .map((i) => ({
          dominio: i.dominio,
          nome: (!i.alias && pulito(nomi[i.dominio])) || i.nome,
          famiglia: famigliaDelDominio(i.dominio, i.tipo, marcheAuto) || ALTRO,
          via: i.via,
          ...(i.personalizzata ? { personalizzata: true } : {}),
          ...(i.marca ? { marca: i.marca } : {}),
          ...(i.alias ? { alias: i.alias, con: i.con } : {}),
        }))
        .sort((a, b) => a.nome.localeCompare(b.nome, lingua, { sensitivity: "base" })),
    };
  }

  /* Quello che una voce ha portato in casa.
   *
   * Il catalogo del menu (`catalogo.js`) tiene i registri mezzo minuto: qui si
   * chiede un attimo dopo che la voce e' nata, e quelli di prima non la
   * conoscono. Si rileggono, e si passa al catalogo solo quello che e' suo:
   * cosi' la forma e' la stessa che la plancia legge gia' dappertutto.
   *
   * Le entita' senza dispositivo (`sciolte`) stanno da sole: qualche
   * integrazione non ne dichiara. */
  async dispositivi(voce, lingua = "it") {
    const facoltativa = (type) => this.casa.chiedi({ type }).catch(() => []);
    const [voci, tutti, entita, aree, manifesti, stati, catalogo, auto] = await Promise.all([
      this.casa.chiedi({ type: "config_entries/get" }),
      this.casa.chiedi({ type: "config/device_registry/list" }),
      this.casa.chiedi({ type: "config/entity_registry/list" }),
      facoltativa("config/area_registry/list"),
      facoltativa("manifest/list"),
      facoltativa("get_states"),
      this._descrizioni().catch(() => this._catalogo),
      this.nostre.gdaauto?.inBreve(0, lingua).catch(() => null),
    ]);
    const sua = (voci || []).find((v) => v?.entry_id === voce);
    if (!sua) return null;
    const suoi = new Set(
      (tutti || []).filter((d) => (d?.config_entries || []).includes(voce)).map((d) => d.id),
    );
    const registri = {
      dispositivi: tutti,
      entita: (entita || []).filter(
        (e) => suoi.has(e?.device_id) || (!e?.device_id && e?.config_entry_id === voce),
      ),
      aree,
      voci,
      stati,
      manifesti,
    };
    const { devices, entities, integrations } = costruisciIlCatalogo({
      ...registri,
      deviceIds: [...suoi],
    });
    const senza = registri.entita.filter((e) => !e.device_id).map((e) => e.entity_id);
    const sciolte = senza.length
      ? costruisciIlCatalogo({ ...registri, entityIds: senza.slice(0, ENTITA_MASSIME) }).entities
      : [];
    const dominio = pulito(sua.domain);
    return {
      voce,
      dominio,
      titolo: pulito(sua.title),
      stato: pulito(sua.state),
      famiglia:
        famigliaDelDominio(
          dominio,
          catalogo.tutte.find((i) => i.dominio === dominio)?.tipo,
          this._marcheAuto(auto ? [{ ...auto, chiave: "gdaauto" }] : []),
        ) || ALTRO,
      integrazione: integrations.find((i) => i.domain === dominio) || {
        domain: dominio,
        name: dominio,
        custom: null,
      },
      dispositivi: devices,
      entita: entities,
      sciolte,
    };
  }

  async _dominioDellaVoce(voce) {
    const voci = (await this.casa.chiedi({ type: "config_entries/get" })) || [];
    return pulito(voci.find((v) => v?.entry_id === voce)?.domain);
  }

  async rispondi(detto) {
    const id = detto?.id ?? null;
    const tipo = detto?.type;
    if (!this.riconosce(tipo) || !this.integrazioni)
      return no(id, "unknown_command", `non conosco ${tipo}`);
    const cosa = tipo.slice("ponte/collega/".length);
    const lingua = /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(pulito(detto.lingua))
      ? pulito(detto.lingua)
      : "it";
    const serveIlPremium = (dominio) =>
      eNostra(dominio) || this.premium
        ? null
        : no(id, "premium-richiesto", "le marche di Home Assistant si collegano con Premium");
    try {
      if (cosa === "stato") return si(id, await this.stato(lingua));
      if (cosa === "catalogo") return si(id, await this.catalogo(lingua));

      if (cosa === "avvia") {
        const handler = pulito(detto.handler);
        if (detto.genere === "opzioni") {
          if (!NUMERO_BUONO.test(handler)) return no(id, "invalid_format", "quale integrazione?");
          const dominio = await this._dominioDellaVoce(handler);
          if (!dominio) return no(id, "not_found", "questa integrazione non c'e' piu'");
          const vietato = serveIlPremium(dominio);
          if (vietato) return vietato;
          return si(id, this._ricorda(await this._avvia(handler, "opzioni", lingua), dominio));
        }
        if (!DOMINIO_BUONO.test(handler)) return no(id, "invalid_format", "quale integrazione?");
        /* Le nostre hanno la loro porta, che guarda prima se Home Assistant le
         * ha caricate. */
        const { tutte } = await this._descrizioni();
        if (eNostra(handler) || !tutte.some((i) => i.dominio === handler))
          return no(id, "not_found", "questa marca Home Assistant non la sa aggiungere");
        const vietato = serveIlPremium(handler);
        if (vietato) return vietato;
        return si(id, this._ricorda(await this._avvia(handler, "integrazione", lingua), handler));
      }

      /* Solo lettura, e dei propri dispositivi: non vuole il Premium. */
      if (cosa === "dispositivi") {
        const voce = pulito(detto.voce);
        if (!NUMERO_BUONO.test(voce)) return no(id, "invalid_format", "quale integrazione?");
        const portati = await this.dispositivi(voce, lingua);
        return portati ? si(id, portati) : no(id, "not_found", "questa integrazione non c'e' piu'");
      }

      if (cosa === "ricarica" || cosa === "elimina") {
        const voce = pulito(detto.voce);
        if (!NUMERO_BUONO.test(voce)) return no(id, "invalid_format", "quale integrazione?");
        const dominio = await this._dominioDellaVoce(voce);
        if (!dominio) return no(id, "not_found", "questa integrazione non c'e' piu'");
        const vietato = serveIlPremium(dominio);
        if (vietato) return vietato;
        if (cosa === "ricarica") return si(id, await this.integrazioni.ricarica({ voce }));
        if (detto.conferma !== true) return no(id, "invalid_format", "serve la conferma");
        return si(id, await this.integrazioni.elimina({ voce }));
      }

      const flow = pulito(detto.flow_id);
      if (!NUMERO_BUONO.test(flow) || !this._flussi.has(flow) || !this.integrazioni.conosce(flow))
        return no(id, "not_found", "questa procedura non c'e' piu': ricomincia");
      const dominio = this._flussi.get(flow);
      const vietato = serveIlPremium(dominio);
      if (vietato) return vietato;
      if (cosa === "annulla") {
        this._flussi.delete(flow);
        return si(id, await this.integrazioni.annulla({ flow_id: flow }));
      }
      if (cosa === "leggi")
        return si(
          id,
          this._ricorda(await this.integrazioni.leggi({ flow_id: flow, lingua }), dominio),
        );
      const dati =
        detto.dati && typeof detto.dati === "object" && !Array.isArray(detto.dati)
          ? detto.dati
          : {};
      if (Buffer.byteLength(JSON.stringify(dati)) > RISPOSTA_AL_PIU)
        return no(id, "invalid_format", "risposta troppo lunga");
      return si(
        id,
        this._ricorda(await this.integrazioni.passo({ flow_id: flow, dati, lingua }), dominio),
      );
    } catch (errore) {
      /* Il messaggio e basta: mai i dati della domanda. */
      this.registro.errore(`collega: ${errore?.code || ""} ${errore?.message || errore}`);
      const diHA = String(errore?.code || "").startsWith("http_");
      return no(id, "ponte_collega", diHA ? String(errore.message) : "non ha funzionato");
    }
  }

  _avvia(handler, genere, lingua) {
    return this.integrazioni.avvia({ handler, genere, lingua });
  }

  /* Una procedura finita si dimentica, le altre restano col loro dominio. */
  _ricorda(passo, dominio) {
    const flow = pulito(passo?.flow_id);
    if (flow) {
      if (this.integrazioni.conosce(flow)) this._flussi.set(flow, dominio);
      else this._flussi.delete(flow);
    }
    return passo;
  }
}
