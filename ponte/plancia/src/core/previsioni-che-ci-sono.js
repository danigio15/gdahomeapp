/* Quali previsioni da' un meteo, prima di chiederle.
 *
 * Dalla verifica con Home Assistant 2026.12: un meteo che da' solo i giorni
 * (la demo «South», e diversi servizi veri) a `weather.get_forecasts` con
 * `type: hourly` risponde con un errore, e Home Assistant lo scrive nel suo
 * registro — ogni mezz'ora, per sempre. La plancia non si rompe, ma il
 * registro si sporca. Cosa da' un meteo lo dice lui, in `supported_features`:
 * 1 i giorni, 2 le ore, 4 mattina e sera (`WeatherEntityFeature`).
 *
 * Chi non lo dice — un Home Assistant di prima del 2024, uno stato non ancora
 * arrivato — si chiede come sempre: il dubbio non toglie le previsioni.
 */

const BIT = { daily: 1, hourly: 2, twice_daily: 4 };

/**
 * Se il meteo `stato` da' le previsioni di quel `tipo` ("daily", "hourly",
 * "twice_daily"). Nel dubbio si.
 */
export function ilMeteoLeDa(stato, tipo) {
  const bit = BIT[tipo];
  if (!bit) return true;
  const grezzo = stato?.attributes?.supported_features;
  if (grezzo == null || grezzo === "") return true;
  const funzioni = Number(grezzo);
  if (!Number.isInteger(funzioni) || funzioni < 0) return true;
  return (funzioni & bit) !== 0;
}
