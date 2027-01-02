/* Il ponte si alza.
 *
 * Due server, un archivio, un filo verso Home Assistant. Niente altro gira in
 * questo processo, e non c'e' niente da installare: la presa WebSocket, il
 * server HTTP e la crittografia vengono tutti da Node.
 */

import { pathToFileURL } from "node:url";

import { join } from "node:path";

import { Abbinamento } from "./abbinamento.js";
import { Archivio } from "./archivio.js";
import { fabbricaIlRapporto, Postino, QUADRO_DI_DIFETTO } from "./rapporto.js";
import { Segni } from "./segni.js";
import { Casa } from "./casa.js";
import { CasaDiProva } from "./casa-di-prova.js";
import { Chat } from "./chat.js";
import { Chiamata } from "./chiamata.js";
import { Commissioni, scaricaDavvero } from "./commissioni.js";
import { Catalogo } from "./catalogo.js";
import { Configurazione } from "./configurazione.js";
import { portaNellaPrincipale } from "./la-plancia-di-base.js";
import { Ferro } from "./ferro.js";
import { BASE_DI_CASA, Foto } from "./foto.js";
import { Modelli3D } from "./modelli-3d.js";
import { FotoDelRiposo } from "./le-foto-del-riposo.js";
import { inventarioSenzaDati } from "./inventario.js";
import { Plancia } from "./plancia.js";
import { Plance } from "./plance.js";
import { PlanceInCasa } from "./plance-in-casa.js";
import {
  CentraleTecnoalarm,
  RiavvioPerLeIntegrazioni,
  centraleAntifurto,
  integrazioneAudio,
  integrazioneGdaauto,
  integrazioneGdanav,
} from "./centrale-tecnoalarm.js";
import { IL_CRUSCOTTO, LA_GESTIONE, VoceNellaBarra } from "./voci-nella-barra.js";
import { UtentiDiCasa } from "./utenti.js";
import { Identita } from "./identita.js";
import { creaSport } from "./sport.js";
import { Carburanti } from "./carburanti.js";
import { Indirizzi } from "./indirizzi.js";
import { Licenze } from "./licenze.js";
import { Pannelli } from "./pannelli.js";
import { laRicevutaDaFuori } from "./ricevuta-da-fuori.js";
import { VersioneMinima } from "./versione-minima.js";
import { UltimeDellApp, ULTIME_DI_SERIE } from "./ultime-dell-app.js";
import { CHIAVE_PUBBLICA_LICENZE } from "./chiave-licenze.js";
import { Dispositivi, telefoniOltreBase } from "./dispositivi.js";
import { portaDellaConsole as chiediLaPortaDellaConsole } from "./la-porta-della-console.js";
import { leggiLeOpzioni } from "./opzioni.js";
import { Ponte } from "./ponte.js";
import { Portiere } from "./portiere.js";
import { IlPolso } from "./il-polso.js";
import { Ritorno } from "./ritorno.js";
import { Segnalazioni } from "./segnalazioni.js";
import { impronta } from "./segreti.js";
import { Spegnimento } from "./spegnimento.js";
import { Zigbee } from "./zigbee.js";
import { Aggiornamenti } from "./aggiornamenti.js";
import { Lavori } from "./lavori.js";
import { Installatore } from "./installatore.js";
import { apriIlRegistro } from "./registro.js";
import { createServer } from "node:http";
import { costruisciLaConsole, costruisciLaPortaDellApp, PROXY_DELL_INGRESS } from "./server.js";
import { Registri } from "./registri.js";
import { Notifiche } from "./notifiche.js";
import { Viaggi } from "./viaggi.js";
import { Fornitori } from "./fornitori.js";
import { IlCorpoDalTelefono } from "./il-corpo-dal-telefono.js";
import { RicaricaDiNotte } from "./ricarica-di-notte.js";
import { InternetCaduto } from "./internet-caduto.js";
import { LuciDiNatale } from "./le-luci-di-natale.js";
import { ModiDellaCasa } from "./i-modi-della-casa.js";
import { IlCitofono } from "./il-citofono.js";
import { LePersone } from "./le-persone.js";
import { disfaLaValigia, LaValigia, riavvioDalSupervisor } from "./valigia.js";
import { Ospiti } from "./ospiti.js";
import { invito } from "./invito.js";
import { StoricoDelClima } from "./storico-del-clima.js";
import { TelefoniAlTramite } from "./telefoni-al-tramite.js";
import { Automazioni } from "./automazioni.js";
import { Collega } from "./collega.js";
import { Integrazioni } from "./integrazioni.js";
import { Aiutanti } from "./aiutanti.js";
import { Go2rtc } from "./go2rtc.js";
import { MusicaDellaCasa } from "./musica-della-casa.js";

/* Ogni quanto si guarda se qualche telefono e' sparito da troppo tempo. */
const POTATURA = 6 * 60 * 60 * 1000;

/* Ogni quanto passa lo spazzino della casa di prova: un codice scaduto si
 * toglie, e con lui i telefoni entrati. Fino ad allora non aprono niente lo
 * stesso (`dispositivi.js`): lo spazzino chiude i fili ancora aperti. */
const SPAZZINO_DELLA_PROVA = 60 * 1000;

