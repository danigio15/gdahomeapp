/* Il widget della casa e il viaggio sulla schermata bloccata, dal lato
 * dell'app. Sta nel target dell'app solo quando c'e' anche il widget
 * (`strumenti/schermo-in-xcode.rb`), e l'app lo accende per nome
 * (`AppDelegate`).
 *
 * Fa tre cose:
 *
 *  - prepara la fotografia per il widget dai tasti scelti per lui (o, se
 *    non se n'e' scelto nessuno, dalla fotografia della plancia), e la
 *    lascia nel portachiavi diviso col widget (`Condiviso.swift`), a ogni
 *    colpetto del Dart («aggiorna»);
 *  - preme i tasti del widget: iOS fa girare il tasto qui, nell'app, e il
 *    comando parte per la strada di sempre (`LaCasaInCarPlay.lascia`);
 *  - mentre il navigatore guida, tiene acceso il viaggio sulla schermata
 *    bloccata e nell'isola: l'ora d'arrivo, quanto manca, e chi c'e' a casa.
 */
import ActivityKit
import Foundation
import UIKit
import WidgetKit

@objc(GdahomeIlPonteDelloSchermo)
final class IlPonteDelloSchermo: NSObject, SchermoDaAccendere {
  /* L'ultimo tasto premuto e com'e' finita: resta nella fotografia anche
   * quando il Dart la riscrive subito dopo il comando. */
  private static var esito = ""
  private static var esitoQuando: Double = 0

  @objc static func accendi() {
    NotificationCenter.default.addObserver(
      forName: Notification.Name("gdahome.schermo.aggiorna"), object: nil, queue: .main
    ) { _ in scriviFraPoco() }
    NotificationCenter.default.addObserver(
      forName: Notification.Name("gdanav.orologio.guida"), object: nil, queue: .main
    ) { avviso in IlViaggioInCorso.guida(avviso.userInfo as? [String: Any] ?? [:]) }
    IlTastoDelloSchermo.premi = { id, nome in await premi(id, nome) }
    IlViaggioInCorso.spegniQuelliVecchi()
    scrivi()
  }

  // MARK: - La fotografia

  private static var inArrivo = false

  /* Il Dart da' piu' colpetti di fila (la fotografia, i comandi, il
   * biglietto): se ne scrive una sola. */
  private static func scriviFraPoco() {
    guard !inArrivo else { return }
    inArrivo = true
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
      inArrivo = false
      scrivi()
    }
  }

  private static func testo(_ v: Any?) -> String {
    (v as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
  }

  /// I tasti, come `iTastiSulloSchermo` su Android: quelli scelti per il
  /// widget dal menu dell'app, e solo quelli (i comandi dell'auto qui non
  /// entrano). Chi non ha mai scelto niente: i dispositivi della fotografia,
  /// poi le azioni. Senza doppioni, al piu' 4.
  static func iTasti(_ foto: [String: Any]?) -> [TastoSulloSchermo] {
    var fuori = [TastoSulloSchermo]()
    var visti = Set<String>()
    func metti(_ t: TastoSulloSchermo) {
      if fuori.count < LaCasaDaMostrare.tasti, visti.insert(t.id).inserted { fuori.append(t) }
    }
    if let scelti = LaCasaInCarPlay.iTastiDelWidget() {
      /* Anche i tasti scelti dicono se la luce e' accesa: lo stato e' quello
       * della fotografia della casa, lo stesso dei tasti scelti da soli. */
      var comeSono = [String: [String: Any]]()
      for d in foto?["dispositivi"] as? [[String: Any]] ?? [] {
        let id = testo(d["id"])
        if !id.isEmpty, comeSono[id] == nil { comeSono[id] = d }
      }
      for c in scelti {
        let adesso = comeSono[c.entita.isEmpty ? c.id : c.entita] ?? comeSono[c.id]
        metti(
          TastoSulloSchermo(
            id: c.id, nome: c.nome, segno: c.disegno, stato: testo(adesso?["stato"]),
            acceso: (adesso?["acceso"] as? Bool) == true, conferma: c.conferma))
      }
      return fuori
    }
    for d in foto?["dispositivi"] as? [[String: Any]] ?? [] {
      /* Quelli solo per il polso non vanno sul telefono, come in auto. */
      if (d["polso"] as? Bool) == true { continue }
      let id = testo(d["id"])
      let nome = testo(d["nome"])
      guard !id.isEmpty, !nome.isEmpty else { continue }
      metti(
        TastoSulloSchermo(
          id: id, nome: nome, segno: testo(d["genere"]).lowercased(), stato: testo(d["stato"]),
          acceso: (d["acceso"] as? Bool) == true))
    }
    for a in foto?["azioni"] as? [[String: Any]] ?? [] {
      let id = testo(a["id"])
      let nome = testo(a["nome"])
      guard !id.isEmpty, !nome.isEmpty else { continue }
      let segno = testo(a["segno"])
      metti(TastoSulloSchermo(id: id, nome: nome, segno: segno.isEmpty ? "azione" : segno))
    }
    return fuori
  }

  static func laCasa() -> LaCasaDaMostrare {
    let premium = LaCasaInCarPlay.premium()
    let foto = LaCasaInCarPlay.laFoto()
    let persone = (foto?["persone"] as? [[String: Any]] ?? []).filter { !testo($0["nome"]).isEmpty }
    var casa = LaCasaDaMostrare()
    casa.casa = testo(foto?["casa"])
    casa.quando = ((foto?["quando"] as? NSNumber)?.doubleValue ?? 0) / 1000
    casa.inCasa = persone.filter { ($0["inCasa"] as? Bool) == true }.count
    casa.conPersone = !persone.isEmpty
    /* Senza Premium i nomi di casa non si mettono in mostra: come al polso. */
    casa.tasti = premium ? iTasti(foto) : []
    casa.premium = premium
    casa.conFoto = foto != nil
    casa.esito = esito
    casa.esitoQuando = esitoQuando
    return casa
  }

  static func scrivi() {
    guard let prefisso = ChiaviDelleNotifiche.prefisso() else { return }
    LaFotoDelloSchermo.scrivi(laCasa(), prefisso: prefisso)
    WidgetCenter.shared.reloadTimelines(ofKind: "LaCasa")
  }

  // MARK: - Premere

  /// Un tasto del widget: parte, si aspetta com'e' finita (al piu' 9
  /// secondi, come su Android), e il widget lo dice.
  static func premi(_ id: String, _ nome: String) async -> String {
    let detto = await withCheckedContinuation { (fine: CheckedContinuation<String, Never>) in
      DispatchQueue.main.async {
        guard LaCasaInCarPlay.premium() else { return fine.resume(returning: "serve GdAHome Premium") }
        var finito = false
        let chiudi = { (testo: String) in
          guard !finito else { return }
          finito = true
          fine.resume(returning: testo)
        }
        let scritto = LaCasaInCarPlay.lascia(id) { com in
          DispatchQueue.main.async { chiudi(LOrologio.risposta(com)["testo"] as? String ?? "") }
        }
        if !scritto { return chiudi("non sono riuscito a mandarlo") }
        DispatchQueue.main.asyncAfter(deadline: .now() + 9) { chiudi("mandato, la casa non ha ancora risposto") }
      }
    }
    let testo = "\(nome): \(detto)"
    await MainActor.run {
      esito = testo
      esitoQuando = Date().timeIntervalSince1970
      scrivi()
    }
    return testo
  }
}

