/* La casa sulla schermata Home dell'iPhone, e il viaggio sulla schermata
 * bloccata.
 *
 * E' la copia di `schermo/LaCasaSulloSchermo.kt` (Android): il nome della
 * casa, chi c'e', l'ora della fotografia e quattro tasti — i comandi rapidi
 * scelti, poi i dispositivi che la plancia manda all'auto, poi le azioni
 * rapide. Lo stesso ordine, gli stessi disegni e gli stessi colori.
 *
 * Qui non si inventa niente: senza fotografia si dice di aprire l'app, senza
 * Premium che serve Premium, e l'ora accanto al nome e' quella in cui la
 * plancia ha scattato la fotografia. «Accesa» delle 8:12 non e' «Accesa»
 * adesso, e chi guarda lo deve poter sapere.
 */
import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

/* Senza `GDAHOME_FOTO`: con, queste viste si fotografano fuori dal widget
 * (`strumenti/foto-del-widget.swift`), e il punto d'inizio e' quello. */
#if !GDAHOME_FOTO
  @main
  struct IWidgetDellaCasa: WidgetBundle {
    var body: some Widget {
      IlWidgetDellaCasa()
      IlViaggioSulloSchermo()
    }
  }
#endif

// MARK: - La casa

struct LaCasaAdesso: TimelineEntry {
  let date: Date
  let casa: LaCasaDaMostrare?
  /// Il tasto che aspetta il secondo tocco, se ce n'e' uno.
  let daConfermare: String?
}

struct IlFornitore: TimelineProvider {
  func placeholder(in context: Context) -> LaCasaAdesso {
    LaCasaAdesso(date: Date(), casa: .esempio, daConfermare: nil)
  }

  func getSnapshot(in context: Context, completion: @escaping (LaCasaAdesso) -> Void) {
    let casa = LaFotoDelloSchermo.leggi()
    completion(LaCasaAdesso(date: Date(), casa: context.isPreview && casa == nil ? .esempio : casa, daConfermare: nil))
  }

  /* Il widget si ridisegna quando l'app lo dice (una fotografia nuova, un
   * tasto finito): qui si mettono solo i momenti in cui cambia da solo — la
   * conferma che scade, l'esito che sparisce — e poi ogni mezz'ora, per
   * l'ora della fotografia che invecchia. */
  func getTimeline(in context: Context, completion: @escaping (Timeline<LaCasaAdesso>) -> Void) {
    let ora = Date()
    let casa = LaFotoDelloSchermo.leggi()
    var momenti = [LaCasaAdesso]()
    let conferma = ConfermaDelloSchermo.adesso(esitoQuando: casa?.esitoQuando ?? 0)
    momenti.append(LaCasaAdesso(date: ora, casa: casa, daConfermare: conferma?.id))
    if let conferma {
      momenti.append(LaCasaAdesso(date: conferma.fino, casa: casa, daConfermare: nil))
    }
    if var senza = casa, !senza.esito.isEmpty {
      let fine = Date(timeIntervalSince1970: senza.esitoQuando + LaCasaDaMostrare.esitoPer)
      if fine > ora {
        senza.esito = ""
        momenti.append(LaCasaAdesso(date: fine, casa: senza, daConfermare: nil))
      }
    }
    momenti.sort { $0.date < $1.date }
    completion(Timeline(entries: momenti, policy: .after(ora.addingTimeInterval(30 * 60))))
  }
}

