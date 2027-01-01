ARG BUILD_FROM
FROM ${BUILD_FROM}

# Node e basta. Il ponte non ha dipendenze npm — la presa WebSocket e' scritta
# qui dentro — quindi non c'e' nessun `npm install` da fare, e niente che possa
# cambiare sotto ai piedi fra una versione e l'altra.
# E i due programmi del JPEG (`djpeg`, `cjpeg`): rimpicciolire in casa la
# foto di una telecamera 4K per la notifica, quando Home Assistant la manda
# intera (`src/rimpicciolisci.js`). Pochi centinaia di KB, niente npm.
RUN apk add --no-cache nodejs libjpeg-turbo-utils android-tools

WORKDIR /app
COPY src/ /app/src/
COPY package.json /app/
# Il manifesto viene dentro anche lui: e' l'unico posto dove sta scritta la
# versione del ponte, e il ponte la deve sapere — per metterla in fondo a una
# segnalazione, e per capire se quella pubblicata e' piu' nuova di quella che
# sta girando. Senza questa riga `versioneDelPonte()` dentro l'add-on torna
# vuoto, e il confronto non si puo' nemmeno fare.
COPY config.yaml /app/
COPY VERSIONE /app/
COPY console/ /app/console/
# La cartina: il file che il ponte copia nella `www` di Home Assistant perche'
# la voce nella barra laterale sappia aprire la plancia.
#
# Questa riga mancava, e il difetto che ne veniva fuori e' il piu' cattivo di
# tutti: l'add-on parte, dice tutto a posto, la voce nella barra laterale c'e',
# e aprendola esce «Errore di configurazione» e niente altro — perche' il file
# che la Plancia chiede non e' mai stato scritto, e il motivo Home Assistant lo
# mostra solo dentro l'editor delle tessere. Tre giri di ipotesi, e la risposta
# stava nel registro dell'add-on: `ENOENT: copyfile '/app/carta/plancia.js'`.
COPY carta/ /app/carta/
# Il marchio: il logo e il velo d'avvio di gdahome, che si mettono alla plancia
# al momento di servirla (`src/marchio.js`).
#
# Anche questa mancava, e non lo diceva nessuno: senza quei due file il
# vestito non si mette e la plancia si vede col nome e col logo di prima. Un
# marchio che manca non solleva niente — e' scritto apposta cosi', perche' una
# plancia vestita male vale infinitamente piu' di una plancia che non si apre —
# e quindi passava intero.
COPY marchio/ /app/marchio/
# La plancia di DashboardModern, com'e': la serve il ponte al telefono, e
# in Home Assistant non serve nessuna integrazione. La porta dentro
# `strumenti/porta-la-plancia.mjs`.
COPY plancia/ /app/plancia/
# gdahome da aprire in un browser: la stessa app del telefono, costruita da
# `flutter build web` e portata dentro da `strumenti/porta-l-app.mjs`. Il ponte
# la serve sotto `/app/` da tutte e due le porte: dall'ingress, a chi e' gia'
# entrato in Home Assistant, e dalla porta dell'app (8098), cosi' un browser di
# casa non fa il giro del centralino. Da li' escono file e basta, gli stessi
# byte che il centralino pubblica a tutti: senza un segno valido sul filo non
# aprono niente (il perche' per intero sta in `costruisciLaPortaDellApp`,
# `src/server.js`).
COPY app/ /app/app/
# I pezzi di GdAHome OS da mettere sui pannelli a muro: l'APK del sistema, il
# ponte Zigbee, le animazioni d'avvio. Li costruisce la CI dal sorgente di
# GdAHome OS (`muro/LEGGIMI.md`). Senza, l'installazione si fermava su «Manca
# GdAHome OS in questo add-on».
COPY muro/ /app/muro/
# Le integrazioni di Home Assistant che GdAHome porta con se': la centrale
# d'allarme Tecnoalarm, in rete locale, «GdAHome Antifurto», le centrali
# delle altre marche, GdANav, la stessa dell'app (copiata dalla sua
# repository allo stesso commit: `strumenti/porta-l-integrazione-gdanav.mjs`),
# «GdAHome Audio», i processori audio per il mixer del pannello a muro, e
# GdAAuto, l'auto letta dall'account del costruttore (copiata dalla sua
# repository: `strumenti/porta-l-integrazione-gdaauto.mjs`).
# Non si installano da sole: le copia il ponte in `custom_components` quando
# qualcuno le chiede dal Config — «Aggiungi centrale» nella Sicurezza,
# «Aggiungi l'integrazione GdANav» e «Aggiungi l'integrazione GdAAuto» in
# Auto e viaggi, «Aggiungi il processore audio» nel mixer del pannello a muro
# (`src/centrale-tecnoalarm.js`).
COPY integrazioni/tecnoalarm/ /app/integrazioni/tecnoalarm/
COPY integrazioni/gdahome_antifurto/ /app/integrazioni/gdahome_antifurto/
COPY integrazioni/gdanav/ /app/integrazioni/gdanav/
COPY integrazioni/gdahome_audio/ /app/integrazioni/gdahome_audio/
COPY integrazioni/gdaauto/ /app/integrazioni/gdaauto/
COPY run.sh /
RUN chmod a+x /run.sh

CMD [ "/run.sh" ]
