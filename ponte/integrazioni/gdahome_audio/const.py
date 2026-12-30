"""Le costanti dell'integrazione dei processori audio di GdAHome."""

from __future__ import annotations

DOMAIN = "gdahome_audio"

# La voce di configurazione
CONF_MODELLO = "modello"
CONF_NOME = "nome"

# Opzioni
CONF_INTERVALLO = "intervallo"
CONF_STRUMENTI = "strumenti"
CONF_MODULI = "moduli"
CONF_INGRESSI = "ingressi"
CONF_SELETTORI = "selettori"
CONF_GRUPPI = "gruppi"
CONF_SCENE = "scene"
CONF_CANALI = "canali"

# Ogni quanti secondi si rilegge tutto.
INTERVALLO = 10
INTERVALLO_MINIMO = 2
INTERVALLO_MASSIMO = 300
# Quando il processore avvisa da solo di quello che cambia, basta molto meno spesso.
INTERVALLO_SE_AVVISA = 60

# Ogni quanti secondi si leggono gli strumenti (il segnale): 0 li spegne.
STRUMENTI = 1.0
STRUMENTI_MINIMO = 0.2
STRUMENTI_MASSIMO = 10.0

# Dopo una caduta si riprova: prima presto, poi con calma.
RIPROVE = (2, 5, 10, 30)

SERVIZIO_MANDA = "manda"
