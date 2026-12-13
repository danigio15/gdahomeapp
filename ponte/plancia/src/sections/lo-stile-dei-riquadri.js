/* Il foglio dei riquadri con l'immagine, da solo.
 *
 * Lo installa `riquadri-con-immagine-section.js` sulla plancia intera, insieme
 * a tutto quello che serve a sceglierle e caricarle. Il pannello a muro
 * (`muro-runtime.js`) le immagini le mostra e basta: gli serve solo il
 * foglio, e senza le tessere col disegno uscivano senza stile. */
import { doc, installStyle } from "./shared.js";

/* Il testo di una card con la foto sotto si fa bianco — tranne i tasti, e
 * tranne quello che sta dentro una pillola, un distintivo o un'etichetta, che
 * hanno il loro fondo e il loro colore.
 *
 * La regola e' sempre stata questa, e dice «tranne» guardando gli antenati:
 * `[class*="pill"] *`. Sembra innocua e non lo e'. Per sapere a chi puo'
 * cambiare lo stile quando cambia una classe, il browser si tiene per ogni
 * regola l'elenco di chi dipende da cosa; e di una regola che dipende da «un
 * antenato qualunque con una classe che contiene…» non puo' tenere niente di
 * preciso: da li' in poi, a **ogni** classe che cambia su **qualunque**
 * elemento della pagina — non solo sulle card con la foto, e anche se di card
 * con la foto non ce n'e' nessuna — ricalcola lo stile di tutto quello che
 * quell'elemento ha dentro. Sul pannello a muro il cambio di scheda cambia la
 * classe della pagina: tutti i pezzi della pagina ricalcolati, ogni volta, e
 * con la fascia delle luci (ottocento pezzi di disegno) sei decimi e mezzo
 * di secondo su un NSPanel solo per quello.
 *
 * La stessa cosa si puo' dire senza guardare gli antenati: la card dice «qui
 * il testo e' bianco» con una variabile, che scende da sola a chi sta dentro;
 * la pillola, il distintivo e l'etichetta la spengono per i loro; e la regola
 * del bianco vale solo dove il contenitore la tiene accesa (una domanda di
 * stile, `@container style(...)`). Il risultato e' lo stesso, elemento per
 * elemento, e una classe che cambia tocca solo chi la porta.
 *
 * Le domande di stile non le capiscono tutti i browser (iOS prima del 18,
 * Firefox): li' resta la regola di prima, che e' lenta ma giusta. Si prova
 * una volta per browser e si tiene scritto ([capisceLeDomandeDiStile]). */
const CHI_SI_FA_BIANCO = "div,span,b,strong,label,p,h1,h2,h3,h4,em,output";
const COME_SI_FA_BIANCO = "color:#fff!important;text-shadow:0 1px 2px rgba(0,0,0,.45)";
const IL_TESTO_SI_FA_BIANCO = `.dm-rq-fondo :where(${CHI_SI_FA_BIANCO}):not(button *,button,select *,input,[class*="pill"],[class*="pill"] *,[class*="badge"] *,[class*="chip"] *,[class*="flag"],[class*="tag"]){${COME_SI_FA_BIANCO}}`;
const IL_TESTO_SI_FA_BIANCO_SENZA_ANTENATI = `.dm-rq-fondo{--dm-rq-bianco:1}
.dm-rq-fondo :is([class*="pill"],[class*="badge"],[class*="chip"]){--dm-rq-bianco:0}
@container style(--dm-rq-bianco:1){.dm-rq-fondo :where(${CHI_SI_FA_BIANCO}):not(button *,button,select *,input,[class*="pill"],[class*="flag"],[class*="tag"]){${COME_SI_FA_BIANCO}}}`;

/* Il velo e' quello delle prove (`riquadri-immagine`): scuro al 90% sul fondo,
 * dove stanno il nome e lo stato, e un filo in cima per l'interruttore. Cosi'
 * il bianco si legge sulla foto piu' chiara — una neve, un cielo — senza
 * dover misurare la foto. */
