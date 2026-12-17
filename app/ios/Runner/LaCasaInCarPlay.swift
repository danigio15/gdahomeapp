/* La casa su CarPlay: il tasto con la casetta sulla mappa del navigatore, e
 * «Quasi a casa» arrivando.
 *
 * E' la copia per iPhone di quello che su Android fanno `IComandiInAuto.kt`,
 * `LaCasaInAuto.kt`, `LeAzioniInAuto.kt`, `ComeStaLaCasa.kt` e `ArrivoACasa`
 * (in `IlNavigatoreInAuto.kt`). I file sono gli stessi — li scrive il Dart in
 * `lib/auto/sul_telefono.dart`, nella cartella privata dell'app — e i nomi
 * dei campi pure.
 *
 * ── Chi esegue il comando ───────────────────────────────────────────────
 *
 * Come su Android, qui con la casa non si parla: si lascia scritto il
 * comando (`gdahome-auto-comando.json`) e si da' un colpetto al Dart sul
 * canale `gdahome/auto/guarda`. Su Android il colpetto va a un motore senza
 * schermo acceso apposta; qui il motore e' uno solo ed e' gia' acceso, e lo
 * sente `main.dart`.
 */
import CarPlay
import CoreLocation
import Flutter
import UIKit
import gdanav_app

enum LaCasaInCarPlay {
  private static var guarda: FlutterMethodChannel?
  private static var arrivo: Timer?
  private static var lontano = false

  /// Si aggancia al motore dell'app e mette il tasto con la casa sulla mappa.
  static func accendi(motore: FlutterEngine) {
    guarda = FlutterMethodChannel(name: "gdahome/auto/guarda", binaryMessenger: motore.binaryMessenger)
    /* Senza Premium dietro il tasto con la casa c'e' la schermata che lo
     * dice: in auto la casa e' Premium (`lib/auto/la_licenza.dart`). */
    GdanavCarPlay.casa = { premium() ? comandi($0) : senzaPremium() }
  }

  /// Saliti o scesi dalla macchina: «Quasi a casa» si guarda solo in auto.
  static func inAuto(_ salito: Bool) {
    arrivo?.invalidate()
    arrivo = nil
    lontano = false
    guard salito else { return }
    arrivo = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { _ in controllaLArrivo() }
  }

  // MARK: - I file scritti dal telefono

  private static var cartella: URL? {
    FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
  }

  private static func leggi(_ nome: String) -> [String: Any]? {
    guard let url = cartella?.appendingPathComponent(nome),
      let dati = try? Data(contentsOf: url)
    else { return nil }
    return (try? JSONSerialization.jsonObject(with: dati)) as? [String: Any]
  }

