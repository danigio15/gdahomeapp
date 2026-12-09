/* Quello che l'app e il widget si dicono: sta in tutti e due i target.
 *
 * La regola e' quella dell'auto e dell'orologio: il widget con la casa non
 * parla. L'app gli lascia una fotografia gia' pronta — il nome della casa,
 * chi c'e', i quattro tasti — e lui la disegna. Premuto un tasto, il comando
 * parte dall'app per la strada di sempre (`LaCasaInCarPlay.lascia`): il
 * tasto e' un `LiveActivityIntent`, e iOS lo fa girare nell'app, non nel
 * widget. E' la copia per iPhone di `schermo/LaCasaSulloSchermo.kt`.
 *
 * ── Dove sta la fotografia ───────────────────────────────────────────────
 *
 * Nel portachiavi, in un gruppo che l'app divide col widget
 * (`com.gdahome.gdahome.schermo`), come le chiavi delle notifiche
 * (`ChiaviDelleNotifiche.swift`): un gruppo del portachiavi non va
 * registrato da Apple, un App Group si'. Solo su questo telefono, leggibile
 * dopo il primo sblocco.
 */
import AppIntents
import Foundation
import Security
import WidgetKit

#if canImport(ActivityKit)
  import ActivityKit
#endif

/// Un tasto del widget, da qualunque dei tre elenchi venga.
struct TastoSulloSchermo: Codable, Hashable {
  var id: String
  var nome: String
  /// «varco», «luce»…: il disegno, lo stesso dell'auto.
  var segno: String
  /// Com'e' messo adesso, per i dispositivi: «Aperto», «Accesa».
  var stato: String = ""
  var acceso: Bool = false
  /// «Sei sicuro?» prima di partire: una serratura non si apre per un tocco sbagliato.
  var conferma: Bool = false
}

/// Quello che il widget mostra: tutto deciso dall'app.
struct LaCasaDaMostrare: Codable {
  var casa: String = ""
  /// Quando la plancia ha scattato la fotografia, in secondi (0 se non si sa).
  var quando: Double = 0
  var inCasa: Int = 0
  var conPersone: Bool = false
  var tasti: [TastoSulloSchermo] = []
  var premium: Bool = false
  var conFoto: Bool = false
  /// L'ultimo tasto premuto dal widget e com'e' finita: «Cancello: fatto».
  var esito: String = ""
  var esitoQuando: Double = 0

  static let tasti = 4
  /// Per quanto si legge com'e' finito un tasto, prima di tornare all'ora.
  static let esitoPer: TimeInterval = 12
}

/// Il posto nel portachiavi.
enum LaFotoDelloSchermo {
  static let servizio = "gdahome.schermo"
  static let conto = "casa"
  /// Il gruppo, senza il prefisso della squadra: quello lo dice il sistema.
  static let gruppo = "com.gdahome.gdahome.schermo"

  /// La legge, da qualunque gruppo la si possa leggere: il widget ne ha uno
  /// solo, l'app la trova nel suo.
  static func leggi() -> LaCasaDaMostrare? {
    let dove: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: servizio,
      kSecAttrAccount as String: conto,
      kSecReturnData as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne,
    ]
    var trovato: CFTypeRef?
    guard SecItemCopyMatching(dove as CFDictionary, &trovato) == errSecSuccess,
      let dati = trovato as? Data
    else { return nil }
    return try? JSONDecoder().decode(LaCasaDaMostrare.self, from: dati)
  }

  /// La riscrive (solo l'app: `prefisso` e' quello della sua squadra).
  @discardableResult
  static func scrivi(_ casa: LaCasaDaMostrare, prefisso: String) -> Bool {
    let dove: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: servizio,
      kSecAttrAccount as String: conto,
      kSecAttrAccessGroup as String: prefisso + gruppo,
    ]
    guard let dati = try? JSONEncoder().encode(casa) else { return false }
    let cambia: [String: Any] = [kSecValueData as String: dati]
    if SecItemUpdate(dove as CFDictionary, cambia as CFDictionary) == errSecSuccess { return true }
    var nuovo = dove
    nuovo[kSecValueData as String] = dati
    nuovo[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    return SecItemAdd(nuovo as CFDictionary, nil) == errSecSuccess
  }
}

/// Chi preme davvero: l'app lo mette qui all'avvio
/// (`IlPonteDelloSchermo.accendi`). Nel widget resta vuoto, e non serve: il
/// tasto gira nell'app.
enum IlTastoDelloSchermo {
  static var premi: ((_ id: String, _ nome: String) async -> String)?
}

/// Un tasto del widget, premuto: parte dall'app.
@available(iOS 17.0, *)
struct PremiIlTasto: LiveActivityIntent {
  static var title: LocalizedStringResource = "Premi un tasto della casa"
  static var isDiscoverable: Bool = false

  @Parameter(title: "Tasto") var id: String
  @Parameter(title: "Nome") var nome: String

  init() {}

  init(id: String, nome: String) {
    self.id = id
    self.nome = nome
  }

  func perform() async throws -> some IntentResult {
    if let premi = IlTastoDelloSchermo.premi {
      _ = await premi(id, nome)
    }
    return .result()
  }
}

/// Il primo tocco su un tasto che vuole conferma: il tasto diventa
/// «Confermi?» per qualche secondo, e solo il secondo tocco parte. Questo
/// gira nel widget, che si ricorda quale tasto aspetta.
@available(iOS 17.0, *)
struct ChiediConferma: AppIntent {
  static var title: LocalizedStringResource = "Chiedi conferma"
  static var isDiscoverable: Bool = false

  @Parameter(title: "Tasto") var id: String

  init() {}

  init(id: String) { self.id = id }

  func perform() async throws -> some IntentResult {
    ConfermaDelloSchermo.metti(id)
    return .result()
  }
}

/// Quale tasto aspetta il secondo tocco, e fino a quando.
enum ConfermaDelloSchermo {
  static let per: TimeInterval = 8
  private static let chiave = "gdahome.schermo.conferma"

  static func metti(_ id: String) {
    let ora = Date().timeIntervalSince1970
    UserDefaults.standard.set(["id": id, "da": ora, "fino": ora + per], forKey: chiave)
  }

  /// Il tasto che aspetta, se aspetta ancora, e fino a quando. Un tasto
  /// premuto dopo (l'esito e' piu' nuovo) non aspetta piu': la conferma
  /// l'ha avuta.
  static func adesso(esitoQuando: Double = 0) -> (id: String, fino: Date)? {
    guard let d = UserDefaults.standard.dictionary(forKey: chiave),
      let id = d["id"] as? String,
      let da = (d["da"] as? NSNumber)?.doubleValue,
      let fino = (d["fino"] as? NSNumber)?.doubleValue,
      fino > Date().timeIntervalSince1970,
      esitoQuando < da
    else { return nil }
    return (id, Date(timeIntervalSince1970: fino))
  }
}

#if canImport(ActivityKit)
  /// Il viaggio in corso, sulla schermata bloccata e nell'isola: quando si
  /// arriva, quanto manca, e com'e' la casa. Lo accende l'app quando il
  /// navigatore guida (`gdanav.orologio.guida`), lo spegne quando la guida
  /// finisce.
  @available(iOS 16.1, *)
  struct IlViaggio: ActivityAttributes {
    struct ContentState: Codable, Hashable {
      var destinazione: String
      var arrivo: Date
      /// Metri che mancano.
      var restanti: Double
      /// Senza Premium la casa non si mette in mostra: zero e vuoto.
      var casa: String
      var inCasa: Int
      var conPersone: Bool
    }
  }
#endif
