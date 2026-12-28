/* Le caselle che sono configurazione della casa, in un elenco solo.
 *
 * L'elenco stava dentro `sections/config-persistence-section.js`, ed era li'
 * che serviva: dice cosa viaggia fra i dispositivi e cosa resta sul vetro che
 * l'ha scritto. Ma non e' il solo che lo guarda. Il cancello degli stati
 * (`core/state-event-gate.js`) legge le stesse caselle per sapere quali entita'
 * la casa ha configurato — quello che non e' configurato non merita un
 * ridisegno — e per anni se n'e' tenuto una copia a mano.
 *
 * Una copia a mano di un elenco che cresce e' un elenco che resta indietro, e
 * infatti era rimasto indietro di una ventina di chiavi: le prese, le aree
 * d'allarme, i lettori, gli animali, e da ultimo i varchi, le macchine del
 * server e la ventilazione. Il difetto che ne veniva era muto e cattivo — le
 * entita' che stavano SOLO in quelle chiavi non passavano piu' il cancello,
 * quindi le loro tessere restavano ferme sull'ultimo valore finche' non si
 * muoveva qualcos'altro.
 *
 * Adesso l'elenco e' uno. Sta qui, in `core/`, perche' qui non ci sono effetti
 * al caricamento e chiunque puo' leggerlo in qualunque ordine: la persistenza
 * lo ri-esporta cosi' com'e' — chi lo importava da li' non si accorge di
 * niente — e il cancello se lo fa passare da chi lo installa.
 *
 * Chi aggiunge una chiave qui alza anche `CONFIG_KEYS_REVISION`, che sta con
 * la persistenza insieme al racconto delle revisioni: e' quel numero a dire
 * alle plance vecchie che il salvataggio parla una lingua piu' nuova della
 * loro. Il guardiano `tests/nessuna-configurazione-resta-a-terra.test.js`
 * legge questo file e non lascia passare una casella dimenticata.
 */

/* La revisione 5 aggiunge le persone (`cd_people`): un salvataggio scritto
 * prima che la chiave esistesse non puo' dire «cancellata», e il travaso di
 * `mergeLegacyMissingConfig` gliela riempie da questo dispositivo.
 * La revisione 6 aggiunge le aperture della Sicurezza (`cd_security_doors`,
 * #195) e le liste ToDo della Home (`cd_todo`, #201), con la stessa regola.
 * La revisione 7 aggiunge le preferenze del ponte dei widget (`cd_widgets`):
 * quali tessere si vedono in Home e in che ordine.
 * La revisione 8 aggiunge le due scelte della 1.3.1: quali modalita' della
 * centrale si vogliono vedere (`cd_antifurto_modi`) e cosa fa il tasto Clima
 * rapido (`cd_clima_rapido`). Sono preferenze della plancia, non del
 * dispositivo che le ha fatte: senza stare qui restavano su un telefono solo e
 * dal backup sparivano.
 * La revisione 9 aggiunge le tre che mancavano ancora: le icone degli avvisi
 * (`cd_avvisi_icone`), le entita' assegnate a mano a una stanza
 * (`cd_stanze_entita`) e il segno progressivo delle auto (`cd_ev_meta`). Le
 * prime due erano configurazione che restava su un dispositivo solo; la terza
 * e' la guardia contro gli identificativi riusati, e senza viaggiare non
 * guardava niente.
 * La revisione 10 aggiunge le cose che si guardano e basta
 * (`cd_solo_lettura`). «Non e' meglio oscurare il tasto accendi/spegni sulla
 * presa del frigo?» — si', ed e' una decisione della casa, non del telefono da
 * cui la si e' presa: se non viaggia, il frigo e' protetto sul telefono di chi
 * ha configurato la plancia e spegnibile su tutti gli altri, che e' esattamente
 * il contrario di quello che serve.
 * La revisione 11 aggiunge le prese (`cd_prese`). Prima le prese si
 * configuravano fra le luci — la scheda Luci accetta anche `switch.` — e
 * viaggiavano dentro `cd_luci`; adesso hanno un elenco loro, e senza stare qui
 * resterebbero sul telefono che le ha configurate.
 * La revisione 12 aggiunge i passi del tasto Clima rapido per unita'
 * (`cd_clima_rapido_unita`): la cameretta a 24 gradi e il salone a 26 sono
 * una scelta della casa, e deve valere da ogni telefono.
 * La revisione 13 aggiunge le entita' in evidenza (`cd_evidenza`) — la tessera
 * della Home che tiene d'occhio sensori senza stanza — e il registro dei
 * sensori di fumo gia' visti (`cd_fumo_rilevato`): entrambe descrivono la
 * casa, non il telefono, e senza stare qui resterebbero sul dispositivo che
 * le ha configurate. */
/* La revisione 14 aggiunge il verso girato (#244): i sensori porta/finestra
 * che stanno a ON quando l'infisso e' chiuso (`cd_stati_invertiti`). E' un
 * fatto dei fili, non del telefono: letto da un dispositivo solo, gli altri
 * continuerebbero a dire «aperta» su una finestra chiusa. Con lei viaggiano
 * anche le quattro della stessa stagione che erano rimaste solo nelle liste
 * legacy del runtime — le voci del Caldo (`cd_termico_caldo`), i programmi
 * della lavatrice (`cd_lavatrice_programmi`), la card del Clima girata
 * (`cd_clima_inverti_card`) e la stazione meteo propria
 * (`cd_meteo_entita_proprie`): senza stare qui restavano sul dispositivo
 * che le aveva configurate e il ripristino da un altro le perdeva. */
/* La revisione 15 aggiunge lo scaldabagno elettrico (`cd_scaldabagni`, #253):
 * quali entita' lo descrivono — l'interruttore, la sonda dell'acqua,
 * l'obiettivo, il consumo. E' la casa, non il telefono: configurata da un
 * dispositivo, gli altri resterebbero senza la tessera. */
/* La revisione 16 aggiunge le altre due macchine del locale caldaia (#253):
 * quali impianti termici ci sono (`cd_impianti_termici`) e le caselle della
 * caldaia (`cd_caldaia`). Sono la casa, non il telefono: senza viaggiare, chi
 * sceglie «solare piu' caldaia» su un dispositivo troverebbe sugli altri la
 * pagina di prima. */
