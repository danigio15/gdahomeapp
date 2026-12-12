/// Le sezioni dell'app: le voci della barra.
///
/// La home e' la plancia, e basta: quella di DashboardModern, la vera, che
/// gira dentro l'app com'e'. Le sue pagine — le luci, il clima, l'energia —
/// stanno dentro di lei, nella sua barra, e qui non si ripetono.
///
/// Con una sola eccezione, ed e' voluta: la **Configurazione**. Nella plancia
/// si apre da dentro la plancia, e la configurazione della casa e' una cosa
/// dell'app, non di una delle sue schermate: esce da li' e diventa una voce
/// del menu.
///
/// Esce la **porta**, non la Config. La voce del menu apre quella della
/// dashboard — la stessa, com'e', con le sue schede e il suo cercatore — e
/// non una copia rifatta in Flutter: una copia sarebbe un'altra grafica e un
/// altro posto dove le cose stanno, e non sarebbe mai la stessa. Vedi
/// `plancia/premesse.dart`.
///
/// La Config della plancia e' la sua **pagina**, non solo il suo editor:
/// dentro ci stanno anche il Tema, la Tavolozza e la Barra di navigazione, che
/// la dashboard tiene per questo dispositivo e dichiara tali. Quelle non si
/// rifanno: si aprono.
///
/// E **Diagnostica app**, che dell'app parla davvero: i fotogrammi, il filo
/// con la casa, il ritardo dei dati. Sono cose dell'app, non della plancia, e
/// nella plancia non ci sono perche' non ci possono essere.
///
/// Accanto a lei **Impostazioni app**: quello che di quelle cose si **tocca**
/// — la plancia leggera, la composizione ibrida — piu' la sicurezza. Li' si
/// guarda per capire, qui si cambia; erano insieme, e un interruttore in mezzo
/// ai numeri e' un interruttore in una pagina che non e' sua.
///
/// Il resto e' quello che in Home Assistant sta nascosto, e che l'app
/// aggiunge. Le voci che non ci sono ancora restano nell'elenco, spente: si
/// sa dove sta andando l'app, e non ci si chiede se manchi un pezzo.
library;

import '../parole.dart';

