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
# Quando Home Assistant chiede il codice. Prima l'opzione era un sì/no che
# valeva per inserire e disinserire insieme: `True` resta «sempre», e chi
# non l'aveva acceso (o non l'aveva mai toccata) ora il codice lo scrive
# almeno per disinserire, come sulla tastiera della centrale.
CODICE_MAI = "mai"
CODICE_DISINSERIRE = "disinserire"
CODICE_SEMPRE = "sempre"
CODICE_SCELTE = (CODICE_DISINSERIRE, CODICE_SEMPRE, CODICE_MAI)


def quando_il_codice(valore: object) -> str:
    """La scelta salvata, anche quando è il vecchio sì/no."""
    if valore is True:
        return CODICE_SEMPRE
    if valore in CODICE_SCELTE:
        return str(valore)
    return CODICE_DISINSERIRE
CONF_ESCLUDI_APERTE = "escludi_aperte"

INTERVALLO_PREDEFINITO = 10
# Sotto i 5 secondi conviene tenere aperta la connessione: collegarsi a ogni
# giro costa da solo quasi un secondo.
INTERVALLO_MINIMO = 2
INTERVALLO_MASSIMO = 300
# Mentre un programma sta uscendo o è in preallarme si guarda più spesso.
INTERVALLO_IN_TRANSIZIONE = 3
# Una lettura andata male non spegne subito tutto: la centrale risponde a un
# client alla volta e basta che l'app myTecnoalarm o la tastiera la tengano
# occupata un attimo. Si riprova dopo poco e, finché l'ultima lettura buona è
# più recente di così, le entità tengono gli ultimi stati.
ATTESA_NUOVO_TENTATIVO = 1.0
INTERVALLO_DOPO_ERRORE = 2
TOLLERANZA_ERRORI = 20