/* La revisione 17 aggiunge il gruppo di continuita' (`cd_ups`, #256): quali
 * entita' dicono se c'e' tensione, come sta la batteria e quanto carico
 * regge. E' la casa, non il telefono: chi lo configura dal tablet in cucina
 * non deve rifarlo dal telefono per vedere se la corrente e' caduta. */
/* La revisione 18 aggiunge i calendari scelti (`cd_calendari`, #259): quali
 * entita' `calendar.*` si guardano, con che nome e di che colore. Sono la
 * casa, non il telefono: chi li sceglie dal tablet non deve rifarlo dal
 * telefono per vedere gli stessi impegni. */
/* La revisione 19 aggiunge le sezioni che si fa l'utente (`cd_sezioni_mie`,
 * #262): titolo, icona e le entita' che ci ha messo dentro. Sono la casa nel
 * senso piu' letterale — le ha disegnate lui — e non viaggiare vorrebbe dire
 * rifarle su ogni dispositivo. */
/* La revisione 23 aggiunge la doppia conferma delle aperture
 * (`cd_porte_conferma`, #275): «poter decidere se attivare la doppia conferma
 * d'apertura o meno, per essere più celeri». È una scelta sulla casa, non sul
 * dispositivo: chi la spegne dal telefono la vuole spenta anche dal tablet. */
/* La revisione 25 aggiunge i lettori multimediali (`cd_media_player`, #269):
 * quali casse ci sono, come si chiamano e in che stanza stanno. È una scelta
 * sulla plancia — chi dichiara il lettore del salotto dal tablet lo vuole
 * anche sul telefono, come tutte le altre macchine di casa. */
/* La revisione 24 aggiunge le entità che uno si aggiunge dove vuole
 * (`cd_entita_mie`, #271). «Sarebbe carino avere la possibilità d'aggiungere
 * le entità o sensori personalizzati in ogni scheda»: quell'elenco dice quali
 * sono, su quale pagina compaiono e come si chiamano. È una scelta sulla
 * plancia, come le sezioni proprie che le stanno accanto — chi la fa dal
 * tablet la vuole anche sul telefono. */
/* La revisione 22 aggiunge come si vede l'energia in Home con più impianti
 * (`cd_energia_tessere`, #286): una tessera sola con la somma, o una per
 * impianto. È una scelta sulla plancia, non su questo dispositivo — chi la fa
 * dal tablet la vuole anche sul telefono, come l'ordine delle tessere. */
/* La revisione 21 aggiunge le aree d'allarme (`cd_centrali`,
 * `cd_centrale_scelta`, #285). Stessa ragione degli impianti solari, e stessa
 * forma: l'elenco dice quali sono le aree, la scelta dice quale sta nella
 * mappatura `dm.security_centrale_allarme` — cioè quale il tastierino comanda.
 * Le due vanno insieme, e la mappatura viaggia da sempre. */
/* La revisione 20 aggiunge gli impianti solari (`cd_solari`, `cd_solare_scelto`).
 * «Solare termico continua ad avere un solo impianto»: adesso ce ne può essere
 * più d'uno, e vanno insieme — l'elenco dice quali sono, la scelta dice quale
 * sta nelle mappature `dm.boiler_*` in questo momento. Le mappature viaggiano
 * da sempre: se la scelta restasse su un dispositivo solo, il telefono
 * mostrerebbe l'impianto del tablet chiamandolo con l'altro nome. */
/* La revisione 36 aggiunge la soglia delle batterie (`cd_batterie`, #398).
 * «Le batterie quelle cariche non le fa vedere? Sarebbe carino che stessero
 * nel config come le altre cose.» Venti per cento stava scritto nel codice,
 * uguale per tutti; adesso lo si sceglie. E' una scelta sulla casa — chi ha
 * una serratura da cambiare al trenta ce l'ha da cambiare al trenta anche
 * guardando dal telefono — quindi viaggia, come la soglia delle tapparelle. */
/* La revisione 26 aggiunge la soglia di chiusura delle tapparelle
 * (`cd_tapparelle_soglia`, #298), le allerte (`cd_allerte`, #296) e la raccolta
 * differenziata (`cd_rifiuti`, #293): tre cose configurate una volta per tutta
 * la casa, che il telefono e il tablet devono leggere uguali. */
/* La revisione 28 aggiunge il segno progressivo dei gruppi di continuita'
 * (`cd_ups_meta`), che nasce con il secondo UPS (#332). Vale la stessa ragione
 * per cui viaggia quello delle auto: se resta a terra, il secondo dispositivo
 * riparte da capo col conteggio e il prossimo gruppo nasce con l'identificativo
 * di uno cancellato, ereditandone le caselle.
 *
 * La revisione 27 aggiunge la soglia dell'umidita' (`cd_umidita_soglia`,
 * #330): «una soglia per l'umidita' oltre la quale suggerisce di aprire la
 * finestra per arieggiare». E' una quota di casa, come quella delle
 * tapparelle: se restasse sul dispositivo che l'ha scritta, il telefono
 * direbbe di aprire la finestra e il tablet no, davanti alla stessa stanza. */
/* La revisione 29 aggiunge l'ordine dei blocchi della Home
 * (`cd_home_blocchi`): quale viene prima fra persone, widget, azioni rapide e
 * dispositivi. E' una scelta della casa, non del vetro da cui la si guarda —
 * se restasse sul dispositivo che l'ha fatta, il telefono e il tablet
 * mostrerebbero la stessa Home in due ordini diversi. */
