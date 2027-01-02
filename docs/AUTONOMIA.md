# Da add-on di Home Assistant a sistema per conto suo

«Se riusciamo a strutturare tutto, mano mano ci staccheremo completamente da
Home Assistant e diventeremo noi un nuovo SO.»

Questo foglio dice dove siamo, dove si va e in che ordine. È scritto per chi
mette le mani nel codice: quando un pezzo cambia, cambia anche qui.

## Com'è oggi

| Mestiere | Chi lo fa oggi |
| --- | --- |
| Quello che si vede: plancia, pannello a muro, app, navigatore | GdAHome |
| Storico dell'energia, resoconti, automazioni facili, notifiche | GdAHome (`ponte/`) |
| Accessi, ruoli, ospiti, collegamento da fuori casa | GdAHome |
| Parlare coi dispositivi: auto, antifurto, audio, navigatore | GdAHome, **dentro** Home Assistant |
| Parlare coi dispositivi: tutto il resto | Home Assistant |
| Gli stati, i comandi, il registro di dispositivi e stanze | Home Assistant |
| Il sistema della macchina, gli aggiornamenti, i dischi | Home Assistant |

Le integrazioni scritte da noi sono nostre nel codice e si aggiornano con
l'add-on, ma girano nel processo di Home Assistant: senza di lui oggi non
funzionano. Va detto così anche a chi usa GdAHome: «scritte da GdAHome», mai
«senza Home Assistant».

## L'idea: una marca alla volta, senza che nessuno se ne accorga

La pagina «Integrazioni» del Config mostra **famiglie e marche**, non chi le
serve. Chi serve una marca lo sa il ponte (`ponte/src/collega.js`), e lo può
cambiare senza toccare la pagina, le stanze, le automazioni o la plancia.

Una marca passa per tre stati:

1. **di Home Assistant** — la sua integrazione, la sua procedura guidata;
2. **scritta da GdAHome** — la nostra, portata dall'add-on dentro Home
   Assistant (`ponte/integrazioni/`, `NOSTRE` in
   `ponte/src/famiglie-delle-integrazioni.js`);
3. **del motore di GdAHome** — la nostra, fuori da Home Assistant.

La barra «Scritte da GdAHome» conta le marche collegate in casa che stanno
nel secondo o nel terzo stato.

## Le tappe

### 1. Un posto solo per collegare — fatto

La sezione «Integrazioni», il catalogo per famiglie, le porte
`ponte/collega/*`.

### 2. Il motore

Un processo dell'add-on che tiene i dispositivi da sé: li cerca in rete, ci
parla, ne ricorda lo stato, accetta i comandi.

- Le marche si scrivono come quelle che abbiamo già: una classe per marca,
  una lettura, i comandi, una centrale finta per le prove. Le nostre
  integrazioni di oggi si portano nel motore cambiando il telaio e non la
  parte che parla col dispositivo.
- Finché Home Assistant c'è, il motore gli **presta** i dispositivi con una
  sola integrazione sottile, `gdahome`. Le entità tengono l'identificativo
  che avevano: stanze, automazioni e storico non si accorgono del cambio.
- Si parte da quello che parla in casa, senza account e con un protocollo
  pubblico: gli inverter che espongono SunSpec su Modbus TCP, poi le prese e
  i relè con un'interfaccia locale documentata.

Da decidere prima di cominciare: quanta memoria in più costa sui mini PC
piccoli, e come si passa una voce dal vecchio al nuovo senza ricollegarla.

### 3. Il registro nostro

Stanze, dispositivi ed entità tenuti da GdAHome. La plancia li legge dal
ponte e non più da Home Assistant; Home Assistant diventa **una delle fonti**,
come una marca. È la tappa che decide tutto: dopo questa, una casa con sole
marche nostre funziona con Home Assistant spento.

### 4. Senza Home Assistant

GdAHome si installa anche dove Home Assistant non c'è: un contenitore, poi
un'immagine per mini PC con gli aggiornamenti e i backup. Chi ha Home
Assistant lo può tenere, collegato come le altre fonti.

## Le regole

- **Niente si rompe.** Una marca passa al motore solo quando fa tutto quello
  che faceva prima, e si può tornare indietro.
- **Prima in casa, poi via internet.** A parità di marca si scrive la strada
  locale.
- **Niente promesse.** Le etichette dicono chi serve una marca oggi, non chi
  la servirà.
- **Solo codice nostro.** Dai progetti degli altri si prendono i fatti — un
  indirizzo, un registro, un formato — e mai il codice, se la licenza non lo
  permette.
