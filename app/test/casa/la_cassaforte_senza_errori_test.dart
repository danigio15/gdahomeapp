/// «decryption failed» a ogni avvio: flutter_secure_storage 10 riapriva il
/// file dei segni col vecchio sistema finche' il trasloco non era segnato, e
/// il vecchio sistema non sa leggere i segni nuovi. L'app Android segna il
/// trasloco quando non c'e' niente da traslocare
/// (`LaCassaforteSenzaErrori.kt`). I nomi che usa sono quelli del pacchetto
/// alla 10: se il pacchetto cambia, vanno ricontrollati.
library;

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

void main() {
  test('i nomi della cassaforte sono quelli del pacchetto che c\'e\'', () {
    final lock = File('pubspec.lock').readAsStringSync();
    final versione = RegExp(
      r'flutter_secure_storage:\n(?:.*\n)*?\s+version: "([^"]+)"',
    ).firstMatch(lock)?.group(1);
    expect(
      versione,
      startsWith('10.'),
      reason: 'pacchetto cambiato: ricontrolla LaCassaforteSenzaErrori.kt',
    );
    final kt = File(
      'android/app/src/main/kotlin/com/gdahome/gdahome/LaCassaforteSenzaErrori.kt',
    ).readAsStringSync();
    expect(kt, contains('"ENCRYPTED_PREFERENCES_MIGRATED"'));
    expect(
      kt,
      contains('"FlutterSecureStorageConfiguration:FlutterSecureStorage"'),
    );
    expect(
      kt,
      contains('"VGhpcyBpcyB0aGUgcHJlZml4IGZvciBhIHNlY3VyZSBzdG9yYWdlCg"'),
    );
    final attivita = File(
      'android/app/src/main/kotlin/com/gdahome/gdahome/MainActivity.kt',
    ).readAsStringSync();
    expect(attivita, contains('LaCassaforteSenzaErrori.sistema(this)'));
  });
}
