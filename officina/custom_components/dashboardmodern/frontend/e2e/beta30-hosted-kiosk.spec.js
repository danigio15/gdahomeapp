// DM-FIX-20260817A
/*
 * The plancia never runs alone on a phone: Home Assistant hosts it in a frame
 * inside a panel or a Lovelace card, under its own toolbar. This spec rebuilds
 * that topology - toolbar, shadow host, srcdoc frame - because the kiosk bug it
 * guards is invisible when dashboard.html is opened directly.
 */
import { expect, test } from "@playwright/test";

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const HOST_URL = "http://127.0.0.1:4173/dm-kiosk-host.html";
const HEADER_HEIGHT = 56;

const HOST_PAGE = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  body{margin:0;background:#eef2f7}
  .header{position:sticky;top:0;height:${HEADER_HEIGHT}px;z-index:4;background:#1976d2;color:#fff}
  .view{padding:4px}
</style></head><body>
<div class="header" id="ha-header">Home Assistant</div>
<div class="view"><dm-host id="panel"></dm-host></div>
<script type="module">
class DmHost extends HTMLElement {
  constructor() {
    super();
    const shadow = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent =
      ":host{display:block;width:100%;height:calc(100dvh - ${HEADER_HEIGHT}px);overflow:hidden}" +
      "iframe{width:100%;height:100%;border:0;display:block}";
    this.frame = document.createElement("iframe");
    shadow.append(style, this.frame);
  }
}
customElements.define("dm-host", DmHost);
const panel = document.getElementById("panel");
const html = await (await fetch("/legacy/dashboard.html")).text();
panel.frame.srcdoc = html.replace(/<head(?:\\s[^>]*)?>/i, (head) => head + '<base href="/legacy/">');
window.__DM_HOST_READY__ = true;
</script></body></html>`;

const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36";

async function bootHostedPlancia(page, { search = "", userAgent = IPHONE_UA } = {}) {
  await page.addInitScript((userAgent) => {
    Object.defineProperty(navigator, "userAgent", {
      configurable: true,
      get: () => userAgent,
    });
    class MockBridgeSocket extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      constructor() {
        super();
        setTimeout(() => this.dispatchEvent(new Event("open")), 0);
      }
      send() {}
      close() {}
    }
    window.WebSocket = MockBridgeSocket;
    try {
      localStorage.clear();
    } catch (_error) {}
  }, userAgent);
  await page.route(`${HOST_URL}*`, (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: HOST_PAGE }),
  );
  await page.goto(`/dm-kiosk-host.html${search}`);
  await page.waitForFunction(() => window.__DM_HOST_READY__ === true);
  await page.frameLocator("iframe").locator("body").waitFor();
}

function hostGeometry(page) {
  return page.evaluate(() => {
    const panel = document.getElementById("panel");
    const box = panel.getBoundingClientRect();
    const painted = document.elementFromPoint(10, 10);
    return {
      top: Math.round(box.top),
      left: Math.round(box.left),
      height: Math.round(box.height),
      width: Math.round(box.width),
      position: getComputedStyle(panel).position,
      paintedOnTop: painted?.id || "",
      innerHeight: window.innerHeight,
      innerWidth: window.innerWidth,
      documentOverflow: getComputedStyle(document.documentElement).overflow,
    };
  });
}

test("a hosted iPhone plancia goes full screen with no query string at all", async ({
  page,
}, testInfo) => {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 120_000 : 75_000);
  await bootHostedPlancia(page);

  const narrow = await page.evaluate(() => window.matchMedia("(max-width: 870px)").matches);
  const html = page.frameLocator("iframe").locator("html");
  if (!narrow) {
    // A desktop width keeps the native chrome: the kiosk is a phone contract.
    await expect(html).not.toHaveAttribute("data-dm-ios-kiosk", "true");
    expect((await hostGeometry(page)).position).not.toBe("fixed");
    return;
  }

  await expect(html).toHaveAttribute("data-dm-ios-kiosk", "true");
  const geometry = await hostGeometry(page);
  expect(geometry).toMatchObject({ top: 0, left: 0, position: "fixed" });
  expect(geometry.height).toBe(geometry.innerHeight);
  expect(geometry.width).toBe(geometry.innerWidth);
  // The toolbar sits at 0,0 in the flow: whatever paints there is the plancia.
  expect(geometry.paintedOnTop).toBe("panel");
  expect(geometry.documentOverflow).toBe("hidden");
});

test("an explicit opt-out restores the hosting page it borrowed", async ({ page }, testInfo) => {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 120_000 : 75_000);
  await bootHostedPlancia(page, { search: "?kiosk=1" });

  const html = page.frameLocator("iframe").locator("html");
  await expect(html).toHaveAttribute("data-dm-ios-kiosk", "true");
  expect((await hostGeometry(page)).position).toBe("fixed");

  await page.evaluate(() => {
    const url = new URL(location.href);
    url.searchParams.set("kiosk", "0");
    history.replaceState({}, "", url);
  });
  await page
    .frameLocator("iframe")
    .locator("html")
    .evaluate(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

  await expect(html).not.toHaveAttribute("data-dm-ios-kiosk", "true");
  const geometry = await hostGeometry(page);
  expect(geometry.position).not.toBe("fixed");
  expect(geometry.documentOverflow).not.toBe("hidden");
  expect(geometry.top).toBeGreaterThan(0);
});

test("a long press on the plancia hamburger toggles the kiosk both ways", async ({
  page,
}, testInfo) => {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 120_000 : 75_000);
  await bootHostedPlancia(page, { search: "?kiosk=0" });

  const html = page.frameLocator("iframe").locator("html");
  const hamburger = page.frameLocator("iframe").locator(".ha-menu-btn");
  await expect(hamburger).toBeVisible();
  await expect(html).not.toHaveAttribute("data-dm-ios-kiosk", "true");

  const longPress = async () => {
    await hamburger.dispatchEvent("mousedown");
    await page.waitForTimeout(900);
    await hamburger.dispatchEvent("mouseup");
  };

  // The gesture wins over the ?kiosk=0 still sitting on the hosting URL.
  await longPress();
  await expect(html).toHaveAttribute("data-dm-ios-kiosk", "true");
  expect((await hostGeometry(page)).position).toBe("fixed");

  await longPress();
  await expect(html).not.toHaveAttribute("data-dm-ios-kiosk", "true");
  expect((await hostGeometry(page)).position).not.toBe("fixed");
});

/* Il chiosco era nato guardando l'iPhone e chiedeva iOS per accendersi da solo.
 * Dentro l'app di Home Assistant per Android il problema e' lo stesso — nessuna
 * barra degli indirizzi dove scrivere ?kiosk=1 — ma non partiva mai, e la
 * plancia restava sotto la barra di Lovelace finche' non si scopriva il dito
 * tenuto premuto sull'hamburger. */
test("anche un telefono Android che ospita la plancia va a tutto schermo da solo", async ({
  page,
}, testInfo) => {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 120_000 : 75_000);
  await bootHostedPlancia(page, { userAgent: ANDROID_UA });

  /* A decidere e' la plancia, da dentro la sua cornice: e' li' che vanno
   * guardate le condizioni, non nella pagina che la ospita. Chiederle di fuori
   * vuol dire misurare una finestra e fidarsi per un'altra. */
  const dentro = await page
    .frameLocator("iframe")
    .locator("html")
    .evaluate(() => ({
      android: /Android/i.test(navigator.userAgent),
      apple: /iPhone|iPad|iPod/i.test(navigator.userAgent),
      dita: Number(navigator.maxTouchPoints || 0),
      tocco: "ontouchstart" in window,
      puntatoreGrosso: window.matchMedia("(pointer: coarse)").matches,
    }));

  const narrow = await page.evaluate(() => window.matchMedia("(max-width: 870px)").matches);
  const html = page.frameLocator("iframe").locator("html");
  if (!narrow) {
    // Uno schermo largo tiene la sua barra: il chiosco e' un patto da telefono.
    await expect(html).not.toHaveAttribute("data-dm-ios-kiosk", "true");
    return;
  }

  // Se il travestimento o il dito non arrivassero fin dentro, questa prova
  // direbbe il falso invece del vero: meglio che dica cosa ha visto.
  expect(dentro, "quello che vede la plancia").toMatchObject({ android: true, apple: false });
  expect(
    dentro.dita > 0 || dentro.tocco || dentro.puntatoreGrosso,
    `nella cornice il dito non si vede: ${JSON.stringify(dentro)}`,
  ).toBe(true);

  await expect(html).toHaveAttribute("data-dm-ios-kiosk", "true");
  const geometry = await hostGeometry(page);
  expect(geometry).toMatchObject({ top: 0, left: 0, position: "fixed" });
  expect(geometry.height).toBe(geometry.innerHeight);
  expect(geometry.paintedOnTop).toBe("panel");
});

test("e su Android chi lo spegne resta spento", async ({ page }, testInfo) => {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 120_000 : 75_000);
  await bootHostedPlancia(page, { search: "?kiosk=0", userAgent: ANDROID_UA });

  const html = page.frameLocator("iframe").locator("html");
  await expect(html).not.toHaveAttribute("data-dm-ios-kiosk", "true");
  expect((await hostGeometry(page)).position).not.toBe("fixed");
});

/* Il racconto di chi l'ha trovato, sulla segnalazione #177: "su app iOS,
 * quando passo dalla DashboardModern alla mia plancia vedo tutto bianco... poi
 * aggiorno e torna normale".
 *
 * Il bianco non era il tema — se lo fosse stato, ricaricare non l'avrebbe
 * rimesso a posto. Era il velo del chiosco rimasto addosso al pannello di Home
 * Assistant: fisso, a tutto schermo, chiarissimo. Home Assistant e' una pagina
 * sola e cambiando plancia non si ricarica mai, quindi il velo restava steso
 * sopra tutto finche' non si ricaricava a mano.
 *
 * Chi smonta la cornice deve farsi restituire quello che le aveva prestato. */
test("smontando la plancia il velo del chiosco se ne va con lei", async ({ page }, testInfo) => {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 120_000 : 75_000);
  await bootHostedPlancia(page, { search: "?kiosk=1" });

  const html = page.frameLocator("iframe").locator("html");
  await expect(html).toHaveAttribute("data-dm-ios-kiosk", "true");
  const conVelo = await hostGeometry(page);
  expect(conVelo.position, "il velo dev'esserci, altrimenti la prova non prova niente").toBe(
    "fixed",
  );
  expect(conVelo.paintedOnTop).toBe("panel");
  expect(conVelo.documentOverflow).toBe("hidden");

  /* Quello che fa Home Assistant quando si lascia la plancia per un'altra:
   * toglie il pannello, e chi lo ospita chiede alla cornice di rimettere a
   * posto prima di levarla. */
  expect(
    await page.evaluate(
      () =>
        typeof document.getElementById("panel").shadowRoot.querySelector("iframe").contentWindow
          .dmReleaseOwnerDocument,
    ),
    "la maniglia che tira chi smonta la plancia non c'e'",
  ).toBe("function");
  await page.evaluate(() =>
    document
      .getElementById("panel")
      .shadowRoot.querySelector("iframe")
      .contentWindow.dmReleaseOwnerDocument(),
  );

  const dopo = await hostGeometry(page);
  expect(dopo.position, "il velo e' rimasto addosso al pannello").not.toBe("fixed");
  expect(dopo.documentOverflow, "lo scorrimento e' rimasto bloccato").not.toBe("hidden");
  expect(dopo.top, "il pannello copre ancora la barra di Home Assistant").toBeGreaterThan(0);
  expect(dopo.paintedOnTop, "in cima si vede ancora la plancia, non Home Assistant").toBe(
    "ha-header",
  );
});

/* Il blocco del cassetto di Home Assistant non e' «com'era prima» (#703).
 *
 * «Aprendo la dashboard GdAHome e successivamente tornando a una qualsiasi
 * altra dashboard di Home Assistant, lo scorrimento verticale risulta
 * completamente bloccato. Aggiornando la pagina torna a funzionare.» Da
 * iPhone, cioe' col chiosco.
 *
 * Sul telefono il menu laterale di Home Assistant e' un cassetto, e mentre e'
 * aperto Home Assistant ferma la pagina scrivendo `overflow: hidden` in linea
 * su `<body>`; quando il cassetto ha finito di chiudersi lo toglie. Il
 * chiosco ferma la pagina nello stesso punto e, per rimetterla com'era,
 * si segna quello che ci ha trovato. Se si accende mentre il cassetto si sta
 * ancora chiudendo — e' quello che succede arrivando sulla plancia dal menu,
 * tanto piu' da quando la plancia torna in scena all'istante — ci trova il
 * blocco del cassetto e se lo segna come se fosse lo stato della pagina. Home
 * Assistant poi il suo lo toglie; e quando si lascia la plancia il chiosco
 * «rimette a posto» un blocco che nessuno togliera' piu'.
 *
 * Qui si rifa' quella sequenza con le stesse scritture di Home Assistant. */
test("il blocco del cassetto di Home Assistant non resta sulla pagina quando si lascia la plancia", async ({
  page,
}, testInfo) => {
  test.setTimeout(testInfo.project.name === "webkit-ipad" ? 120_000 : 75_000);
  await bootHostedPlancia(page, { search: "?kiosk=1" });
  const html = page.frameLocator("iframe").locator("html");
  await expect(html).toHaveAttribute("data-dm-ios-kiosk", "true");
  await expect
    .poll(() => page.evaluate(() => document.body.style.getPropertyValue("overflow")))
    .toBe("hidden");

  const cornice = () => document.getElementById("panel").shadowRoot.querySelector("iframe");
  /* Si lascia la plancia, si apre il cassetto e si torna: il chiosco si
   * riaccende mentre il blocco del cassetto e' ancora sulla pagina. */
  await page.evaluate(`(${cornice})().contentWindow.dmReleaseOwnerDocument()`);
  expect(await page.evaluate(() => document.body.style.getPropertyValue("overflow"))).toBe("");
  await page.evaluate(`(() => {
    document.body.style.overflow = "hidden";
    const finestra = (${cornice})().contentWindow;
    finestra.dispatchEvent(new finestra.Event("pageshow"));
  })()`);
  await expect
    .poll(() => page.evaluate(() => document.body.style.getPropertyPriority("overflow")))
    .toBe("important");
  /* Il cassetto ha finito di chiudersi: Home Assistant toglie il suo. */
  await page.evaluate(() => {
    document.body.style.overflow = "";
  });

  /* E si lascia la plancia, dalla strada precisa e da quella di riserva. */
  await page.evaluate(`(${cornice})().contentWindow.dmReleaseOwnerDocument()`);
  const dopo = await page.evaluate(() => ({
    corpo: document.body.style.getPropertyValue("overflow"),
    radice: document.documentElement.style.getPropertyValue("overflow"),
    calcolato: getComputedStyle(document.body).overflowY,
  }));
  expect(dopo.corpo, "sulla pagina e' rimasto il blocco del cassetto").toBe("");
  expect(dopo.radice).toBe("");
  expect(dopo.calcolato, "la pagina di Home Assistant non scorre piu'").not.toBe("hidden");
});

/* Chi se ne va non si riprende la pagina (#703, la causa vera).
 *
 * La prova qui sopra lascia la plancia tirando la maniglia a mano, e la
 * cornice resta dov'e'. Home Assistant invece la cornice la **toglie**: si
 * sceglie un'altra dashboard dal menu e il pannello sparisce dal documento. A
 * quel punto il browser avvisa la plancia due volte di fila — `pagehide`, poi
 * `visibilitychange` con «nascosta» — e al secondo avviso il chiosco si
 * rideciva e rimetteva sulla pagina il blocco dello scorrimento appena tolto,
 * un attimo prima di sparire. Le altre plance restavano ferme fino al
 * ricaricamento, su Android come su iPhone.
 *
 * Trovato su un Home Assistant 2026.12 vero, con la plancia nella tessera
 * «pagina web» come la monta l'add-on. Qui si toglie la cornice davvero, e
 * senza che nessuno dall'esterno rimetta a posto: la plancia deve farcela da
 * sola. */
for (const [telefono, userAgent] of [
  ["Android", ANDROID_UA],
  ["iPhone", IPHONE_UA],
]) {
  test(`tolta la cornice della plancia, la pagina di Home Assistant torna a scorrere (${telefono})`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(testInfo.project.name === "webkit-ipad" ? 120_000 : 75_000);
    test.skip(
      testInfo.project.name !== "mobile",
      "il chiosco si accende da solo su uno schermo da telefono col dito",
    );
    await bootHostedPlancia(page, { userAgent });
    const html = page.frameLocator("iframe").locator("html");
    await expect(html).toHaveAttribute("data-dm-ios-kiosk", "true");
    await expect
      .poll(() => page.evaluate(() => document.body.style.getPropertyValue("overflow")))
      .toBe("hidden");

    /* Gli avvisi che la plancia riceve mentre se ne va, nell'ordine. */
    await page.evaluate(() => {
      const finestra = document
        .getElementById("panel")
        .shadowRoot.querySelector("iframe").contentWindow;
      window.__avvisi = [];
      finestra.addEventListener("pagehide", () => window.__avvisi.push("pagehide"));
      finestra.document.addEventListener("visibilitychange", () =>
        window.__avvisi.push(`visibilitychange:${finestra.document.visibilityState}`),
      );
    });

    /* Home Assistant passa a un'altra dashboard: la cornice esce dal documento. */
    await page.evaluate(() =>
      document.getElementById("panel").shadowRoot.querySelector("iframe").remove(),
    );

    const dopo = await page.evaluate(() => ({
      avvisi: window.__avvisi,
      corpo: document.body.style.getPropertyValue("overflow"),
      radice: document.documentElement.style.getPropertyValue("overflow"),
      calcolato: getComputedStyle(document.documentElement).overflowY,
      promemoria: [document.documentElement, document.body].map((nodo) =>
        nodo.hasAttribute("data-dm-kiosk-undo"),
      ),
      velo: getComputedStyle(document.getElementById("panel")).position,
    }));
    expect(
      dopo.avvisi,
      "senza questi due avvisi la prova non rifa' quello che succede davvero",
    ).toEqual(["pagehide", "visibilitychange:hidden"]);
    expect(dopo.corpo, "sulla pagina e' rimasto il blocco dello scorrimento").toBe("");
    expect(dopo.radice, "sulla pagina e' rimasto il blocco dello scorrimento").toBe("");
    expect(dopo.calcolato, "la pagina di Home Assistant non scorre piu'").not.toBe("hidden");
    expect(dopo.promemoria, "e' rimasto un promemoria che nessuno leggera' piu'").toEqual([
      false,
      false,
    ]);
    expect(dopo.velo, "il velo e' rimasto addosso al pannello").not.toBe("fixed");
  });
}