struct IlWidgetDellaCasa: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "LaCasa", provider: IlFornitore()) { adesso in
      LaCasaVista(adesso: adesso)
        .containerBackground(for: .widget) { Tinta.fondo }
    }
    .configurationDisplayName("La casa")
    .description("Com'è la casa e i tuoi comandi rapidi, a un tocco.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}

extension LaCasaDaMostrare {
  /// Per la galleria dei widget, prima che ci sia una casa: nomi qualunque.
  static var esempio: LaCasaDaMostrare {
    LaCasaDaMostrare(
      casa: "Casa",
      quando: Date().timeIntervalSince1970,
      inCasa: 2,
      conPersone: true,
      tasti: [
        TastoSulloSchermo(id: "1", nome: "Cancello", segno: "varco"),
        TastoSulloSchermo(id: "2", nome: "Luce ingresso", segno: "luce", stato: "Accesa", acceso: true),
        TastoSulloSchermo(id: "3", nome: "Buonanotte", segno: "scena"),
        TastoSulloSchermo(id: "4", nome: "Porta", segno: "serratura", conferma: true),
      ],
      premium: true,
      conFoto: true
    )
  }
}

/// I colori, gli stessi del widget di Android (`values/colors_schermo.xml`).
enum Tinta {
  static func c(_ chiaro: UInt32, _ scuro: UInt32) -> Color {
    Color(
      UIColor { tratto in
        let v = tratto.userInterfaceStyle == .dark ? scuro : chiaro
        return UIColor(
          red: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255,
          blue: CGFloat(v & 0xFF) / 255, alpha: 1)
      })
  }

  static let fondo = c(0xFFFFFF, 0x0F172A)
  static let tasto = c(0xF0F4F8, 0x1E293B)
  static let cerchio = c(0xDBE6FE, 0x1E3A6E)
  static let icona = c(0x1D4ED8, 0x7FB2FF)
  static let testo = c(0x0F172A, 0xE2E8F0)
  static let tenue = c(0x64748B, 0x94A3B8)
  static let blu = c(0x2563EB, 0x7FB2FF)
  static let ambra = c(0xF59E0B, 0xFBBF24)
  static let verde = c(0x16A34A, 0x4ADE80)
  static let viola = c(0x7C3AED, 0xC4B5FD)
  static let rosso = c(0xE11D48, 0xFB7185)

  static func delTasto(_ t: TastoSulloSchermo) -> Color {
    switch t.segno {
    case "varco", "porta": return blu
    case "luce": return t.acceso ? ambra : tenue
    case "presa": return t.acceso ? verde : tenue
    case "scena": return viola
    case "serratura": return rosso
    default: return testo
    }
  }
}

/// Il disegno di un tasto: gli stessi simboli di CarPlay (`LaCasaInCarPlay.segno`).
func ilSimbolo(_ segno: String) -> String {
  switch segno {
  case "varco": return "door.garage.closed"
  case "porta": return "door.left.hand.closed"
  case "luce": return "lightbulb.fill"
  case "presa": return "powerplug.fill"
  case "scena": return "sparkles"
  case "serratura": return "lock.fill"
  default: return "bolt.fill"
  }
}

struct LaCasaVista: View {
  let adesso: LaCasaAdesso
  /// La misura, se la si vuole dire da fuori (le foto): se no quella del widget.
  var misura: WidgetFamily?
  @Environment(\.widgetFamily) private var delWidget
  private var famiglia: WidgetFamily { misura ?? delWidget }

  init(adesso: LaCasaAdesso, misura: WidgetFamily? = nil) {
    self.adesso = adesso
    self.misura = misura
  }

  private var casa: LaCasaDaMostrare { adesso.casa ?? LaCasaDaMostrare() }

  private var quanti: Int { famiglia == .systemSmall ? 2 : LaCasaDaMostrare.tasti }

  /* Quello che si dice al posto dei tasti, se non ci sono tasti da mostrare. */
  private var messaggio: String? {
    if !casa.premium {
      return "I comandi dalla schermata Home sono compresi in GdAHome Premium. Tocca per aprire l'app."
    }
    if !casa.conFoto && casa.tasti.isEmpty { return "Apri GdAHome e collega la casa: qui compariranno i tuoi tasti." }
    if casa.tasti.isEmpty {
      return "Nessun tasto: scegli le azioni rapide nella plancia, o i comandi rapidi nell'app."
    }
    return nil
  }

  /* Chi c'e' e l'ora della fotografia: solo con Premium, come su Android. */
  private var sotto: String {
    guard casa.premium else { return "" }
    var pezzi = [String]()
    if casa.conPersone { pezzi.append(casa.inCasa == 0 ? "Nessuno in casa" : "\(casa.inCasa) in casa") }
    if casa.quando > 0 {
      let quando = Date(timeIntervalSince1970: casa.quando)
      let f = DateFormatter()
      f.locale = Locale(identifier: "it_IT")
      if Calendar.current.isDateInToday(quando) {
        f.timeStyle = .short
      } else {
        f.dateFormat = "d MMM"
      }
      pezzi.append(f.string(from: quando))
    }
    return pezzi.joined(separator: " · ")
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 8) {
        ZStack {
          Circle().fill(Tinta.cerchio)
          Image(systemName: "house.fill").font(.system(size: 13, weight: .semibold)).foregroundStyle(Tinta.icona)
        }
        .frame(width: 26, height: 26)
        VStack(alignment: .leading, spacing: 0) {
          Text(casa.casa.isEmpty ? "GdAHome" : casa.casa)
            .font(.system(size: 14, weight: .semibold)).foregroundStyle(Tinta.testo).lineLimit(1)
          if !esitoOSotto.isEmpty {
            Text(esitoOSotto).font(.system(size: 11)).foregroundStyle(Tinta.tenue).lineLimit(1)
          }
        }
        Spacer(minLength: 0)
      }
      if let messaggio {
        /* In un riquadro come quelli dei tasti, come su Android. */
        Text(messaggio)
          .font(.system(size: 12)).foregroundStyle(Tinta.tenue)
          .multilineTextAlignment(.center)
          .padding(10)
          .frame(maxWidth: .infinity, maxHeight: .infinity)
          .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Tinta.tasto))
      } else {
        tasti
      }
    }
  }

  /* L'esito dell'ultimo tasto, finche' e' fresco; se no chi c'e' e l'ora. */
  private var esitoOSotto: String {
    if !casa.esito.isEmpty, adesso.date.timeIntervalSince1970 < casa.esitoQuando + LaCasaDaMostrare.esitoPer {
      return casa.esito
    }
    return sotto
  }

  @ViewBuilder private var tasti: some View {
    let mostrati = Array(casa.tasti.prefix(quanti))
    if famiglia == .systemSmall {
      VStack(spacing: 6) {
        ForEach(mostrati, id: \.id) { t in tasto(t, inRiga: true) }
      }
      .frame(maxHeight: .infinity, alignment: .top)
    } else {
      HStack(spacing: 6) {
        ForEach(0..<quanti, id: \.self) { i in
          if i < mostrati.count { tasto(mostrati[i], inRiga: false) } else { Color.clear.frame(maxWidth: .infinity) }
        }
      }
      .frame(maxHeight: .infinity)
    }
  }

  @ViewBuilder private func tasto(_ t: TastoSulloSchermo, inRiga: Bool) -> some View {
    let attende = adesso.daConfermare == t.id
    let tinta = attende ? Tinta.rosso : Tinta.delTasto(t)
    let nome = attende ? "Confermi?" : t.nome
    let dentro = Group {
      if inRiga {
        HStack(spacing: 6) {
          Image(systemName: ilSimbolo(t.segno)).font(.system(size: 13, weight: .semibold)).foregroundStyle(tinta)
          Text(nome).font(.system(size: 12, weight: .medium)).foregroundStyle(Tinta.testo).lineLimit(1)
          Spacer(minLength: 0)
        }
        .padding(.horizontal, 8)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
      } else {
        VStack(spacing: 3) {
          Image(systemName: ilSimbolo(t.segno)).font(.system(size: 18, weight: .semibold)).foregroundStyle(tinta)
          Text(nome).font(.system(size: 11, weight: .medium)).foregroundStyle(Tinta.testo)
            .lineLimit(1).minimumScaleFactor(0.8)
          if !t.stato.isEmpty && !attende {
            Text(t.stato).font(.system(size: 10)).foregroundStyle(Tinta.tenue).lineLimit(1)
          }
        }
        .padding(.horizontal, 4)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
      }
    }
    .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Tinta.tasto))
    .accessibilityLabel(t.stato.isEmpty ? nome : "\(nome), \(t.stato)")

    if t.conferma && !attende {
      Button(intent: ChiediConferma(id: t.id)) { dentro }.buttonStyle(.plain)
    } else {
      Button(intent: PremiIlTasto(id: t.id, nome: t.nome)) { dentro }.buttonStyle(.plain)
    }
  }
}