/* La revisione 30 aggiunge quattro cose, e sono tutte della plancia.
 *
 * La lingua (`cd_lingua`, #350): «È sparito il settaggio per la lingua: su PC
 * avevo settato italiano (HA in inglese) e continua a funzionare, da mobile
 * invece è rimasto inglese.» La scelta stava sotto una chiave che non comincia
 * per `cd_`, quindi non viaggiava e non aveva nemmeno il prefisso che separa
 * due plance: era una preferenza del browser, mentre la tendina dice «la fissa
 * per questa dashboard».
 *
 * La riga sotto il meteo (`cd_barra_casa`, #356 e #357): quali pastiglie si
 * vedono — il ritiro di stasera, le luci accese, le finestre aperte — e quale
 * contatto e' quello della cassetta della posta. Chi le sceglie dal telefono
 * le vuole ritrovare sul tablet appeso in cucina.
 *
 * Quello che invece resta a terra e' cosa QUESTO dispositivo sa della cassetta
 * (`cd_posta_stato`): com'era l'ultima volta che l'ha guardata e se chi la
 * guarda ha gia' visto l'avviso — il primo schermo che se ne accorgesse
 * toglierebbe agli altri il termine di paragone.
 *
 * La revisione 37 aggiunge i tasti d'inserimento scritti a mano
 * (`cd_antifurto_su_misura`, #413): chi si e' fatto l'antifurto con ESPHome
 * un `alarm_control_panel` non ce l'ha, e la fila di tasti se la descrive —
 * nome, icona, entita' da chiamare. E' roba della casa, non dello schermo:
 * l'antifurto configurato sul tablet deve funzionare anche dal telefono.
 *
 * La revisione 38 aggiunge gli animali di casa (`cd_animali`, #358): i loro
 * nomi, le loro foto e le entita' della ciotola, della lettiera, dell'acqua,
 * della porta col microchip e del collare. Anche questa e' roba della casa: il
 * gatto configurato sul tablet deve esistere anche sul telefono.
 *
 * La revisione 39 aggiunge chi resta fuori dal grafico delle Temperature
 * (`cd_grafico_stanze`, #433): «poter togliere dal grafico alcune
 * entità/stanze cliccandoci sopra in modo tale che diventi più leggibile la
 * variazione. Nel mio caso il vano tecnico». Una stanza fuori scala schiaccia
 * tutte le altre, e toglierla è una cosa che si dice della casa, non dello
 * schermo da cui la si è detta: chi ha tolto il vano tecnico dal computer non
 * se lo ritrova dentro sul telefono.
 *
 * La revisione 40 aggiunge la presenza (`cd_presenza`, #432): «ci vorrebbe una
 * sezione con i sensori presenza o movimento». Sono le stesse tre correzioni
 * dei varchi — quale rilevatore non guarda la casa, quale aggiungere a mano,
 * come si chiama — e sono correzioni al rilevamento di CASA: il sensore del
 * cortile è fuori posto su ogni dispositivo, e il nome dato a «Motion 3C» vale
 * per tutti.
 *
 * La revisione 41 aggiunge da che parte scrive la batteria (`cd_batteria_verso`,
 * #434): «sembra scaricarsi perché il flow tratteggiato va dalla batteria verso
 * casa ma non è esatto». Metà dei sensori scrive positivo quando la batteria si
 * CARICA, e da un valore solo non si indovina. È una cosa dell'impianto, non
 * del vetro: la batteria è una sola per tutta la casa, e chi ha girato il verso
 * dal computer non deve vedere le frecce al contrario sul telefono. */
/* La revisione 42 aggiunge le soglie di ricarica (`cd_batterie_ricarica`,
 * #408): quale batteria e' quella di un tablet a muro, e quali due entita'
 * dicono sotto quanto riparte e sopra quanto si ferma. Una stilo non decide
 * quando smettere di caricarsi; un tablet appeso al muro si', e chi lo
 * configura da un telefono deve ritrovarlo dal tablet stesso. */
/* La revisione 43 aggiunge le stampanti (`cd_stampanti`, #469): quale entita'
 * dice se la stampante e' pronta, e — quando non si trovano da sole — quali
 * dicono quanto inchiostro resta. E' roba di casa, non del vetro: la
 * stampante e' una sola, e chi la configura dal computer deve ritrovarla dal
 * telefono. */
/* La revisione 45 aggiunge il citofono e la cassetta della posta
 * (`cd_citofono`, #449): «avendo un intercom ho un button.cancello per aprire,
 * inoltre volevo chiedere una sezione per la cassetta della posta». Chi apre,
 * chi suona, e i due sensori della cassetta: sono cose del cancello di casa,
 * uguali su ogni dispositivo che le guarda. */
/* La revisione 46 aggiunge i rilevamenti delle telecamere (`cd_rilevamenti`,
 * #394): «una volta che io imposto persona, animale, veicolo e movimento —
 * perche' reolink ti sgancia questi sensori — che la Dashboard metta l'avviso
 * con il fotogramma». Quali sensori guarda ogni telecamera e' una proprieta'
 * della casa, non del telefono da cui la si guarda: viaggia con le altre. */
/* La revisione 48 aggiunge le stanze in plancia (`cd_home_stanze`, #493):
 * «have the option to display a block on the home screen showing the rooms or
 * areas of the house», e «it should also be possible to choose which rooms or
 * areas appear». Quali stanze uno vuole davanti e' una scelta della casa: chi
 * sceglie il giardino e il garage dal computer li ritrova sul telefono. */
/* La revisione 49 aggiunge la soglia di potenza (`cd_energia_soglia`, #508):
 * «un campo dove inserire un valore massimo di potenza che fa colorare di
 * color ambra o rosso la card per capire un sovraccarico». Quanto puo' tirare
 * la casa — o quanto puo' passare dal contatore — e' un fatto dell'impianto,
 * non del vetro da cui lo si e' scritto: senza stare qui, chi imposta la
 * soglia dal computer troverebbe la tessera muta sul telefono. */
/* La revisione 50 aggiunge la capacita' della batteria di chi non ha profili
 * auto (`cd_ev_kwh`): la casella si vedeva anche senza vettura, ma non aveva
 * dove salvarsi e si ripuliva da sola. Va con `cd_ev_motore`, che e' l'altra
 * cosa che si sa dell'auto di casa e non delle sue entita': quanti kilowattora
 * tiene la batteria non cambia col vetro da cui lo si scrive. */
/* La revisione 51 aggiunge il momento in cui si e' presa la posta
 * (`cd_posta_ritirata`, #536): «vorrei che la gestione della posta sia gestita
 * anche tramite sensore di movimento nella cassetta e non solo tramite sensore
 * porta». Chi ha il solo rilevatore non ha un sensore che dica quando la
 * cassetta e' stata svuotata, e quel momento lo dice una persona toccando la
 * card. E' un fatto della CASA, non del vetro: se la posta l'ho presa io,
 * l'ho presa anche per il tablet appeso in cucina, che se no continuerebbe a
 * dire che c'e' posta a chi ce l'ha gia' in mano. */
/* La revisione 52 aggiunge il momento in cui la posta e' ARRIVATA
 * (`cd_posta_arrivata`). Va insieme al ritiro della 51 e per lo stesso motivo:
 * il rilevatore dice `last_changed`, cioe' l'ultimo cambio, e quando il PIR si
 * spegne dopo i suoi trenta secondi quel momento diventa piu' recente del
 * ritiro appena dichiarato — la cassetta tornerebbe piena da sola. L'arrivo e'
 * il fronte di salita, e va ricordato perche' dopo non si puo' piu' leggere.
 * E' un fatto della casa come il ritiro: la posta e' arrivata per tutti, non
 * per il vetro che l'ha vista per primo. */
