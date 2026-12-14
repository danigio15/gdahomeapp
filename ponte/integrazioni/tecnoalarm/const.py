"""Le costanti dell'integrazione Tecnoalarm."""

from __future__ import annotations

DOMAIN = "tecnoalarm"
PRODUTTORE = "Tecnoalarm"

CONF_PASSPHRASE = "passphrase"
CONF_CODICE = "codice"
CONF_APP_ID = "app_id"

# Opzioni
CONF_INTERVALLO = "intervallo"
CONF_TIENI_APERTA = "tieni_aperta"
CONF_PROGRAMMI_FUORI = "programmi_fuori"
CONF_PROGRAMMI_CASA = "programmi_casa"
CONF_PROGRAMMI_NOTTE = "programmi_notte"
CONF_CODICE_RICHIESTO = "codice_richiesto"
CONF_ESCLUDI_APERTE = "escludi_aperte"

INTERVALLO_PREDEFINITO = 10
INTERVALLO_MINIMO = 5
INTERVALLO_MASSIMO = 300
# Mentre un programma sta uscendo o è in preallarme si guarda più spesso.
INTERVALLO_IN_TRANSIZIONE = 3