/// Le sezioni dell'app: le voci del menu.
enum Sezione {
  plancia('home', pronta: true),
  dispositivi('widget', pronta: true),
  /* Il navigatore: gdanav, dentro l'app (`navigatore_qui/`). Solo sul
   * telefono: vuole il GPS, la voce e l'auto, e nel browser non ce n'e'. Il
   * disegno e' quello dell'auto elettrica della plancia, che e' l'auto per
   * cui gdanav e' fatto.
   *
   * Nella barra non e' una riga come le altre: e' la tessera in testa, viva,
   * con l'auto della plancia (vedi `BarraDelleSezioni.tessera`). */
  navigatore('ev', pronta: true, soloNellApp: true),
  configurazione('impostazioni', pronta: true),
  comeVaLApp('minipc', pronta: true),
  /* Le impostazioni dell'**app**, e dentro la sicurezza: il lucchetto, il
   * volto, l'impronta, e i momenti in cui l'app li chiede.
   *
   * «Mi fai un'altra voce nel menu che sarebbe impostazioni app, e tutta la
   * parte legata a sicurezza app, codice, biometrico eccetera la sposti qui:
   * ora e' presente nell'icona catenaccio.»
   *
   * Era un catenaccio in alto a destra nella pagina «Le tue case», e la' non
   * lo trovava nessuno: si apriva solo passando da una pagina che parla
   * d'altro, e per un'impostazione che si cerca una volta e si cerca a mente
   * fredda. Adesso e' una voce del menu, che e' dove uno le impostazioni le
   * va a cercare.
   *
   * **Solo sul telefono**, come il catenaccio di prima: il volto e l'impronta
   * nel browser non ci sono, e una pagina che dice solo «questo qui non si
   * puo' fare» e' una porta che non si apre.
   *
   * Il disegno e' quello della **sicurezza** e non quello delle impostazioni:
   * quello ce l'ha gia' la Configurazione, che e' la Config della plancia, e
   * due voci col disegno uguale sono due voci che si confondono. */
  impostazioniDellApp('sicurezza', pronta: true, soloNellApp: true),
  /* I tasti del widget «La casa» sulla schermata Home del telefono.
   *
   * «Devi mettere nel menu laterale la possibilita' di gestire widget sul
   * telefono, non in gdanav, non c'entra nulla.» Prima il widget prendeva i
   * comandi rapidi dell'auto, e per cambiarli si passava dal menu del
   * navigatore. Adesso ha un elenco suo, e la sua voce accanto a «Impostazioni
   * app»: e' una cosa del telefono, non della casa.
   *
   * **Solo sul telefono**: nel browser una schermata Home con un widget non
   * c'e'. La voce apre la sua pagina sopra, come Premium
   * (`schermate/comandi_in_auto.dart`, [DoveVannoIComandi.widget]). */
  widgetDelTelefono('azioni', pronta: true, soloNellApp: true),
  /* Cosa c'e' da aggiornare in casa.
   *
   * «Quando ci saranno gli aggiornamenti, e quindi compaiono in Home
   * Assistant, chi utilizzera' app non vedra' mai aggiornamenti se non accede
   * su HA.» E' il prezzo di un'app che prende il posto di Home Assistant: in
   * Home Assistant quel pallino rosso sta in una pagina che non si apre piu'.
   * Qui e' una voce del menu, col numero addosso. */
  aggiornamenti('aggiornamenti', pronta: true),
  /* Le notifiche della casa: quali, quando, e le personalizzate. Per casa e
   * per questo telefono, e sono del ponte (`ponte/src/notifiche.js`).
   *
   * **Solo sul telefono**: nel browser una notifica ad app chiusa non arriva,
   * e una pagina di interruttori che non accendono niente e' una porta che
   * non si apre. Il disegno e' quello delle allerte: «avvisi» ce l'ha gia' la
   * Console. */
  notifiche('allerte', pronta: true, soloNellApp: true),
  /* La salute (#227): le misure dell'orologio — Apple Salute, Health
   * Connect — portate a casa, dove la pagina Salute della plancia le mostra.
   * **Solo sul telefono**: nel browser ne' Salute ne' Health Connect ci
   * sono. Il disegno e' il cuore della pagina Salute. E' di GdAHome
   * Premium: senza, la voce porta il lucchetto e il ponte non scrive. */
  salute('salute', pronta: true, soloNellApp: true),
  segnalazioni('segnalazioni', pronta: true),
  assistenza('assistenza', pronta: true),
  /* Le automazioni della casa (Premium): tutte quelle di Home Assistant, a
   * gruppi, con l'interruttore, e quelle nuove scritte con Quando · Solo se ·
   * Allora. Le esegue Home Assistant, che le ha fra le sue — anche ad app
   * chiusa — e la plancia le scrive passando dal ponte
   * (`ponte/src/automazioni.js`).
   *
   * Sta in testa alle Avanzate, col bollino ✨ PREMIUM: «Le automazioni vanno
   * nella parte avanzate». Prima stava nella Casa accanto a «Configurazione
   * plancia».
   * Nell'app e' l'unica porta: la plancia non ha ne' la linguetta in basso ne'
   * la voce nel config, e questa voce apre la pagina delle Automazioni a
   * schermo pieno — la stessa faccia della sezione della dashboard, con
   * «＋ Nuova» e l'editor dentro. C'e' anche nella webapp, perche' la pagina e'
   * della plancia e la plancia c'e'. */
  automazioni('automazioni', pronta: true),
  /* La coda di chi risponde. Non e' una voce come le altre: compare **in una
   * casa sola al mondo**, quella che nelle opzioni del ponte ha la chiave
   * della console. Chi la voce ce l'ha lo decide il ponte, non l'app — vedi
   * `vociDellaBarra`. */
  console('avvisi', pronta: true),
  /* Il cruscotto di chi installa. Come la Console non e' una voce come le
   * altre: compare **solo dove le opzioni del ponte hanno l'interruttore
   * `installatore` acceso**, cioe' sull'Home Assistant di chi monta impianti e
   * non in casa di un cliente. Chi la voce ce l'ha lo decide il ponte, non
   * l'app — vedi `vociDellaBarra`. */
  cruscotto('macchine', pronta: true),
  /* Chi **tiene** il quadro: gli installatori iscritti, le loro chiavi, i
   * limiti. Come le due qui sopra non e' una voce come le altre — compare in
   * una casa sola al mondo, quella che nelle opzioni del ponte ha la chiave
   * della gestione — e chi la voce ce l'ha lo decide il ponte, non l'app.
   *
   * Mancava, e non era rotta: il ponte fabbrica gia' la sua voce nella barra
   * di Home Assistant, e qui non c'era proprio.
   *
   * Il disegno e' quello delle **persone**, e non uno di chiave o di
   * lucchetto: quella pagina non apre niente, tiene l'elenco di chi installa
   * — nomi, limiti, chiavi da dare e da togliere — e la cosa che ci sta
   * dentro sono le persone. Nella barra di Home Assistant la voce ha
   * `mdi:account-key`, che e' la stessa cosa detta con quello che li' c'e'. */
  gestione('persone', pronta: true),
  /* Gli aiutanti di Home Assistant (Premium): la pagina della plancia
   * `aiutanti-app-section.js`, a schermo pieno. Come le Automazioni c'e'
   * anche nella webapp — «Manca aiutanti» — perche' e' una pagina della
   * plancia, e la plancia nel browser c'e'. Solo per chi amministra Home
   * Assistant: lo decide il ponte. */
  aiutanti('mie', pronta: true),
  /* Persone e permessi: chi entra in questa casa, con che ruolo, e gli
   * ospiti col QR che scade (`schermate/persone.dart`). Solo per chi
   * amministra, come Dispositivi e Aiutanti: lo decide il ponte
   * (`ponte/src/le-persone.js`), che agli altri risponde no. C'e' anche nella
   * webapp: il QR si fa inquadrare benissimo da uno schermo grande. */
  persone('presenza', pronta: true),
  /* Backup e trasloco: la valigia di GdAHome, chiusa con una parola e tenuta
   * nel telefono (`schermate/valigia.dart`, `ponte/src/valigia.js`). Solo
   * per chi amministra, e **solo nell'app**: la valigia la porta il
   * telefono, e nel browser una cartella dove tenerla non c'e'. */
  valigia('backup', pronta: true, soloNellApp: true),
  /* ─── Quelle che ci sono solo nell'app ────────────────────────────────
   *
   * Una voce vive **solo su Android e iOS**, e non nella webapp — con lei il
   * Navigatore, che sta piu' su vicino ai Dispositivi. Non e' una
   * dimenticanza: sono cose che vogliono il telefono — la rete Zigbee si apre
   * stando in piedi davanti al dispositivo, col telefono in una mano — e una
   * copia nel browser sarebbe una porta che si apre su meta' di quello che
   * promette. Una porta che non si apre e' peggio di una porta che non c'e'. */
  /* Un dispositivo nuovo, abbinato dal telefono (#54).
   *
   * Come la Console e il Cruscotto non e' una voce come le altre: compare
   * **solo dove una rete Zigbee c'e'**, e chi ce l'ha lo dice il ponte, non
   * l'app. In una casa senza ZHA e senza Zigbee2MQTT quella voce aprirebbe
   * una porta che non si apre — vedi `vociDellaBarra`. */
  zigbee('runtime', pronta: true, soloNellApp: true),
  /* gdahome Premium: cosa comprende, i piani, il codice regalo. Non e' una
   * schermata della fila — la voce apre la sua pagina sopra — e c'e' solo
   * quando c'e' qualcosa da vendere: con la chiave delle licenze vuota tutto
   * e' gia' aperto, e una voce che vende l'aria sarebbe peggio di niente.
   * Vedi `vociDellaBarra` e `licenza/`. */
  premium('evidenza', pronta: true),
  /* ─── Quelle del pannello a muro ──────────────────────────────────────
   *
   * Sul pannello il menu non e' quello del telefono: «per poter impostare il
   * Wi-Fi come lo facciamo?». Restano Plancia e Notifiche, e arriva il gruppo
   * «Pannello» con quello che serve a un tablet a muro. Ci sono **solo** li'
   * (`soloSulMuro`), e sul pannello ci sono solo loro (`vociDellaBarra`).
   * Aprono tutte la stessa pagina, ognuna alla sua parte
   * (`schermate/il_pannello.dart`). */
  zigbeeDelPannello('azioni', pronta: true, soloSulMuro: true),
  /* «Crea una nuova voce nel menu laterale, impostazioni pannello, e li'
   * mostri tutte le impostazioni android.» Sul pannello la casa di Android
   * e' GdAHome, e alle Impostazioni di Android non si arrivava: per
   * rimettere l'ora non c'era strada. Dentro ci sono anche Wi-Fi, schermo e
   * suono, che prima erano voci a parte («deve stare tutto li' dentro»). */
  impostazioniDelPannello('agenda', pronta: true, soloSulMuro: true),
  ilPannello('todo', pronta: true, soloSulMuro: true);