// MARK: - Il viaggio

struct IlViaggioSulloSchermo: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: IlViaggio.self) { contesto in
      IlViaggioVista(stato: contesto.state)
        .padding(16)
        .activityBackgroundTint(Tinta.fondo)
        .activitySystemActionForegroundColor(Tinta.testo)
    } dynamicIsland: { contesto in
      let s = contesto.state
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Label { Text(s.arrivo, style: .time) } icon: { Image(systemName: "flag.checkered") }
            .font(.system(size: 15, weight: .semibold))
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(IlViaggioVista.distanza(s.restanti)).font(.system(size: 15, weight: .semibold))
        }
        DynamicIslandExpandedRegion(.bottom) {
          HStack {
            Text(s.destinazione).lineLimit(1)
            Spacer(minLength: 8)
            if !s.casa.isEmpty { Text(IlViaggioVista.laCasa(s)).foregroundStyle(.secondary).lineLimit(1) }
          }
          .font(.system(size: 13))
        }
      } compactLeading: {
        Image(systemName: "car.fill")
      } compactTrailing: {
        Text(s.arrivo, style: .time).font(.system(size: 13, weight: .semibold))
      } minimal: {
        Image(systemName: "car.fill")
      }
    }
  }
}

struct IlViaggioVista: View {
  let stato: IlViaggio.ContentState