export async function alzaIlPonte(opzioni = leggiLeOpzioni()) {
  const registro = apriIlRegistro(opzioni.registro);
  /* Un backup aperto dall'app aspetta qui (`valigia.js`): i suoi file vanno
   * al loro posto prima che nasca qualunque archivio, che altrimenti li
   * riscriverebbe con quello che ha in memoria. */
  if (opzioni.cartella) {
    try {
      disfaLaValigia(opzioni.cartella, registro);
    } catch (errore) {
      registro.attenzione(`il backup non si apre: ${errore?.message || errore}`);
    }
  }
  const casa = new Casa();
  const dispositivi = new Dispositivi({
    cartella: opzioni.cartella,
    massimi: opzioni.dispositiviMassimi,
    giorniDiSilenzio: opzioni.giorniDiSilenzio,
  });
  const abbinamento = new Abbinamento({ minutiDelCodice: opzioni.minutiDelCodice });
  /* Il codice per chi rivede l'app: fino a sette giorni, per piu' telefoni,
   * per un utente che non amministra. Il perche' sta in `casa-di-prova.js`. */
  const casaDiProva = new CasaDiProva({ cartella: opzioni.cartella });
  /* Gli inviti degli ospiti (`ospiti.js`). */
  const ospiti = new Ospiti({ cartella: opzioni.cartella });
  /* Chi ha montato questo impianto: il nome e il logo che la plancia indossa.
   *
   * Nasce **prima** della plancia perche' e' lei a doverlo chiedere, e nasce
   * anche quando la casa ha detto di no: cosi' il logo che ha gia' in `/data`
   * lo puo' buttare. Il perche' per esteso sta in `installatore.js`. */
  const installatore = new Installatore({
    cartella: opzioni.cartella,
    quadro: opzioni.quadro?.dove || "",
    registro,
  });
  if (!opzioni.marchioDellInstallatore) {
    installatore.dimentica();
    installatore.svesti();
  }

  /* La plancia, dentro l'add-on, e la sua configurazione: il telefono
   * chiede i file e la configurazione al ponte, e in Home Assistant non serve
   * nessuna integrazione.
   *
   * Si veste al momento di servire: se questa casa ha un installatore col suo
   * marchio, la pagina esce col suo nome e col suo logo. `vestito()` e non un
   * oggetto, perche' la risposta cambia mentre il ponte gira. */
  const plancia = new Plancia({
    installatore: (profilo) =>
      opzioni.marchioDellInstallatore ? installatore.vestito(profilo) : null,
  });
  const configurazione = new Configurazione({ cartella: opzioni.cartella });
  /* Quante plance ha questa casa. Una c'e' sempre — quella di sempre — e chi
   * ne vuole un'altra la aggiunge dalla scheda dell'add-on o dall'app, come
   * nella dashboard si aggiunge una seconda istanza. */
  const plance = new Plance({ cartella: opzioni.cartella, registro });
  /* Le plance si vestono come dice chi le segue: il titolo che ha scelto per
   * ognuna, dal cruscotto, va nel menu laterale. Si tocca **solo il titolo**:
   * la configurazione della plancia sta sotto il profilo, e quello non si
   * sfiora — il perche' sta su `Plance.vesti`. Con l'interruttore spento
   * non si veste niente, e quello che era vestito si sveste. */
  installatore.alVestire = (vesti) => {
    if (opzioni.marchioDellInstallatore) plance.vesti(vesti);
  };
  if (!opzioni.marchioDellInstallatore) plance.vesti({});
  if (plancia.cE) {
    registro.info(
      `la plancia c'e': ${plancia.descrizione().file} file, impronta ${plancia.impronta}`,
    );
    /* E da dove viene. Nel registro all'avvio perche' e' la riga che si
     * chiede a chi segnala qualcosa di strano: una plancia toccata spiega da
     * sola meta' delle stranezze. */
    const detto = plancia.provenienzaInDueParole;
    if (plancia.provenienza.stato === "modificata") registro.attenzione(detto);
    else registro.info(detto);
    /* E se parte impacchettata: una plancia lenta ad aprirsi si spiega spesso
     * da qui. */
    registro.info(`la plancia parte ${plancia.paccoInDueParole}`);
  } else {
    registro.attenzione("senza plancia: in ponte/plancia non c'e' niente da servire");
  }
  /* Il catalogo delle integrazioni — per scegliere elettrodomestici, auto e
   * robot — e le foto caricate dalla plancia: le altre due cose che la
   * plancia chiedeva all'integrazione, e che qui fa il ponte. */
  const catalogo = new Catalogo({ casa, registro });
  const foto = new Foto({ cartella: join(opzioni.cartella, "www") });
  /* E quelle che stanno gia' in Home Assistant, in sola lettura.
   *
   * Chi ha una casa da qualche anno ha duecento immagini in `config/www` e le
   * sceglieva da li'. Senza questa riga la maschera delle foto gli diceva
   * «nessuna foto, ancora», che e' una risposta sbagliata detta con
   * sicurezza. */
  const fotoDiCasa = new Foto({
    cartella: opzioni.wwwDiCasa,
    base: BASE_DI_CASA,
    scrivibile: false,
  });
  /* I modelli 3D della Casa 3D fatti con un altro programma (#440). */
  const modelli3d = new Modelli3D({ cartella: join(opzioni.cartella, "modelli3d") });
  /* Le foto della cornice del tablet a muro: in `/data/riposo-foto/`, e di
   * li' non escono (`le-foto-del-riposo.js`). */
  const fotoDelRiposo = new FotoDelRiposo({ cartella: join(opzioni.cartella, "riposo-foto") });
  /* Chi e' questa casa per il centralino: serve alla chiamata, e alle
   * segnalazioni, che al centralino si presentano allo stesso modo. */
  const identita = new Identita({ cartella: opzioni.cartella });
  /* Le licenze di questa casa: gdahome Premium, e gdanav che ci sta dentro.
   *
   * Con la chiave di `chiave-licenze.js` vuota — com'e' di serie — non parte
   * niente e non si limita niente: ogni pezzo qui sotto che chiede
   * `licenze.limitata` si sente dire di no, e fa quello che faceva ieri. Il
   * contratto sta in `docs/LICENZE.md`, il perche' dei pezzi in `licenze.js`.
   *
   * Il segreto con cui la casa si presenta al quadro lo tiene il postino del
   * rapporto, che nasce piu' giu': glielo si chiede quando serve. */
  const licenze = new Licenze({
    casa: identita.casa,
    cartella: opzioni.cartella,
    /* Solo le prove la cambiano: vuota spegne le licenze. Le opzioni
     * dell'add-on non ce l'hanno, e vale quella del codice. */
    ...(typeof opzioni.chiaveDelleLicenze === "string"
      ? { chiave: opzioni.chiaveDelleLicenze }
      : {}),
    registro,
  });
  /* Le plance chiedono qui se limitarsi: con Base la plancia e' una, quella
   * principale che l'add-on mette in Home Assistant, e altre non se ne
   * aggiungono — ne' dalla console, ne' dall'app, ne' da chi segue la casa.
   * Con le licenze spente e' sempre no. */
  plance.limitata = () => licenze.limitata || licenze.soloLaPrincipaleNellApp;
  /* E i telefoni: con Base due, con Premium senza limite, con le licenze
   * spente quelli delle opzioni (`Licenze.telefoniMassimi`). */
  dispositivi.massimi = () => licenze.telefoniMassimi(opzioni.dispositiviMassimi);
  /* E con Base i telefoni della casa di prova stanno nei due anche loro:
   * vedi «I telefoni di prova con Base» in `dispositivi.js`. */
  dispositivi.provaNeiMassimi = () => licenze.attive && !licenze.premium;
  /* Le segnalazioni e la chat dell'app: dal ponte al centralino, e da li' a
   * chi mantiene il progetto. */
  const segnalazioni = new Segnalazioni({
    identita,
    centralino: opzioni.centralino,
    cartella: opzioni.cartella,
    versione: opzioni.versione,
    registro,
  });
  /* Lo spegnimento programmato del clima (#364): il conto alla rovescia che
   * nella dashboard tiene l'integrazione, e qui tiene il ponte — sul disco,
   * cosi' un riavvio nel mezzo della notte non lascia acceso niente. */
  const spegnimento = new Spegnimento({ casa, cartella: opzioni.cartella, registro });
  spegnimento.carica();
  /* La rete Zigbee di questa casa (#54): l'app non chiede «che rete hai», lo
   * guarda il ponte. Si costruisce sempre — costa niente finche' nessuno
   * chiede — e la voce nell'app compare solo dove una rete c'e' davvero. */
  const zigbee = new Zigbee({
    casa,
    registro,
    /* Gli indirizzi chiusi fuori da un'uscita forzata, da rimettere in lista
     * quando si riapre la rete: sul disco, perche' passano riavvii e mesi. */
    archivio: opzioni.cartella
      ? new Archivio(join(opzioni.cartella, "zigbee.json"), { bloccati: [] })
      : null,
  });
  /* La chat di assistenza della plancia: quella della dashboard, che non passa
   * da GitHub. Nell'integrazione la fa `chat.py`; qui la fa il ponte, e la
   * finestra dell'assistenza resta la sua senza saperlo. */
  const chat = new Chat({
    cartella: opzioni.cartella,
    centralino: opzioni.chat,
    versione: opzioni.versione,
    /* La versione della plancia che questo ponte serve: e' quella che
     * l'integrazione manda al centralino, ed e' quella di cui si parla
     * quando si chiede aiuto. */
    plancia: plancia.cE ? plancia.provenienza.versione : "",
    /* E se questa e' la casa di chi risponde, anche la chiave per farlo.
     * Dove non c'e' — cioe' dappertutto tranne una — quella meta' della chat
     * non si accende. */
    chiaveDellaConsole: opzioni.chiaveDellaConsole,
    registro,
  });
  /* Cosa c'e' da aggiornare in casa. In Home Assistant si vede da una pagina
   * che chi usa l'app non apre piu': qui l'elenco si legge dalle entita'
   * `update.` e si manda al telefono, che con tre righe sa quello che nella
   * dashboard si vede col pallino rosso. */
  const aggiornamenti = new Aggiornamenti({ casa, registro });
  /* Chi c'e' in questa casa, e chi la amministra.
   *
   * Non si tiene niente sul disco: si chiede a Home Assistant e la risposta
   * vale un minuto. Serve a tre cose: disegnare le spunte di «chi la vede»,
   * rispondere alla sola domanda che l'ingress non sa — «questo utente
   * amministra?» — e dire al ponte se il telefono che chiede una plancia
   * riservata a chi amministra ne ha il diritto — e alle commissioni, per
   * decidere se dare all'app i due codici del quadro.
   *
   * Sta **prima** delle commissioni perche' e' loro: dichiararlo dopo e
   * passarlo lo stesso vuol dire un ponte che non si accende. */
  const utenti = new UtentiDiCasa({ casa, registro });

  /* L'anagrafe della casa: quali dispositivi ci sono, come si chiamano, di chi
   * e' ogni entita'. Si legge una volta e la usano in due — il rapporto al
   * quadro e la plancia che la chiede — perche' e' la risposta piu' pesante che
   * Home Assistant sappia dare, e leggerla due volte sarebbe leggerla due
   * volte. Il perche' sta in cima a `registri.js`. */
  const registri = new Registri({ casa, registro });

  /* I fornitori di energia: E.ON ed ENGIE collegati dalla scheda della
   * plancia, le loro bollette scritte come sensori di Home Assistant. Il
   * perche' di ogni regola sta in cima a `fornitori.js`. */
  const fornitori = new Fornitori({ cartella: opzioni.cartella, casa, registro });
  fornitori.avvia();
  const commissioni = new Commissioni({
    casa,
    fornitori,
    registro,
    registri,
    /* La via dell'auto fuori casa, chiesta a OpenStreetMap da qui. */
    indirizzi: new Indirizzi({ versione: opzioni.versione }),
    /* Lo sport seguito in casa, chiesto alle fonti pubbliche da qui. */
    sport: creaSport({ registro }),
    /* I prezzi dei distributori: gli elenchi del Ministero, tenuti in casa. */
    carburanti: new Carburanti({ cartella: join(opzioni.cartella, "carburanti"), registro }),
    plancia,
    plance,
    configurazione,
    catalogo,
    foto,
    fotoDiCasa,
    modelli3d,
    fotoDelRiposo,
    segnalazioni,
    chat,
    installatore: opzioni.installatore,
    gestore: opzioni.gestore,
    /* I due codici, per non farli ribattere nell'app: il perche' sta su
     * `_ilQuadro`, e li vede solo chi amministra questa casa. */
    chiaveDelCruscotto: opzioni.chiaveDelCruscotto,
    chiaveDellaGestione: opzioni.chiaveDellaGestione,
    /* E chi amministra: serve a decidere se quei due codici si danno. Senza,
     * `_ilQuadro` puo' solo leggere la memoria — che quando la domanda arriva
     * e' ancora vuota — e non darli mai. */
    utenti,
    spegnimento,
    zigbee,
    aggiornamenti,
    /* Le licenze: `ponte/licenza/*` sul filo. */
    licenze,
    /* La musica della casa da ascoltare in auto: `ponte/musica/*`. */
    musica: new MusicaDellaCasa({ casa, registro }),
    /* Il go2rtc di casa, se la scheda dice dov'e' (`go2rtc.js`). */
    go2rtc: new Go2rtc({ indirizzo: opzioni.go2rtc, scarica: scaricaDavvero, registro }),
  });
  const ponte = new Ponte({
    casa,
    dispositivi,
    registro,
    commissioni,
    utenti,
    /* Il setaccio degli stati dei pannelli a muro: acceso di serie, lo
     * spegne la casella «stati_al_muro» della scheda dell'add-on. */
    setaccio: { acceso: opzioni.statiAlMuro !== false },
  });
  /* Gli Amazfit, che si abbinano da se' e chiedono solo la fotografia e i
   * comandi (`il-polso.js`): il portiere li consegna qui. */
  ponte.polso = new IlPolso({
    casa,
    configurazione,
    dispositivi,
    plance,
    registro,
    soloInCasa: () => licenze.soloDaCasa,
  });
  /* L'elenco degli utenti si rinfresca da se', ogni minuto: un amministratore
   * tolto, o un utente cancellato, non resta dentro sui fili gia' aperti
   * (`utenti.js`, `ponte.js`). */
  utenti.tieniAggiornato();

  /* Le plance fra le «Plance» di Home Assistant, una voce per ognuna.
   *
   * E' quello che faceva l'integrazione, e che da qui in avanti fa il ponte:
   * chi apre Home Assistant trova la sua plancia nella barra laterale, dove
   * l'ha sempre trovata, senza sapere che sotto e' cambiato tutto.
   *
   * Si rifa' a ogni accensione e ogni volta che le plance cambiano — non
   * appena, perche' una plancia aggiunta che compare al prossimo riavvio e'
   * una plancia che sembra non essere stata aggiunta. */
  const planceInCasa = new PlanceInCasa({
    casa,
    plance,
    www: opzioni.wwwDiCasa,
    versione: opzioni.versione,
    /* Le voci di chi installa, qui sotto, hanno dentro la tessera
     * `gdahome-riquadro`: finche' sono accese la risorsa della cartina
     * serve. La plancia invece non ne ha bisogno (`plance-in-casa.js`). */
    tessere: Boolean(opzioni.installatore || opzioni.gestore),
    registro,
  });
  plance.quandoCambia = () => planceInCasa.sistema();
  /* Con Base fra le Plance di Home Assistant c'e' solo la principale; le
   * altre restano nel ponte, e tornano nella barra il giorno che la casa e'
   * Premium. Si rifa' quando la licenza cambia da una all'altra. */
  planceInCasa.soloLaPrincipale = () => licenze.soloLaPrincipaleNellApp;
  /* E se con Base la principale e' vuota ma il lavoro sta in un'altra, lo
   * si riporta nella principale (`la-plancia-di-base.js`). */
  const portaLaPlanciaDiBase = () => {
    if (!licenze.soloLaPrincipaleNellApp) return;
    try {
      portaNellaPrincipale({ plance, configurazione, registro });
    } catch (errore) {
      registro.attenzione(`la plancia di Base: ${errore?.message || errore}`);
    }
  };
  portaLaPlanciaDiBase();
  let soloLaPrincipalePrima = licenze.soloLaPrincipaleNellApp;
  licenze.on("cambio", () => {
    const adesso = licenze.soloLaPrincipaleNellApp;
    if (adesso === soloLaPrincipalePrima) return;
    soloLaPrincipalePrima = adesso;
    portaLaPlanciaDiBase();
    planceInCasa.sistema();
  });

  /* La chiamata verso il centralino: e' cosi' che si entra da fuori casa,
   * senza che chi ha installato l'add-on apra o configuri niente. */
  /* Nessuno parla col ponte direttamente: si passa dal portiere, che fa la
   * stretta di mano e da li' in poi cifra. Vale per chi arriva dalla porta di
   * casa e per chi arriva dal centralino, allo stesso modo. */
  /* Quello che si dice a un telefono che si abbina: chi e' questa casa, dove
   * si chiama per entrare da fuori, e dove sta sulla rete di casa. Senza,
   * chi ha inquadrato un QR code non saprebbe dove ribussare. */
  const ritorno = new Ritorno({
    identita,
    centralino: opzioni.centralino,
    porta: opzioni.portaDellApp,
    registro,
  });
  /* Da dove arrivano gli aggiornamenti, per la console.
   *
   * Un tempo il ponte si sapeva anche aggiornare da se', per chi teneva
   * l'add-on copiato in `/addons/gdahome`. Il manifesto quella cartella non la
   * monta piu', e quel codice non poteva piu' partire: e' stato tolto, perche'
   * un codice che scarica e installa e che nessuno usa e' solo una porta in
   * piu'. La console continua a dire la versione e da dove si aggiorna. */
  const aggiornamento = {
    stato: async () => ({ mia: opzioni.versione, locale: false }),
  };

  /* E lo stesso Ritorno risponde al telefono che lo chiede sul filo, invece
   * che solo a chi si sta abbinando: un indirizzo di casa detto una volta
   * sola invecchia, e chi ha abbinato stando fuori non ne ha mai sentito
   * nessuno. Si mette qui e non nel costruttore delle commissioni perche' il
   * Ritorno nasce dopo: gli serve la porta vera, che la sa solo il server. */
  commissioni.ritorno = ritorno;

  /* I pannelli a muro: i Sonoff NSPanel di casa con GdAHome OS. L'add-on li
   * installa e li abbina da se', via ADB sulla rete di casa. Un pannello
   * entra nella casa come un telefono (`dispositivi.abbina`), con gli
   * indirizzi di casa da dare al pannello perche' sappia a chi bussare. */
  const pannelli = new Pannelli({
    cartella: opzioni.cartella,
    licenze,
    plance,
    dispositivi,
    collegamenti: (id) => ponte.comeECollegato(id),
    reteDiCasa: {
      /* L'indirizzo IPv4 di casa di questo add-on, da cui `pannelli.js` ricava
       * la rete da cercare. `laReteDiCasa` (`da-casa.js`) torna { reti, … },
       * non `{ mio }`: la prima rete IPv4 privata e' quella di casa. */
      indirizzo: () => {
        const reti = ritorno.reteDiCasa()?.reti ?? [];
        const v4 = reti.find((r) => typeof r?.ip === "string" && r.ip.includes("."));
        return v4?.ip || "";
      },
    },
    abbinaPannello: async ({ nome, utente, plancia: _plancia, sostituisce = "" }) => {
      const dove = (await ritorno.cosaDire?.()) ?? {};
      const abb = dispositivi.abbina({
        /* Un pannello che si riabbina riprende il suo posto. */
        sostituisce,
        nome: nome || "Pannello a muro",
        sistema: "muro",
        marca: "Sonoff",
        modello: "NSPanel Pro",
        app: opzioni.versione,
        utente: utente || "",
      });
      return {
        dispositivo: abb.dispositivo.id,
        segno: abb.segno,
        chiave: abb.chiave,
        /* `casa` serve al pannello per entrare dal centralino; senza
         * indirizzi l'app scarterebbe il foglietto, quindi se il Supervisor
         * non li dice si mette quello della rete di casa con la porta. */
        case: {
          centralino: dove.centralino || "",
          casa: dove.casa || "",
          indirizzi: dove.indirizzi?.length
            ? dove.indirizzi
            : (() => {
                const v4 = (ritorno.reteDiCasa()?.reti ?? []).find(
                  (r) => typeof r?.ip === "string" && r.ip.includes("."),
                );
                return v4?.ip ? [`${v4.ip}:${opzioni.portaDellApp}`] : [];
              })(),
        },
        app: opzioni.versione,
      };
    },
  });
  /* Il pannello che chiede qualcosa di se' dal suo menu (riavvio, Zigbee):
   * arriva dal suo filo (`ponte/pannello` in `ponte.js`). */
  ponte.alPannello = (dispositivo, detto) => pannelli.dalPannello(dispositivo, detto);
  /* Il citofono fra i pannelli: il centralino che passa le chiamate da un
   * pannello all'altro (`il-citofono.js`). La voce non passa di qui. */
  ponte.citofono = new IlCitofono();
  /* Persone e permessi dall'app di chi amministra (`le-persone.js`). Il QR
   * dell'ospite porta gli indirizzi di casa e non il centralino, che quel
   * codice non lo conosce: l'ospite entra stando sul Wi-Fi di casa, e da
   * fuori ritorna come ogni telefono, col centralino che gli dice
   * l'abbinamento. */
  ponte.persone = new LePersone({
    ospiti,
    dispositivi,
    utenti,
    scollega: (id) => ponte.scollega(id),
    invitoPer: async (codice) =>
      invito({ codice, indirizzi: ((await ritorno.cosaDire?.()) ?? {}).indirizzi ?? [] }),
    registro,
  });
  /* Backup e trasloco (`valigia.js`): la valigia di GdAHome, chiusa con
   * una parola, fatta e aperta dall'app di chi amministra. */
  ponte.valigia = new LaValigia({
    cartella: opzioni.cartella,
    versione: opzioni.versione,
    nomeDellaCasa: async () => {
      try {
        return (await casa.chiedi({ type: "get_config" }))?.location_name ?? "";
      } catch (_errore) {
        return "";
      }
    },
    riavvia: riavvioDalSupervisor(),
    registro,
  });
  /* Gli aggiornamenti dei pannelli arrivano da soli: vedi `avviaIlGiro`. */
  pannelli.avviaIlGiro();

  /* Il rapporto al quadro di chi ha fatto l'impianto.
   *
   * **Spenta, a meno che in quella casella non ci sia un codice.** Senza, qui
   * non parte niente e non si apre nessuna connessione: in una casa qualunque
   * — cioe' in quasi tutte — questo pezzo e' codice che non gira.
   *
   * Chi ce l'ha se l'e' fatto dare da chi gli ha montato la casa, e legge
   * quello che parte nella scheda «Il quadro» della console, dove c'e' anche
   * il tasto per smettere. */
  const ferro = new Ferro({ registro });
  /* Il secondo verbo del quadro: installare un aggiornamento che questa casa
   * ha gia' in attesa. Il comando arriva nella risposta a un rapporto — non
   * c'e' nessuna porta aperta — e chi dice di si' o di no e' questa casa, con
   * la casella della manutenzione. Il perche' per esteso sta in `lavori.js`. */
  const lavori = new Lavori({
    aggiornamenti,
    registro,
    aperta: () => opzioni.manutenzione === true,
    /* Il terzo verbo: configurare la plancia da lontano, con la sua casella.
     * Quello che l'installatore ha scritto lo ritira il postino — che nasce qui
     * sotto, e si chiama solo quando un lavoro arriva — e lo scrive
     * `configurazione`, con le stesse regole che valgono per un telefono di
     * casa: la revisione attesa, il rifiuto di svuotare. */
    plancia: {
      aperta: () => opzioni.configurazionePlancia === true,
      prendi: (profilo, id) => postino.prendiLaPlanciaChiesta(profilo, id),
      scrivi: (profilo, valori, come) => configurazione.scrivi(profilo, valori, come),
      titoloDi: (profilo) => plance.elenco().find((una) => una.profilo === profilo)?.titolo ?? "",
      /* Com'e' adesso, per rimettere al loro posto i flussi che il quadro non
       * ha mai visto. */
      correnti: (profilo) => configurazione.leggi(profilo)?.snapshot?.values ?? null,
    },
  });

  const postino = new Postino({
    ...(opzioni.quadro ?? {}),
    casa: identita.casa,
    /* Il segreto della casa per il quadro, e l'ultima chiave buona: in
     * `/data`, dove il ponte tiene le sue cose. */
    cartella: opzioni.cartella,
    ogni: opzioni.quadroOgni,
    fai: (detto) => lavori.fai(detto),
    /* Solo se questa casa lo vuole. Spento, il quadro puo' mandare quello che
     * gli pare: qui non si guarda. */
    installatore: opzioni.marchioDellInstallatore ? installatore : null,
    /* Com'e' fatta una plancia, per il quadro che ne chiede lo scatto: solo
     * con la casella accesa, e solo per le plance che questa casa ha. */
    plancia: {
      attiva: () => opzioni.configurazionePlancia === true,
      scatta: (profilo) => {
        const quale = plance.elenco().find((una) => una.profilo === profilo);
        if (!quale) return null;
        const dentro = configurazione.leggi(profilo)?.snapshot ?? null;
        return {
          titolo: quale.titolo,
          revisione: Number(dentro?.revision) || 0,
          /* I tre numeri con cui l'editor capisce se lo scatto e' della sua
           * generazione: senza, alla prima apertura riscriverebbe la plancia
           * per «aggiornarla» a una che e' gia' aggiornata. */
          chiavi: Number(dentro?.keys_revision) || 0,
          generazione: Number(dentro?.writer_generation) || 0,
          aggiornataIl: Number(dentro?.updated_at) || 0,
          valori: dentro?.values ?? {},
        };
      },
      /* L'inventario di casa per l'editor del cruscotto: cosa c'e', non cosa
       * succede. Le cinque liste si chiedono a Home Assistant e passano dal
       * setaccio di `inventario.js`; i piani sono facoltativi, perche' su
       * una Home Assistant di ieri quel registro non c'e'. */
      inventario: async () => {
        const forse = async (comando) => {
          try {
            return await casa.chiedi(comando);
          } catch (_errore) {
            return [];
          }
        };
        const [stati, entita, dispositivi, stanze, piani] = await Promise.all([
          casa.chiedi({ type: "get_states" }),
          casa.chiedi({ type: "config/entity_registry/list" }),
          casa.chiedi({ type: "config/device_registry/list" }),
          forse({ type: "config/area_registry/list" }),
          forse({ type: "config/floor_registry/list" }),
        ]);
        return inventarioSenzaDati({ stati, entita, dispositivi, stanze, piani });
      },
    },
    registro,
  });
  licenze.segreto = () => postino.segretoDellaCasa;

  /* La versione minima dell'app: il giorno dei pagamenti le app della prova
   * si fermano, e le ferma la casa (`versione-minima.js`). La chiede al suo
   * centralino, o a quello di difetto se non ne usa nessuno (`opzioni.js`,
   * `versioni`); senza un indirizzo non chiede niente. Di serie e' zero, e
   * non ferma nessuno. */
  const versioneMinima = new VersioneMinima({
    centralino: opzioni.versioni ?? "",
    cartella: opzioni.cartella,
    cartellaDellApp: opzioni.app,
    registro,
  });
  const portiere = new Portiere({
    ponte,
    dispositivi,
    abbinamento,
    registro,
    ritorno,
    /* Da fuori casa si entra con gdahome Premium: con Base il portiere
     * ferma chi non sta sulla rete di casa, qualunque strada abbia fatto
     * (`licenze.js`, `soloDaCasa`; `da-casa.js`). Con le licenze spente non
     * ferma nessuno. */
    soloInCasa: () => licenze.soloDaCasa,
    versioneMinima,
    casaDiProva,
    ospiti,
  });
  const chiamata = new Chiamata({
    dove: opzioni.centralino,
    identita,
    portiere,
    registro,
  });
  portiere.chiamata = chiamata;
  /* Le notifiche sul telefono: le regole guardano la casa, e le buste —
   * chiuse per ogni telefono con la sua chiave — partono da questo filo
   * verso il centralino, che le porta a Firebase. Con `da_fuori_casa`
   * spento la chiamata non parte, e le notifiche non hanno strada: l'app lo
   * dice nella sua pagina. */
  const notifiche = new Notifiche({
    cartella: opzioni.cartella,
    dispositivi,
    utenti,
    casa,
    commissioni,
    plance,
    registri,
    postino: chiamata,
    registro,
    configurazione,
    /* Premium o Base: lo stile, la foto, il riepilogo, «La tua giornata». */
    licenze,
  });
  /* «Aggiorna l'app»: la casa chiede al quadro l'ultima versione nei
   * negozi, firmata, e avvisa una volta i telefoni rimasti indietro
   * (`ultime-dell-app.js`). `PONTE_ULTIME` e' per il banco, vuota non chiede
   * niente. */
  const ultimeDellApp = new UltimeDellApp({
    dove: process.env.PONTE_ULTIME ?? ULTIME_DI_SERIE,
    chiave: CHIAVE_PUBBLICA_LICENZE,
    cartella: opzioni.cartella,
    dispositivi,
    notifiche,
    registro,
  });
  chiamata.alGettoneMorto = (telefono) => notifiche.gettoneMorto(telefono);
  /* Quanti telefoni per versione dell'app, detto al tramite ogni ora: solo
   * numeri, e arriva al quadro anche col rapporto spento
   * (`telefoni-al-tramite.js`). Col rapporto acceso verso il quadro di
   * gdahome i telefoni li conta gia' lui, e il centralino non li somma. */
  const telefoniAlTramite = new TelefoniAlTramite({
    chiamata,
    dispositivi,
    rapporto: () => postino.acceso && postino.dove === QUADRO_DI_DIFETTO,
  });
  ponte.notifiche = notifiche;
  /* La Salute dal telefono: le misure che l'app legge da Apple Salute o da
   * Health Connect, scritte come sensori di Home Assistant. Solo dai telefoni
   * intestati, ognuno le sue; il perche' di ogni regola sta in cima a
   * `il-corpo-dal-telefono.js`. */
  const ilCorpo = new IlCorpoDalTelefono({
    cartella: opzioni.cartella,
    casa,
    dispositivi,
    licenze,
    registro,
    utenti,
  });
  ilCorpo.avvia();
  ponte.ilCorpo = ilCorpo;
  /* I viaggi pianificati di gdanav: stanno qui, e la casa avvisa e accende il
   * clima dell'auto all'ora giusta anche col telefono spento. */
  const viaggi = new Viaggi({
    cartella: opzioni.cartella,
    casa,
    notifiche,
    licenze,
    registro,
  });
  commissioni.viaggi = viaggi;
  /* La ricarica di notte dell'auto elettrica con evcc: la fascia che costa
   * meno, e la modalita' di evcc giusta a quell'ora anche a plancia chiusa.
   * Legge le impostazioni dalla plancia principale e gli stati dallo specchio
   * della casa che le notifiche tengono gia' (`ricarica-di-notte.js`). */
  const ricaricaDiNotte = new RicaricaDiNotte({
    cartella: opzioni.cartella,
    casa,
    configurazione,
    stati: (id) => notifiche.sentinella?.stati?.get(id) ?? null,
    registro,
  });
  commissioni.ricaricaDiNotte = ricaricaDiNotte;
  /* Internet caduto: la casa spegne e riaccende il modem e gli altri
   * dispositivi scelti nella pagina Mini PC, e riaccende il modem finche' non
   * e' acceso. Come la ricarica di notte: impostazioni dalla plancia
   * principale, stati dallo specchio della casa (`internet-caduto.js`). */
  const internetCaduto = new InternetCaduto({
    cartella: opzioni.cartella,
    casa,
    configurazione,
    stati: (id) => notifiche.sentinella?.stati?.get(id) ?? null,
    registro,
  });
  commissioni.internetCaduto = internetCaduto;
  /* Le luci di Natale: al tramonto (o all'ora scelta) si accendono, all'ora
   * di spegnimento si spengono, anche a plancia chiusa — e solo nelle feste.
   * Come la ricarica di notte: le impostazioni dalla plancia principale, gli
   * stati dallo specchio della casa (`le-luci-di-natale.js`). */
  const luciDiNatale = new LuciDiNatale({
    cartella: opzioni.cartella,
    casa,
    configurazione,
    stati: (id) => notifiche.sentinella?.stati?.get(id) ?? null,
    registro,
  });
  /* I modi della casa: quando l'antifurto passa a Casa, Notte o Fuori (o si
   * disinserisce) la casa fa quello che la plancia ha scritto — da qualunque
   * parte sia arrivato il comando (`i-modi-della-casa.js`). */
  const modiDellaCasa = new ModiDellaCasa({
    casa,
    configurazione,
    tutti: () => notifiche.sentinella?.stati ?? new Map(),
    registro,
    /* La Notte automatica: il codice della centrale in `/data`, e l'avviso
     * ai telefoni se la Notte non si inserisce. */
    cartella: opzioni.cartella,
    notifiche,
  });
  commissioni.modiDellaCasa = modiDellaCasa;
  /* Lo storico del clima: ogni ora il ponte riassume i giorni chiusi che la
   * storia di Home Assistant ha ancora, e li tiene per il report del clima
   * anche quando la storia li ha dimenticati (`storico-del-clima.js`). */
  const storicoDelClima = new StoricoDelClima({
    cartella: opzioni.cartella,
    casa,
    configurazione,
    stati: (id) => notifiche.sentinella?.stati?.get(id) ?? null,
    /* Di che dispositivo e' ogni entita': per trovare i watt che uno split
     * pubblica da se' (`plancia/src/core/consumo-trovato-del-clima.js`). */
    registri,
    registro,
  });
  commissioni.storicoDelClima = storicoDelClima;
  /* Le automazioni: le esegue Home Assistant, che le ha fra le sue. Qui
   * l'elenco per la plancia, i salvataggi con l'API di Home Assistant, le
   * proposte, e gli avvisi «sul telefono» che le automazioni mandano con
   * l'evento `gdahome_avvisa` e che partono con la busta delle notifiche
   * (`automazioni.js`). */
  const automazioni = new Automazioni({
    cartella: opzioni.cartella,
    casa,
    configurazione,
    stati: () => notifiche.sentinella?.stati ?? null,
    notifiche,
    licenze,
    /* Per l'elenco e le proposte: le stanze dai registri, e le luci rimaste
     * accese con la casa vuota che l'assistente delle notifiche conta gia'. */
    registri,
    luciConCasaVuota: () => notifiche.sentinella?.capire?.dati?.luci ?? null,
    registro,
  });
  commissioni.automazioni = automazioni;
  /* Le integrazioni, i dispositivi e gli aiutanti di Home Assistant, per
   * l'app: solo chi amministra, solo Premium (`integrazioni.js`,
   * `aiutanti.js`). */
  const integrazioni = new Integrazioni({ casa, licenze, registro });
  commissioni.integrazioni = integrazioni;
  commissioni.aiutanti = new Aiutanti({ casa, licenze, integrazioni, registro });
  /* La centrale Tecnoalarm, dal Config della Sicurezza: l'integrazione viaggia
   * nell'add-on e si copia in casa solo a chi la chiede; quella gia' copiata
   * si tiene al passo con l'add-on (`centrale-tecnoalarm.js`). */
  const tecnoalarm = new CentraleTecnoalarm({ casa, aggiornamenti, registro });
  if (opzioni.integrazioniDaSole) tecnoalarm.seguiLAddon();
  else tecnoalarm.aggiornaSeNostra();
  commissioni.tecnoalarm = tecnoalarm;
  /* E le centrali delle altre marche: la seconda integrazione nostra, per la
   * stessa strada (`ponte/antifurto/*`). */
  const antifurto = centraleAntifurto({ casa, aggiornamenti, registro });
  if (opzioni.integrazioniDaSole) antifurto.seguiLAddon();
  else antifurto.aggiornaSeNostra();
  commissioni.antifurto = antifurto;
  /* E l'integrazione GdANav, la stessa dell'app: dal Config di «Auto e
   * viaggi» (`ponte/gdanav/*`), e al passo con l'add-on una volta in casa. */
  const gdanav = integrazioneGdanav({ casa, aggiornamenti, registro });
  if (opzioni.integrazioniDaSole) gdanav.seguiLAddon();
  else gdanav.aggiornaSeNostra();
  commissioni.gdanav = gdanav;
  /* E quella dei processori audio, dal Config del pannello a muro
   * (`ponte/audio/*`). */
  const audio = integrazioneAudio({ casa, aggiornamenti, registro });
  if (opzioni.integrazioniDaSole) audio.seguiLAddon();
  else audio.aggiornaSeNostra();
  commissioni.audio = audio;
  /* E GdAAuto, l'auto letta dall'account del costruttore: dal Config di
   * «Auto e viaggi» (`ponte/gdaauto/*`). */
  const gdaauto = integrazioneGdaauto({ casa, aggiornamenti, registro });
  if (opzioni.integrazioniDaSole) gdaauto.seguiLAddon();
  else gdaauto.aggiornaSeNostra();
  commissioni.gdaauto = gdaauto;
  /* «Integrazioni», in cima al Config: le nostre qui sopra e quelle di Home
   * Assistant, per famiglia (`ponte/collega/*`). */
  commissioni.collega = new Collega({
    casa,
    integrazioni,
    nostre: { gdaauto, gdanav, tecnoalarm, antifurto, audio },
    registro,
  });
  /* «Deve viaggiare nell'add-on, non aggiornamento separato.» Quelle che chi
   * amministra ha fatto prendere in carico all'add-on restano nostre anche se
   * HACS le riscrive o le toglie: si guarda ogni minuto, ed e' un'occhiata a
   * un file finche' non c'e' niente da fare (`riprendiSeInCarico`). */
  const portate = [tecnoalarm, antifurto, gdanav, audio, gdaauto];
  const tieniInCarico = () => {
    for (const una of portate) void una.riprendiSeInCarico();
  };
  tieniInCarico();
  /* «Quando si aggiorna l'add-on devono aggiornarsi anche tutte le
   * integrazioni, automaticamente.» La copia nuova Home Assistant la carica
   * solo ripartendo: lo si riavvia da qui, una volta, quando una di quelle in
   * uso e' cambiata (`RiavvioPerLeIntegrazioni`). Chi non lo vuole spegne la
   * casella «integrazioni_da_sole» della scheda dell'add-on. */
  const riavvioPerLeIntegrazioni = new RiavvioPerLeIntegrazioni({
    casa,
    integrazioni: portate,
    riavvia: () => aggiornamenti.riavvia(),
    registro,
  });
  setInterval(() => {
    tieniInCarico();
    if (opzioni.integrazioniDaSole) void riavvioPerLeIntegrazioni.guarda();
  }, 60_000).unref();
  /* «Cosa c'e' in casa» nel config: lo sa l'assistente delle notifiche. */
  commissioni.notifiche = notifiche;
  /* Una casa di prova fatta prima di un riavvio vale ancora: al centralino
   * la si ridice appena il filo e' su. */
  const provaViva = casaDiProva.viva();
  if (provaViva) chiamata.apriLaProva(impronta(provaViva.codice), provaViva.scadeIl);
  /* Il gettone al centralino: appena entrati, e a ogni rinnovo. Con le
   * licenze spente non si dice niente, e il filo e' quello di sempre. */
  if (licenze.attive) {
    /* E accanto quello della gdanav della casa: il centralino lo tiene solo
     * per dire di ricontrollare quando il quadro la toglie. */
    const diLaLicenza = () =>
      chiamata.diLaLicenza(licenze.gettonePerIlCentralino, licenze.gettoneGdanavPerIlCentralino);
    diLaLicenza();
    licenze.on("cambio", diLaLicenza);
    /* Una licenza tolta: il centralino lo sa dal quadro e lo dice qui, e la
     * casa richiede subito la sua licenza (`chiamata.js`). */
    chiamata.alRicontrollo = () => licenze.richiamata();
    /* E la ricevuta di chi compra fuori casa, che il centralino gira qui:
     * passa solo se l'ha firmata un telefono abbinato (`ricevuta-da-fuori.js`). */
    chiamata.alRicevere = (corpo) =>
      laRicevutaDaFuori(corpo, { casa: identita.casa, dispositivi, licenze });
  }
  /* E qui il postino riceve da dove prendere i suoi numeri.
   *
   * Si monta adesso e non insieme a lui perche' gli serve la **chiamata**, che
   * nasce qui sotto: e' guardando quel filo che il rapporto sa dire se questa
   * casa vede fuori — la prova piu' onesta che esista, non un ping a un
   * indirizzo scelto da noi ma la cosa vera che deve funzionare. Stessa strada
   * del Ritorno delle commissioni, e per lo stesso motivo. */
  postino.fabbrica = fabbricaIlRapporto({
    identita,
    casa,
    ferro,
    registri,
    aggiornamenti,
    /* Le icone vere degli aggiornamenti e le loro note intere, per il quadro.
     *
     * Le scarica il ponte — dal Supervisor per un add-on, dai marchi per
     * un'integrazione — esattamente come fa per l'app. Non finiscono in ogni
     * rapporto: e' il quadro a dire quali non ha, e partono solo quelle. Il
     * perche' sta in cima a `segni.js`. */
    segni: new Segni({
      aggiornamenti,
      casa,
      registro,
      /* L'icona che sta in casa si chiede per **la stessa strada dell'app**, e
       * non se ne apre una seconda accanto: due strade per la stessa icona
       * vuol dire due schermi che ne mostrano una sola, ed e' successo — nel
       * cruscotto restavano le letterine mentre nell'app le icone c'erano. */
      ilLogoDiCasa: (entita) =>
        commissioni.rispondi(
          { id: null, type: "ponte/aggiornamenti/logo", entity_id: entita },
          { dalPonte: true },
        ),
    }),
    segniChiesti: () => postino.segniChiesti,
    lavori,
    manutenzione: opzioni.manutenzione,
    configurazionePlancia: () => opzioni.configurazionePlancia === true,
    marchioDellInstallatore: opzioni.marchioDellInstallatore === true,
    plance,
    configurazione,
    dispositivi,
    /* La licenza come la vede la casa, accanto ai telefoni: il quadro la
     * scrive nella vista «per casa» della Gestione. */
    licenza: () => (!licenze.attive ? "spente" : licenze.premium ? "premium" : "base"),
    chiamata,
    versioni: {
      ponte: opzioni.versione,
      plancia: plancia.cE ? plancia.provenienza.versione : "",
    },
    ogni: opzioni.quadroOgni,
    registro,
  });

  const app = costruisciLaPortaDellApp({
    portiere,
    registro,
    /* Su quali reti sta questa casa, per dire se un telefono e' in casa
     * (`da-casa.js`): lo sa il Supervisor, e lo chiede gia' il Ritorno. */
    reteDiCasa: () => ritorno.reteDiCasa(),
    /* I file — dell'app e della plancia — anche da questa porta: e' l'unica
     * che si raggiunge dalla rete di casa, ed e' quella che fa aprire gdahome
     * in un browser senza fare il giro del centralino. La pagina della
     * plancia, col suo cancello, resta dall'altra parte. */
    cartellaDellApp: opzioni.app,
    plancia,
  });
  const console_ = costruisciLaConsole({
    ponte,
    casa,
    /* Cos'ha trovato guardando la rete Zigbee: la console lo scrive, cosi'
     * chi la voce «Zigbee» nell'app non la vede sa perche'. */
    zigbee,
    dispositivi,
    abbinamento,
    /* La casa di prova: la scheda per farla, rimostrarla e revocarla. */
    casaDiProva,
    opzioni,
    registro,
    chiamata,
    identita,
    /* Anche la console ha bisogno di sapere dove si trova questa casa: nel
     * QR code ci va scritto dentro, cosi' chi lo inquadra non deve
     * cercare niente. */
    ritorno,
    /* Da dove viene la plancia che questo ponte serve: la console lo dice,
     * cosi' chi si chiede se sia quella originale ha la risposta li'. */
    plancia,
    /* E quante plance ha questa casa: la scheda dell'add-on e' il posto dove
     * se ne aggiunge una, come in Home Assistant si aggiunge una seconda
     * istanza dell'integrazione. */
    plance,
    /* E chi c'e' in casa: le spunte di «chi la vede», e la risposta a
     * «amministra?» per le plance riservate a chi amministra. */
    utenti,
    /* La chat di assistenza: alla console serve per dire se questa casa
     * risponde, che e' l'unico modo di sapere che la chiave e' arrivata. */
    chat,
    /* E com'e' andata a metterle fra le «Plance» di Home Assistant: la scheda
     * dell'add-on e' il posto dove si guarda quando una voce nella barra
     * laterale non c'e'. */
    planceInCasa,
    configurazione,
    /* Le commissioni servono anche qui: la plancia servita dentro Home
     * Assistant chiede al ponte le stesse cose che gli chiede quella dentro
     * l'app, e le fa lo stesso oggetto. */
    commissioni,
    /* E le foto caricate dalla plancia: da dentro Home Assistant si chiedono
     * per indirizzo, a questa porta (#711). */
    foto,
    /* Il rapporto al quadro, e come farla smettere: la scheda «Il quadro»
     * fa leggere l'ultima spedita parola per parola, e ha li' il tasto. */
    postino,
    ferro,
    /* Se c'e' una versione nuova del ponte, e il bottone per portarsela
     * dentro: l'unico posto da cui chi non ha un computer puo' aggiornare. */
    aggiornamento,
    /* Le licenze, per la scheda «Licenza»: com'e' messa la casa, e la
     * casella del codice regalo. */
    licenze,
    /* I pannelli a muro: la linguetta «Pannelli a muro» e i suoi comandi. */
    pannelli,
    cartellaDellaConsole: opzioni.console,
    /* Da dove arriva l'ingress del Supervisor: l'unico che puo' bussare alla
     * console. Nelle prove e' `127.0.0.1`; nell'add-on non si cambia. */
    proxyDellIngress: opzioni.proxyDellIngress ?? [PROXY_DELL_INGRESS],
    /* E gdahome da aprire in un browser, se questo add-on se la porta dietro.
     * E' il link: chi ha l'add-on ha gia' l'app, e non deve installare
     * niente da nessuna parte. */
    cartellaDellApp: opzioni.app,
  });

  /* Prima la porta della console: e' quella da cui Home Assistant apre la
   * plancia e la configurazione (l'ingress). «Da ieri non mi fa piu'
   * accedere: 502 Bad Gateway»: l'add-on gira con la rete della macchina
   * (`host_network`), e se la porta dell'app (8098, si sceglie nella scheda)
   * la tiene gia' un altro programma, `listen` fallisce. Prima quella si
   * apriva per prima: l'avvio si fermava li', la console non si apriva mai, e
   * Home Assistant — col ponte acceso ma muto — diceva 502 per sempre. Ora la
   * console si apre comunque, e la porta dell'app si riprova da sola. */
  /* Se l'avvio cade piu' avanti, queste porte vanno chiuse: tenute aperte da
   * un avvio a meta', il tentativo dopo le trovava «gia' in uso» e il ponte
   * girava in tondo per sempre (vedi `chiudiLeAperte`). */
  aperteDallAvvio.push(console_, app);
  await ascolta(console_, opzioni.portaDellaConsole);
  let riprovaLaPorta = null;
  try {
    await ascolta(app, opzioni.portaDellApp);
  } catch (errore) {
    registro.attenzione(laPortaNonSiApre(opzioni.portaDellApp, errore));
    riprovaLaPorta = setInterval(() => {
      ascolta(app, opzioni.portaDellApp)
        .then(() => {
          clearInterval(riprovaLaPorta);
          riprovaLaPorta = null;
          registro.info(`la porta dell'app ${opzioni.portaDellApp} ora si e' aperta`);
        })
        .catch(() => {});
    }, 30_000);
    riprovaLaPorta.unref?.();
  }

  /* La porta vera, non quella chiesta: sono la stessa cosa quando l'add-on
   * gira, ma nelle prove si chiede la zero e la sceglie il sistema, e un
   * indirizzo con dentro la porta zero non porterebbe da nessuna parte. */
  ritorno.porta = app.address()?.port || opzioni.portaDellApp;
  /* E la rete di casa si chiede subito, con la porta giusta: il primo
   * telefono che bussa la trova gia' saputa. */
  void ritorno.indirizzi();

  registro.info(`la porta dell'app e' la ${opzioni.portaDellApp}`);
  /* Una riga sola, e solo dove serve: la chiave della console ce l'ha una
   * installazione al mondo, e chi l'ha appena messa deve poter leggere da
   * qualche parte che e' arrivata. Della chiave non si dice niente — si dice
   * che c'e'. */
  if (chat.eLaConsole) registro.info("la console dell'assistenza e' accesa");
  registro.info(`${dispositivi.quanti()} dispositivi abbinati`);

  chiamata.avvia();
  telefoniAlTramite.parti();
  void notifiche.parti();
  viaggi.parti();
  ricaricaDiNotte.parti();
  internetCaduto.parti();
  luciDiNatale.parti();
  modiDellaCasa.parti();
  storicoDelClima.parti();
  automazioni.parti();
  postino.parti();
  /* Separata dal rapporto, e non per caso: il rapporto resta spento di serie,
   * e le licenze non ne hanno bisogno. Manda solo chi e' la casa. */
  licenze.parti();
  versioneMinima.parti();
  ultimeDellApp.parti();

  const saluto = await casa.saluta();
  if (saluto.viva) registro.info("Home Assistant risponde");
  else registro.attenzione(`Home Assistant non risponde: ${saluto.perche}`);

  /* E che rete Zigbee c'e' in questa casa.
   *
   * Qui e non solo nella console: la console il suo riquadro lo riempiva
   * soltanto **dopo** che qualcuno avesse aperto la schermata Zigbee nell'app,
   * e chi quella schermata non ce l'ha — perche' la voce nel menu non compare,
   * che e' la domanda — non poteva aprirla per sapere perche' non compare.
   *
   * Non si aspetta: sono due secondi di posta, e se la casa sta ancora
   * partendo si riguarda da se' fra mezzo minuto. */
  void zigbee.dilloAlRegistro();

  /* Le voci fra le Plance.
   *
   * Non si aspetta, e si riprova: all'avvio dell'add-on Home Assistant sta
   * spesso ancora partendo, e i comandi di Lovelace arrivano a nessuno.
   * Aspettare qui vorrebbe dire tenere giu' il ponte — l'app e la plancia
   * funzionano comunque — e non riprovare vorrebbe dire una voce che compare
   * solo al riavvio dopo. */
  void planceInCasa.sistemaConCalma().then(() => planceInCasa.sorveglia());

  /* La voce «Cruscotto», per chi gli impianti li monta.
   *
   * Si dice **anche quando l'interruttore e' spento**: e' l'unico modo perche'
   * spegnendolo la voce sparisca subito invece che al riavvio dopo. E non si
   * aspetta, per lo stesso motivo delle Plance qui sopra — all'accensione
   * l'integrazione i suoi comandi non li ha ancora registrati, e una voce di
   * menu non vale il ritardo di tutto il resto. */
  const leVoci = [
    { quale: IL_CRUSCOTTO, acceso: opzioni.installatore, chiave: opzioni.chiaveDelCruscotto },
    { quale: LA_GESTIONE, acceso: opzioni.gestore, chiave: opzioni.chiaveDellaGestione },
  ].map(
    ({ quale, acceso, chiave }) =>
      new VoceNellaBarra({ casa, quale, acceso, chiave, quadro: QUADRO_DI_DIFETTO, registro }),
  );
  for (const una of leVoci) void una.dilloConCalma();

  const giro = setInterval(() => {
    const andati = dispositivi.potatura();
    if (andati) registro.info(`${andati} dispositivi tolti perche' spariti da troppo tempo`);
  }, POTATURA);
  giro.unref?.();

  /* Lo spazzino della casa di prova. Alla scadenza il codice smette di
   * valere da solo; qui lo si toglie dal disco e dal centralino, e si
   * chiudono i fili dei telefoni entrati con lui, che dalla stessa ora non
   * valgono piu'. */
  const spazzino = setInterval(() => {
    try {
      if (casaDiProva.scaduta()) {
        casaDiProva.togli();
        chiamata.chiudiLaProva();
        registro.info("la casa di prova e' scaduta");
      }
      /* Gli inviti degli ospiti scaduti; i loro telefoni escono qui sotto,
       * con quelli di prova: hanno anche loro il `finoA`. */
      ospiti.spazza();
      const usciti = dispositivi.viaQuelliDiProva();
      for (const id of usciti) ponte.scollega(id);
      if (usciti.length) {
        registro.info(`${usciti.length} telefoni di prova o di ospiti usciti alla scadenza`);
      }
    } catch (errore) {
      registro.errore(`lo spazzino della casa di prova: ${errore?.message || errore}`);
    }
  }, SPAZZINO_DELLA_PROVA);
  spazzino.unref?.();

  /* Chi era entrato da fuori con Premium, quando la casa torna Base: fuori
   * anche lui, e non solo chi bussa dopo (`ponte.js`, `chiudiQuelliDaFuori`).
   * Subito quando la licenza cambia, e ogni minuto per il gettone che scade
   * senza che nessuno dica niente. */
  const fuoriQuelliDaFuori = () => {
    try {
      if (!licenze.soloDaCasa) return;
      const quanti = ponte.chiudiQuelliDaFuori();
      if (quanti) registro.info(`${quanti} telefoni fuori casa chiusi: GdAHome Base`);
    } catch (errore) {
      registro.errore(`i telefoni fuori casa: ${errore?.message || errore}`);
    }
  };
  licenze.on("cambio", fuoriQuelliDaFuori);

  /* Con Base i telefoni sono due, sempre: chi e' di troppo si stacca
   * davvero, e restano i due usati piu' di recente (`dispositivi.js`,
   * `tieniIPiuRecenti`). Quando la licenza cambia, a ogni minuto (un gettone
   * che scade non lo dice nessuno) e dopo ogni abbinamento. Mai prima che
   * il quadro sia stato chiesto almeno una volta: appena acceso, «Base» puo'
   * voler dire «non ancora letta», e una casa Premium non perde i telefoni
   * per un riavvio. Con Premium e a licenze spente non fa niente. */
  const dueTelefoniConBase = () => {
    try {
      const via = telefoniOltreBase({ licenze, dispositivi, ponte });
      if (via.length) {
        registro.info(
          `${via.length} telefoni staccati: con GdAHome Base restano i ${dispositivi.massimi} usati più di recente`,
        );
      }
    } catch (errore) {
      registro.errore(`i telefoni di Base: ${errore?.message || errore}`);
    }
  };
  licenze.on("cambio", dueTelefoniConBase);
  dispositivi.dopoLAbbinamento = dueTelefoniConBase;
  const sentinellaDiFuori = setInterval(() => {
    fuoriQuelliDaFuori();
    dueTelefoniConBase();
  }, 60 * 1000);
  sentinellaDiFuori.unref?.();

  const abbassa = async () => {
    registro.info("il ponte si abbassa");
    planceInCasa.smettiDiSorvegliare();
    for (const una of leVoci) una.ferma();
    clearInterval(giro);
    clearInterval(spazzino);
    clearInterval(sentinellaDiFuori);
    telefoniAlTramite.ferma();
    chiamata.spegni();
    notifiche.ferma();
    viaggi.ferma();
    fornitori.ferma();
    ilCorpo.ferma();
    ricaricaDiNotte.ferma();
    internetCaduto.ferma();
    luciDiNatale.ferma();
    modiDellaCasa.ferma();
    storicoDelClima.ferma();
    automazioni.ferma();
    postino.ferma();
    licenze.ferma();
    versioneMinima.ferma();
    ultimeDellApp.ferma();
    ponte.chiudiTutto();
    spegnimento.chiudi();
    zigbee.spegni();
    casa.chiudiIlFiloMio();
    if (riprovaLaPorta) clearInterval(riprovaLaPorta);
    await Promise.all([app.listening ? chiudi(app) : null, chiudi(console_)]);
  };

  return {
    ponte,
    portiere,
    dispositivi,
    abbinamento,
    casaDiProva,
    ospiti,
    casa,
    identita,
    chiamata,
    notifiche,
    viaggi,
    ricaricaDiNotte,
    internetCaduto,
    luciDiNatale,
    modiDellaCasa,
    storicoDelClima,
    automazioni,
    ritorno,
    registro,
    postino,
    licenze,
    versioneMinima,
    app,
    console: console_,
    planceInCasa,
    abbassa,
  };
}