/* La revisione 53 aggiunge le telecamere riservate (`cd_telecamere_riservate`,
 * #81): «vorrei si potesse vedere solo se a casa non c'e' nessuno per una
 * questione di privacy». Quali telecamere si guardano solo a casa vuota e' una
 * scelta della CASA, e di quelle che ci vivono dentro: non del vetro da cui e'
 * stata spuntata. Se non viaggiasse, la telecamera nascosta sul telefono
 * resterebbe accesa sul tablet in cucina — cioe' proprio su quello davanti a
 * cui si passa — e la spunta non garantirebbe niente. Fra tutte le caselle di
 * questo elenco e' quella che sbagliata fa il danno peggiore, perche' il danno
 * non lo vedi: la telecamera che si e' voluta nascondere continua a riprendere
 * il salotto su uno schermo che nessuno sta guardando. */
/* La revisione 54 aggiunge il mezzo dichiarato da chi non ha profili
 * (`cd_ev_mezzo`, #75): «sarebbe carino poter scegliere tra auto e moto». Va
 * con `cd_ev_motore` e `cd_ev_kwh` e per la stessa ragione — e' quello che si
 * sa del veicolo e non delle sue entita'. Chi ha una moto sola e la dichiara
 * dal telefono deve ritrovarla dichiarata sul tablet in cucina: se no la
 * pagina racconta una moto su un vetro e un'automobile sull'altro, con le
 * stesse identiche entita' dietro. */
/* La revisione 55 aggiunge l'interruttore del riquadro delle telecamere
 * (`cd_telecamere_in_sicurezza`, #113): «possibilita' di togliere la sezione
 * se uno non dispone di telecamere». E' una scelta della CASA e non di un
 * vetro: chi telecamere non ne ha non le vuole vedere ne' sul tablet in cucina
 * ne' sul telefono, e lasciarla su un dispositivo solo vorrebbe dire
 * rispegnerla su ognuno. */
/* La revisione 56 aggiunge i contatori dell'acqua e del gas (`cd_contatori`,
 * #115, #135, #137): quali sensori, cosa misura ognuno, i prezzi al metro
 * cubo, il coefficiente del gas e la forcella della pressione. Sono della
 * CASA: il prezzo dell'acqua scritto dal telefono deve essere quello che il
 * tablet in cucina moltiplica, e una perdita detta su un vetro e taciuta
 * sull'altro — perche' solo uno dei due sa quale sensore guardare — e' proprio
 * il danno che questa sezione esiste per evitare. */
/* La revisione 57 aggiunge le piante (`cd_piante`, #159): quale sensore
 * della terra, la sua temperatura, la forcella e se la pianta sta
 * all'aperto. Sono della CASA come i contatori: la soglia scritta dal
 * telefono deve essere quella con cui il tablet in cucina dice «da
 * innaffiare», o la stessa pianta sarebbe asciutta su un vetro e a posto
 * sull'altro. */
/* La revisione 58 aggiunge l'acquario (`cd_acquario`, #127): le sue righe,
 * la vasca, ogni quanto si cambia l'acqua e quando è stata cambiata
 * l'ultima volta. Quella data si segna da un telefono e si conta sul
 * tablet in cucina: se restasse sul vetro che l'ha segnata, gli altri
 * direbbero «cambio d'acqua da fare» per una vasca appena cambiata. */
/* La revisione 59 aggiunge le batterie di accumulo (`cd_accumulo`, #117): i
 * pacchi, le entità dei loro BMS, le celle e la soglia del delta. Sono della
 * casa come l'impianto a cui appartengono: un pacco da bilanciare detto sul
 * telefono e taciuto sul tablet in cucina, perché solo uno dei due sa quali
 * sono le celle, sarebbe proprio l'avviso che non arriva. */
/* La revisione 60 aggiunge la vista della stanza (#160, `cd_stanze_vista`):
 * tessere o righe. E' una scelta della casa: chi si e' tenuto le righe le
 * vuole sul telefono come sul tablet in cucina, e una stanza che cambia faccia
 * a seconda del vetro da cui la si guarda sembrerebbe un errore. */
/* La revisione 61 aggiunge le stufe a pellet (#183, `cd_stufe`): quali
 * entita' dicono la fase, la potenza, il ventilatore e il serbatoio di ogni
 * stufa. Sono della casa come le caldaie accanto a cui stanno: la stufa
 * configurata dal computer deve accendersi anche dal telefono, e un pellet in
 * esaurimento detto su un vetro e taciuto sull'altro e' proprio l'avviso che
 * non arriva. */
/* La revisione 62 aggiunge la plancia a muro (`cd_muro`): se questa plancia
 * diventa un pannello per un tablet fisso, da quale plancia prende le cose,
 * le sue pagine e le funzioni a muro. E' della plancia, non del vetro: il
 * tablet in cucina e chi lo configura dal computer devono leggere la stessa
 * cosa, e il config scritto dal computer deve arrivare al tablet. */
/* La revisione 63 aggiunge l'assistente di casa accanto alle persone in Home
 * (#175): se c'e' (`cd_people_accanto`), e le sue regolazioni con quello che
 * ha imparato (`cd_assistente`). Sono della casa: il tablet in cucina e il
 * computer devono mostrare la stessa card nello stesso posto, e un
 * suggerimento scartato dal telefono non deve ripresentarsi sul tablet. */
/* La revisione 64 aggiunge la pagina Meteo (#206, `cd_meteo`): i sensori della
 * stazione che non avevano una casella — pressione, raffica, indice UV,
 * radiazione e luminosità — e l'ordine dei blocchi della pagina. Sono della
 * casa come le caselle della testata accanto a cui stanno: la stazione scelta
 * dal computer deve comparire anche sul tablet in cucina. */
/* La revisione 65 aggiunge la ricarica di notte (`cd_ricarica_notte`): la
 * fascia, cosa fa evcc dentro e dopo, i giorni e la soglia della batteria. La
 * regola non la esegue la plancia ma la casa, che la legge dalla plancia
 * principale: una scelta fatta dal telefono che restasse sul telefono non
 * arriverebbe mai a chi la deve mettere in pratica. */
