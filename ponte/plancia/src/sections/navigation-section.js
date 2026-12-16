import {
  cimaDiSistema,
  fondoDiSistema,
  fuoriDallaFinestra,
  inPixel,
  laCorniceNellaCima,
} from "../core/fondo-di-sistema.js";
import { disegnoGiaNellaCasella, haOggettoWidget, oggettoWidget } from "../core/oggetti-widget.js";
import { clean, doc, installStyle, root, t, senzaCadere } from "./shared.js";

const KEY = "__DASHBOARDMODERN_NAVIGATION_SECTION__";
const state = (root[KEY] ||= {
  installed: false,
  scroller: null,
  autoHide: 0,
  behaviour: false,
  barraScoperta: false,
  scadenza: 0,
  filtroInCoda: false,
  scopertaInCoda: false,
  scadutaLAttesa: false,
  riprove: 0,
  barraSorvegliata: null,
  sorvegliante: null,
  disegnoInCoda: false,
});

/* The dock is sized on its content (`width:max-content`), so with every section
 * enabled the thirteen tabs are wider than the screen and the ones past the
 * viewport edge were simply unreachable: the bar is centered and fixed, so the
 * page scroll never moves it. The tabs now live in their own scroll port with
 * wheel, drag, arrows and keyboard, and the port is capped to the viewport. */
const SCROLLER_CLASS = "dm-nav-scroll";
const ARROW_CLASS = "dm-nav-arrow";
const CAN_SCROLL_CLASS = "dm-nav-can-scroll";
const DRAGGING_CLASS = "dm-nav-dragging";
const DRAG_THRESHOLD = 6;
const EDGE = 2;