const ascolta = (server, porta) =>
  new Promise((riuscito, fallito) => {
    server.once("error", fallito);
    server.listen(porta, "0.0.0.0", () => {
      server.removeListener("error", fallito);
      riuscito(server);
    });
  });

const chiudi = (server) => new Promise((ok) => server.close(ok));

/* Le porte aperte dall'avvio in corso. Un avvio che cade dopo aver aperto la
 * console la lasciava aperta: il tentativo di mezzo minuto dopo trovava la
 * sua stessa porta «gia' in uso» (EADDRINUSE), cadeva di nuovo, e cosi' per
 * sempre — nemmeno la pagina del guasto riusciva a prenderla. */
const aperteDallAvvio = [];
async function chiudiLeAperte() {
  const aperte = aperteDallAvvio.splice(0);
  await Promise.all(aperte.map((server) => (server.listening ? chiudi(server) : null)));
}

/* Perche' una porta non si apre, detto a chi legge il registro. */
export function laPortaNonSiApre(porta, errore) {
  const codice = errore?.code || "";
  if (codice === "EADDRINUSE")
    return `la porta ${porta} e' gia' occupata da un altro programma sulla macchina di Home Assistant: l'app non puo' bussare qui finche' non si libera. Cambia «porta_app» nella configurazione dell'add-on, o spegni chi la tiene. Riprovo ogni 30 secondi.`;
  if (codice === "EACCES")
    return `la porta ${porta} non si puo' aprire (permesso negato): scegline un'altra in «porta_app». Riprovo ogni 30 secondi.`;
  return `la porta ${porta} non si apre: ${errore?.message || errore}. Riprovo ogni 30 secondi.`;
}

