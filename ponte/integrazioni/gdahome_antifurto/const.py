"""Le costanti dell'integrazione delle centrali d'allarme di GdAHome."""

from __future__ import annotations

DOMAIN = "gdahome_antifurto"

# La voce di configurazione
CONF_MARCA = "marca"
CONF_CODICE = "codice"
CONF_SSL = "ssl"
CONF_CERTIFICATO = "certificato"

# Opzioni
CONF_INTERVALLO = "intervallo"
CONF_CODICE_RICHIESTO = "codice_richiesto"

INTERVALLO_MINIMO = 5
INTERVALLO_MASSIMO = 300
# Mentre un'area sta uscendo o è in preallarme si guarda più spesso.
INTERVALLO_IN_TRANSIZIONE = 3

MODI = ("fuori", "casa", "notte")
