/* Le foto del widget della casa per iPhone, dalle viste vere.
 *
 * Si compila insieme a `app/ios/LaCasaSulloSchermo/Condiviso.swift` e
 * `LaCasaSulloSchermo.swift` con `-D GDAHOME_FOTO`, per il simulatore, e si
 * lancia dentro un simulatore acceso (il lavoro «Il widget per iPhone, in
 * foto» delle prove, lanciate a mano): disegna il widget piccolo e medio,
 * chiaro e scuro, e il viaggio sulla schermata bloccata, e scrive i PNG
 * nella cartella che gli si dice.
 * I dati sono quelli d'esempio della galleria dei widget: nomi qualunque.
 */
import SwiftUI
import UIKit
import WidgetKit

@main
struct FotoDelWidget {
  @MainActor
  static func main() {
    let cartella = URL(fileURLWithPath: CommandLine.arguments.dropFirst().first ?? "foto")
    try? FileManager.default.createDirectory(at: cartella, withIntermediateDirectories: true)
    let ora = Date()
    var conEsito = LaCasaDaMostrare.esempio
    conEsito.esito = "Cancello: Fatto"
    conEsito.esitoQuando = ora.timeIntervalSince1970
    var senzaPremium = LaCasaDaMostrare.esempio
    senzaPremium.premium = false
    senzaPremium.tasti = []

    let viaggio = IlViaggio.ContentState(
      destinazione: "Casa", arrivo: ora.addingTimeInterval(14 * 60), restanti: 9_400,
      casa: "Casa", inCasa: 2, conPersone: true)

    var fatte = 0
    for scuro in [false, true] {
      let tema = scuro ? "scuro" : "chiaro"
      func foto(_ nome: String, larghezza: CGFloat, altezza: CGFloat, _ vista: some View) {
        let quadro = vista
          .frame(width: larghezza, height: altezza)
          .background(Tinta.fondo)
          .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
          .padding(24)
          .background(scuro ? Color(white: 0.16) : Color(red: 0.77, green: 0.84, blue: 0.91))
          .environment(\.colorScheme, scuro ? .dark : .light)
          .environment(\.locale, Locale(identifier: "it_IT"))
        let r = ImageRenderer(content: quadro)
        r.scale = 3
        guard let png = r.uiImage?.pngData() else {
          print("non riesco a fare \(nome)-\(tema)")
          return
        }
        try? png.write(to: cartella.appendingPathComponent("\(nome)-\(tema).png"))
        fatte += 1
      }
      /* Le misure del widget su un iPhone da 6,1": piccolo 170×170, medio
       * 364×170; dentro, il margine del sistema. */
      foto(
        "medio", larghezza: 364, altezza: 170,
        LaCasaVista(adesso: LaCasaAdesso(date: ora, casa: .esempio, daConfermare: nil), misura: .systemMedium)
          .padding(16))
      foto(
        "medio-conferma", larghezza: 364, altezza: 170,
        LaCasaVista(adesso: LaCasaAdesso(date: ora, casa: conEsito, daConfermare: "4"), misura: .systemMedium)
          .padding(16))
      foto(
        "piccolo", larghezza: 170, altezza: 170,
        LaCasaVista(adesso: LaCasaAdesso(date: ora, casa: .esempio, daConfermare: nil), misura: .systemSmall)
          .padding(16))
      foto(
        "medio-senza-premium", larghezza: 364, altezza: 170,
        LaCasaVista(adesso: LaCasaAdesso(date: ora, casa: senzaPremium, daConfermare: nil), misura: .systemMedium)
          .padding(16))
      foto("viaggio", larghezza: 364, altezza: 84, IlViaggioVista(stato: viaggio).padding(16))
    }
    print("fatte \(fatte) foto in \(cartella.path)")
    if fatte == 0 { exit(1) }
  }
}