/* La pagina che dice perche' il ponte non e' partito. «502 Bad Gateway» non
 * dice niente a nessuno: col ponte caduto all'avvio, la porta della console
 * la tiene questa, e la plancia e la configurazione, aprendosi, dicono cosa e'
 * successo e che si riprova da solo. */
export function laPaginaDelGuasto(errore) {
  const detto = String(errore?.message || errore || "errore sconosciuto")
    .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])
    .slice(0, 600);
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="30"><title>GdAHome non e' partito</title><style>body{font:16px/1.5 system-ui,sans-serif;background:#0b1220;color:#e6ecf5;margin:0;display:grid;place-items:center;min-height:100vh}main{max-width:560px;padding:24px}h1{font-size:22px;margin:0 0 8px}code{display:block;background:#162033;padding:12px;border-radius:10px;white-space:pre-wrap;word-break:break-word;color:#f6b85c}p{color:#9fb0c8}</style></head><body><main><h1>GdAHome non e' partito</h1><p>L'add-on e' acceso ma non e' riuscito ad avviarsi. Riprova da solo ogni 30 secondi, e questa pagina si ricarica da sola.</p><code>${detto}</code><p>Il dettaglio completo e' nel registro dell'add-on: Impostazioni › Componenti aggiuntivi › GdAHome › Registro.</p></main></body></html>`;
}