function installStyles() {
  installStyle(
    "dm-navigation-section-style",
    `
      /* Quanto si prende il sistema in fondo allo schermo (#249).
       *
       * «Nello smartphone la barra inferiore e' parzialmente coperta dai tasti
       * Android»: la barra sta a diciotto pixel dal fondo della pagina, e su un
       * telefono coi tre tasti quel fondo e' sotto di loro. Alzarla di un tanto
       * fisso avrebbe solo spostato il problema: su un telefono a gesti, su un
       * tablet o su un computer sarebbe rimasta sospesa per niente.
       *
       * Quanto alzarla lo dice il dispositivo, schermo per schermo, ed e' zero
       * dove non c'e' niente da scansare: la barra si alza esattamente di
       * quello che il sistema si e' preso e non di un pixel di piu'. Il valore
       * passa da una variabile cosi' che una prova possa fingere un telefono
       * coi tasti e guardare la barra spostarsi davvero. */
      :root{--dm-fondo-di-sistema:env(safe-area-inset-bottom,0px)}
      /* Il ☰ quando la Home non c'e': in alto a sinistra, sotto la barra del
       * telefono, come quello della testata della Home. La pagina scende di
       * quanto serve per non finirci sotto. */
      /* «Hamburger sballato deve essere come sta sulla home della plancia e
       * deve restare in alto. Non deve scendere.» Sta in cima alla pagina e
       * scorre via con lei, come la testata della Home: non resta sospeso
       * sopra le schede mentre si scorre. E ha le misure di quello della Home:
       * 48 sul computer, 34 sul telefono, allineato a dove sta la' (#62).
       * A scorrere e' il corpo, non il documento: «absolute» senza un corpo
       * posizionato si misura dalla finestra e resta fermo come «fixed».
       * Col corpo posizionato si misura dal corpo, e scorre con lui. */
      html.dm-col-menu-in-alto body{position:relative}
      body>.dm-menu-in-alto{position:absolute;top:calc(var(--gdahome-alto,env(safe-area-inset-top,0px)) + 11px);left:max(27px,env(safe-area-inset-left,0px));z-index:30;margin:0}
      body>.dm-menu-in-alto[hidden]{display:none!important}
      html.dm-col-menu-in-alto body>section.page{scroll-margin-top:70px}
      html.dm-col-menu-in-alto body>section.page.active{padding-top:66px!important}
      @media (max-width:768px){
        body>.dm-menu-in-alto{width:34px;height:34px;padding:0;border-radius:12px}
        html.dm-col-menu-in-alto body>section.page{scroll-margin-top:56px}
        html.dm-col-menu-in-alto body>section.page.active{padding-top:52px!important}
      }
      /* Con una voce sola la barra in basso non serve: non c'e' dove andare. */
      html.dm-barra-sola nav.tabs.bottom-nav-bar,html.dm-barra-sola #bottomNavHandle{display:none!important}
      /* La barra a riposo, quella tirata fuori e quella tenuta ferma: tutte e
       * tre misurano dal fondo, e tutte e tre devono scansare i tasti.
       *
       * Si prende il piu' grande dei due, e non si sommano. Prima erano
       * diciotto pixel **piu'** la fascia
       * di sistema, e quei diciotto restavano scoperti: fra la barra e i tasti
       * di Android c'era una striscia di pagina, e scorrendo ci si vedeva
       * passare dentro il contenuto. Sembrava una barra che galleggia sopra un
       * buco, e infatti la segnalazione diceva proprio cosi': «non mi piace
       * che se scorro si vede lo spazio vuoto sotto».
       *
       * Adesso la barra appoggia **sulla** fascia: dove il sistema si prende
       * qualcosa — i tre tasti di Android, la barretta dell'iPhone — la barra
       * gli sta appena sopra e non resta niente in mezzo. Dove non si prende
       * niente — un tablet, un computer, un telefono a gesti che dichiara zero
       * — restano gli otto pixel del minimo, perche' una barra tonda incollata
       * al bordo dello schermo sembra tagliata, non appoggiata. */
      nav.tabs.bottom-nav-bar.visible,
      body.cd-nav-fixed nav.tabs.bottom-nav-bar{
        bottom:max(8px, var(--dm-fondo-di-sistema))!important
      }
      /* Sul telefono la barra sta attaccata al fondo, larga quanto lo schermo.
       *
       * «Deve stare subito sopra la barra Android: non voglio vedere lo
       * spazio e le cose in mezzo della dashboard.» Galleggiando a otto pixel
       * dal fondo, coi margini ai lati, sotto e accanto si vedevano passare le
       * card. Qui la barra appoggia sul fondo, piatta sotto e tonda sopra, e
       * la fascia del sistema — i tasti di Android, la barretta dell'iPhone —
       * la riempie lei col suo fondo invece di lasciarla alla pagina. */
      /* Con «html:root body» davanti: il foglio della plancia di prima, sui
       * telefoni (html.dm-touch-navigation), ha
       * «html.dm-touch-navigation nav.tabs.bottom-nav-bar.visible» con
       * translateX(-50%) e un peso piu' alto di questa regola: «barra fissa e
       * si sballa completamente» — usciva per meta' a sinistra e staccata di
       * 18 pixel dal fondo. Cosi' vince sempre questa. */
      @media (max-width:820px){
        html:root body nav.tabs.bottom-nav-bar.visible,
        html:root body.cd-nav-fixed nav.tabs.bottom-nav-bar{
          bottom:0!important;left:0!important;right:0!important;
          transform:none!important;width:auto!important;max-width:none!important;
          border-radius:24px 24px 0 0!important;
          padding-bottom:calc(6px + var(--dm-fondo-di-sistema))!important
        }
      }
      /* E attaccata anche sul telefono che si apre.
       *
       * «Ho un Samsung Z Fold: da chiuso la navbar e' allineata bene sotto,
       * quando apro lo schermo si alza.» Aperto, lo schermo supera gli 820
       * pixel e la regola qui sopra smetteva di valere: tornava quella della
       * plancia di prima per i tablet, sospesa a diciotto pixel dal fondo e
       * stretta in mezzo, con le card che le passavano sotto. Quello che conta
       * non e' la larghezza ma il dito: chi tocca lo schermo ha la barra
       * attaccata al fondo, piegato o aperto, telefono o tablet. */
      html.dm-touch-navigation:root body nav.tabs.bottom-nav-bar.visible,
      html.dm-touch-navigation:root body.cd-nav-fixed nav.tabs.bottom-nav-bar{
        bottom:0!important;left:0!important;right:0!important;
        transform:none!important;width:auto!important;max-width:none!important;
        border-radius:24px 24px 0 0!important;
        padding-bottom:calc(6px + var(--dm-fondo-di-sistema))!important
      }
      @media (hover:none) and (pointer:coarse){
        html:root body nav.tabs.bottom-nav-bar.visible,
        html:root body.cd-nav-fixed nav.tabs.bottom-nav-bar{
          bottom:0!important;left:0!important;right:0!important;
          transform:none!important;width:auto!important;max-width:none!important;
          border-radius:24px 24px 0 0!important;
          padding-bottom:calc(6px + var(--dm-fondo-di-sistema))!important
        }
      }
      /* E lo spazio sotto l'ultima card cresce insieme alla barra.
       *
       * Chiesto in revisione: la barra ferma si alza dell'inset, ma lo spazio
       * riservato in fondo alla pagina restava quello di prima — cosi' la barra
       * si mangiava proprio la distanza che serviva a non coprire l'ultima
       * card, e piu' alta e' la fascia di sistema piu' grande era la
       * sovrapposizione. */
      /* E non basta lo spazio: serve che chi porta una cosa in vista si fermi
       * prima della barra. La proprieta' scroll-padding-bottom dice al browser
       * dove finisce la parte utile della finestra, cosi' un tasto raggiunto
       * da un salto, dalla tastiera o da un giro di scrollIntoView si ferma
       * sopra la barra invece che sotto — dove si vede ma non si preme. */
      body.cd-nav-fixed{
        padding-bottom:calc(112px + var(--dm-fondo-di-sistema))!important;
        scroll-padding-bottom:calc(112px + var(--dm-fondo-di-sistema))!important
      }
      /* E la maniglia che tira fuori la barra, che sta ancora piu' in basso:
       * se resta sotto i tasti non la si prende nemmeno. */
      .bottom-nav-handle{bottom:calc(6px + var(--dm-fondo-di-sistema))!important}
      nav.tabs.bottom-nav-bar.visible ~ .bottom-nav-handle,
      body.nav-visible .bottom-nav-handle{
        bottom:calc(90px + var(--dm-fondo-di-sistema))!important
      }
      .bottom-nav-bar{isolation:isolate!important}
      /* Col tema chiaro la barra in vista e' **piena**.
       *
       * Il tema scuro la sfoca — «blur(18px)», qui sotto — e quello che ci
       * passa dietro diventa una macchia. Il chiaro non l'ha mai sfocata: sta
       * a rgba(255,255,255,.92), e quell'otto per cento e' testo **nitido**.
       * Sul telefono la barra e' ritirata e non si vede; su un tablet sta
       * sempre in fondo, e sotto di lei si leggevano i titoli delle tessere —
       * «TEMPERATURA», «AUTO», «BATTERIE» — in filigrana sopra i suoi. Non
       * sembra una barra di vetro: sembra una barra rotta.
       *
       * Piena e non sfocata: una sfocatura a schermo intero il browser la
       * ricompone a ogni scorrimento, ed e' proprio il costo che questa
       * plancia si e' levata di mezzo. Dal fondo della pagina la barra la
       * staccano l'ombra e il suo bordo chiaro, che ci sono gia'.
       *
       * Solo quando e' in vista: tirata fuori, o tenuta ferma da chi l'ha
       * scelta cosi' nella Config. Ritirata resta come era.
       *
       * ── E la sfocatura, che era rimasta accesa sotto un fondo pieno ──────
       *
       * Di quel «piena e non sfocata» era stata fatta la prima meta': il fondo
       * era diventato opaco, e la sfocatura del vetro — blur(42px) con
       * saturate(170%) — era rimasta dov'era. Un vetro smerigliato dietro un
       * muro: il browser la calcolava lo stesso, e poi la copriva.
       *
       * Non e' un calcolo qualunque. Sfocare quello che sta dietro vuol dire
       * rifarlo **ogni volta che dietro si muove qualcosa**, e dietro c'e' lo
       * sfondo animato: due macchie da sessanta e cinquanta per cento dello
       * schermo, sfocate cento punti, che si muovono per sempre. Sfocatura
       * ricalcolata a ogni fotogramma per niente, anche a dito fermo, anche su
       * una pagina che non si tocca da un'ora.
       *
       * Non l'aveva mai tolta nessuno perche' la leva d'emergenza — «Plancia
       * leggera» — non ci arrivava: scrive una stella con dentro
       * backdrop-filter none, e una stella perde contro un selettore vero
       * anche fra due important.
       *
       * Qui si toglie dove il fondo e' pieno, cioe' dove non si vedeva. La
       * barra ritirata resta come era: quella la spegne gia' il risparmio di
       * beta5, e rifarlo sarebbe rifare una cosa fatta. */
      nav.tabs.bottom-nav-bar.visible,
      body.cd-nav-fixed nav.tabs.bottom-nav-bar{
        background:#fff!important;
        backdrop-filter:none!important;
        -webkit-backdrop-filter:none!important}
      html[data-theme="dark"] nav.tabs.bottom-nav-bar.visible,
      html.dark nav.tabs.bottom-nav-bar.visible,
      body[data-theme="dark"] nav.tabs.bottom-nav-bar.visible,
      body.dark nav.tabs.bottom-nav-bar.visible,
      html[data-theme="dark"] body.cd-nav-fixed nav.tabs.bottom-nav-bar,
      html.dark body.cd-nav-fixed nav.tabs.bottom-nav-bar,
      body[data-theme="dark"].cd-nav-fixed nav.tabs.bottom-nav-bar,
      body.dark.cd-nav-fixed nav.tabs.bottom-nav-bar{
        background:#131c30!important;
        backdrop-filter:none!important;
        -webkit-backdrop-filter:none!important}
      /* «Le icone sono poco leggibili, troppo chiare»: la voce a riposo
       * portava questo grigio al 70% di opacita', che sul bianco della barra
       * fa tre a uno — sotto la soglia di leggibilita'. Piu' scuro e quasi
       * pieno ne fa cinque e nove, e la voce aperta resta distinguibile lo
       * stesso: la stacca il fondo scuro della sua pastiglia, non lo
       * sbiadimento delle altre. */
      /* I selettori portano "nav.tabs" davanti perche' il foglio del guscio
       * scrive "nav.tabs.bottom-nav-bar .tab .text{opacity:.7!important}":
       * senza quel prefisso questa regola perde, e infatti perdeva. */
      nav.tabs.bottom-nav-bar .tab{color:#3d4d66!important}
      html[data-theme="dark"] nav.tabs.bottom-nav-bar .tab,html.dark nav.tabs.bottom-nav-bar .tab,body[data-theme="dark"] nav.tabs.bottom-nav-bar .tab,body.dark nav.tabs.bottom-nav-bar .tab,.dark nav.tabs.bottom-nav-bar .tab{color:#cbd5e1!important}
      nav.tabs.bottom-nav-bar .tab .icon,nav.tabs.bottom-nav-bar .tab .text{opacity:.96!important;transition:opacity .16s ease,color .16s ease!important}
      /* Il disegno di casa sta nella casella del simbolo, alla sua misura.
       *
       * Il guscio spegneva i simboli con grayscale(1) e opacita' a meta': era una
       * regola scritta per le emoji, e sui disegni li sbiadiva fino a farli
       * sparire. Le voci a riposo restano spente — e' cosi' che si vede
       * qual e' quella aperta — ma abbastanza da riconoscerle; quella aperta
       * torna a colori pieni. */
      .bottom-nav-bar .tab .icon>.dm-oggetto{width:24px;height:24px;display:block;margin:0 auto}
      /* Nessun filtro sulle caselle della barra (#8).
       *
       * Il guscio spegne i simboli a riposo con «grayscale(1) opacity(0.5)»,
       * e qui c'era un velo piu' leggero per i disegni di casa — un accenno
       * di grigio, dopo che due veli sommati avevano dato il «troppo chiare».
       * Su iPhone pero' le icone della barra restavano TRASPARENTI: il posto
       * c'era, il nome sotto pure, e in mezzo niente; tornavano tutte insieme
       * dopo qualche secondo, o scorrendo. Portare le sfumature dentro ogni
       * disegno (#304) non e' bastato, e il video guardato fotogramma per
       * fotogramma dice perche': mancavano anche le EMOJI, che sfumature non
       * ne hanno. Quello che le caselle vuote avevano in comune, e i nomi
       * sotto no, era il filtro: su WebKit un elemento con un filtro dentro
       * una barra che scorre diventa un livello a se', e quel livello si
       * ridipinge quando gli pare.
       *
       * Quindi niente filtro, in nessun tema e su nessuna casella — nemmeno
       * quello del guscio, che questa regola batte per specificita' (la
       * classe nominata due volte, come per le tavolozze qui sotto) e per
       * ordine. Le voci a riposo restano appena spente per opacita', che
       * non fa nascere livelli; a dire qual e' la voce aperta ci pensano il
       * fondo della pastiglia e il nome, che sono segnali piu' forti di uno
       * sbiadimento. */
      nav.tabs.bottom-nav-bar.bottom-nav-bar .tab .icon{filter:none!important}
      .bottom-nav-bar .tab.active{color:var(--text,#0f172a)!important}
      nav.tabs.bottom-nav-bar .tab.active .icon,nav.tabs.bottom-nav-bar .tab.active .text{opacity:1!important}
      html[data-theme="dark"] .bottom-nav-bar,html.dark .bottom-nav-bar,body[data-theme="dark"] .bottom-nav-bar,body.dark .bottom-nav-bar,.dark .bottom-nav-bar{background:rgba(19,28,48,.94)!important;border-color:#40506f!important;box-shadow:0 14px 38px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.07)!important;backdrop-filter:blur(18px)!important;-webkit-backdrop-filter:blur(18px)!important}
      html[data-theme="dark"] .bottom-nav-bar .tab,html.dark .bottom-nav-bar .tab,body[data-theme="dark"] .bottom-nav-bar .tab,body.dark .bottom-nav-bar .tab,.dark .bottom-nav-bar .tab{color:#cbd5e1!important}
      html[data-theme="dark"] .bottom-nav-bar .tab .text,html.dark .bottom-nav-bar .tab .text,body[data-theme="dark"] .bottom-nav-bar .tab .text,body.dark .bottom-nav-bar .tab .text,.dark .bottom-nav-bar .tab .text{color:#cbd5e1!important;opacity:.92!important;text-shadow:0 1px 2px rgba(0,0,0,.35)!important}
      html[data-theme="dark"] .bottom-nav-bar .tab .icon,html.dark .bottom-nav-bar .tab .icon,body[data-theme="dark"] .bottom-nav-bar .tab .icon,body.dark .bottom-nav-bar .tab .icon,.dark .bottom-nav-bar .tab .icon{opacity:.96!important;filter:none!important}
      html[data-theme="dark"] .bottom-nav-bar .tab.active,html.dark .bottom-nav-bar .tab.active,body[data-theme="dark"] .bottom-nav-bar .tab.active,body.dark .bottom-nav-bar .tab.active,.dark .bottom-nav-bar .tab.active{background:#25324b!important;color:#fff!important;border-color:#52627f!important;box-shadow:0 8px 20px rgba(0,0,0,.28)!important}
      html[data-theme="dark"] .bottom-nav-bar .tab.active .text,html.dark .bottom-nav-bar .tab.active .text,body[data-theme="dark"] .bottom-nav-bar .tab.active .text,body.dark .bottom-nav-bar .tab.active .text,.dark .bottom-nav-bar .tab.active .text{color:#fff!important;opacity:1!important}
      @media(max-width:640px){.bottom-nav-bar .tab .text{font-weight:800!important}.bottom-nav-bar .tab{min-width:54px!important}}
      /* La barra su un tablet: i disegni alla loro misura vera, e il nome che
       * si legge.
       *
       * Le misure di serie sono quelle di un telefono tenuto in mano: il
       * disegno di una sezione sta in ventiquattro punti e il suo nome e'
       * scritto in **nove**. Su un tablet in orizzontale, a mezzo metro dagli
       * occhi, quei nove punti sono una riga grigia che si indovina — e il
       * disegno e' il pezzo che dice qual e' la sezione.
       *
       * I disegni sono SVG col riquadro «0 0 32»: portarli a trentadue non e'
       * ingrandirli, e' **smetterli di rimpicciolire**. Quello che si vede
       * cambia piu' di quanto dica il numero, perche' una figura fitta
       * schiacciata a tre quarti perde le linee sottili.
       *
       * E la spaziatura si stringe per fare posto: i fianchi della pastiglia
       * da quattordici a dodici e lo spazio fra una sezione e l'altra da
       * dodici a dieci. Il conto non torna in pari — con nomi come
       * «TEMPERATURA» scritti in dodici punti la barra diventa piu' larga
       * dello schermo — ma quella e' la sua casa: la barra e' un carrello che
       * scorre, con le frecce sul computer e il trascinamento sul dito, ed e'
       * fatta cosi' da quando le sezioni sono tredici.
       *
       * Sul telefono non cambia niente, nemmeno girato: ci vuole anche
       * seicento punti di altezza, che un telefono in orizzontale non ha. Una
       * barra piu' alta su uno schermo alto trecentonovanta si mangia le
       * tessere. */
      @media(min-width:768px) and (min-height:600px){
        .bottom-nav-bar .tab .icon>.dm-oggetto{width:32px!important;height:32px!important}
        nav.tabs.bottom-nav-bar .tab .icon{font-size:26px!important}
        nav.tabs.bottom-nav-bar .tab .text{font-size:12px!important;letter-spacing:.02em!important}
        nav.tabs.bottom-nav-bar .tab{padding:8px 12px!important;gap:5px!important}
        /* E la pastiglia si allarga quanto serve al nome.
         *
         * Il blocco del tocco — quello di legacy/dashboard-runtime-it.css che
         * comincia con «hover:none e pointer:coarse», e che su un tablet vale
         * — tiene ogni pastiglia dentro settantadue punti. E' la misura giusta
         * per un nome scritto in **sette** punti, che e' quello che quel
         * blocco scrive. Qui sopra pero' il nome torna a dodici, e
         * «ELETTRODOMESTICI» in dodici punti sono centotrenta: il nome usciva
         * dalla sua pastiglia e finiva **sopra quella di fianco**. Su un iPad
         * si leggevano due sezioni una dentro l'altra, e nessuna delle due si
         * leggeva.
         *
         * Il tetto si toglie e basta: il resto c'e' gia'. Sul tocco la barra
         * scorre da se' — overflow-x:auto — e parte da sinistra invece che dal
         * centro, quindi le pastiglie larghe non si stringono e non si
         * accavallano: si mettono in fila e si scorrono col dito, come sul
         * computer si scorrono con le frecce.
         *
         * Il min-width invece resta: e' quanto deve essere grande una cosa da
         * premere col dito, e non c'entra con quanto e' lungo il nome. */
        nav.tabs.bottom-nav-bar .tab{max-width:none!important}
        nav.tabs.bottom-nav-bar .tab .text{white-space:nowrap!important}
        /* E lo spazio in fondo alla pagina cresce di quanto e' cresciuta la
         * barra — sedici punti — se no la barra piu' alta si mangia proprio
         * la distanza che serviva a non coprire l'ultima tessera. Sono i tre
         * numeri che vanno insieme: quello della pagina, quello del corpo
         * quando la barra e' tenuta ferma, e quello della maniglia. */
        body.nav-visible .page{padding-bottom:calc(92px + var(--dm-fondo-di-sistema))!important}
        body.cd-nav-fixed{
          padding-bottom:calc(128px + var(--dm-fondo-di-sistema))!important;
          scroll-padding-bottom:calc(128px + var(--dm-fondo-di-sistema))!important
        }
        nav.tabs.bottom-nav-bar.visible ~ .bottom-nav-handle,
        body.nav-visible .bottom-nav-handle{
          bottom:calc(106px + var(--dm-fondo-di-sistema))!important
        }
      }
      /* La barra in fondo si veste con la tavolozza scelta (#495).
       *
       * «Nel tema Graphite, non cambia la barra.» Le tavolozze (#436) scrivono
       * i loro colori sui token — card-glass, card-border, surface-3 — e ogni
       * altra barra della plancia li legge: la testata col meteo,
       * l'intestazione delle pagine. Questa no: il suo fondo lo fissa il foglio
       * storico, con i numeri scritti dentro e un !important addosso, e quel
       * selettore e' piu' specifico di quelli qui sopra. Misurato col Grafite
       * scelto: tutta la plancia sul grigio 1c1c1f e la barra ancora sullo
       * slate bluastro di serie.
       *
       * Due cose tengono in piedi queste righe, ed e' il motivo per cui stanno
       * separate da quelle di sopra invece di essere scritte dentro.
       *
       * La prima: si nomina la classe due volte. Non e' un vezzo — e' l'unico
       * modo di battere il foglio storico senza toccarlo, e toccarlo non si
       * puo' perche' arriva vendorizzato.
       *
       * La seconda: valgono SOLO quando una tavolozza e' scelta davvero,
       * perche' l'attributo data-dm-tavolozza sulla radice c'e' solo allora.
       * Chi tiene il tema scuro di sempre, senza sceglierne nessuna, non vede
       * cambiare un pixel — e non deve: non ha chiesto niente. */
      html[data-dm-tavolozza] nav.tabs.bottom-nav-bar.bottom-nav-bar,
      html[data-dm-tavolozza] body.cd-nav-fixed nav.tabs.bottom-nav-bar.bottom-nav-bar{
        background:var(--card-glass)!important;border-color:var(--card-border)!important}
      /* E la barra ferma: il fondo pieno qui sopra la nomina col corpo
       * davanti (body.cd-nav-fixed), che pesa un elemento in piu' di una
       * classe doppia — e col Grafite scelto la barra ferma restava sul blu
       * di serie. La stessa barra, nominata allo stesso modo, torna sua. */
      html[data-dm-tavolozza] nav.tabs.bottom-nav-bar.bottom-nav-bar .tab{
        color:var(--text-dim)!important}
      html[data-dm-tavolozza] nav.tabs.bottom-nav-bar.bottom-nav-bar .tab .text{
        color:var(--text-dim)!important}
      html[data-dm-tavolozza] nav.tabs.bottom-nav-bar.bottom-nav-bar .tab.active{
        background:var(--surface-3)!important;color:var(--text)!important;
        border-color:var(--card-border)!important}
      html[data-dm-tavolozza] nav.tabs.bottom-nav-bar.bottom-nav-bar .tab.active .text{
        color:var(--text)!important}
      /* La barra deve essere raggiungibile con il mouse.
       *
       * Sul computer la barra sta a riposo fuori dallo schermo — e' un dock:
       * compare quando ci si avvicina col mouse. Misurata su una finestra alta
       * 900, pero', la barra comincia a 908, e l'unica zona sensibile era la
       * striscia di quattordici pixel che il suo bordo invisibile sporgeva in
       * alto. Da un browser ci si arriva per un pelo; dall'app di Home
       * Assistant sul Mac, dove il fondo della finestra e' occupato, non ci si
       * arriva affatto: la barra non usciva in nessun modo, e chi entrava dal
       * web la vedeva funzionare.
       *
       * La striscia adesso e' alta abbastanza da poterla prendere senza
       * inseguirla: il dock si comporta come prima, ma si lascia trovare. */
      @media(min-width:769px) and (hover:hover) and (pointer:fine){
        html body nav.tabs.bottom-nav-bar::before{
          top:-72px!important;left:-48px!important;right:-48px!important;bottom:-20px!important
        }
      }

      /* Il contenitore è trasparente al layout finché non serve scorrere: su
       * mobile la barra scorre già da sé e resta esattamente com'era. */
      .bottom-nav-bar .${SCROLLER_CLASS}{display:contents}
      .bottom-nav-bar .${ARROW_CLASS}{display:none}
      @media(min-width:769px) and (hover:hover) and (pointer:fine){
        nav.tabs.bottom-nav-bar{width:max-content!important;min-width:0!important;max-width:calc(100% - 48px)!important}
        nav.tabs.bottom-nav-bar:has(:focus-visible){bottom:calc(20px + var(--dm-fondo-di-sistema))!important;opacity:1!important}
        nav.tabs.bottom-nav-bar .${SCROLLER_CLASS}{display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:12px!important;flex:0 1 auto!important;min-width:0!important;overflow-x:auto!important;overflow-y:hidden!important;overscroll-behavior-x:contain!important;scrollbar-width:none!important;-ms-overflow-style:none!important;scroll-padding-inline:28px!important}
        /* Il padding fa spazio alla gobba del dock dentro il riquadro che
         * ritaglia lo scroll; i margini negativi lo tolgono dal layout, così
         * la pillola resta alta come prima. */
        nav.tabs.bottom-nav-bar .${SCROLLER_CLASS}{padding:34px 12px 26px!important;margin:-34px -12px -26px!important}
        nav.tabs.bottom-nav-bar .${SCROLLER_CLASS}::-webkit-scrollbar{width:0!important;height:0!important;display:none!important}
        nav.tabs.bottom-nav-bar .${SCROLLER_CLASS} .tab{flex:0 0 auto!important}
        nav.tabs.bottom-nav-bar .${SCROLLER_CLASS} .tab .text{white-space:nowrap!important}
        nav.tabs.bottom-nav-bar.${DRAGGING_CLASS} .${SCROLLER_CLASS}{cursor:grabbing!important;user-select:none!important}
        nav.tabs.bottom-nav-bar.${DRAGGING_CLASS} .tab{pointer-events:none!important}
        nav.tabs.bottom-nav-bar.${CAN_SCROLL_CLASS} .${ARROW_CLASS}{display:flex!important;align-items:center!important;justify-content:center!important;align-self:center!important;flex:0 0 auto!important;width:34px!important;height:34px!important;padding:0!important;margin:0!important;border-radius:50%!important;border:1px solid rgba(15,23,42,.10)!important;background:rgba(255,255,255,.78)!important;color:#0f172a!important;cursor:pointer!important;box-shadow:0 4px 12px rgba(15,23,42,.14)!important;transition:opacity .2s ease,transform .2s ease,background .2s ease!important}
        nav.tabs.bottom-nav-bar.${CAN_SCROLL_CLASS} .${ARROW_CLASS}:hover:not([disabled]){background:#fff!important;transform:scale(1.08)!important}
        nav.tabs.bottom-nav-bar.${CAN_SCROLL_CLASS} .${ARROW_CLASS}[disabled]{opacity:.2!important;cursor:default!important;box-shadow:none!important}
        nav.tabs.bottom-nav-bar .${ARROW_CLASS}::before{content:''!important;width:9px!important;height:9px!important;border-right:2px solid currentColor!important;border-bottom:2px solid currentColor!important}
        nav.tabs.bottom-nav-bar .${ARROW_CLASS}-prev::before{transform:rotate(135deg)!important;margin-left:3px!important}
        nav.tabs.bottom-nav-bar .${ARROW_CLASS}-next::before{transform:rotate(-45deg)!important;margin-right:3px!important}
        html[data-theme="dark"] nav.tabs.bottom-nav-bar .${ARROW_CLASS},html.dark nav.tabs.bottom-nav-bar .${ARROW_CLASS},body[data-theme="dark"] nav.tabs.bottom-nav-bar .${ARROW_CLASS},body.dark nav.tabs.bottom-nav-bar .${ARROW_CLASS},.dark nav.tabs.bottom-nav-bar .${ARROW_CLASS}{background:#25324b!important;border-color:#52627f!important;color:#cbd5e1!important;box-shadow:0 6px 16px rgba(0,0,0,.32)!important}
        html[data-theme="dark"] nav.tabs.bottom-nav-bar .${ARROW_CLASS}:hover:not([disabled]),html.dark nav.tabs.bottom-nav-bar .${ARROW_CLASS}:hover:not([disabled]),body[data-theme="dark"] nav.tabs.bottom-nav-bar .${ARROW_CLASS}:hover:not([disabled]),body.dark nav.tabs.bottom-nav-bar .${ARROW_CLASS}:hover:not([disabled]),.dark nav.tabs.bottom-nav-bar .${ARROW_CLASS}:hover:not([disabled]){background:#31415f!important;color:#fff!important}
      }
      /* Sul telefono il nome sta su una riga, intero, e le voci respirano.
       *
       * Il foglio del tocco (vendorizzato) tiene ogni voce dentro settantadue
       * punti, scrive il nome in sette e taglia il resto coi puntini:
       * «ELETTRO…», «GESTIONE…». Andare a capo non e' la cura — «ELETTRO /
       * DOMESTICI» su due righe e' brutto da vedere, e lo si e' visto.
       *
       * Qui ogni voce e' larga quanto il suo nome scritto per intero su una
       * riga, fra una voce e l'altra c'e' spazio vero, e quello che non ci sta
       * nella larghezza del telefono si raggiunge scorrendo col dito, come la
       * barra ha sempre fatto. Fuori dal blocco del tablet, che queste cose le
       * fa gia' con le sue misure. */
      @media not all and (min-width:768px) and (min-height:600px){
        html body nav.tabs.bottom-nav-bar.bottom-nav-bar{
          justify-content:flex-start!important;gap:6px!important;
          padding-left:10px!important;padding-right:10px!important;
          scroll-padding-inline:10px!important}
        html body nav.tabs.bottom-nav-bar .tab,
        html body nav.tabs.bottom-nav-bar .tab.active{
          flex:0 0 auto!important;min-width:60px!important;max-width:none!important;
          overflow:visible!important;padding:7px 12px!important;gap:4px!important}
        html body nav.tabs.bottom-nav-bar .tab .text{
          font-size:10px!important;letter-spacing:.2px!important;line-height:1.2!important;
          max-width:none!important;overflow:visible!important;
          text-overflow:clip!important;white-space:nowrap!important}
      }
    `,
  );
}