export const STILE_DEI_RIQUADRI = `
.dm-rq{position:relative;isolation:isolate;overflow:hidden;container-type:inline-size;box-sizing:border-box;
  border-radius:22px;background:#0b1220;color:#fff;text-align:left;
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.08),0 1px 1px rgba(15,23,42,.06),0 14px 28px -18px rgba(15,23,42,.6);
  transition:box-shadow .25s ease}
button.dm-rq{border:0;padding:0;margin:0;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.dm-rq>.dm-rq-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;margin:0;padding:0;border:0;max-width:none;
  pointer-events:none;user-select:none;-webkit-user-drag:none;transition:filter .35s ease,transform .35s ease}
.dm-rq:not(.on):not(.is-on)>.dm-rq-img{filter:grayscale(.75) brightness(.8) contrast(.95)}
.dm-rq:is(.on,.is-on)>.dm-rq-img{filter:saturate(1.1) brightness(1.04)}
.dm-rq::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;opacity:1;
  background:linear-gradient(to top,rgba(4,9,20,.9) 0%,rgba(4,9,20,.74) 24%,rgba(4,9,20,.3) 44%,rgba(4,9,20,0) 60%),
             linear-gradient(to bottom,rgba(4,9,20,.42) 0%,rgba(4,9,20,0) 26%)}
.dm-rq::after{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .3s ease;
  background:radial-gradient(120% 55% at 50% 112%,color-mix(in srgb,var(--acc,#0ea5e9) 55%,transparent),transparent 70%);mix-blend-mode:screen}
.dm-rq:is(.on,.is-on)::after{opacity:1}
.dm-rq:is(.on,.is-on){box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--acc,#0ea5e9) 90%,#fff),0 0 0 4px color-mix(in srgb,var(--acc,#0ea5e9) 22%,transparent),0 18px 38px -12px color-mix(in srgb,var(--acc,#0ea5e9) 75%,transparent)}
.dm-rq .dm-rq-alto{position:absolute;z-index:1;top:clamp(7px,4.4cqi,14px);left:clamp(7px,4.4cqi,14px);right:clamp(7px,4.4cqi,14px);display:flex;align-items:center;gap:8px;min-height:0}
.dm-rq .dm-rq-basso{position:absolute;z-index:1;left:clamp(10px,6cqi,18px);right:clamp(8px,5.5cqi,16px);bottom:clamp(9px,5.2cqi,14px);display:block;min-width:0}
.dm-rq .dm-rq-nome{font-family:Oswald,Inter,system-ui,sans-serif;font-weight:500;font-size:clamp(15px,9.4cqi,30px);line-height:1.06;letter-spacing:.005em;color:#fff;
  text-shadow:0 1px 2px rgba(0,0,0,.45);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;text-transform:none;margin:0}
.dm-rq .dm-rq-stato{margin-top:clamp(3px,2cqi,6px);display:flex;align-items:center;gap:6px;min-width:0;font-size:clamp(9.5px,4.7cqi,12px);font-weight:800;letter-spacing:.08em;text-transform:uppercase;
  color:rgba(255,255,255,.8);white-space:nowrap;overflow:hidden;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.dm-rq .dm-rq-stato>span{overflow:hidden;text-overflow:ellipsis;min-width:0;color:inherit;font:inherit;letter-spacing:inherit;text-transform:inherit}
.dm-rq .dm-rq-stato>span:empty{display:none}
.dm-rq .dm-rq-stato>.dm-rq-val:not(:empty)::before{content:"· "}
.dm-rq .dm-rq-stato>i{flex:none;width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.45)}
.dm-rq:is(.on,.is-on) .dm-rq-stato{color:color-mix(in srgb,var(--acc,#0ea5e9) 45%,#fff)}
.dm-rq:is(.on,.is-on) .dm-rq-stato>i{background:color-mix(in srgb,var(--acc,#0ea5e9) 60%,#fff);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc,#0ea5e9) 35%,transparent),0 0 10px var(--acc,#0ea5e9)}
/* I comandi in vetro: si leggono su qualunque foto. */
.dm-rq .dm-rq-int{margin:0 0 0 auto;flex:none;box-sizing:border-box;display:flex;align-items:center;justify-content:flex-start;padding:3px;
  width:clamp(34px,19.5cqi,54px);height:clamp(21px,11.9cqi,32px);border:0;border-radius:999px;cursor:pointer;
  background:rgba(15,23,42,.42);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.3);transition:background .2s ease}
.dm-rq .dm-rq-int>i{display:block;height:100%;aspect-ratio:1;border-radius:50%;background:#fff;box-shadow:0 2px 4px rgba(0,0,0,.35)}
.dm-rq .dm-rq-int.on,.dm-rq.is-on .dm-rq-int[data-dm-lucip-toggle],.dm-rq.on .dm-rq-int.dm-rq-segue{justify-content:flex-end;background:var(--acc,#0ea5e9);box-shadow:inset 0 0 0 1px rgba(255,255,255,.35),0 0 14px color-mix(in srgb,var(--acc,#0ea5e9) 70%,transparent)}
.dm-rq .dm-rq-int svg{display:none}
.dm-rq .dm-rq-tasto{margin:0 0 0 auto;flex:none;display:inline-flex;align-items:center;gap:6px;height:clamp(23px,13.5cqi,36px);padding:0 clamp(9px,6cqi,18px);border:0;border-radius:999px;cursor:pointer;
  font:inherit;font-size:clamp(10.5px,5.6cqi,15px);font-weight:800;color:#fff;white-space:nowrap;
  background:rgba(15,23,42,.42);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--acc,#0ea5e9) 70%,rgba(255,255,255,.4))}
.dm-rq .dm-rq-tasto>b{width:8px;height:8px;border-radius:50%;background:var(--acc,#0ea5e9);box-shadow:0 0 8px var(--acc,#0ea5e9)}
.dm-rq .dm-rq-foto{flex:none;display:grid;place-items:center;width:clamp(20px,10cqi,26px);height:clamp(20px,10cqi,26px);border-radius:8px;
  background:rgba(15,23,42,.42);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
.dm-rq:focus-visible{outline:3px solid color-mix(in srgb,var(--acc,#0ea5e9) 70%,#fff);outline-offset:2px}
/* Piu' tasti in vetro: ON e OFF, ▲ ■ ▼, il meno e il piu' del clima. Alti
 * almeno quanto un dito anche nel riquadro piu' piccolo. */
.dm-rq .dm-rq-due{margin:0 0 0 auto;flex:none;display:flex;gap:clamp(4px,2.4cqi,8px)}
.dm-rq .dm-rq-dt{flex:none;box-sizing:border-box;display:inline-grid;place-items:center;min-width:clamp(34px,17cqi,62px);height:clamp(30px,14cqi,44px);padding:0 clamp(6px,3.4cqi,12px);
  border:0;border-radius:999px;cursor:pointer;font:inherit;font-size:clamp(11px,5.2cqi,15px);font-weight:900;letter-spacing:.06em;color:#fff;white-space:nowrap;
  background:rgba(15,23,42,.46);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.32);transition:background .2s ease,transform .1s ease}
.dm-rq .dm-rq-dt:active{transform:scale(.95)}
.dm-rq .dm-rq-alto>.dm-rq-acceso{margin-left:auto}
.dm-rq .dm-rq-dt:disabled{opacity:.4;cursor:default}
.dm-rq .dm-rq-dt.si,.dm-rq .dm-rq-dt-on.si{background:linear-gradient(135deg,#fbbf24,#f59e0b);color:#1f2937;box-shadow:0 0 16px -2px #f59e0bcc}
.dm-rq .dm-rq-dt-off.si{background:rgba(255,255,255,.34);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.6)}
.dm-rq .dm-rq-dt.dm-rq-acceso.si{background:var(--acc,#0ea5e9);color:#fff;box-shadow:0 0 14px color-mix(in srgb,var(--acc,#0ea5e9) 70%,transparent)}
.dm-rq .dm-rq-dt.premuto{outline:2px solid #fff;outline-offset:2px}
/* La fila dei comandi sul velo, sotto lo stato: il modo, il meno, i gradi, il
 * piu'; la barra della luminosita'. */
.dm-rq .dm-rq-comandi{margin-top:clamp(5px,3cqi,10px);display:flex;flex-wrap:wrap;align-items:center;gap:clamp(4px,2.4cqi,8px);min-width:0}
.dm-rq .dm-rq-gradi{margin-left:auto;display:inline-flex;align-items:center;gap:clamp(4px,2.4cqi,8px)}
.dm-rq .dm-rq-gradi>b{min-width:2.6em;text-align:center;font-family:Oswald,Inter,sans-serif;font-weight:500;font-size:clamp(17px,9cqi,30px);line-height:1;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.dm-rq .dm-rq-estremo{flex:1 1 100%;display:flex;align-items:center;gap:8px;min-width:0}
.dm-rq .dm-rq-estremo>i{font-style:normal;font-size:clamp(10px,4.6cqi,12px);font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:color-mix(in srgb,var(--est,#fff) 55%,#fff)}
.dm-rq .dm-rq-modo{min-width:0;letter-spacing:.02em}
.dm-rq .dm-rq-barra{flex:1 1 100%;min-width:0}
/* Una lettura (un sensore che dice un numero): il numero grande sul velo,
 * l'immagine sempre a colori — «spento» non vuol dire niente per una
 * batteria al 76 %. */
.dm-rq.dm-rq-lettura:not(.on):not(.is-on)>.dm-rq-img{filter:saturate(1.05)}
.dm-rq.dm-rq-lettura .dm-rq-stato{font-family:Oswald,Inter,sans-serif;font-weight:500;font-size:clamp(17px,10cqi,34px);letter-spacing:.01em;text-transform:none;color:#fff}
.dm-rq.dm-rq-lettura .dm-rq-stato>i{display:none}
/* L'immagine di fondo di una card che non e' un riquadro con l'immagine (le
 * card del guscio, le strisce del mixer): la foto sotto, un velo scuro sopra,
 * e la card con tutti i suoi comandi al suo posto, in chiaro. */
.dm-rq-fondo{position:relative;isolation:isolate;overflow:hidden}
.dm-rq-fondo>.dm-rq-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2;margin:0;padding:0;border:0;max-width:none;pointer-events:none;user-select:none;-webkit-user-drag:none}
.dm-rq-fondo>.dm-rq-velo{position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;
  background:linear-gradient(to top,rgba(4,9,20,.86) 0%,rgba(4,9,20,.58) 42%,rgba(4,9,20,.3) 100%)}
/* Il testo si fa bianco; i tasti tengono il loro vestito (e il loro stato,
 * acceso o spento), col vetro dietro perche' si stacchino dalla foto. */
.dm-rq-fondo{color:#fff}
${IL_TESTO_SI_FA_BIANCO}
.dm-rq-fondo :where(button){-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
/* Le tessere della Home sono un <button>, e la regola qui sopra lascia
 * stare quello che sta dentro i bottoni: il nome e il numero restavano nei
 * colori della tessera chiara, quasi neri sul disegno (#287: «c'è poco
 * contrasto, e sui dispositivi sono troppo piccole»). Qui: bianchi, con
 * un'ombra che li stacca, un velo scuro anche in alto dove sta il nome, e la
 * riga sotto un poco piu' grande e piena. */
#dm-widgets .dm-tile.dm-rq-fondo :where(.dm-tile-label,.dm-tile-value,.dm-tile-value *,.dm-tile-val,.dm-tile-unit,.dm-tile-misura,.dm-tile-testo,.dm-tile-caption,.dm-tile-caption *,.dm-tile-sotto,.dm-tile-sotto *,.dm-tile-scroll,.dm-tile-scroll *){color:#fff!important;-webkit-text-fill-color:#fff;opacity:1!important;text-shadow:0 1px 3px rgba(0,0,0,.7),0 0 1px rgba(0,0,0,.6)}
#dm-widgets .dm-tile.dm-rq-fondo :is(.dm-tile-scroll,.dm-tile-caption,.dm-tile-sotto){font-size:max(13px,1em);font-weight:700}
#dm-widgets .dm-tile.dm-rq-fondo>.dm-rq-velo{background:linear-gradient(to bottom,rgba(4,9,20,.62) 0%,rgba(4,9,20,.42) 45%,rgba(4,9,20,.82) 100%)}
/* Lo stesso guaio sulle card della Temperatura con la foto della stanza
 * (#294: «i dati che mostra sono troppo scuri e non si capiscono»): il foglio
 * della Temperatura scrive nome, gradi e umidita' coi colori della card chiara
 * e con un selettore piu' forte di quello qui sopra. Qui vincono: bianchi. */
#temp-grid .temp-card.dm-rq-fondo :where(.cp-name,.cp-temp-current,.cp-temp-current-lbl,.cp-temp-target .lbl,.cp-temp-target .val,.dm-temp-fuori-nota){color:#fff!important;-webkit-text-fill-color:#fff;opacity:1!important;text-shadow:0 1px 3px rgba(0,0,0,.7),0 0 1px rgba(0,0,0,.6)}
#temp-grid .temp-card.dm-rq-fondo .cp-temp-current::after{color:rgba(255,255,255,.8)!important}
#temp-grid .temp-card.dm-rq-fondo>.dm-rq-velo{background:linear-gradient(to bottom,rgba(4,9,20,.62) 0%,rgba(4,9,20,.48) 45%,rgba(4,9,20,.84) 100%)}
/* E sulle stanze in Home (#348): il nome, i gradi, l'umidita' e la
 * didascalia sono <i> e <small>, che la regola generale non prende. */
.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-nome,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-gradi,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-grado,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-umido,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-didascalia{color:#fff!important;-webkit-text-fill-color:#fff;opacity:1!important;text-shadow:0 1px 3px rgba(0,0,0,.7),0 0 1px rgba(0,0,0,.6)}
.dm-stanza-plancia.dm-rq-fondo>.dm-rq-velo{background:linear-gradient(to bottom,rgba(4,9,20,.62) 0%,rgba(4,9,20,.42) 45%,rgba(4,9,20,.82) 100%)}
/* E vincono anche sul nuovo aspetto, che riporta nomi e numeri al colore
 * del testo con selettori ancora piu' forti: «Luci» grigio sul disegno della
 * tessera, l'umidita' quasi nera sulla foto della stanza. Una regola
 * importante dentro un livello batte tutte quelle importanti fuori dai
 * livelli, qualunque sia il selettore. Le regole qui sopra restano per i
 * browser che i livelli non li conoscono. */
@layer dm-sopra-la-foto{
#dm-widgets .dm-tile.dm-rq-fondo :where(.dm-tile-label,.dm-tile-value,.dm-tile-value *,.dm-tile-val,.dm-tile-unit,.dm-tile-misura,.dm-tile-testo,.dm-tile-caption,.dm-tile-caption *,.dm-tile-sotto,.dm-tile-sotto *,.dm-tile-scroll,.dm-tile-scroll *),
#temp-grid .temp-card.dm-rq-fondo :where(.cp-name,.cp-temp-current,.cp-temp-current-lbl,.cp-temp-target .lbl,.cp-temp-target .val,.dm-temp-fuori-nota),
.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-nome,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-gradi,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-grado,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-umido,.dm-stanza-plancia.dm-rq-fondo .dm-stanza-plancia-didascalia{color:#fff!important;-webkit-text-fill-color:#fff!important;opacity:1!important}
}

/* La vasca con la sua foto: il disegno della piscina lascia il posto alla
 * foto, e restano le scritte dello stato. */
.dm-pool-stage.dm-rq-fondo>:is(.dm-pool-sky,.dm-pool-sun,.dm-pool-hedge,.dm-pool-plant,.dm-pool-deck,.dm-pool-lounger,.dm-pool-parasol,.dm-pool-basin){visibility:hidden}

/* I Dispositivi della Home: la card del guscio col vestito nuovo. */
html body .dev-card.dm-rq{padding:0;border:0;aspect-ratio:1;background:#0b1220}
html body .dev-card.dm-rq.on,html body.dark-theme .dev-card.dm-rq.on{background:#0b1220;border:0}
html body .dev-card.dm-rq .dm-rq-stato .dev-st{font-size:inherit;letter-spacing:inherit;color:inherit;font-weight:inherit}
html body .dev-card.dm-rq .dm-rq-stato .dev-val{font:inherit;color:inherit;margin:0}
/* Lo stato e la lettura su due righe: in una sola la wallbox diceva
 * «IN FUNZI… · 4,20 KW · 7…», e non si leggeva ne' l'uno ne' l'altra. */
html body .dev-card.dm-rq .dm-rq-stato{flex-wrap:wrap;row-gap:2px}
html body .dev-card.dm-rq .dm-rq-stato>.dev-val{flex:1 0 100%;padding-left:13px;text-transform:none;letter-spacing:.02em}
html body .dev-card.dm-rq .dm-rq-stato>.dev-val::before{content:none}

/* I Dispositivi SENZA immagine, accesi, col tema scuro.
 *
 * Il guscio veste la card accesa d'azzurro chiaro (#e0f2fe → #bae6fd), e la
 * versione notturna l'ha scritta sotto «body.dark-theme»: una classe che
 * nessuno mette piu', perche' il tema scuro della plancia e'
 * «html[data-theme="dark"]». Cosi' la card accesa restava azzurro chiaro
 * anche al buio, col nome in «var(--text)» — quasi bianco — sopra: «Luce
 * scale» non si leggeva. Qui la card accesa al buio fa come le altre card
 * accese della plancia (le luci, le prese): il fondo scuro della carta con
 * l'alone del colore della sezione, il bordo acceso, il testo chiaro. Col tema
 * chiaro non cambia niente: queste righe vivono solo sotto l'attributo. */
html[data-theme="dark"] .dev-card.on:not(.dm-rq){border-color:color-mix(in srgb,#0ea5e9 60%,transparent);
  background:radial-gradient(120% 90% at 100% 0%,color-mix(in srgb,#0ea5e9 26%,transparent) 0%,transparent 62%),linear-gradient(150deg,color-mix(in srgb,#0ea5e9 16%,var(--card-bg,#141e34)),var(--card-bg,#141e34) 62%);
  box-shadow:0 0 0 1px color-mix(in srgb,#0ea5e9 22%,transparent),0 14px 30px -16px color-mix(in srgb,#0ea5e9 60%,transparent)}
html[data-theme="dark"] .dev-card.on:not(.dm-rq) .dev-nm,html[data-theme="dark"] .dev-card.on:not(.dm-rq) .dev-val{color:var(--text,#e6edf7)}
html[data-theme="dark"] .dev-card.on:not(.dm-rq) .dev-st{color:#7dd3fc}
html[data-theme="dark"] .dev-card.on:not(.dm-rq) .dev-pwr{background:rgba(14,165,233,.2);color:#7dd3fc;box-shadow:inset 0 0 0 1px rgba(125,211,252,.35)}

/* Le prese con l'immagine: larghe come le altre card della griglia, e alte
 * abbastanza per la foto. Non portano la classe della card delle luci: il suo
 * vestito (il bordo, il fondo, la striscia in basso) e' suo, e qui se ne
 * mette un altro. */
.dm-rq.dm-lucip-rq{display:block;width:100%;aspect-ratio:16/9;min-height:150px}
.dm-rq.dm-lucip-rq[data-dm-lucip-available="false"]{opacity:.55}
/* ── il blocco «Immagine» degli editor ── */
.dm-rqi{--rqi-bordo:var(--divider-color,#dbe4ee);--rqi-carta:var(--card-bg,var(--card-background-color,#fff));--rqi-testo:var(--text,var(--primary-text-color,#0f172a));--rqi-tenue:var(--text-dim,var(--secondary-text-color,#64748b));
  grid-column:1/-1;min-width:0;max-width:100%;display:grid;gap:12px;margin:10px 0 4px;padding:14px;border-radius:18px;border:1px solid var(--rqi-bordo);color:var(--rqi-testo);
  background:linear-gradient(180deg,color-mix(in srgb,var(--rqi-carta) 96%,#0ea5e9),var(--rqi-carta));text-align:left}
.dm-rqi *{box-sizing:border-box}
.dm-rqi-testa{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.dm-rqi-testa h3{margin:0;font-family:Oswald,Inter,sans-serif;font-weight:700;font-size:18px;letter-spacing:.04em;text-transform:uppercase}
.dm-rqi-testa small{margin-left:auto;font-size:12px;color:var(--rqi-tenue);font-weight:600}
.dm-rqi-due{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:10px}
.dm-rqi>*,.dm-rqi-crop>*,.dm-rqi-due>*{min-width:0}
.dm-rqi-big{display:flex;align-items:center;gap:12px;width:100%;padding:11px 13px;border-radius:14px;border:1px solid var(--rqi-bordo);background:var(--rqi-carta);color:inherit;font:inherit;text-align:left;cursor:pointer;
  box-shadow:0 6px 14px -12px rgba(15,23,42,.5)}
.dm-rqi-big:hover,.dm-rqi-big:focus-within,.dm-rqi-big[aria-expanded="true"]{border-color:#0ea5e9;box-shadow:0 0 0 3px rgba(14,165,233,.15)}
.dm-rqi-big>.dm-rqi-ic{flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;background:color-mix(in srgb,#0ea5e9 14%,var(--rqi-carta));color:#0369a1}
.dm-rqi-big>.dm-rqi-ic.viola{background:color-mix(in srgb,#8b5cf6 14%,var(--rqi-carta));color:#6d28d9}
.dm-rqi-big b{display:block;font-size:14px;font-weight:800}
.dm-rqi-big small{display:block;margin-top:2px;font-size:11.5px;font-weight:600;color:var(--rqi-tenue)}
.dm-rqi-big input[type=file]{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
.dm-rqi-big{position:relative}
.dm-rqi-stato{display:block;font-size:12px;font-weight:700;color:var(--rqi-tenue)}
.dm-rqi-stato:empty{display:none}
.dm-rqi-stato[data-tipo="errore"]{color:#b91c1c}
.dm-rqi-sub{font-size:11px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:var(--rqi-tenue);margin:2px 2px 0}
.dm-rqi-cerca{width:100%;height:38px;padding:0 12px;border-radius:12px;border:1px solid var(--rqi-bordo);background:var(--rqi-carta);color:inherit;font:inherit;font-size:13.5px}
.dm-rqi-griglia{display:grid;gap:10px}
.dm-rqi-pollici{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(86px,100%),1fr));gap:8px}
.dm-rqi-pollice{position:relative;aspect-ratio:1;padding:0;border:0;border-radius:12px;overflow:hidden;cursor:pointer;background:#0b1220;box-shadow:inset 0 0 0 1px rgba(15,23,42,.1)}
.dm-rqi-pollice img{display:block;width:100%;height:100%;object-fit:cover}
.dm-rqi-pollice span{position:absolute;left:0;right:0;bottom:0;padding:12px 6px 5px;font-size:10.5px;font-weight:800;color:#fff;text-align:left;
  background:linear-gradient(to top,rgba(4,9,20,.85),transparent);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dm-rqi-pollice.si{box-shadow:0 0 0 3px #0ea5e9}
.dm-rqi-pollice:focus-visible{outline:3px solid #0ea5e9;outline-offset:2px}
.dm-rqi-vuoto{font-size:12.5px;color:var(--rqi-tenue);font-weight:600;padding:6px 2px}
.dm-rqi-crop{display:grid;grid-template-columns:minmax(0,1fr) 190px;gap:14px;align-items:start}
@media (max-width:640px){.dm-rqi-crop{grid-template-columns:minmax(0,1fr)}}
.dm-rqi-tela{position:relative;width:100%;max-height:300px;margin:0 auto;border-radius:14px;overflow:hidden;background:#0b1220;touch-action:none;cursor:grab;user-select:none}
.dm-rqi-tela:active{cursor:grabbing}
.dm-rqi-tela:focus-visible{outline:3px solid #0ea5e9;outline-offset:2px}
.dm-rqi-tela>img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;-webkit-user-drag:none}
.dm-rqi-cornice{position:absolute;border-radius:12px;box-shadow:0 0 0 2px #fff,0 0 0 9999px rgba(2,6,23,.58);pointer-events:none;
  background:linear-gradient(90deg,transparent calc(33.3% - .5px),rgba(255,255,255,.35) calc(33.3% - .5px) calc(33.3% + .5px),transparent 0 calc(66.6% - .5px),rgba(255,255,255,.35) calc(66.6% - .5px) calc(66.6% + .5px),transparent 0),
             linear-gradient(180deg,transparent calc(33.3% - .5px),rgba(255,255,255,.35) calc(33.3% - .5px) calc(33.3% + .5px),transparent 0 calc(66.6% - .5px),rgba(255,255,255,.35) calc(66.6% - .5px) calc(66.6% + .5px),transparent 0)}
.dm-rqi-mano{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);padding:5px 10px;border-radius:10px;background:rgba(15,23,42,.6);color:#fff;font-size:11.5px;font-weight:700;white-space:nowrap;pointer-events:none}
.dm-rqi-lato{display:grid;gap:10px;align-content:start}
.dm-rqi-seg{display:flex;gap:3px;padding:3px;border-radius:11px;background:color-mix(in srgb,var(--rqi-testo) 7%,var(--rqi-carta))}
.dm-rqi-seg button{flex:1;padding:7px 4px;border:0;border-radius:9px;background:none;color:var(--rqi-tenue);font:inherit;font-size:12px;font-weight:800;cursor:pointer}
.dm-rqi-seg button.si{background:var(--rqi-carta);color:var(--rqi-testo);box-shadow:0 1px 3px rgba(15,23,42,.15)}
.dm-rqi-zoom{display:grid;gap:6px}
.dm-rqi-zoom span{display:flex;justify-content:space-between;font-size:11px;font-weight:800;color:var(--rqi-tenue);text-transform:uppercase;letter-spacing:.06em}
.dm-rqi-zoom b{color:var(--rqi-testo)}
.dm-rqi-zoom input{width:100%;accent-color:#0ea5e9}
.dm-rqi-anteprima{display:grid;justify-items:center}
.dm-rqi-anteprima .dm-rq{width:100%;max-width:190px;border-radius:18px}
.dm-rqi-mini{font-size:11.5px;line-height:1.45;color:var(--rqi-tenue);font-weight:600}
.dm-rqi-azioni{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.dm-rqi-togli{height:36px;padding:0 14px;border-radius:12px;border:1.5px solid #fecaca;background:#fff5f5;color:#b91c1c;font:inherit;font-size:13px;font-weight:800;cursor:pointer}
.dm-rqi-nota{display:flex;gap:12px;align-items:flex-start;padding:11px 13px;border-radius:14px;background:color-mix(in srgb,#22c55e 10%,var(--rqi-carta));border:1px solid color-mix(in srgb,#22c55e 35%,transparent);color:inherit}
.dm-rqi-nota>.dm-rqi-ic{flex:none;width:28px;height:28px;border-radius:9px;display:grid;place-items:center;background:color-mix(in srgb,#22c55e 22%,var(--rqi-carta));color:#15803d}
.dm-rqi-nota b{display:block;font-size:13px;font-weight:800}
.dm-rqi-nota small{display:block;margin-top:2px;font-size:11.5px;line-height:1.45;font-weight:600;color:var(--rqi-tenue)}

/* La scheda dei Dispositivi nella Home del Config. */
.dm-rq-dispositivi{margin-top:18px}
.dm-rq-dispositivi .dm-rq-riga{align-items:center}
.dm-rq-dispositivi .dm-rq-pollicino{flex:none;width:40px;height:40px;border-radius:10px;overflow:hidden;display:grid;place-items:center;font-size:20px;background:color-mix(in srgb,var(--text,#0f172a) 6%,transparent)}
.dm-rq-dispositivi .dm-rq-pollicino img{width:100%;height:100%;object-fit:cover;display:block}
.dm-rq-dispositivi .dm-rq-apri{flex:none;height:34px;padding:0 12px;border-radius:11px;border:1px solid var(--divider-color,#dbe4ee);background:var(--card-bg,#fff);color:inherit;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer}
.dm-rq-dispositivi .dm-rq-apri[aria-expanded="true"]{border-color:#0ea5e9;color:#0369a1}
/* Sul telefono, con l'interruttore accanto, il tasto dice solo 🖼️: il nome
 * della stanza ha bisogno di quel posto per leggersi intero. */
@media (max-width:600px){.dm-rq-card-pannello .dm-rq-apri{padding:0 10px}.dm-rq-card-pannello .dm-rq-apri-testo{display:none}}
#ed-body .dm-rq-dispositivi .dm-rq-riga .ed-row-main{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:1px;min-width:0;flex:1 1 auto}
#ed-body .dm-rq-dispositivi .dm-rq-riga .ed-row-new,#ed-body .dm-rq-dispositivi .dm-rq-riga .ed-row-old{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#ed-body .dm-rq-card-pannello .dm-rq-mostra{display:inline-flex;align-items:center;flex:none;margin:0 2px 0 0;cursor:pointer}
#ed-body .dm-rq-card-pannello .dm-rq-mostra input{appearance:none;-webkit-appearance:none;position:relative;width:40px!important;height:24px!important;margin:0;padding:0!important;border:0!important;border-radius:999px!important;background:#94a3b8!important;transition:background .15s;cursor:pointer}
#ed-body .dm-rq-card-pannello .dm-rq-mostra input::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .15s}
#ed-body .dm-rq-card-pannello .dm-rq-mostra input:checked{background:#0ea5e9!important}
#ed-body .dm-rq-card-pannello .dm-rq-mostra input:checked::after{transform:translateX(16px)}
#ed-body .dm-rq-card-pannello .dm-rq-mostra input:focus-visible{outline:3px solid color-mix(in srgb,var(--accent,#3b82f6) 35%,transparent);outline-offset:2px}
#ed-body .dm-rq-card-pannello .dm-rq-riga[data-dm-rq-stato="spenta"] .dm-rq-pollicino{filter:grayscale(1);opacity:.55}
.dm-rq-card-pannello .dm-rq-sub-titolo{margin:16px 2px 6px;font-size:11px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:var(--text-dim,#64748b)}
`;

