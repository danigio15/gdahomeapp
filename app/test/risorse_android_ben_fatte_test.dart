// Le risorse XML di Android si leggono solo quando si costruisce l'APK, e qui
// l'APK non si costruisce: un errore lo trovava GitHub, a rilascio fatto. La
// 1.19.74 si e' fermata cosi': un commento con dentro «--» (in XML non si
// puo'), in `launch_background.xml` del pannello a muro. Qui si guardano
// tutte, con le regole che fermano aapt prima di tutto il resto.
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  final risorse = Directory('android/app/src')
      .listSync(recursive: true)
      .whereType<File>()
      .where((f) => f.path.endsWith('.xml'))
      .toList();

  test('ci sono le risorse da guardare', () {
    expect(risorse, isNotEmpty);
  });

  for (final file in risorse) {
    test('${file.path}: i commenti sono XML validi', () {
      final testo = file.readAsStringSync();
      for (final commento in RegExp(
        r'<!--(.*?)-->',
        dotAll: true,
      ).allMatches(testo)) {
        final dentro = commento.group(1)!;
        expect(
          dentro.contains('--'),
          isFalse,
          reason: 'un commento XML non puo\' contenere «--»',
        );
        expect(dentro.endsWith('-'), isFalse);
      }
      /* Un commento aperto e mai chiuso. */
      expect('<!--'.allMatches(testo).length, '-->'.allMatches(testo).length);
    });
  }
}