/* Pure geometry, so the scroll rules are testable without a browser. */
export function navScrollState({ scrollLeft = 0, scrollWidth = 0, clientWidth = 0 } = {}) {
  const max = Math.max(0, Math.round(scrollWidth - clientWidth));
  const scrollable = max > EDGE;
  const position = Math.max(0, Math.min(scrollLeft, max));
  return Object.freeze({
    max,
    scrollable,
    atStart: !scrollable || position <= EDGE,
    atEnd: !scrollable || position >= max - EDGE,
  });
}

export function navPageStep(clientWidth = 0) {
  return Math.max(120, Math.round(clientWidth * 0.72));
}

export function navWheelDelta(event = {}) {
  const horizontal = Math.abs(event.deltaX || 0) > Math.abs(event.deltaY || 0);
  const raw = horizontal ? event.deltaX : event.deltaY;
  const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 320 : 1;
  return Number.isFinite(raw) ? raw * unit : 0;
}

export function navCenterTarget({
  scrollLeft = 0,
  portLeft = 0,
  portWidth = 0,
  tabLeft = 0,
  tabWidth = 0,
  max = 0,
} = {}) {
  const target = scrollLeft + (tabLeft - portLeft) - (portWidth - tabWidth) / 2;
  return Math.max(0, Math.min(Math.round(target), Math.max(0, max)));
}