/* Avviato a mano — cioe' dall'add-on — invece che importato da una prova. */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  /* Un errore che nessuno ha raccolto: si scrive, e si resta in piedi.
   *
   * Uscire sarebbe piu' pulito solo se qualcuno riaccendesse il ponte, e
   * nessuno lo fa: l'add-on non ha un `watchdog` — la porta dell'app si
   * sceglie nella scheda, e un controllo su una porta fissa fallirebbe sempre
   * per chi l'ha cambiata — e un ponte uscito resta spento finche' qualcuno
   * non se ne accorge. Meglio un errore scritto nel registro e le porte
   * aperte. Le domande storte che arrivano da fuori non devono comunque
   * arrivare fin qui: le ferma chi le riceve. */
  const scrivi = (come) => (errore) => {
    try {
      process.stderr.write(`[ponte] ${come}: ${errore?.stack || errore}\n`);
    } catch (_ancora) {
      /* Nemmeno il registro: non c'e' altro da fare. */
    }
  };
  process.on("uncaughtException", scrivi("errore non raccolto"));
  process.on("unhandledRejection", scrivi("promessa rifiutata senza nessuno che ascolta"));
  /* Se l'avvio cade, il ponte non resta acceso e muto: la porta della
   * console la tiene la pagina del guasto, e l'avvio si riprova. Prima un
   * errore qui veniva preso da `uncaughtException`, il processo restava vivo
   * senza porte, Home Assistant lo dava «avviato» e la barra laterale diceva
   * «502: Bad Gateway» per sempre. */
  let avviato = null;
  let guasto = null;
  /* La porta dell'ingress la sceglie il Supervisor (`ingress_port: 0`): con la
   * rete della macchina la 8099 puo' tenerla qualcun altro. */
  const { porta: portaDellaConsole, da: portaDa } = await chiediLaPortaDellaConsole();
  if (portaDa === "supervisor")
    process.stdout.write(
      `[ponte] la console e' sulla porta ${portaDellaConsole}, scelta dal Supervisor\n`,
    );
  const prova = async () => {
    try {
      if (guasto) {
        await chiudi(guasto);
        guasto = null;
      }
      avviato = await alzaIlPonte({ ...leggiLeOpzioni(), portaDellaConsole });
      aperteDallAvvio.length = 0;
    } catch (errore) {
      scrivi("il ponte non si e' alzato, riprovo fra 30 secondi")(errore);
      await chiudiLeAperte().catch(() => {});
      const pagina = laPaginaDelGuasto(errore);
      guasto = createServer((_domanda, risposta) => {
        risposta.writeHead(503, {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "retry-after": "30",
        });
        risposta.end(pagina);
      });
      await ascolta(guasto, portaDellaConsole).catch(() => {});
      setTimeout(prova, 30_000);
    }
  };
  await prova();
  for (const segnale of ["SIGTERM", "SIGINT"]) {
    process.on(segnale, () => {
      (avviato ? avviato.abbassa() : guasto ? chiudi(guasto) : Promise.resolve()).finally(() =>
        process.exit(0),
      );
    });
  }
}