// MARK: - Il viaggio

/// Il viaggio sulla schermata bloccata: acceso quando il navigatore guida,
/// spento quando smette.
enum IlViaggioInCorso {
  private static var ultimo = Date.distantPast
  private static var ultimoStato: Any?
  private static var tentato = Date.distantPast

  /// Quelli rimasti da un'altra volta (l'app chiusa a meta' strada): spenti.
  static func spegniQuelliVecchi() {
    guard #available(iOS 16.2, *) else { return }
    for a in Activity<IlViaggio>.activities {
      Task { await a.end(nil, dismissalPolicy: .immediate) }
    }
  }

  /// Una fotografia della guida da gdanav: arriva a ogni cambio.
  static func guida(_ g: [String: Any]) {
    guard #available(iOS 16.2, *) else { return }
    let attiva = (g["attiva"] as? Bool) == true
    guard attiva, let ms = (g["arrivo"] as? NSNumber)?.doubleValue else {
      ultimoStato = nil
      for a in Activity<IlViaggio>.activities {
        Task { await a.end(nil, dismissalPolicy: .immediate) }
      }
      return
    }
    let casa = IlPonteDelloSchermo.laCasa()
    let stato = IlViaggio.ContentState(
      destinazione: (g["destinazione"] as? String ?? "").trimmingCharacters(in: .whitespacesAndNewlines),
      arrivo: Date(timeIntervalSince1970: ms / 1000),
      restanti: (g["restanti"] as? NSNumber)?.doubleValue ?? 0,
      casa: casa.premium ? (casa.casa.isEmpty ? "Casa" : casa.casa) : "",
      inCasa: casa.premium ? casa.inCasa : 0,
      conPersone: casa.premium && casa.conPersone
    )
    let contenuto = ActivityContent(state: stato, staleDate: stato.arrivo.addingTimeInterval(15 * 60))
    if let viaggio = Activity<IlViaggio>.activities.first {
      /* Al piu' ogni 5 secondi, se no ogni cambio: l'arrivo si sposta di
       * secondi a ogni metro. Subito se cambia la meta o l'arrivo di un
       * minuto. */
      let prima = ultimoStato as? IlViaggio.ContentState
      let subito =
        prima == nil || prima?.destinazione != stato.destinazione
        || abs((prima?.arrivo.timeIntervalSince1970 ?? 0) - ms / 1000) >= 60
      guard subito || Date().timeIntervalSince(ultimo) >= 5 else { return }
      ultimo = Date()
      ultimoStato = stato
      Task { await viaggio.update(contenuto) }
      return
    }
    /* Si accende solo con l'app davanti: iOS non lo permette da dietro. Con
     * la guida partita dall'auto si riprova ogni tanto, finche' l'app non
     * torna davanti. */
    guard ActivityAuthorizationInfo().areActivitiesEnabled, Date().timeIntervalSince(tentato) >= 30 else { return }
    tentato = Date()
    do {
      _ = try Activity<IlViaggio>.request(attributes: IlViaggio(), content: contenuto, pushType: nil)
      ultimo = Date()
      ultimoStato = stato
    } catch {
      tentato = Date()
    }
  }
}