export function navTabIsVisible({ portLeft = 0, portRight = 0, tabLeft = 0, tabRight = 0 } = {}) {
  return tabLeft >= portLeft - EDGE && tabRight <= portRight + EDGE;
}

function navigationBar() {
  return doc?.querySelector("nav.tabs.bottom-nav-bar") || null;
}

/* The tabs are the only children the vendored markup puts in the bar, and the
 * legacy reorder appends into `.tab`'s parent, so moving them into the port
 * keeps both the DOM order and that reorder working. */
function buildScroller(nav) {
  const existing = nav.querySelector(`.${SCROLLER_CLASS}`);
  if (existing) return existing;
  const tabs = [...nav.querySelectorAll(".tab")];
  if (!tabs.length) return null;
  const scroller = doc.createElement("div");
  scroller.className = SCROLLER_CLASS;
  nav.insertBefore(scroller, tabs[0]);
  for (const tab of tabs) scroller.append(tab);
  return scroller;
}

function buildArrow(direction) {
  const button = doc.createElement("button");
  button.type = "button";
  button.className = `${ARROW_CLASS} ${ARROW_CLASS}-${direction}`;
  button.setAttribute(
    "aria-label",
    direction === "prev"
      ? t("Sezioni precedenti", "Previous sections")
      : t("Sezioni successive", "Next sections"),
  );
  return button;
}

function installScroller() {
  const nav = navigationBar();
  if (!nav || state.scroller) return Boolean(state.scroller);
  const scroller = buildScroller(nav);
  if (!scroller) return false;
  state.scroller = scroller;

  const previous = buildArrow("prev");
  const next = buildArrow("next");
  nav.insertBefore(previous, scroller);
  nav.append(next);

  const reduced = Boolean(root.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  const behavior = reduced ? "auto" : "smooth";

  const sync = () => {
    const status = navScrollState(scroller);
    nav.classList.toggle(CAN_SCROLL_CLASS, status.scrollable);
    previous.disabled = status.atStart;
    next.disabled = status.atEnd;
    return status;
  };

  const stepBy = (direction) => {
    scroller.scrollBy({ left: direction * navPageStep(scroller.clientWidth), behavior });
  };

  /* Chi ha scorso la barra con le frecce, la rotella, le freccette della
   * tastiera o trascinandola l'ha portata dove voleva. Da quel momento il dock
   * non si riporta piu' da solo sulla sezione aperta: prima bastava rientrare
   * col puntatore sulla barra e questa scattava indietro sotto il dito, cosi'
   * il click seguente cadeva sull'icona sbagliata. La barra torna a seguirla
   * quando la sezione aperta cambia — allora e' il dock a sapere meglio. */
  let steered = false;
  let lastActive = null;
  const steer = () => {
    steered = true;
  };

  /* Ogni volta che il dock ricompare la sezione aperta deve essere sotto gli
   * occhi, ma senza rimbalzare via da dove l'utente aveva scorso. */
  const revealActive = () => {
    const status = sync();
    if (!status.scrollable) return;
    const active = scroller.querySelector(".tab.active");
    if (!active) return;
    if (active !== lastActive) {
      lastActive = active;
      steered = false;
    } else if (steered) {
      return;
    }
    const port = scroller.getBoundingClientRect();
    const box = active.getBoundingClientRect();
    if (
      navTabIsVisible({
        portLeft: port.left,
        portRight: port.right,
        tabLeft: box.left,
        tabRight: box.right,
      })
    ) {
      return;
    }
    scroller.scrollTo({
      left: navCenterTarget({
        scrollLeft: scroller.scrollLeft,
        portLeft: port.left,
        portWidth: scroller.clientWidth,
        tabLeft: box.left,
        tabWidth: box.width,
        max: status.max,
      }),
      behavior,
    });
  };

  previous.addEventListener("click", () => {
    steer();
    stepBy(-1);
  });
  next.addEventListener("click", () => {
    steer();
    stepBy(1);
  });
  scroller.addEventListener("scroll", sync, { passive: true });
  /* Accendere o spegnere una sezione cambia la larghezza della barra: è il
   * segnale che dice quando le frecce servono, senza nessun giro a vuoto. */
  if (typeof root.ResizeObserver === "function") new root.ResizeObserver(sync).observe(scroller);
  nav.addEventListener("pointerenter", revealActive);
  nav.addEventListener("focusin", revealActive);
  root.addEventListener?.("resize", sync);
  root.addEventListener?.("dashboardmodern:legacy-ready", revealActive);

  nav.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (!navScrollState(scroller).scrollable) return;
    steer();
    stepBy(event.key === "ArrowLeft" ? -1 : 1);
    event.preventDefault();
  });

  /* La rotella verticale del mouse è l'unico gesto di scorrimento che un PC
   * fisso ha sempre: sopra il dock diventa orizzontale. */
  nav.addEventListener(
    "wheel",
    (event) => {
      const status = navScrollState(scroller);
      if (!status.scrollable) return;
      const delta = navWheelDelta(event);
      if (!delta) return;
      const target = Math.max(0, Math.min(scroller.scrollLeft + delta, status.max));
      if (target === scroller.scrollLeft) return;
      steer();
      scroller.scrollLeft = target;
      event.preventDefault();
      sync();
    },
    { passive: false },
  );

  /* Trascinare la barra come si trascina il dock: il puntatore viene catturato
   * solo dopo la soglia, così un click fermo su una scheda resta un click. */
  let drag = null;
  let swallowClick = false;

  const dragMove = (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      drag.moved = true;
      nav.classList.add(DRAGGING_CLASS);
      scroller.setPointerCapture?.(drag.pointerId);
    }
    scroller.scrollLeft = drag.left - dx;
  };

  const dragEnd = () => {
    if (!drag) return;
    const { pointerId, moved } = drag;
    drag = null;
    swallowClick = moved;
    if (moved) steer();
    nav.classList.remove(DRAGGING_CLASS);
    if (moved) scroller.releasePointerCapture?.(pointerId);
    root.removeEventListener?.("pointermove", dragMove);
    root.removeEventListener?.("pointerup", dragEnd);
    root.removeEventListener?.("pointercancel", dragEnd);
    sync();
  };

  scroller.addEventListener("pointerdown", (event) => {
    swallowClick = false;
    if (drag || event.button !== 0 || event.pointerType === "touch") return;
    if (!navScrollState(scroller).scrollable) return;
    drag = {
      pointerId: event.pointerId,
      x: event.clientX,
      left: scroller.scrollLeft,
      moved: false,
    };
    root.addEventListener?.("pointermove", dragMove);
    root.addEventListener?.("pointerup", dragEnd);
    root.addEventListener?.("pointercancel", dragEnd);
  });

  /* Trascinare finisce sempre con un click: quello che chiude il trascinamento
   * non deve cambiare sezione. */
  scroller.addEventListener(
    "click",
    (event) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );

  sync();
  return true;
}

/* ── one behaviour for the bar, on every page ─────────────────────────────
 *
 * The dock is shown by a tap on its handle and hidden again by the same three
 * things everywhere: choosing a section, tapping away from it, or leaving it
 * alone. The vendored runtime already does this, but it listens on the bubble
 * phase, and several redesigned pages stop propagation on their own cards — so
 * on Elettrodomestici or Temperature a tap outside the dock never reached the
 * handler that closes it, while on Home it did. Same gesture, different answer
 * depending on which section was open.
 *
 * These listeners run in the capture phase, before any page can swallow them,
 * and they are delegated rather than bound to the tabs that existed at load —
 * a tab reordered or reinserted later behaves like all the others. The
 * "barra fissa" preference still wins: when it is on, nothing auto-hides. */
const AUTO_HIDE_MS = 4000;
const TAB_HIDE_MS = 800;

export const NAVBAR_MODE_KEY = "cd_navbar_mode";
export const NAVBAR_MODES = Object.freeze(["auto", "fixed"]);
export const NAVBAR_MODE_DEFAULT = "fixed";

/* La barra parte fissa, e la scelta segue chi la fa.
 *
 * Prima partiva a scomparsa dappertutto e la scelta restava sul dispositivo che
 * l'aveva fatta. Sul computer le due cose insieme chiudevano la porta a chiave:
 * la barra a riposo sta fuori dallo schermo e si chiama avvicinando il mouse al
 * fondo, ma il comando per tenerla ferma sta nella pagina Config, e a quella
 * pagina ci si arriva dalla barra. Chi non riusciva a chiamarla non poteva
 * nemmeno dirle di restare, e metterla fissa dal telefono non serviva a niente
 * perche' quella preferenza non viaggiava.
 *
 * Adesso parte ferma, e chi preferisce il dock lo sceglie una volta sola. */
export function navbarMode(storage = root.localStorage) {
  try {
    const scritta = clean(storage?.getItem?.(NAVBAR_MODE_KEY));
    return NAVBAR_MODES.includes(scritta) ? scritta : NAVBAR_MODE_DEFAULT;
  } catch (_error) {
    return NAVBAR_MODE_DEFAULT;
  }
}

/* Il valore di partenza va scritto, non solo inteso: la pagina Config e il
 * vecchio runtime lo rileggono per conto loro, in punti che non passano di qui,
 * e una casella vuota la leggerebbero come "a scomparsa" — la barra ferma e il
 * bottone che dice il contrario.
 *
 * Si scrive pero' senza far scattare la spinta della configurazione: e' un
 * valore di partenza, non una scelta di nessuno, e se ne partisse una copia
 * arriverebbe a sovrascrivere il "a scomparsa" scelto davvero su un altro
 * dispositivo prima ancora di averlo ricevuto. */
export function seedNavbarMode(storage = root.localStorage, view = root) {
  try {
    if (NAVBAR_MODES.includes(clean(storage?.getItem?.(NAVBAR_MODE_KEY)))) return false;
    const prima = view?.__DASHBOARDMODERN_PERSIST_RESTORE__;
    if (view) view.__DASHBOARDMODERN_PERSIST_RESTORE__ = true;
    try {
      storage?.setItem?.(NAVBAR_MODE_KEY, NAVBAR_MODE_DEFAULT);
    } finally {
      if (view) {
        if (prima === undefined) delete view.__DASHBOARDMODERN_PERSIST_RESTORE__;
        else view.__DASHBOARDMODERN_PERSIST_RESTORE__ = prima;
      }
    }
    return true;
  } catch (_error) {
    return false;
  }
}

/** Scrive il valore di partenza se manca e lo fa applicare al documento. */
export function applyNavbarMode() {
  const scritto = seedNavbarMode();
  try {
    root.cdApplyNavFixedBody?.();
  } catch (_error) {}
  return scritto;
}