  const Sezione(
    this.disegno, {
    this.pronta = false,
    this.soloNellApp = false,
    this.soloSulMuro = false,
  });

  /// Come si chiama, nella lingua di chi guarda.
  ///
  /// E' una domanda e non un campo perche' un campo di un `enum` si decide
  /// quando si compila, e la lingua si sa quando si apre l'app.
  ///
  /// «Aiutanti» prende il nome che ha in Home Assistant — Helpers — perche'
  /// apre la sua pagina, e due nomi per la stessa stanza sono un nome di
  /// troppo.
  String get titolo => switch (this) {
    Sezione.plancia => inLingua(it: 'Plancia', en: 'Dashboard'),
    Sezione.dispositivi => inLingua(it: 'Dispositivi', en: 'Devices'),
    /* Il suo nome, e non «Navigatore»: e' un'app che c'e' anche da sola, e
     * chi la conosce la cerca con quel nome. */
    Sezione.navigatore => 'GdANav',
    /* «Configurazione plancia», e non «Configurazione».
     *
     * Da quando nel menu c'e' anche «Impostazioni app», una voce che dice
     * soltanto «Configurazione» non dice di **cosa**: sono due voci vicine che
     * configurano due cose diverse — questa la plancia, quella l'app — e la
     * differenza la doveva indovinare chi legge.
     *
     * In inglese **Dashboard config** e non «Settings»: quella voce apre la
     * pagina Config della plancia, e la plancia inglese la chiama Config
     * (`dashboard-en.html`). */
    Sezione.configurazione => inLingua(
      it: 'Configurazione plancia',
      en: 'Dashboard config',
    ),
    /* Si chiamava «Come va l'app», e finche' dentro c'erano anche due
     * interruttori era il nome giusto: una pagina che dice come va e lascia
     * mettere mano. Gli interruttori sono andati in «Impostazioni app», e
     * quello che resta sono numeri da leggere — «scrivi diagnostica app». */
    Sezione.comeVaLApp => inLingua(
      it: 'Diagnostica app',
      en: 'App diagnostics',
    ),
    Sezione.impostazioniDellApp => inLingua(
      it: 'Impostazioni app',
      en: 'App settings',
    ),
    Sezione.widgetDelTelefono => inLingua(
      it: 'Widget del telefono',
      en: 'Phone widget',
    ),
    Sezione.aggiornamenti => inLingua(it: 'Aggiornamenti', en: 'Updates'),
    Sezione.notifiche => inLingua(it: 'Notifiche', en: 'Notifications'),
    Sezione.salute => inLingua(it: 'Salute', en: 'Health'),
    Sezione.segnalazioni => inLingua(it: 'Segnalazioni', en: 'Reports'),
    Sezione.assistenza => inLingua(it: 'Assistenza', en: 'Support'),
    Sezione.console => inLingua(it: 'Console', en: 'Console'),
    /* «Cruscotto non mi piace come nome: metti gestione installatore, e
     * nell'altra gestione gdahome.»
     *
     * Erano «Cruscotto» e «Gestione», e la differenza fra le due la doveva
     * indovinare chi leggeva. Adesso ognuna dice **di chi e'**: una tiene gli
     * impianti di chi installa, l'altra tiene chi installa. Sono le stesse
     * parole che stanno nella barra laterale di Home Assistant — un posto
     * solo, un nome solo.
     *
     * In inglese non «Dashboard», che e' gia' di Plancia: due nomi per la
     * stessa parola sono peggio di due parole. */
    Sezione.cruscotto => inLingua(
      it: 'Gestione installatore',
      en: 'Installer management',
    ),
    Sezione.gestione => inLingua(
      it: 'Gestione GdAHome',
      en: 'GdAHome management',
    ),
    Sezione.aiutanti => inLingua(it: 'Aiutanti', en: 'Helpers'),
    Sezione.persone => inLingua(
      it: 'Persone e permessi',
      en: 'People & permissions',
    ),
    Sezione.valigia => inLingua(it: 'Backup e trasloco', en: 'Backup & move'),
    Sezione.zigbee => inLingua(it: 'Zigbee', en: 'Zigbee'),
    Sezione.automazioni => inLingua(it: 'Automazioni', en: 'Automations'),
    /* Il nome del prodotto, uguale nelle due lingue. */
    Sezione.premium => 'GdAHome Premium',
    Sezione.zigbeeDelPannello => 'Zigbee',
    Sezione.impostazioniDelPannello => inLingua(
      it: 'Impostazioni pannello',
      en: 'Panel settings',
    ),
    Sezione.ilPannello => inLingua(it: 'Informazioni', en: 'About'),
  };