  private static func testo(_ v: Any?) -> String {
    (v as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
  }

  struct Comando {
    let id: String
    let nome: String
    let genere: String
    let conferma: Bool
    /// Il disegno scelto sul telefono («Icona in auto»); vuoto se non se n'e'
    /// scelto uno.
    let icona: String
    /// «light», «cover»…: per il disegno quando il genere non c'e'.
    var dominio: String = ""
    /// L'entita' che comanda («light.cucina»): l'id e' quello del comando
    /// («c|light.cucina|toggle»), lo stato nella fotografia sta sotto l'entita'.
    var entita: String = ""

    /// Quello che si disegna: l'icona scelta, se no il genere, se no quello
    /// che dice il dominio. Come `ilSegno` e `ilGenere` in `IComandiInAuto.kt`.
    var disegno: String {
      if !icona.isEmpty { return icona }
      if !genere.isEmpty && genere != "azione" { return genere }
      switch dominio {
      case "scene", "script": return "scena"
      case "cover": return "varco"
      case "lock": return "serratura"
      case "light": return "luce"
      case "switch", "input_boolean", "fan": return "presa"
      default: return "azione"
      }
    }
  }

  /// I comandi rapidi scelti sul telefono, quello dell'arrivo e a quanti metri.
  static func iComandi() -> (comandi: [Comando], arrivo: Comando?, metri: Double) {
    guard let json = leggi("gdahome-auto-comandi.json") else { return ([], nil, 500) }
    let comandi = iComandi(di: json)
    let quale = testo(json["arrivo"])
    let metri = min(max((json["metri"] as? NSNumber)?.doubleValue ?? 500, 50), 5000)
    return (Array(comandi.prefix(12)), comandi.first { $0.id == quale }, metri)
  }

  /// I tasti scelti per il widget «La casa» (`nomeDelWidget` in
  /// `lib/auto/i_comandi.dart`): un elenco suo, non quello dell'auto. `nil`
  /// se non si e' mai scelto niente.
  static func iTastiDelWidget() -> [Comando]? {
    guard let json = leggi("gdahome-widget-comandi.json") else { return nil }
    return Array(iComandi(di: json).prefix(4))
  }

  private static func iComandi(di json: [String: Any]) -> [Comando] {
    (json["comandi"] as? [[String: Any]] ?? []).compactMap { uno -> Comando? in
      let id = testo(uno["id"])
      let nome = testo(uno["nome"])
      guard !id.isEmpty, !nome.isEmpty else { return nil }
      return Comando(
        id: id,
        nome: nome,
        genere: testo(uno["genere"]),
        conferma: (uno["conferma"] as? Bool) == true,
        icona: testo(uno["icona"]),
        dominio: testo(uno["dominio"]),
        entita: testo(uno["entita"])
      )
    }
  }

  /// La fotografia della casa scritta dalla plancia: dispositivi, azioni,
  /// fotovoltaico, persone.
  static func laFoto() -> [String: Any]? { leggi("gdahome-auto.json") }

  // MARK: - Premium

  /// Se la casa in uso e' Premium adesso, per il biglietto che ha lasciato il
  /// Dart (`lib/auto/la_licenza.dart`, e `LaLicenzaInAuto.kt` su Android).
  /// Tutto quello che non e' un biglietto giusto e ancora valido e' «no».
  static func premium() -> Bool {
    guard let json = leggi("gdahome-auto-licenza.json"), (json["premium"] as? Bool) == true else { return false }
    guard let fino = json["fino"], !(fino is NSNull) else { return true }
    guard let millisecondi = (fino as? NSNumber)?.doubleValue else { return false }
    return millisecondi > Date().timeIntervalSince1970 * 1000
  }

  /// La schermata per chi non ha Premium: cosa serve, e dove si fa. Un elenco
  /// vuoto col suo messaggio, come «Comandi rapidi» senza comandi: un'app di
  /// navigazione `CPInformationTemplate` non lo puo' usare.
  static func senzaPremium() -> CPTemplate {
    let t = CPListTemplate(title: "GdAHome Premium", sections: [])
    t.emptyViewTitleVariants = [
      "La casa in auto è compresa in GdAHome Premium. Si attiva dall'app GdAHome sul telefono, a macchina ferma."
    ]
    return t
  }

  // MARK: - Premere

  /// Lascia scritto il comando, sveglia il Dart, e dice cosa aspettarsi.
  static func premi(_ id: String, _ nome: String, subito: Bool) {
    /* Uno schermo rimasto aperto mentre Premium finiva: il tasto non parte. */
    guard premium() else {
      GdanavCarPlay.mostra("\(nome): serve GdAHome Premium")
      return
    }
    let scritto = lascia(id)
    GdanavCarPlay.mostra(
      !scritto
        ? "\(nome): non sono riuscito a scriverlo"
        : subito ? "\(nome): fatto" : "\(nome): parte appena apri GdAHome sul telefono, entro due minuti"
    )
  }

  /// Lascia scritto il comando e da' il colpetto al Dart, che lo esegue col
  /// filo dell'app. Torna `false` se non si e' potuto scrivere. Lo usa anche
  /// l'orologio (`LOrologio.swift`): un posto solo che sa premere.
  ///
  /// `finito` riceve com'e' andata, con le parole di `ComeEFinitaInAuto`
  /// (`lib/auto/in_auto.dart`: «fatto», «senzaCasa»…), o `nil` se il Dart non
  /// ha risposto; non si chiama se il file non si e' scritto. Lo vuole
  /// l'orologio: «ti da' fatto ma non fa niente» —
  /// diceva «Fatto» appena il file era scritto, prima che la casa sentisse.
  @discardableResult
  static func lascia(_ id: String, dalPolso: Bool = false, finito: ((String?) -> Void)? = nil) -> Bool {
    var scritto = false
    if let cartella {
      try? FileManager.default.createDirectory(at: cartella, withIntermediateDirectories: true)
      var json: [String: Any] = ["azione": id, "quando": Int64(Date().timeIntervalSince1970 * 1000)]
      /* Dall'orologio: si comanda anche col lucchetto acceso (`in_auto.dart`). */
      if dalPolso { json["polso"] = true }
      if let dati = try? JSONSerialization.data(withJSONObject: json) {
        scritto = (try? dati.write(to: cartella.appendingPathComponent("gdahome-auto-comando.json"), options: .atomic)) != nil
      }
    }
    /* Non scritto: lo dice il `false`, e `finito` non si chiama. */
    guard scritto else { return false }
    guard let guarda else {
      finito?(nil)
      return true
    }
    guarda.invokeMethod("guarda", arguments: nil) { risultato in
      finito?(risultato as? String)
    }
    return scritto
  }

  /// Chiede al Dart com'e' la casa adesso, per l'orologio: lo stato dei
  /// dispositivi della fotografia, da Home Assistant, e la fotografia
  /// corretta (`guardaLaCasaPerIlPolso` in `lib/auto/in_auto.dart`). Lo
  /// stesso colpetto del comando, con «stato» accanto. `finito` riceve
  /// com'e' andata, o `nil` se il Dart non c'e'.
  static func guardaLoStato(finito: @escaping (String?) -> Void) {
    guard let guarda else { return finito(nil) }
    guarda.invokeMethod("guarda", arguments: "stato") { risultato in
      finito(risultato as? String)
    }
  }

  /// Quando il Dart ha scritto la fotografia l'ultima volta, in millisecondi
  /// (0 se non si sa): vedi `agg` in `LOrologio.fotografia`.
  static func quandoEScrittaLaFoto() -> Int64 {
    guard let url = cartella?.appendingPathComponent("gdahome-auto.json"),
      let attributi = try? FileManager.default.attributesOfItem(atPath: url.path),
      let data = attributi[.modificationDate] as? Date
    else { return 0 }
    return Int64(data.timeIntervalSince1970 * 1000)
  }

  /// Una serratura chiede prima conferma: un tocco sbagliato guidando non
  /// deve aprire la porta di casa.
  private static func premiIlComando(_ c: Comando, _ controllore: CPInterfaceController?) {
    guard c.conferma, let controllore else { return premi(c.id, c.nome, subito: true) }
    let conferma = CPAlertTemplate(
      titleVariants: ["\(c.nome): sei sicuro?"],
      actions: [
        CPAlertAction(title: "Sì", style: .default) { [weak controllore] _ in
          controllore?.dismissTemplate(animated: true) { _, _ in premi(c.id, c.nome, subito: true) }
        },
        CPAlertAction(title: "No", style: .cancel) { [weak controllore] _ in
          controllore?.dismissTemplate(animated: true, completion: finito("dismiss"))
        },
      ]
    )
    controllore.presentTemplate(conferma, animated: true, completion: finito("present"))
  }

  // MARK: - Gli schermi

  /* Ogni passo fra gli schermi col suo blocco di fine, mai `completion: nil`.
   *
   * Dal campo, su iPhone in CarPlay: «scelgo un indirizzo, lo confermo, lo
   * schermo sfarfalla e resta sulla pagina iniziale del navigatore». CarPlay,
   * se un push, un present o un dismiss non riesce e non gli si e' dato il
   * blocco di fine, lancia un'eccezione: l'app si chiude e CarPlay riparte
   * dalla mappa, che e' proprio lo sfarfallio. La strada che lo faceva era
   * in gdanav (`SchermiCarPlay.swift`, «I passi fra gli schermi»), ma questi
   * schermi stanno sulla stessa pila: la conferma di una serratura aperta
   * sopra l'avviso del Premium di gdanav, o un tocco su «Dispositivi» a meta'
   * di un passaggio, erano lo stesso rischio. Se CarPlay dice di no, si
   * scrive nel registro e l'app resta in piedi. */
  private static func finito(_ passo: String) -> (Bool, Error?) -> Void {
    return { ok, errore in
      if !ok { NSLog("gdahome CarPlay: \(passo) non riuscito: \(errore?.localizedDescription ?? "senza motivo")") }
    }
  }

  /// Il disegno di un comando, per genere.
  static func segno(_ genere: String) -> UIImage {
    let nome: String
    switch genere {
    case "varco": nome = "door.garage.closed"
    case "porta": nome = "door.left.hand.closed"
    case "luce": nome = "lightbulb.fill"
    case "presa": nome = "powerplug.fill"
    default: nome = "bolt.fill"
    }
    let conf = UIImage.SymbolConfiguration(pointSize: 30, weight: .semibold)
    return UIImage(systemName: nome, withConfiguration: conf)
      ?? UIImage(systemName: "bolt.fill", withConfiguration: conf)
      ?? UIImage()
  }

  /// I comandi rapidi: quelli dietro il tasto con la casa.
  static func comandi(_ controllore: CPInterfaceController) -> CPTemplate {
    let scelti = iComandi().comandi
    if scelti.isEmpty {
      /* Un elenco vuoto e non `CPInformationTemplate`: un'app di navigazione
       * (carplay-maps) non lo puo' usare, e CarPlay la chiuderebbe. */
      let t = CPListTemplate(title: "Comandi rapidi", sections: [])
      t.emptyViewTitleVariants = ["Nessun comando scelto. Sul telefono: GdANav, menu, Comandi rapidi in auto."]
      t.trailingNavigationBarButtons = [
        CPBarButton(title: "Dispositivi") { [weak controllore] _ in
          guard let controllore else { return }
          controllore.pushTemplate(dispositivi(controllore), animated: true, completion: finito("push"))
        }
      ]
      return t
    }
    let tasti = scelti.prefix(8).map { c in
      CPGridButton(titleVariants: [c.nome], image: segno(c.disegno)) { [weak controllore] _ in
        premiIlComando(c, controllore)
      }
    }
    let griglia = CPGridTemplate(title: "Comandi rapidi", gridButtons: Array(tasti))
    /* I dispositivi e com'e' la casa restano a un tocco: sono gli schermi di
     * gdahome in auto di sempre. */
    griglia.trailingNavigationBarButtons = [
      CPBarButton(title: "Dispositivi") { [weak controllore] _ in
        guard let controllore else { return }
        controllore.pushTemplate(dispositivi(controllore), animated: true, completion: finito("push"))
      }
    ]
    return griglia
  }

  /// I dispositivi di casa, e un tocco per girarli.
  static func dispositivi(_ controllore: CPInterfaceController) -> CPTemplate {
    guard premium() else { return senzaPremium() }
    let foto = laFoto()
    let elenco = (foto?["dispositivi"] as? [[String: Any]] ?? []).compactMap { uno -> (String, String, String, String)? in
      // Le luci spente sono solo per il polso: in auto si saltano.
      if uno["polso"] as? Bool == true { return nil }
      let id = testo(uno["id"])
      let nome = testo(uno["nome"])
      guard !id.isEmpty, !nome.isEmpty else { return nil }
      return (id, nome, testo(uno["genere"]).lowercased(), testo(uno["stato"]))
    }.prefix(6)
    let titolo = testo(foto?["casa"]).isEmpty ? "Dispositivi" : testo(foto?["casa"])
    let barra = [
      CPBarButton(title: "Azioni") { [weak controllore] _ in
        guard let controllore else { return }
        controllore.pushTemplate(azioni(), animated: true, completion: finito("push"))
      },
      CPBarButton(title: "Casa") { [weak controllore] _ in
        guard let controllore else { return }
        controllore.pushTemplate(comeStaLaCasa(), animated: true, completion: finito("push"))
      },
    ]
    if elenco.isEmpty {
      let t = CPListTemplate(title: titolo, sections: [])
      t.emptyViewTitleVariants = [
        foto == nil
          ? "GdAHome non ha ancora mandato niente all'auto. Apri l'app sul telefono una volta: da lì in poi la trovi qui."
          : "Nessun dispositivo da comandare. Apri GdAHome sul telefono e configura varchi, luci o prese: da lì in poi li trovi qui."
      ]
      t.trailingNavigationBarButtons = barra
      return t
    }
    /* Com'e' messo adesso, sotto il nome: e' meta' di quello per cui questa
     * schermata esiste. */
    let tasti = elenco.map { voce -> CPGridButton in
      let (id, nome, genere, stato) = voce
      return CPGridButton(titleVariants: stato.isEmpty ? [nome] : ["\(nome) · \(stato)", nome], image: segno(genere)) { _ in
        premi(id, nome, subito: true)
      }
    }
    let griglia = CPGridTemplate(title: titolo, gridButtons: Array(tasti))
    griglia.trailingNavigationBarButtons = barra
    return griglia
  }

  /// Le azioni rapide della plancia: sei, e non una di piu'.
  static func azioni() -> CPTemplate {
    guard premium() else { return senzaPremium() }
    let elenco = (laFoto()?["azioni"] as? [[String: Any]] ?? []).compactMap { uno -> (String, String, Bool)? in
      let id = testo(uno["id"])
      let nome = testo(uno["nome"])
      guard !id.isEmpty, !nome.isEmpty else { return nil }
      return (id, nome, (uno["subito"] as? Bool) == true)
    }.prefix(6)
    if elenco.isEmpty {
      let t = CPListTemplate(title: "Azioni rapide", sections: [])
      t.emptyViewTitleVariants = ["Nessuna azione rapida configurata nella plancia"]
      return t
    }
    let tasti = elenco.map { voce -> CPGridButton in
      let (id, nome, subito) = voce
      return CPGridButton(titleVariants: [nome], image: segno("")) { _ in premi(id, nome, subito: subito) }
    }
    return CPGridTemplate(title: "Azioni rapide", gridButtons: Array(tasti))
  }

  /// Com'e' la casa: di quando e' la fotografia, il sole, chi c'e'.
  static func comeStaLaCasa() -> CPTemplate {
    guard premium() else { return senzaPremium() }
    var righe: [CPListItem] = []
    if let foto = laFoto() {
      righe.append(CPListItem(text: quando(foto), detailText: nil))
      for m in foto["fotovoltaico"] as? [[String: Any]] ?? [] {
        let nome = testo(m["nome"])
        let valore = testo(m["valore"])
        if !nome.isEmpty && !valore.isEmpty { righe.append(CPListItem(text: valore, detailText: nome)) }
      }
      for p in foto["persone"] as? [[String: Any]] ?? [] {
        let nome = testo(p["nome"])
        if !nome.isEmpty {
          righe.append(CPListItem(text: nome, detailText: (p["inCasa"] as? Bool) == true ? "In casa" : "Fuori"))
        }
      }
    }
    let t = CPListTemplate(title: "Come sta la casa", sections: [CPListSection(items: Array(righe.prefix(6)))])
    t.emptyViewTitleVariants = [
      laFoto() == nil
        ? "GdAHome non ha ancora mandato niente all'auto. Apri l'app sul telefono una volta: da lì in poi la trovi qui."
        : "Non c'è ancora niente da dire su questa casa"
    ]
    return t
  }

  private static func quando(_ foto: [String: Any]) -> String {
    let allora = (foto["quando"] as? NSNumber)?.doubleValue ?? 0
    let adesso = Date().timeIntervalSince1970 * 1000
    if allora > 0 && adesso - allora <= 30 * 60 * 1000 { return "Aggiornato adesso" }
    if allora <= 0 { return "Non si sa di quando è" }
    let minuti = Int((adesso - allora) / 60000)
    return minuti >= 60 ? "Di \(minuti / 60) ore fa" : "Di \(minuti) minuti fa"
  }

  // MARK: - Quasi a casa

  /* A qualche centinaio di metri da Casa — quanti lo si sceglie sul
   * telefono, 500 se non si e' scelto — si propone il comando scelto per
   * l'arrivo. Solo **arrivando**: dopo essere stati piu' lontani (almeno un
   * chilometro, o il doppio della distanza scelta), e una volta per arrivo. */
  private static func controllaLArrivo() {
    /* «Quasi a casa» e' la casa in auto: senza Premium non si propone. */
    guard premium() else { return }
    guard let qui = GdanavCarPlay.posizione, let casa = GdanavCarPlay.casaSalvata else { return }
    let distanza = CLLocation(latitude: qui.latitude, longitude: qui.longitude)
      .distance(from: CLLocation(latitude: casa.latitude, longitude: casa.longitude))
    let scelti = iComandi()
    if distanza > max(1000, scelti.metri * 2) {
      lontano = true
      return
    }
    guard lontano, distanza <= scelti.metri else { return }
    lontano = false
    guard let comando = scelti.arrivo else { return }
    GdanavCarPlay.proponi(
      "Quasi a casa",
      sotto: comando.nome,
      immagine: segno(comando.disegno),
      si: "Fallo",
      no: "Non ora"
    ) {
      premi(comando.id, comando.nome, subito: true)
    }
  }
}