/** Il foglio in pagina, una volta sola (lo stesso id dei due ingressi). */
/** Il foglio, con la regola del testo bianco nella forma che il browser capisce. */
export function stileDeiRiquadri({ domandeDiStile = false } = {}) {
  return domandeDiStile
    ? STILE_DEI_RIQUADRI.replace(IL_TESTO_SI_FA_BIANCO, IL_TESTO_SI_FA_BIANCO_SENZA_ANTENATI)
    : STILE_DEI_RIQUADRI;
}

/* Se il browser capisce `@container style(...)`. Non c'e' modo di chiederlo:
 * si prova, con un pezzo che non si vede, e si guarda se la regola ha preso.
 * Guardare costa un ricalcolo degli stili, quindi la risposta si tiene
 * scritta accanto al nome del browser e si richiede solo quando cambia. */
const CHIAVE_DELLE_DOMANDE = "dm_rq_domande_di_stile";
export function capisceLeDomandeDiStile(scope = globalThis) {
  const documento = scope.document;
  if (!documento?.createElement || typeof scope.getComputedStyle !== "function") return false;
  const browser = String(scope.navigator?.userAgent || "");
  try {
    const saputo = JSON.parse(scope.localStorage?.getItem(CHIAVE_DELLE_DOMANDE) || "null");
    if (saputo && saputo.browser === browser) return saputo.si === true;
  } catch (_errore) {}
  let si = false;
  try {
    const prova = documento.createElement("div");
    prova.setAttribute("aria-hidden", "true");
    prova.style.cssText =
      "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden;--dm-rq-prova:1";
    const foglio = documento.createElement("style");
    foglio.textContent =
      "@container style(--dm-rq-prova:1){.dm-rq-prova-dentro{--dm-rq-prova-esito:1}}";
    const dentro = documento.createElement("i");
    dentro.className = "dm-rq-prova-dentro";
    prova.append(foglio, dentro);
    (documento.body || documento.documentElement).append(prova);
    si = scope.getComputedStyle(dentro).getPropertyValue("--dm-rq-prova-esito").trim() === "1";
    prova.remove();
  } catch (_errore) {
    si = false;
  }
  try {
    scope.localStorage?.setItem(CHIAVE_DELLE_DOMANDE, JSON.stringify({ browser, si }));
  } catch (_errore) {}
  return si;
}

export function installaLoStileDeiRiquadri() {
  if (!doc?.head || doc.getElementById("dm-riquadri-con-immagine-style")) return false;
  return installStyle(
    "dm-riquadri-con-immagine-style",
    stileDeiRiquadri({ domandeDiStile: capisceLeDomandeDiStile() }),
  );
}