/* La revisione 66 aggiunge le automazioni (`cd_automazioni`): Quando · Solo
 * se · Allora, e i cronotermostati. Le esegue la casa, che le legge dalla
 * plancia principale: scritte dal computer, devono valere anche col telefono
 * in tasca e la plancia chiusa. */
/* La revisione 67 aggiunge quando l'antifurto su misura e' scattato
 * (`cd_antifurto_scattato`): l'interruttore o il sensore che lo dice, il
 * valore, la sirena e la zona. E' della casa come i tasti su misura accanto a
 * cui sta, e la legge anche la casa per mandare la notifica urgente. */
/* La revisione 68 aggiunge le immagini delle card che non sono voci di un
 * elenco (`cd_immagini_riquadri`): un nodo del flusso dell'energia, la vasca,
 * una zona dell'irrigazione, una tessera della Home. Sono scelte della casa
 * come le card che vestono: messe dal telefono, si vedono anche dal tablet. */
/* La revisione 69 aggiunge le bollette (`cd_bollette`, #295): quali sensori
 * dell'integrazione del fornitore sono l'ultima bolletta, il da pagare, lo
 * stato del pagamento. Sono della casa, e viaggiano coi dispositivi. */
/* La revisione 70 aggiunge lo sport (`cd_sport`): la squadra di calcio, la
 * Formula 1 e la MotoGP che la casa segue. E' una scelta della casa come le
 * altre pagine, e si vede uguale dal telefono e dal tablet. */
/* La revisione 71 aggiunge la plancia «Colpo d'occhio» (`cd_occhio`): una
 * pagina sola coi riquadri grandi, e ognuno apre i suoi dati in un popup. */
/* La revisione 72 aggiunge gli Echo che dicono le notifiche (`cd_alexa`):
 * quali Echo, quali notifiche, quando stare zitti. Gli Echo sono della casa,
 * e la scelta la legge il ponte quando manda una notifica. */
/* La revisione 73 aggiunge le radio preferite (`cd_radio`): le stazioni che
 * la pagina Musica offre, su un lettore di casa o sugli Echo. */
/* La revisione 74 aggiunge la Salute (`cd_salute`): l'obiettivo dei passi,
 * i sensori scelti per ogni misura e i nomi delle persone. Sono scelte della
 * casa, e si vedono uguali dal telefono e dal tablet. */
/* La revisione 75 aggiunge la «Casa 3D» (`cd_casa3d`): la casa in tre
 * dimensioni, coi suoi piani, le stanze, gli arredi, i colori e i
 * dispositivi collegati alle loro entita'. Le foto da cui nasce non ci sono:
 * restano sul dispositivo che le ha caricate. */
/* La revisione 76 aggiunge la disposizione delle sezioni (`cd_disposizione`,
 * #379): in che ordine stanno i riquadri di ogni pagina e gli elementi dentro
 * i suoi elenchi, quali non si vedono, quali stanno larghi. E' una scelta
 * della casa come l'ordine delle tessere: fatta dal computer, si vede uguale
 * dal telefono e dall'app. */
/* La revisione 77 aggiunge le posizioni dentro i disegni (`cd_disegni`,
 * #379): dove stanno il collettore, l'accumulo, la pompa nel disegno del
 * solare termico, una scelta per il computer e una per il telefono. E' della
 * casa come la disposizione delle sezioni, e si fonde disegno per disegno. */
/* La revisione 78 aggiunge i testi della sicurezza (`cd_testi_sicurezza`,
 * #472): quali due sensori di testo raccontano l'impianto — lo stato, le
 * anomalie — con la loro etichetta, e se si vedono anche in Home. Sono
 * sensori della casa: scelti dal computer, il tablet in cucina deve dire le
 * stesse anomalie. */
/* La revisione 79 aggiunge le luci di Natale (`cd_feste`): quali entita' sono
 * l'albero, il presepe, il balcone, e quando si accendono e si spengono. Sono
 * luci della casa, e l'orario lo esegue il ponte anche a plancia chiusa:
 * scelte dal computer, devono valere dal tablet e dal telefono, e il ponte le
 * legge dalla plancia principale come tutte le altre. */
/* La revisione 80 aggiunge il flusso dell'energia grande in Home
 * (`cd_home_flusso`, #460): se il blocco «Flusso energia» si vede. E' una
 * scelta della casa come l'ordine dei blocchi: acceso dal computer, il tablet a
 * muro lo deve mostrare. */
/* La revisione 81 aggiunge la valvola dell'acqua (`cd_valvola_acqua`, #495):
 * quale valvola — o quale rele' — chiude l'acqua di casa, col suo nome e col
 * verso del rele'. E' la valvola della casa: scelta dal computer, il tasto
 * «Chiudi l'acqua» deve esserci anche sul telefono e sul tablet. */
/* La revisione 82 aggiunge i modi della casa (`cd_modi_della_casa`): cosa fa
 * la casa quando l'antifurto passa a Casa, Notte o Fuori, e al rientro. E' la
 * casa a farlo — il ponte legge la casella dalla plancia principale — e le
 * regole sono della casa, non del dispositivo da cui si sono scritte. */
/* La revisione 83 aggiunge «se cade internet» (`cd_internet_caduto`): la
 * presa del modem, i dispositivi da riavviare e i tempi. La esegue il ponte,
 * che legge la casella dalla plancia principale, e vale per la casa, non per
 * il dispositivo da cui si e' scritta. */
/* La revisione 84 aggiunge i nomi dei rivelatori (`cd_nomi_rivelatori`): il
 * nome che la casa ha dato a ogni zona e ingresso della centrale, scritto nel
 * Config sotto le zone. Si legge nella pagina Sicurezza di ogni dispositivo:
 * scritto dal computer, il tablet a muro deve dire lo stesso nome. */
/* La revisione 85 aggiunge l'entita' accanto a ogni luce (`cd_luci_accanto`,
 * #664): l'automazione che accende quella luce da sola, messa sulla sua
 * tessera per fermarla e riattivarla da li'. La si sceglie nella scheda della
 * luce, ed e' della casa: scelta dal computer, deve comparire anche sul
 * telefono e sul pannello a muro. */
/* La revisione 86 aggiunge i prezzi dei distributori (`cd_carburanti`, #621):
 * acceso o no, il carburante, il raggio e le zone. Sono della casa: scelti
 * dal telefono, la carta compare anche sul computer e sul pannello. */