function navFixed() {
  return navbarMode() === "fixed";
}

/* Touch layouts are the ones with a hideable dock. On a desktop the bar is
 * revealed by the pointer and must never be closed from here. The marker class
 * is the runtime's own answer to the same question; the media query is the
 * fallback for a document that has not been marked yet. */
function touchNavigation() {
  if (doc?.documentElement?.classList.contains("dm-touch-navigation")) return true;
  try {
    return Boolean(root.matchMedia?.("(hover: none) and (pointer: coarse)")?.matches);
  } catch (_error) {
    return false;
  }
}

function clearAutoHide() {
  if (!state.autoHide) return;
  root.clearTimeout?.(state.autoHide);
  state.autoHide = 0;
}

export function hideNavigation() {
  clearAutoHide();
  if (navFixed()) return false;
  const nav = navigationBar();
  if (!nav) return false;
  nav.classList.remove("visible");
  doc.body?.classList.remove("nav-visible");
  return true;
}

export function scheduleNavigationAutoHide(delay = AUTO_HIDE_MS) {
  clearAutoHide();
  if (navFixed() || !touchNavigation()) return false;
  state.autoHide =
    root.setTimeout?.(() => {
      state.autoHide = 0;
      hideNavigation();
    }, delay) || 0;
  return Boolean(state.autoHide);
}

export function showNavigation() {
  const nav = navigationBar();
  if (!nav) return false;
  nav.classList.add("visible");
  doc.body?.classList.add("nav-visible");
  scheduleNavigationAutoHide();
  return true;
}

function installBarBehaviour() {
  if (state.behaviour) return false;
  state.behaviour = true;

  doc.addEventListener(
    "click",
    (event) => {
      if (!touchNavigation()) return;
      const nav = navigationBar();
      if (!nav) return;
      const target = event.target;
      if (target?.closest?.("#bottomNavHandle")) {
        // The runtime binds its own toggle to the handle whenever it decided
        // this is a touch layout, and it announces that by publishing
        // cdApplyNavMode. Toggling here too would toggle twice on one tap and
        // the dock would never open. Where it did not bind — a layout it
        // decided was a desktop, and a handle that would otherwise do nothing —
        // this is the toggle.
        if (typeof root.cdApplyNavMode !== "function") {
          if (nav.classList.contains("visible")) hideNavigation();
          else showNavigation();
        } else if (nav.classList.contains("visible")) {
          scheduleNavigationAutoHide();
        }
        return;
      }
      if (target?.closest?.(".tab")) {
        // Give the section time to come up, then get out of its way.
        scheduleNavigationAutoHide(TAB_HIDE_MS);
        return;
      }
      if (!nav.contains(target)) {
        if (nav.classList.contains("visible")) hideNavigation();
        return;
      }
      scheduleNavigationAutoHide();
    },
    true,
  );

  for (const eventName of ["pointerdown", "touchstart", "wheel", "keydown"]) {
    doc.addEventListener(
      eventName,
      (event) => {
        const nav = navigationBar();
        if (nav?.classList.contains("visible") && nav.contains(event.target)) {
          scheduleNavigationAutoHide();
        }
      },
      { capture: true, passive: true },
    );
  }

  // The bar sits over the page, so the last row of every section needs the same
  // room underneath it — not only the sections that happened to reserve it.
  installStyle(
    "dm-navigation-room-style",
    `body.nav-visible .page{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))!important}`,
  );
  return true;
}

/* ── Config resta l'ultima ─────────────────────────────────────────────────
 *
 * L'ordine della barra si salva in `cd_navbar_order`, e chi lo applica mette
 * in coda ogni scheda che quell'elenco non nomina. Una sezione nuova — il
 * robot aspirapolvere — nell'elenco salvato mesi fa non c'e', e le sezioni
 * che nascono a runtime la loro scheda se la attaccano in fondo: in tutti e
 * due i casi finiscono dopo Config, che invece e' il posto dove si va quando
 * si ha finito di guardare la casa e sta bene in fondo.
 *
 * Non si tocca l'ordine scelto: si sposta soltanto Config in coda.
 */
export const CONFIG_TAB = "config";

/** L'elenco delle chiavi con Config in fondo, senza cambiare il resto. */
export function ordineConConfigInFondo(chiavi = [], config = CONFIG_TAB) {
  const elenco = [...chiavi];
  const posto = elenco.indexOf(config);
  if (posto < 0 || posto === elenco.length - 1) return elenco;
  elenco.splice(posto, 1);
  elenco.push(config);
  return elenco;
}

/** Sposta la scheda Config in fondo alla barra, se non ci e' gia'. */
export function configSempreUltima(scope = doc) {
  const schede = scope?.querySelectorAll?.(".tab[data-tab]");
  if (!schede?.length) return false;
  const config = [...schede].find((scheda) => scheda.dataset.tab === CONFIG_TAB);
  if (!config) return false;
  const barra = config.parentElement;
  if (!barra) return false;
  const sorelle = [...barra.querySelectorAll(":scope > .tab[data-tab]")];
  if (sorelle.at(-1) === config) return false;
  barra.appendChild(config);
  return true;
}

/* Chi rimette in ordine la barra lo fa piu' volte: all'avvio, quando arriva la
 * configurazione condivisa, e a intervalli finche' la pagina vive. Invece di
 * inseguirli si avvolgono le loro funzioni: cosi' Config torna in fondo subito
 * dopo, qualunque sia stata la ragione del riordino. */
/* Quale disegno di casa porta ogni pagina, nella barra in basso.
 *
 * La barra era rimasta l'ultimo posto — e il piu' guardato di tutti — con le
 * emoji del sistema: la casa di Samsung accanto al fiocco di Apple, e su ogni
 * telefono una faccia diversa. «Ti avevo chiesto di inserire icone nostre su
 * tutta la dashboard e continuo a vedere icone che non sono nostre.» Sono gli
 * stessi oggetti delle tessere e del menu della configurazione: una famiglia
 * sola, dal primo all'ultimo angolo della plancia. */
/* Le pagine nate dopo questa tabella entrano qui il giorno stesso.
 *
 * Il calendario e il gruppo di continuita' sono arrivati con i loro disegni
 * gia' fatti — stanno nelle tessere della Home — ma nessuno li aveva
 * presentati alla barra: restavano gli unici due posti della plancia con
 * l'emoji del telefono, 📅 e 🔌, in mezzo a diciotto disegni di casa. E' il
 * genere di cosa che si vede solo quando i due lavori si incontrano: presi uno
 * per volta, tutt'e due erano a posto. */
const OGGETTO_DELLA_PAGINA = Object.freeze({
  home: "home",
  calendario: "agenda",
  ups: "ups",
  allerte: "allerte",
  rifiuti: "rifiuti",
  varchi: "varchi",
  energy: "energia",
  "appliances-main": "elettrodomestici",
  ev: "ev",
  boiler: "solare",
  clima: "clima",
  temp: "temperatura",
  tapparelle: "tapparelle",
  security: "sicurezza",
  server: "minipc",
  piscina: "piscina",
  irrigazione: "irrigazione",
  luci: "luci",
  prese: "prese",
  robot: "robot",
  /* Gli animali (#358): l'orma di casa al posto dell'emoji di sistema. */
  animali: "animale",
  stanze: "stanze",
  aperture: "aperture",
  doors: "aperture",
  telecamere: "telecamere",
  media: "media",
  config: "impostazioni",
});

/* Il disegno di una pagina, anche di una nata dopo questa tabella.
 *
 * La tabella qui sopra serve alle pagine il cui nome non e' il nome del
 * disegno: la lavanderia si chiama «appliances-main» e il disegno
 * «elettrodomestici», il boiler «boiler» e il disegno «solare». Ma la meta'
 * delle pagine si chiama gia' come il proprio disegno, e per quelle la
 * tabella era solo un posto in piu' da ricordarsi — dimenticato quattro volte
 * su quattro sezioni nuove, ogni volta scoperto dalla stessa prova.
 *
 * Adesso chi si chiama come il proprio disegno non ha niente da scrivere: la
 * tabella resta per le eccezioni, che sono quello che una tabella sa fare. Le
 * sezioni che uno si fa da se' non ci cascano dentro: le loro voci si chiamano
 * «mia-qualcosa», e nessun disegno si chiama cosi'. */
function disegnoDellaPagina(pagina) {
  const scritto = OGGETTO_DELLA_PAGINA[pagina];
  if (scritto) return scritto;
  return haOggettoWidget(pagina) ? pagina : "";
}

/** Mette il disegno di casa al posto del simbolo, su ogni voce della barra. */
export function disegniNellaBarra(scope = doc) {
  const schede = scope?.querySelectorAll?.("nav.tabs .tab[data-tab]");
  if (!schede?.length) return 0;
  try {
    ilMenuInAlto(scope);
  } catch (_errore) {}
  let messi = 0;
  for (const scheda of schede) {
    const pagina = clean(scheda.dataset.tab);
    const disegno = disegnoDellaPagina(pagina);
    if (!disegno) continue;
    const casella = scheda.querySelector(":scope > .icon");
    /* Si guarda cosa c'e' nella casella, non se ce l'abbiamo messo noi: una
     * casella svuotata da qualcun altro tiene il segno e senza questo non si
     * ridipingeva mai piu' (#561). */
    if (!casella || disegnoGiaNellaCasella(casella, disegno)) continue;
    /* Col posto, cosi' il disegno si porta dietro le SUE sfumature e non
     * quelle del foglio in cima al corpo: era quel rimando fra elementi
     * diversi a lasciare le icone trasparenti su iPhone, e solo la'. */
    const marchio = oggettoWidget(disegno, "", `nav-${pagina}`);
    if (!marchio) continue;
    casella.innerHTML = marchio;
    casella.dataset.dmOggetto = disegno;
    messi += 1;
  }
  return messi;
}

/* ── il ☰ in alto, quando la Home non c'e' ─────────────────────────────────
 *
 * «Se c'e' solo una sezione oppure manca Home devi mettere l'hamburger per
 * aprire la barra laterale o il menu dell'app.» E poi: «Hamburger deve essere
 * in alto e se non ci sono altre sezioni la navbar scompare.»
 *
 * Il ☰ sta nella testata della Home: una plancia con la sola Sicurezza, o con
 * la Home spenta, non aveva piu' nessun modo di aprire il menu laterale di Home
 * Assistant ne' quello dell'app. Allora un ☰ sta in alto a sinistra su ogni
 * pagina, e fa la stessa cosa di quello della testata (`apriMenuLaterale`). La
 * classe e' la stessa, `ha-menu-btn`: l'app riconosce il tasto da quella e
 * apre il suo menu. Con la Home fra le voci non serve, e non c'e'.
 *
 * E con una voce sola la barra in basso sparisce: portava a una pagina sola,
 * quella dove si e' gia'.
 *
 * Quali voci si vedono si guarda dallo stile della voce, non dalle sue misure:
 * con la barra nascosta tutte le voci misurano zero, e il conto direbbe
 * «nessuna» — e la barra tornerebbe su al giro dopo, avanti e indietro. */
const MENU_IN_ALTO = "dm-menu-in-alto";
const VECCHIO_MENU_DELLA_BARRA = "dm-nav-menu";

const voceVisibile = (voce) => {
  if (!voce || voce.hidden) return false;
  if (voce.style?.display === "none") return false;
  try {
    return root.getComputedStyle?.(voce)?.display !== "none";
  } catch (_errore) {
    return true;
  }
};

