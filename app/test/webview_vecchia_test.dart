import 'package:flutter_test/flutter_test.dart';
import 'package:gdahome/muro/webview_vecchia.dart';

void main() {
  test('la WebView troppo vecchia ferma la plancia, una che non si sa no', () {
    expect(webviewTroppoVecchia(52), isTrue);
    expect(webviewTroppoVecchia(107), isTrue);
    expect(webviewTroppoVecchia(108), isFalse);
    expect(webviewTroppoVecchia(129), isFalse);
    expect(webviewTroppoVecchia(null), isFalse);
  });

  testWidgets('la schermata dice la versione e cosa fare', (tester) async {
    await tester.pumpWidget(const AppWebViewVecchia(versione: 52));
    expect(find.textContaining('la 52'), findsOneWidget);
    expect(
      find.textContaining('/share/gdahome-os/webview.apk'),
      findsOneWidget,
    );
  });
}