  static func distanza(_ metri: Double) -> String {
    if metri < 1000 { return "\(Int((metri / 10).rounded() * 10)) m" }
    let km = metri / 1000
    return km < 10 ? String(format: "%.1f km", km).replacingOccurrences(of: ".", with: ",") : "\(Int(km.rounded())) km"
  }

  static func laCasa(_ s: IlViaggio.ContentState) -> String {
    guard s.conPersone else { return s.casa }
    return "\(s.casa): " + (s.inCasa == 0 ? "nessuno in casa" : "\(s.inCasa) in casa")
  }

  var body: some View {
    HStack(spacing: 12) {
      ZStack {
        Circle().fill(Tinta.cerchio)
        Image(systemName: "car.fill").font(.system(size: 17, weight: .semibold)).foregroundStyle(Tinta.icona)
      }
      .frame(width: 40, height: 40)
      VStack(alignment: .leading, spacing: 2) {
        Text(stato.destinazione.isEmpty ? "In viaggio" : stato.destinazione)
          .font(.system(size: 15, weight: .semibold)).foregroundStyle(Tinta.testo).lineLimit(1)
        if !stato.casa.isEmpty {
          Text(Self.laCasa(stato)).font(.system(size: 12)).foregroundStyle(Tinta.tenue).lineLimit(1)
        }
      }
      Spacer(minLength: 8)
      VStack(alignment: .trailing, spacing: 2) {
        Text(stato.arrivo, style: .time).font(.system(size: 20, weight: .bold)).foregroundStyle(Tinta.testo)
        Text(Self.distanza(stato.restanti)).font(.system(size: 12)).foregroundStyle(Tinta.tenue)
      }
    }
  }
}