/** Le voci della barra che si vedono, il ☰ escluso. */
export function vociCheSiVedono(scope = doc) {
  return [...(scope?.querySelectorAll?.("nav.tabs .tab[data-tab]") || [])].filter(voceVisibile);
}

/** Se serve il ☰ in alto: la Home non e' fra le voci che si vedono. */
export function serveIlMenuInAlto(scope = doc) {
  const voci = [...(scope?.querySelectorAll?.("nav.tabs .tab[data-tab]") || [])];
  if (!voci.length) return false;
  return !vociCheSiVedono(scope).some((voce) => clean(voce.dataset.tab) === "home");
}

/* Sul pannello a muro la testa e la barra sono altre: qui non si tocca. */
const sulMuro = (scope) =>
  Boolean(root.__GDAHOME_MURO__) ||
  Boolean(scope?.documentElement?.classList?.contains?.("dm-muro-acceso"));

export function ilMenuInAlto(scope = doc) {
  const corpo = scope?.body;
  const radice = scope?.documentElement;
  if (!corpo || !radice) return false;
  /* Il ☰ che stava nella barra, da una versione di prima: via. */
  for (const vecchio of scope.querySelectorAll?.(`nav.tabs .${VECCHIO_MENU_DELLA_BARRA}`) || [])
    vecchio.remove();
  const muro = sulMuro(scope);
  const serve = !muro && serveIlMenuInAlto(scope);
  const sola = !muro && vociCheSiVedono(scope).length <= 1 && Boolean(scope.querySelector?.("nav.tabs .tab[data-tab]"));
  if (radice.classList.contains("dm-barra-sola") !== sola) radice.classList.toggle("dm-barra-sola", sola);
  let tasto = corpo.querySelector(`:scope > .${MENU_IN_ALTO}`);
  if (!serve) {
    if (tasto && !tasto.hidden) tasto.hidden = true;
    if (radice.classList.contains("dm-col-menu-in-alto")) radice.classList.remove("dm-col-menu-in-alto");
    return false;
  }
  if (!tasto) {
    tasto = scope.createElement("button");
    tasto.type = "button";
    tasto.className = `ha-menu-btn ${MENU_IN_ALTO}`;
    tasto.setAttribute("aria-label", t("Apri il menu", "Open the menu"));
    tasto.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>';
    tasto.addEventListener("click", (evento) => {
      evento.stopPropagation();
      try {
        root.apriMenuLaterale?.();
      } catch (_errore) {}
    });
    corpo.appendChild(tasto);
  }
  if (tasto.hidden) tasto.hidden = false;
  if (!radice.classList.contains("dm-col-menu-in-alto")) radice.classList.add("dm-col-menu-in-alto");
  return true;
}

/* I disegni seguono la barra, perche' gli agganci al guscio non bastano.
 *
 * La barra si ridipinge agganciandosi alle funzioni del guscio — `render`,
 * `cdApplyNavVis`, `cdApplyNavOrder` — e per un pezzo e' sembrato abbastanza.
 * Misurato sulla plancia vera, non lo e': in dieci secondi il giro di
 * visibilita' passa di qui UNA volta e `render` nessuna. Il guscio dichiara
 * quelle funzioni nel proprio ambiente e le richiama per nome da dentro:
 * riscrivere la voce su `window` cambia quello che vede chi sta fuori, non
 * quello che chiama lui. Quindi dopo l'avvio, di fatto, i disegni non si
 * rimettevano piu'.
 *
 * Finche' niente li toglie non si vede. Ma qualunque cosa svuoti la casella di
 * una voce — una voce riscritta a meta', un giro di disegno del guscio, una
 * stranezza del motore di un telefono — la lasciava vuota per sempre, ed e'
 * la segnalazione: «in alcune voci non ci sono piu' o vanno e vengono» (#561).
 * Quelle che «vanno e vengono» sono le voci che una sezione rifa' da capo:
 * rifacendole rinasce anche la casella, e al primo aggancio utile il disegno
 * torna.
 *
 * Un timer che ripassa la barra sarebbe il rimedio sbagliato: costerebbe
 * sempre, e questa plancia ha gia' pagato per un giro che gira a vuoto. Il
 * sorvegliante invece parla solo quando la barra cambia davvero, e guarda un
 * elemento solo. Non e' una deroga alla regola di questo modulo — niente
 * domande a nessuno, niente giri a tempo — e' il modo di sapere che la barra si
 * e' mossa senza chiederlo a nessuno.
 *
 * Non si rincorre da solo: `disegniNellaBarra` non tocca niente quando e' tutto
 * a posto, quindi la passata che nasce dalle NOSTRE scritture non ne genera una
 * terza. */
function sorvegliaLaBarra() {
  const barra = doc?.querySelector?.("nav.tabs");
  const Sorvegliante = root.MutationObserver;
  if (!barra || typeof Sorvegliante !== "function") return false;
  if (state.barraSorvegliata === barra) return false;
  state.sorvegliante?.disconnect?.();
  state.barraSorvegliata = barra;
  /* Un sorvegliante solo, sulla sola barra. Chi entra e chi esce ridisegna;
   * uno stile, una classe o un `hidden` cambiati su una voce — il guscio li
   * riscrive a ogni giro di visibilita' — rifanno soltanto il conto del ☰ in
   * alto e della barra di una voce sola, al piu' una volta per quadro: per
   * quel conto una voce che si spegne E' la notizia, e si spegne con uno
   * stile. */
  state.sorvegliante = new Sorvegliante((cambi) => {
    const entrati = (cambi || []).some((uno) => uno?.type === "childList");
    if (entrati) state.ridisegnaInCoda = true;
    if (state.disegnoInCoda) return;
    const chiedi = root.requestAnimationFrame || root.setTimeout;
    if (typeof chiedi !== "function") return;
    state.disegnoInCoda = true;
    chiedi.call(root, () => {
      state.disegnoInCoda = false;
      const ridisegna = state.ridisegnaInCoda;
      state.ridisegnaInCoda = false;
      try {
        if (ridisegna) disegniNellaBarra();
        else ilMenuInAlto();
      } catch (_errore) {}
    });
  });
  state.sorvegliante.observe(barra, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["style", "hidden", "class"],
  });
  /* Il documento non si sorveglia. Una voce che si spegne con una classe
   * del corpo — la Config per chi non la amministra — lo dice chi la spegne
   * (`la-config-e-di-chi-la-amministra-section.js`). */
  if (!state.ascoltaLeVoci) {
    state.ascoltaLeVoci = true;
    root.addEventListener?.("dashboardmodern:voci-della-barra", () => {
      try {
        ilMenuInAlto();
      } catch (_errore) {}
    });
  }
  return true;
}

/* ── la barra non mostra una forma che poi si rimangia ──────────────────── */

/* «Resta sempre la barra totale, per poi diventare come l'ho configurata: dura
 * quattro o cinque secondi.»
 *
 * Misurato sulla plancia vera, dall'avvio. A 648 ms la barra si dipinge con
 * tutte e nove le voci del guscio, e `cd_sections` non esiste ancora. A 675 ms
 * il guscio ne scrive una sua — la ricava guardando quali sezioni hanno
 * contenuto, e in quel momento non ne ha nessuna: «spegnile tutte». A 783 ms
 * la barra diventa due voci. A 846 ms il magazzino proietta la configurazione
 * vera, e a 983 ms la barra ne mostra tre. A 1431 ms arrivano le voci che
 * mettono i moduli — Stanze, Luci, Prese, Robot — e arrivano non filtrate. A
 * 1505 ms si assesta su quattro. Quattro forme, e tre erano false.
 *
 * Il perche': il guscio applica la visibilita' delle voci **a tempo** — subito,
 * a 1,5 s, poi ogni tre secondi — mentre la configurazione arriva quando
 * arriva. Le due cose non si aspettano.
 *
 * In locale non si vede, e per un motivo che spiega perche' nessuno se n'era
 * accorto: il velo d'avvio resta su fino a 1731 ms e copre tutto
 * l'assestamento. Ma il velo aspetta i moduli, i fogli di stile e gli stati —
 * NON la configurazione — e in una casa dove la configurazione viene da Home
 * Assistant sulla rete si alza prima, lasciando scoperta la barra sbagliata.
 *
 * Il velo non si tocca. Il momento in cui si alza e' quello che la Diagnostica
 * misura e dichiara, e allungarlo vorrebbe dire peggiorare un numero vero per
 * far sembrare risolta una cosa di un altro genere. Si copre la barra, che e'
 * l'unica che sta mentendo, e la si scopre quando sa cosa mostrare.
 */

/* Passata questa, la barra si mostra com'e'. Una plancia che non riesce a
 * leggere la sua configurazione deve avere una barra lo stesso: quella di serie
 * e' meglio di nessuna. */
export const ATTESA_MASSIMA_DELLA_BARRA = 2500;

/* Se la configurazione della casa e' arrivata.
 *
 * Non basta che il magazzino esista: nasce con `visibility: {}` e `sections:
 * {}`, e un magazzino appena nato risponde «tutto visibile» come risponderebbe
 * una casa che non ha configurato niente. Le due cose vanno distinte, o si
 * scopre la barra su un'ipotesi.
 *
 * Il segno e' che dentro ci sia qualcosa. Una casa configurata ha delle sezioni
 * o delle preferenze di visibilita' — almeno una delle due, e quasi sempre
 * tutte e due. Una casa che non ha ancora configurato niente non ha ne' l'una
 * ne' l'altra, e li' la barra di serie e' la risposta giusta: si scopre subito,
 * perche' non c'e' niente che possa smentirla. */
export function laConfigurazioneSiConosce(magazzino = root.DashboardModernModules?.store) {
  try {
    const stato = magazzino?.getState?.();
    if (!stato || typeof stato !== "object") return false;
    const quante = (dentro) =>
      dentro && typeof dentro === "object" ? Object.keys(dentro).length : 0;
    return quante(stato.visibility) > 0 || quante(stato.sections) > 0;
  } catch (_errore) {
    return false;
  }
}

/* La tenda e' gia' calata: `dashboard-runtime.css` copre la barra finche' il
 * documento non porta il segno, e quel foglio il guscio lo carica dalla testa —
 * cioe' prima che la barra esista. Qui si toglie il segno, e basta. */
function scopriLaBarra() {
  state.barraScoperta = true;
  if (state.scadenza) {
    root.clearTimeout?.(state.scadenza);
    state.scadenza = 0;
  }
  if (doc?.documentElement) doc.documentElement.dataset.dmBarra = "pronta";
}

/** La visibilita' delle voci adesso, senza aspettare il giro del guscio. */
function applicaLaVisibilita() {
  try {
    root.cdApplyNavVis?.();
  } catch (_errore) {
    /* Il guscio potrebbe non essere ancora arrivato: si riprova al prossimo
       richiamo, che e' comunque prima del suo giro. */
  }
}

/* Quali voci si vedono adesso, in una riga.
 *
 * Serve a una domanda sola: la barra ha finito di prendere forma? Si legge la
 * larghezza invece dello stile perche' una voce puo' essere spenta in tre modi
 * — dal guscio, dal modulo che la possiede, da un foglio di stile — e la
 * larghezza li dice tutti e tre insieme. Si legge dentro un fotogramma gia'
 * impaginato, quando la misura e' li' pronta. */
function firmaDellaBarra() {
  const voci = doc?.querySelectorAll?.("nav.tabs .tab");
  if (!voci) return "";
  const dentro = [];
  for (const voce of voci) if (voce.offsetWidth > 0) dentro.push(clean(voce.dataset.tab));
  return dentro.join(",");
}