  /// In quale gruppo della barra sta.
  GruppoDellaBarra get gruppo => switch (this) {
    Sezione.plancia ||
    Sezione.dispositivi ||
    Sezione.navigatore ||
    Sezione.configurazione ||
    Sezione.aggiornamenti ||
    Sezione.notifiche ||
    Sezione.salute => GruppoDellaBarra.casa,
    /* Con «Come va l'app»: sono le due voci che parlano dell'app e non della
     * casa, e chi cerca l'una guarda dov'e' l'altra. */
    Sezione.impostazioniDellApp ||
    Sezione.widgetDelTelefono ||
    Sezione.comeVaLApp ||
    Sezione.segnalazioni ||
    Sezione.assistenza ||
    Sezione.premium => GruppoDellaBarra.aiuto,
    Sezione.zigbeeDelPannello ||
    Sezione.impostazioniDelPannello ||
    Sezione.ilPannello => GruppoDellaBarra.pannello,
    _ => GruppoDellaBarra.avanzate,
  };

  /// Il disegno della sezione: lo stesso della plancia, per nome. Vedi
  /// `vestito/oggetti.dart`.
  final String disegno;

  /// `false` finche' quel blocco non e' scritto: la voce si vede, spenta.
  final bool pronta;

  /// `true` per le voci che esistono solo su Android e iOS.
  ///
  /// Nella webapp non ci sono proprio: non sono spente, non sono grigie, non
  /// ci sono. Vedi `vociDellaBarra`.
  final bool soloNellApp;