export const CONFIG_KEYS_REVISION = 86;

// Complete shared dashboard configuration snapshot. Runtime counters/timers and
// true per-device preferences (connection credentials, theme/navbar mode) stay
// local. Everything edited as dashboard content is shared across devices.
export const CONFIG_KEYS = Object.freeze([
  "dm_dashboard_state",
  "dm_schema_version",
  "cd_branding",
  "cd_sections",
  // La scelta fatta a mano sulle sezioni viaggia con la configurazione: se
  // resta su un solo dispositivo, gli altri se la riaccendono da soli.
  "cd_sections_manual",
  "cd_section_names",
  "cd_stanze",
  // Come si presenta una stanza aperta (#160): tessere o righe.
  "cd_stanze_vista",
  "cd_floors",
  "cd_floor_icons",
  "cd_cameras",
  "cd_rilevamenti",
  "cd_appliances",
  "cd_loads",
  "cd_devices",
  "cd_people",
  // Cosa sta accanto alle persone in Home (#175): una scelta della Home.
  "cd_people_accanto",
  // L'assistente di casa: le regolazioni e quello che ha imparato, per tutti.
  "cd_assistente",
  "cd_security_doors",
  // Quali modalita' della centrale si e' scelto di non vedere.
  "cd_antifurto_modi",
  // I tasti d'inserimento scritti a mano, per chi una centrale non ce l'ha
  // (#413): nome, icona, entita' da chiamare, dove leggere se e' inserita.
  "cd_antifurto_su_misura",
  // Quando l'antifurto su misura e' scattato: l'interruttore che lo dice, la
  // sirena e la zona.
  "cd_antifurto_scattato",
  "cd_todo",
  "cd_widgets",
  // In che ordine stanno i blocchi della Home: persone, widget, azioni, dispositivi.
  "cd_home_blocchi",
  // Le pastiglie di stato in cima alla Home si possono spegnere (#491): e'
  // una preferenza della casa, non del dispositivo — chi le spegne le vuole
  // spente sul telefono come sul tablet appeso al muro.
  "cd_home_pastiglie",
  // Il flusso dell'energia grande in Home (#460): la ragione per cui sta qui
  // e' scritta accanto alla revisione 80.
  "cd_home_flusso",
  // Quali stanze si vedono in plancia (#493): «it should also be possible to
  // choose which rooms or areas appear on the home screen». Quali stanze uno
  // vuole davanti e' una scelta della casa, non del dispositivo.
  "cd_home_stanze",
  // La riga sotto il meteo (#356): quali pastiglie si vedono, e da quale
  // contatto arriva la posta (#357).
  "cd_barra_casa",
  "cd_luci",
  "cd_luci_rooms",
  "cd_luci_order",
  // Le cose che si guardano e basta: la presa del frigo, quella del modem.
  "cd_solo_lettura",
  // Le prese: TV del salotto, Firestick, modem.
  "cd_prese",
  "cd_luci_room_order",
  // I sensori porta/finestra che parlano al contrario (#244): ON = chiuso.
  "cd_stati_invertiti",
  // Gli altri nodi del cluster (#470): «poter configurare piu' di un mini pc in
  // modo da monitorare piu' nodi, comodo per chi ha un cluster proxmox». La
  // scheda grande resta il computer su cui gira Home Assistant; qui stanno gli
  // altri, con le loro cinque entita' facoltative.
  "cd_nodi",
  /* Il citofono e la cassetta della posta (#449): chi apre il cancello, chi
   * suona, e i due sensori della cassetta. E' roba di casa — il cancello e' uno
   * solo — e chi la configura dal telefono la deve ritrovare dal computer. */
  "cd_citofono",
  "cd_posta_ritirata",
  "cd_posta_arrivata",
  // Le voci della parte Caldo del Clima (caldaia, pompe): lista libera.
  "cd_termico_caldo",
  // Se la pillola «Caldaia accesa» si mostra nella Home: di serie si'.
  "cd_caldaia_in_home",
  // I programmi rapidi della lavatrice: nome, entita', icona.
  "cd_lavatrice_programmi",
  // La card del Clima girata: grande l'ambiente, piccola la target.
  "cd_clima_inverti_card",
  // La stazione meteo con entita' proprie, dietro la sua casella.
  "cd_meteo_entita_proprie",
  "cd_clima_units",
  // Cosa accende il tasto Clima rapido: modalita', temperatura e ventola.
  "cd_clima_rapido",
  // Gli stessi passi, ma di OGNI unita': la cameretta a 24, il salone a 26.
  "cd_clima_rapido_unita",
  // Le entita' in evidenza: la tessera che tiene d'occhio sensori senza stanza.
  "cd_evidenza",
  "cd_scaldabagni",
  "cd_impianti_termici",
  "cd_caldaia",
  // Le stufe a pellet (#183): la quarta macchina della Gestione termica.
  "cd_stufe",
  // Gli impianti solari e quale di loro sta in pagina (#253 → più d'uno).
  "cd_solari",
  "cd_solare_scelto",
  // Le aree d'allarme e quale di loro il tastierino comanda (#285).
  "cd_centrali",
  "cd_centrale_scelta",
  // Come si vede l'energia in Home con più impianti: somma o una per impianto (#286).
  "cd_energia_tessere",
  /* Oltre quanti watt la tessera Energia si colora, e su quale dei due carichi
   * — casa o rete — si misura (#508). E' il limite del contratto o il consumo
   * che si vuole tenere d'occhio: vale per la casa, non per il tablet da cui
   * lo si e' scritto. */
  "cd_energia_soglia",
  "cd_bollette",
  // Gli Echo che dicono le notifiche (Alexa Media Player): quali, cosa, quando.
  "cd_alexa",
  // Le radio preferite della pagina Musica.
  "cd_radio",
  // La Salute: l'obiettivo dei passi, i sensori scelti, i nomi delle persone.
  "cd_salute",
  // Se il tocco su un'apertura chiede conferma (#275).
  "cd_porte_conferma",
  "cd_ups",
  // Sotto quanto una batteria e' da cambiare (#398): una soglia per tutta la
  // casa, non per questo dispositivo.
  "cd_batterie",
  /* Le soglie con cui si ricarica un tablet a muro (#408): quale batteria,
   * sotto quanto riparte, sopra quanto si ferma. Le entita' sono di casa e
   * la scelta pure: chi la fa dal telefono la vuole ritrovare sul tablet. */
  "cd_batterie_ricarica",
  /* Le stampanti (#469): l'entita' dello stato, e le cartucce quando non si
   * lasciano indovinare dal nome. */
  "cd_stampanti",
  "cd_calendari",
  // Le sezioni che si fa l'utente (#262): titolo, icona, e le entita' dentro.
  "cd_sezioni_mie",
  // Le entita' aggiunte a una pagina che c'e' gia' (#271): quale entita', su
  // quale scheda, con che nome e che icona.
  "cd_entita_mie",
  // I lettori multimediali (#269): quali casse ci sono e come si chiamano.
  "cd_media_player",
  // I sensori di fumo gia' visti: il rilevamento non li ripropone due volte.
  "cd_fumo_rilevato",
  "cd_ev_cars",
  "cd_ev_car_active",
  "cd_ev_visual",
  /* Il motore dichiarato da chi non ha nessun profilo auto (#326). E' una
   * scelta della plancia, come le caselle `dm.ev_*` a cui appartiene: chi la
   * fa sul telefono deve ritrovarla sul computer, o la pagina Auto racconta
   * due macchine diverse a seconda di dove la si guarda. */
  "cd_ev_motore",
  /* I prezzi dei distributori nella pagina Auto (#621): acceso o no, quale
   * carburante, quanto lontano, quali zone. Chi li sceglie sul telefono li
   * ritrova sul pannello. */
  "cd_carburanti",
  /* E la capacita' della batteria della stessa auto, per la stessa ragione: il
   * tempo di fine carica si conta da lei, e un numero scritto sul computer che
   * sul telefono non c'e' fa uscire due tempi diversi per la stessa carica. */
  "cd_ev_kwh",
  /* E se quel veicolo e' un'auto o una moto (#75). Non e' il motore — una moto
   * puo' essere elettrica o a benzina come un'automobile — ed e' della casa
   * allo stesso modo: il garage e' uno solo, e quello che c'e' dentro non
   * cambia col vetro da cui lo si guarda. */
  "cd_ev_mezzo",
  /* `cd_ev_image` e `cd_ev_image_plugged` non stanno piu' qui.
   *
   * Sono le due caselle da cui il disegno legge la foto dell'auto attiva: non
   * una configurazione, ma il disegno di adesso, ricavato dal profilo scelto su
   * *questo* dispositivo. Spedirle voleva dire che la configurazione condivisa
   * si portava dietro la foto dell'auto che era attiva altrove, e al ritorno la
   * riscriveva qui: si apriva la plancia, compariva la foto giusta — quella che
   * la semina aveva appena messo — e un istante dopo arrivava il salvataggio e
   * ci metteva l'altra vettura. Segnalato esattamente cosi', ed era esattamente
   * questo.
   *
   * Le foto viaggiano dove devono, dentro `cd_ev_cars`: ogni auto si porta le
   * sue, e ogni dispositivo disegna quella dell'auto che ha scelto lui. Chi
   * legge queste due chiavi da un salvataggio vecchio non le trova piu' nella
   * lista, quindi non vengono ne' lette ne' riscritte: restano dove sono senza
   * dare fastidio a nessuno. */
  "cd_visual_prefer_image",
  "cd_tapparelle",
  // Sotto che percentuale una tapparella conta come chiusa (#298).
  "cd_tapparelle_soglia",
  "cd_umidita_soglia",
  // Le allerte (#296): quali sensori guardare per terremoti, meteo, fulmini,
  // pollini, comfort e voli.
  "cd_allerte",
  // La raccolta differenziata (#293): i materiali e da dove si legge il ritiro.
  "cd_rifiuti",
  /* I varchi (#367, #377): quali contatti non contano, quali aggiungere a mano
   * e come si chiamano. Sono correzioni al rilevamento di casa, non del vetro:
   * il sensore del frigo etichettato «door» e' sbagliato su ogni dispositivo,
   * e il nome che gli si da' vale per tutti. */
  "cd_varchi",
  /* La presenza (#432): quali rilevatori di movimento non contano, quali
   * aggiungere a mano e come si chiamano. Stessa natura dei varchi — sono
   * correzioni al rilevamento di casa — e quindi stesso viaggio fra i
   * dispositivi. */
  "cd_presenza",
  /* Il verso della batteria (#434), in pensione dalla #435: adesso si dichiara
   * nella scheda Energia, accanto al sensore che descrive, e viaggia dentro il
   * modello. Nessuno lo scrive piu'; resta in elenco perche' e' quello che la
   * migrazione legge per travasarlo, e una configurazione ripristinata su un
   * altro dispositivo deve portarselo dietro fino a quel travaso. */
  "cd_batteria_verso",
  /* Le macchine del server e la rete (#382): quali sensori contano e come si
   * chiamano. Il server e' uno solo per tutta la casa, e il nome che si da' a
   * «pve_qemu_103» vale su ogni dispositivo che lo guarda. */
  "cd_macchine",
  /* La ventilazione meccanica (#371): le sue caselle sono entita' di casa, e
   * viaggiano fra i dispositivi come tutte le altre. */
  "cd_vmc",
  /* I deumidificatori (#205): l'humidifier di ogni macchina e le entita' che
   * le stanno accanto. Sono entita' di casa, e viaggiano come le altre. */
  "cd_deumidificatori",
  /* Assist (#360): quale assistente, se leggere la risposta ad alta voce, se
   * il tasto si vede. Sono preferenze della casa e non del vetro: chi accende
   * Assist dal computer se lo deve ritrovare sul telefono. */
  "cd_assist",
  // Gli animali di casa (#358): nome, foto e le entita' che li riguardano.
  "cd_animali",
  "cd_piscina",
  "cd_irrigazione",
  "cd_robot",
  "cd_energy_model",
  "cd_entity_overrides",
  "cd_quick_actions",
  "cd_muro",
  "cd_occhio",
  "cd_casa3d",
  "cd_navbar_order",
  // La barra a scomparsa o ferma e' una scelta della plancia, non del
  // dispositivo che l'ha fatta: chi la mette ferma sul telefono se la ritrova
  // ferma anche sul computer.
  "cd_navbar_mode",
  // E la lingua della plancia, per la stessa ragione (#350): «su PC avevo
  // settato italiano, da mobile invece e' rimasto inglese».
  "cd_lingua",
  "cd_energy_views",
  "cd_slot_labels",
  "cd_flow_nodes",
  "cd_gruppi_extra",
  "cd_gruppi_removed",
  "cd_avvisi_names_extra",
  "cd_grafico_stanze",
  "cd_avvisi_custom",
  "cd_subload_groups",
  "cd_subloads_extra",
  "cd_report_devices",
  "cd_lavatrice_visual",
  "cd_text_overrides",
  "cd_hidden_elements",
  "cd_costo_kwh",
  "cd_prezzo_immissione",
  /* Le fasce orarie della tariffa (#72): quante sono, da che ora comincia
   * ognuna, quanto costa, e quale vale il fine settimana. Viaggiano come i due
   * prezzi qui sopra, e per la stessa ragione: un contratto e' della casa, non
   * del telefono da cui e' stato scritto. */
  "cd_fasce_kwh",
  /* Le tre della revisione 9, trovate contando chi scrive cosa.
   *
   * `cd_avvisi_icone`: l'icona scelta per ogni avviso. Si sceglieva sul
   * telefono e sul computer restava quella di serie.
   * `cd_stanze_entita`: a quale stanza appartiene un'entita' che la stanza non
   * ce l'ha per mestiere. Configurata da una parte, di la' non esisteva.
   * `cd_ev_meta`: il numero piu' alto mai dato a un'auto. Questo non e' una
   * comodita': se non viaggia, il secondo dispositivo riparte da capo col
   * conteggio e la prossima auto nasce con l'identificativo di una cancellata,
   * ereditandone le foto — che e' esattamente il difetto che quel numero esiste
   * per impedire. */
  "cd_avvisi_icone",
  "cd_stanze_entita",
  "cd_ev_meta",
  "cd_ups_meta",
  /* Le quattro della revisione 31, trovate contando di nuovo chi scrive cosa —
   * «da smartphone vedo le sezioni configurate da pc invece no».
   *
   * `cd_radar_meteo`: da quale servizio o entita' arriva il radar e con che
   * raggio. Si sceglie una volta e vale per la casa, non per il vetro.
   * `cd_orologio`: se l'ora si vede in testata. E' una scelta della plancia
   * come la barra e la lingua, che stanno gia' qui per la stessa ragione.
   * `dm_campi_scelti`: quali caselle di un carico sono state riempite a mano.
   * Questa non e' una comodita': senza, chi indovina le caselle vuote — il
   * contratto dei dispositivi — non sa che di la' non c'e' niente da
   * indovinare, e una casella svuotata apposta sul computer se la ritrova
   * riscritta sul telefono. E' la segnalazione che quel segno esiste per
   * chiudere: «io elimino l'entita' inserita per far usare il calcolo ma non
   * la elimina.» */
  "cd_radar_meteo",
  "cd_orologio",
  "dm_campi_scelti",
  /* E il gemello di `cd_fumo_rilevato`, che sta gia' qui sopra da un pezzo.
   *
   * Sono i sensori di allagamento gia' passati una volta dal rilevamento
   * automatico. Il segno serve perche' una lista vuota resti vuota: senza,
   * togliere l'ultimo sensore fa ripartire il rilevamento e rimette dentro
   * proprio quello che era stato tolto. Restando del dispositivo faceva
   * esattamente questo, sull'altro: si cancellava un sensore sul computer e il
   * telefono, che quel giro non l'aveva mai fatto, se lo rimetteva da solo. Il
   * fumo aveva gia' avuto la sua correzione; l'acqua era rimasta indietro. */
  "cd_allag_rilevato",
  /* Le telecamere che si vedono solo a casa vuota (#81). La ragione per cui
   * sta qui e' scritta accanto alla revisione 53. */
  "cd_telecamere_riservate",
  /* E se il riquadro delle telecamere si veda affatto (#113): la ragione per
   * cui sta qui e' scritta accanto alla revisione 55. */
  "cd_telecamere_in_sicurezza",
  /* I contatori dell'acqua e del gas (#115, #135, #137): la ragione per cui
   * stanno qui e' scritta accanto alla revisione 56. */
  "cd_contatori",
  /* Le piante (#159): la ragione per cui stanno qui e' scritta accanto alla
   * revisione 57. */
  "cd_piante",
  /* L'acquario (#127): la ragione per cui sta qui è scritta accanto alla
   * revisione 58. */
  "cd_acquario",
  /* Le batterie di accumulo (#117): la ragione per cui stanno qui è scritta
   * accanto alla revisione 59. */
  "cd_accumulo",
  /* La pagina Meteo (#206): la ragione per cui sta qui è scritta accanto alla
   * revisione 64. */
  "cd_meteo",
  /* La ricarica di notte: la ragione per cui sta qui è scritta accanto alla
   * revisione 65. */
  "cd_ricarica_notte",
  /* Le automazioni: la ragione per cui sta qui è scritta accanto alla
   * revisione 66. */
  "cd_automazioni",
  /* Le immagini delle card che non sono voci di un elenco: la ragione per
   * cui stanno qui è scritta accanto alla revisione 68. */
  "cd_immagini_riquadri",
  /* Lo sport: la ragione per cui sta qui è scritta accanto alla revisione
   * 70. */
  "cd_sport",
  /* La disposizione delle sezioni: la ragione per cui sta qui è scritta
   * accanto alla revisione 76. */
  "cd_disposizione",
  /* Le posizioni dentro i disegni: la ragione per cui sta qui è scritta
   * accanto alla revisione 77. */
  "cd_disegni",
  /* I testi della sicurezza: la ragione per cui stanno qui è scritta accanto
   * alla revisione 78. */
  "cd_testi_sicurezza",
  /* Le luci di Natale: la ragione per cui stanno qui è scritta accanto alla
   * revisione 79. */
  "cd_feste",
  /* La valvola dell'acqua: la ragione per cui sta qui è scritta accanto alla
   * revisione 81. */
  "cd_valvola_acqua",
  /* I modi della casa: la ragione per cui stanno qui e' scritta accanto alla
   * revisione 82. */
  "cd_modi_della_casa",
  /* Se cade internet: la ragione per cui sta qui e' scritta accanto alla
   * revisione 83. */
  "cd_internet_caduto",
  /* I nomi dei rivelatori: la ragione per cui stanno qui e' scritta accanto
   * alla revisione 84. */
  "cd_nomi_rivelatori",
  /* L'entita' accanto a ogni luce: la ragione per cui sta qui e' scritta
   * accanto alla revisione 85. */
  "cd_luci_accanto",
]);