/* Quanto si concede in piu' a una barra che sta ancora prendendo forma.
 *
 * L'attesa massima qui sopra dice quando si PUO' scoprire; questa dice quanto
 * si aspetta ancora se nel frattempo la forma cambia sotto le mani. Sono due
 * domande diverse: la prima protegge chi non riesce a leggere la
 * configurazione, la seconda chi ce l'ha ma ha i moduli lenti. Un secondo e
 * mezzo di barra coperta in piu' nel caso peggiore, contro una barra che dice
 * una cosa e poi un'altra: chi ha segnalato il difetto ha chiesto la seconda. */
export const ATTESA_IN_PIU_SE_LA_FORMA_CAMBIA = 1500;

/* Quante volte si riprova, al massimo. Novanta fotogrammi sono un secondo e
 * mezzo a sessanta al secondo: la stessa attesa di sopra, contata in giri
 * invece che in millisecondi. Serve a chiudere il giro anche dove i due
 * orologi non esistono — una pagina senza `setTimeout` non farebbe mai scadere
 * l'attesa, e questo giro deve finire da se' comunque. */
export const RIPROVE_MASSIME_DELLA_BARRA = 90;

/* Si scopre quando la forma sta ferma per un fotogramma intero.
 *
 * Il filtro e la scoperta erano due righe di seguito, e in mezzo — sulla carta
 * — non passava niente. Nei fatti le voci che i moduli aggiungono da se' —
 * Animali, Luci, Prese, Robot — nascono in quel giro di disegno, e a volte
 * nascono DOPO il nostro filtro. Misurato strumentando la plancia: a 3566 ms
 * il filtro del guscio toglie quattro voci di sezioni spente e a 3661 ms la
 * barra si scopre, gia' giusta; nelle corse sbagliate i due si invertono di
 * sei millisecondi, e la barra esce con quattordici voci per poi averne
 * quattro. E' la segnalazione «resta sempre la barra totale, per poi diventare
 * come l'ho configurata: dura quattro o cinque secondi».
 *
 * Indovinare il fotogramma giusto e' una scommessa sull'ordine in cui i moduli
 * si mettono in coda, e una scommessa sull'ordine prima o poi si perde. Qui
 * non si indovina: si filtra, si guarda che forma ha la barra, si lascia
 * finire il fotogramma e si riguarda. Se e' cambiata, la barra stava ancora
 * crescendo e si riprova; se e' la stessa, non c'e' piu' niente che possa
 * smentirla e si scopre.
 *
 * Non e' un sorvegliante e non e' un timer che gira: e' la fine del fotogramma,
 * ce n'e' uno solo per volta in coda, e il giro finisce da se' — o perche' la
 * forma si ferma, o perche' l'attesa scade. */
function scopriQuandoHaFinito() {
  if (state.barraScoperta || state.scopertaInCoda) return;
  applicaLaVisibilita();
  const chiedi = root.requestAnimationFrame || root.setTimeout;
  if (typeof chiedi !== "function") {
    scopriLaBarra();
    return;
  }
  const prima = firmaDellaBarra();
  state.scopertaInCoda = true;
  chiedi.call(root, () => {
    state.scopertaInCoda = false;
    if (state.barraScoperta) return;
    applicaLaVisibilita();
    /* La forma e' cambiata mentre aspettavamo: la barra sta ancora crescendo,
     * e si riprova. A meno che l'attesa sia scaduta — allora meglio una barra
     * imperfetta che nessuna barra. */
    const ancoraInMovimento = firmaDellaBarra() !== prima;
    if (ancoraInMovimento && !state.scadutaLAttesa && state.riprove < RIPROVE_MASSIME_DELLA_BARRA) {
      state.riprove += 1;
      scopriQuandoHaFinito();
      return;
    }
    scopriLaBarra();
  });
}

function forseScopri() {
  if (state.barraScoperta || state.scopertaInCoda) return false;
  if (!laConfigurazioneSiConosce()) return false;
  scopriQuandoHaFinito();
  return true;
}

function installaLAttesaDellaBarra() {
  for (const evento of [
    "dashboardmodern:legacy-ready",
    "dashboardmodern:runtime-ready",
    "dashboardmodern:persistence-restored",
    "dashboardmodern:state-changed",
  ])
    root.addEventListener?.(evento, () => forseScopri());
  state.scadenza = root.setTimeout?.(() => {
    scopriQuandoHaFinito();
    /* E se dopo tutto questo la forma non si ferma, si scopre lo stesso: una
     * plancia che non smette mai di rifare la barra deve avere una barra. */
    root.setTimeout?.(() => {
      state.scadutaLAttesa = true;
      scopriQuandoHaFinito();
    }, ATTESA_IN_PIU_SE_LA_FORMA_CAMBIA);
  }, ATTESA_MASSIMA_DELLA_BARRA);
  forseScopri();
}

function accodaDopo(nome) {
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmConfigUltima) return false;
  const avvolta = function (...argomenti) {
    const esito = originale.apply(this, argomenti);
    try {
      configSempreUltima();
      disegniNellaBarra();
    } catch (_error) {}
    return esito;
  };
  avvolta.__dmConfigUltima = true;
  root[nome] = avvolta;
  return true;
}

/* Una voce appena messa si filtra subito, non al giro dopo.
 *
 * Le voci che aggiungono i moduli — Stanze, Luci, Prese, Robot, gli Animali, il
 * cruscotto — arrivano dopo quelle del guscio, e il guscio le filtra al suo
 * giro: misurato, comparivano non filtrate a 1431 ms e sparivano a 1505 ms.
 * Settantaquattro millisecondi in cui la barra mostra la voce di una sezione
 * spenta.
 *
 * L'aggancio e' `render`, che e' la funzione che rifa' la plancia e dentro cui
 * quelle voci nascono: niente sorveglianti e niente timer, che e' la regola di
 * questo modulo e di questa barra.
 *
 * Solo che non tutte nascono DENTRO `render`. Quasi tutti quei moduli, dal
 * `render`, si mettono in coda per il fotogramma dopo e la voce la creano li':
 * filtrare appena `render` finisce vuol dire filtrare una barra in cui quelle
 * voci ancora non ci sono, e infatti la barra usciva con otto voci e trentuno
 * millisecondi dopo ne aveva quattro. Percio' si filtra due volte: adesso, e in
 * fondo allo stesso fotogramma — la coda e' in ordine d'arrivo, e la nostra si
 * mette in fila dopo la loro. Non e' un timer che gira: e' la fine del giro di
 * disegno che l'ha chiesto. */
function filtraNelFotogramma() {
  if (state.filtroInCoda) return;
  const chiedi = root.requestAnimationFrame || root.setTimeout;
  if (typeof chiedi !== "function") return;
  state.filtroInCoda = true;
  chiedi.call(root, () => {
    state.filtroInCoda = false;
    applicaLaVisibilita();
    disegniNellaBarra();
  });
}

/* Una voce appena nata si filtra subito E si disegna subito.
 *
 * Le due cose succedono nello stesso momento — la voce nasce — e finora solo
 * una delle due era agganciata qui: il filtro. Il disegno stava appeso a
 * `cdApplyNavVis`, che e' del guscio, e se al momento dell'installazione quella
 * funzione non c'era ancora l'aggancio non si faceva piu': la voce nasceva col
 * simbolo scritto a mano da chi l'ha creata — «🚪», «📷» — e restava cosi'
 * finche' qualcuno non cambiava scheda. E' la stessa strada del guasto della
 * voce delle porte, che quella volta non nasceva affatto.
 *
 * `disegniNellaBarra` non ridisegna quello che e' gia' a posto: si ferma sul
 * primo confronto per ogni voce, quindi metterla qui non aggiunge lavoro a un
 * giro in cui non c'e' niente di nuovo. */
function filtraDopo(nome) {
  const originale = root[nome];
  if (typeof originale !== "function" || originale.__dmVisibilitaSubito) return false;
  const avvolta = function (...argomenti) {
    const esito = originale.apply(this, argomenti);
    applicaLaVisibilita();
    disegniNellaBarra();
    filtraNelFotogramma();
    return esito;
  };
  avvolta.__dmVisibilitaSubito = true;
  avvolta.__dmPrevious = originale;
  root[nome] = avvolta;
  return true;
}

/* ── il fondo che si prende il sistema (#249) ──────────────────────────── */

/* Quanto vale `env(safe-area-inset-bottom)` in UN documento, misurato invece
 * che chiesto: non c'è un modo di leggere una variabile d'ambiente da
 * JavaScript, ma c'è di mettere un elemento alto quanto lei e guardare quanto è
 * venuto. Il riquadro non si vede e non si tocca: nasce, si misura, se ne va. */
function insetDi(documento, lato = "bottom") {
  try {
    const dove = documento?.body || documento?.documentElement;
    if (!dove) return 0;
    const sonda = documento.createElement("div");
    sonda.style.cssText =
      `position:fixed;left:0;${lato}:0;width:0;height:env(safe-area-inset-${lato},0px);` +
      "pointer-events:none;visibility:hidden";
    dove.append(sonda);
    const alto = sonda.getBoundingClientRect().height;
    sonda.remove();
    return alto;
  } catch (_error) {
    return 0;
  }
}

/* Quanto spazio l'ospite lascia già libero sotto la nostra cornice. Se un
 * giorno Home Assistant scanserà i tasti per conto suo, qui non si aggiungerà
 * più niente invece di alzare la barra due volte. */
function giaLasciatoSotto(cima) {
  try {
    const dove = laCorniceNellaCima(root);
    if (!dove || !cima?.documentElement) return 0;
    return Math.max(0, cima.documentElement.clientHeight - dove.sotto);
  } catch (_error) {
    return 0;
  }
}

/* La plancia ospitata vive in una cornice, e dentro una cornice le zone sicure
 * rispondono sempre zero: il numero si va a prendere dove esiste. Il documento
 * in cima è della stessa origine — la cornice è `srcdoc` — ma se un giorno non
 * lo fosse, leggerlo lancia e qui si resta a quello che si ha. */
export function misuraIlFondoDiSistema() {
  if (!doc?.documentElement) return 0;
  const proprio = insetDi(doc);
  let ospite = 0;
  let lasciato = 0;
  let finestra = root;
  try {
    const cima = root.top && root.top !== root ? root.top.document : null;
    if (cima) {
      ospite = insetDi(cima);
      lasciato = giaLasciatoSotto(cima);
      finestra = root.top;
    }
  } catch (_error) {
    /* Cornice di un'altra origine: non c'è niente da chiedere. */
  }
  /* Lo schermo lo si confronta con la finestra in cima: e' lei che l'app
   * accorcia, non la nostra cornice. */
  const valore = fondoDiSistema(
    proprio,
    ospite,
    lasciato,
    fuoriDallaFinestra(root.screen, finestra),
  );
  doc.documentElement.style.setProperty("--dm-fondo-di-sistema", inPixel(valore));
  return valore;
}

/* ── la cima che si prende il sistema (#215, #214) ──────────────────────
 *
 * Il conto sta in `core/fondo-di-sistema.js`, accanto a quello del fondo.
 * Quanto l'ospite lascia libero sopra di noi e' dove comincia la cornice nel
 * suo schermo: col chiosco comincia a zero, sotto l'orologio; senza chiosco
 * comincia sotto la barra di Home Assistant, che la fascia l'ha gia' scansata
 * lei. */
function giaLasciatoSopra() {
  const dove = laCorniceNellaCima(root);
  return dove ? Math.max(0, dove.sopra) : 0;
}