  /// Solo nell'app del pannello a muro (`sulMuro`): le sue impostazioni.
  final bool soloSulMuro;

  /// Le voci di gdahome Premium. Nel menu portano il bollino ✨ PREMIUM
  /// quando la casa e' Premium, e il lucchetto quando non lo e' (vedi
  /// `_bloccate` in `home.dart`).
  ///
  /// «Hai messo il tag premium su automazioni, mettilo anche sulle altre
  /// cose presenti nell'app, tipo zigbee, aiutanti eccetera.»
  ///
  /// «Tutta la sezione» Dispositivi: i dispositivi stanza per stanza e le
  /// integrazioni stanno nella stessa pagina, e sono Premium insieme.
  /// Le voci di chi amministra Home Assistant: Dispositivi (con le
  /// Integrazioni), Aiutanti e Automazioni (col Pianificatore). Agli altri non
  /// si mostrano proprio — vedi `vociDellaBarra` — e il ponte a quelle pagine
  /// risponde solo a chi amministra.
  ///
  /// E le cose di chi installa e di chi gestisce la casa: la Console, il
  /// Cruscotto, la Gestione, Zigbee e gli Aggiornamenti. «Anche se non e'
  /// amministratore devono scomparire le voci dal menu»: a chi ha solo una
  /// plancia per le telecamere non servono, e col lucchetto Premium
  /// comparivano lo stesso.
  bool get soloPerChiAmministra => switch (this) {
    Sezione.dispositivi ||
    Sezione.automazioni ||
    Sezione.aiutanti ||
    Sezione.persone ||
    Sezione.valigia ||
    Sezione.console ||
    Sezione.cruscotto ||
    Sezione.gestione ||
    Sezione.zigbee ||
    Sezione.aggiornamenti => true,
    _ => false,
  };

  bool get diPremium => switch (this) {
    Sezione.configurazione ||
    Sezione.dispositivi ||
    Sezione.automazioni ||
    Sezione.zigbee ||
    Sezione.aiutanti ||
    Sezione.salute => true,
    _ => false,
  };
}

/// I gruppi della barra, dall'alto in basso.
///
/// Quattordici voci una sotto l'altra si leggono tutte uguali, e quelle di
/// ogni giorno — la plancia, i dispositivi — stanno in mezzo a quelle di una
/// volta al mese. In tre gruppi si trova prima quello che si cerca: la casa,
/// le cose da installatore, e in fondo l'aiuto, dove lo si va a cercare.
enum GruppoDellaBarra {
  casa,
  pannello,
  avanzate,
  aiuto;

  String get titolo => switch (this) {
    GruppoDellaBarra.casa => inLingua(it: 'Casa', en: 'Home'),
    GruppoDellaBarra.pannello => inLingua(it: 'Pannello', en: 'Panel'),
    GruppoDellaBarra.aiuto => inLingua(it: 'Aiuto', en: 'Help'),
    GruppoDellaBarra.avanzate => inLingua(it: 'Avanzate', en: 'Advanced'),
  };
}