export const CIMA_DI_SISTEMA = "--dm-cima-di-sistema";

export function misuraLaCimaDiSistema() {
  if (!doc?.documentElement) return 0;
  const proprio = insetDi(doc, "top");
  let ospite = 0;
  let lasciato = 0;
  try {
    const cima = root.top && root.top !== root ? root.top.document : null;
    if (cima) {
      ospite = insetDi(cima, "top");
      lasciato = giaLasciatoSopra();
    }
  } catch (_error) {
    /* Cornice di un'altra origine: non c'è niente da chiedere. */
  }
  const valore = cimaDiSistema(proprio, ospite, lasciato);
  doc.documentElement.style.setProperty(CIMA_DI_SISTEMA, inPixel(valore));
  return valore;
}

function misuraLeFasceDiSistema() {
  misuraIlFondoDiSistema();
  misuraLaCimaDiSistema();
}

/* Le fasce si misurano sempre, non in due istanti fissi.
 *
 * Prima si misurava all'avvio, a 400 e a 1500 millisecondi, e poi solo se la
 * finestra cambiava misura. Ma chi decide dove sta la cornice e' Home
 * Assistant, e lo decide quando vuole: finisce di impaginarsi dopo di noi,
 * toglie la sua barra col chiosco, la rimette, scansa l'orologio tornando
 * dall'app. Ogni volta che lo faceva dopo il secondo e mezzo, la plancia
 * restava col numero di prima — «sono sbagliati ancora». Adesso la misura
 * segue lo schermo: quando cambia la finestra, la nostra o quella in cima;
 * quando cambia il riquadro di una delle cornici che ci contengono — Home
 * Assistant che scansa l'orologio o toglie la sua barra ridimensiona la
 * tessera, e la finestra di ogni cornice lo dice col suo «resize», che qui si
 * ascolta su tutte fino in cima — e quando si torna a guardare. Nessun giro a orologio: e' tutto
 * mosso dagli eventi, come il resto della barra. */
function tieniLeFasceMisurate() {
  const misura = () => misuraLeFasceDiSistema();
  const finestre = [root];
  try {
    for (let w = root; w && w !== w.parent; w = w.parent) finestre.push(w.parent);
  } catch (_error) {
    /* Una cornice di un'altra origine: si guarda solo la nostra. */
  }
  for (const w of finestre) {
    for (const evento of ["resize", "orientationchange", "pageshow"]) {
      try {
        w.addEventListener?.(evento, misura);
      } catch (_error) {
        /* Non si puo' ascoltare: ci pensano le attese qui sotto. */
      }
    }
    try {
      w.visualViewport?.addEventListener?.("resize", misura);
    } catch (_error) {
      /* idem */
    }
  }
  doc.addEventListener?.("visibilitychange", () => {
    if (doc.visibilityState === "visible") misura();
  });
  /* E qualche volta dopo l'avvio, finche' Home Assistant finisce di
   * impaginarsi: il «resize» dice le cornici che cambiano misura, non quelle
   * che si spostano senza cambiarla. */
  for (const attesa of [100, 400, 1500, 3000, 6000]) root.setTimeout?.(misura, attesa);
}

/* Le finestre non cominciano sotto l'orologio.
 *
 * «Quando va sulle luci rgb per impostare i colori non si riesce più a
 * cliccare chiudi per tornare indietro: bisogna chiudere gda e riaprirlo»
 * (#215). Sul telefono la scheda della luce prende tutto lo schermo e la sua
 * intestazione — il nome, e «✕ CHIUDI» a destra — partiva dal bordo di sopra
 * della pagina. Dentro l'app di Home Assistant, col chiosco, quel bordo e'
 * il bordo del vetro: la pastiglia era disegnata sotto l'ora e la batteria, e
 * un dito li' lo prende il sistema, non la pagina.
 *
 * Il margine di sopra di ogni finestra diventa il piu' grande fra quello che
 * aveva e la fascia che si prende il sistema — il piu' grande, non la somma:
 * dove la fascia non c'e' (un computer, Home Assistant con la sua barra in
 * cima, un browser) tutto resta com'era al pixel.
 *
 * Due numeri e non uno. `--dm-cima-di-sistema` lo misura la plancia;
 * `--gdahome-alto` lo scrive l'app gdahome, che la fascia la sa da Flutter e
 * la scansa col corpo della pagina — ma una finestra fissa sta sopra il corpo,
 * e quel margine non lo eredita. */
function installaLaCima() {
  installStyle(
    "dm-cima-di-sistema-style",
    `
      :root{
        --dm-cima-di-sistema:env(safe-area-inset-top,0px);
        --dm-cima-libera:max(var(--dm-cima-di-sistema,0px),var(--gdahome-alto,0px))
      }
      /* Le finestre delle sezioni: la scheda della luce e quelle di modifica. */
      html body .dm-section-modal{padding-top:max(16px,var(--dm-cima-libera))!important}
      @media(max-width:620px){
        /* Sul telefono la finestra e' tutto lo schermo: comincia sotto la
           fascia e finisce in fondo, invece di restare alta quanto il vetro e
           scivolare giu' oltre il bordo. */
        html body .dm-section-modal{padding-top:var(--dm-cima-libera)!important}
        html body .dm-section-modal .dm-section-dialog{height:100%!important;max-height:100%!important}
      }
      /* Le finestre del guscio — dettagli, conferme, tastierini — ognuna col
         suo margine di prima come minimo: 15, 10 sotto i 768, 8 su WebKit. */
      html body .modal-wrapper:not(#editor-modal){padding-top:max(15px,env(safe-area-inset-top,0px),var(--dm-cima-libera))!important}
      @media(max-width:768px){
        html body .modal-wrapper:not(#editor-modal){padding-top:max(10px,env(safe-area-inset-top,0px),var(--dm-cima-libera))!important}
      }
      @supports (-webkit-touch-callout:none){
        html body .modal-wrapper:not(#editor-modal){padding-top:max(8px,var(--dm-cima-libera))!important}
      }
      /* La X del video a schermo intero. Su iPhone lo schermo intero e'
         finto — il riquadro del video diventa fisso e prende tutto il vetro —
         e la X stava a 16 pixel dal bordo di sopra: sotto l'ora e la fascia
         dell'app, dove non si vedeva e il dito non la prendeva. Scende sotto
         la fascia, e a destra scansa la tacca col telefono di traverso. Dove
         la fascia non c'e' resta a 16 pixel, come prima. */
      html body #close-fullscreen-btn{
        top:max(16px,calc(var(--dm-cima-libera,0px) + 12px),calc(env(safe-area-inset-top,0px) + 12px))!important;
        right:max(16px,calc(env(safe-area-inset-right,0px) + 12px))!important
      }
      html body #editor-modal.modal-wrapper{padding-top:max(24px,var(--dm-cima-libera))!important}
      @media(max-width:760px){
        html body #editor-modal.modal-wrapper{padding-top:var(--dm-cima-libera)!important}
      }
      /* Le finestre delle tessere di Home la leggono nel loro foglio, in
         home-widgets-section: il margine e' suo e un padrone basta. */

      /* La fascia dell'orologio e' della plancia, non di chi scorre.
       *
       * Il margine in cima tiene la testata sotto l'orologio solo finche' la
       * pagina e' ferma in cima: appena si scorre, le card salivano dietro
       * l'ora e la batteria e ci passavano attraverso — «Accendi tutto» scritto
       * sopra l'orologio, in Home Assistant come nell'app. Qui la fascia si
       * copre col fondo della plancia, ferma, alta quanto la fascia e non un
       * pixel di piu': dove la fascia non c'e' — un computer, Home Assistant
       * con la sua barra in cima — e' alta zero e non esiste. Sotto alle
       * finestre, che la scansano gia' da sole, e sotto al muro. */
      #dm-fascia-dell-orologio{
        position:fixed;left:0;right:0;top:0;height:var(--dm-cima-libera,0px);
        background:var(--bg-sculpted,#f0f4f8);z-index:8800;pointer-events:none
      }
    `,
  );
  const metti = () => {
    if (!doc.body || doc.getElementById("dm-fascia-dell-orologio")) return;
    const fascia = doc.createElement("div");
    fascia.id = "dm-fascia-dell-orologio";
    fascia.setAttribute("aria-hidden", "true");
    doc.body.append(fascia);
  };
  if (doc.body) metti();
  else doc.addEventListener?.("DOMContentLoaded", metti, { once: true });
}

export function installNavigationSection() {
  if (!doc || state.installed) return;
  state.installed = true;
  installaLaCima();
  misuraLeFasceDiSistema();
  /* Si rimisura quando lo schermo cambia forma: girare il telefono, aprire la
   * tastiera, entrare a schermo intero cambiano la fascia di sistema — e il
   * chiosco, che allarga la cornice a tutto il vetro, la ridimensiona. */
  tieniLeFasceMisurate();
  /* Il foglio prima di tutto: la tenda e' una regola di stile, e metterla
   * senza il foglio vorrebbe dire scriverla su un attributo che non tinge
   * niente — la barra resterebbe scoperta proprio nei millisecondi che si
   * volevano coprire. */
  installStyles();
  applyNavbarMode();
  installaLAttesaDellaBarra();
  configSempreUltima();
  accodaDopo("cdApplyNavOrder");
  accodaDopo("cdApplyNavVis");
  filtraDopo("render");
  /* Le funzioni del guscio possono non esserci ancora quando questo modulo si
   * installa: `accodaDopo` e `filtraDopo` in quel caso non agganciano niente e
   * lo dicono tornando falso. Riprovarci ai due momenti in cui il guscio
   * dichiara di esserci e' il modo di non restare senza aggancio per sempre —
   * e tutt'e due si rifiutano di avvolgere due volte la stessa funzione. */
  for (const evento of ["dashboardmodern:legacy-ready", "dashboardmodern:runtime-ready"])
    root.addEventListener?.(evento, () => {
      accodaDopo("cdApplyNavOrder");
      accodaDopo("cdApplyNavVis");
      filtraDopo("render");
    });
  /* La configurazione condivisa, arrivando, riscrive le chiavi: se quella
   * dell'altro dispositivo non la porta, qui resterebbe vuota e la barra
   * tornerebbe a scomparsa da sola. */
  root.addEventListener?.("dashboardmodern:persistence-restored", () => {
    applyNavbarMode();
    configSempreUltima();
    disegniNellaBarra();
  });
  /* La barra la riscrive il guscio a ogni giro di visibilita': i disegni si
   * rimettono quando succede, non una volta sola all'avvio. */
  for (const evento of ["dashboardmodern:legacy-ready", "dashboardmodern:runtime-ready"])
    root.addEventListener?.(evento, () => {
      sorvegliaLaBarra();
      disegniNellaBarra();
    });
  /* Il primo disegno, e poi il sorvegliante che tiene la barra a posto: gli
   * agganci al guscio qui sopra da soli non bastano, e il perche' sta scritto
   * accanto a `sorvegliaLaBarra`. Niente giri a tempo: e' la stessa regola con
   * cui questo modulo tiene il resto della barra. */
  disegniNellaBarra();
  sorvegliaLaBarra();
  installBarBehaviour();
  if (!installScroller()) {
    doc.addEventListener("DOMContentLoaded", () => installScroller(), { once: true });
  }
}

if (doc?.readyState === "loading") {
  doc.addEventListener("DOMContentLoaded", installNavigationSection, { once: true });
} else {
  senzaCadere(installNavigationSection);
}
