/* Le famiglie delle integrazioni: cosa si collega a una casa, per mestiere.
 *
 * «Nella parte iniziale del config metterei una nuova sezione chiamata
 * integrazioni. Dove lì mettere l'auto, che in realtà ha anche le moto,
 * centrali antifurti, e poi struttura anche le integrazioni per inverter,
 * elettrodomestici, per tutto. Così, se riusciamo a strutturare tutto, mano
 * mano ci staccheremo completamente da Home Assistant.»
 *
 * Chi collega qualcosa pensa «l'inverter», non «solaredge». Qui c'è la tabella
 * che porta dall'uno all'altro: ogni famiglia, e i domini che ne fanno parte.
 * È solo un ordine: quello che in questa casa si può davvero aggiungere lo
 * dice Home Assistant (`integration/descriptions`), e un dominio scritto qui
 * che lui non conosce non si vede. Un dominio che qui non c'è finisce in
 * «altro» — o in «servizi» se Home Assistant lo dichiara un servizio — e resta
 * raggiungibile dalla ricerca.
 *
 * `NOSTRE` sono le integrazioni scritte da GdAHome, quelle che viaggiano
 * nell'add-on. Il giorno che una famiglia ha la nostra, qui si aggiunge una
 * riga e la pagina non cambia: la nostra va davanti, e quella di Home
 * Assistant resta per le marche che non sappiamo ancora parlare. Il disegno
 * intero sta in `docs/AUTONOMIA.md`.
 *
 * È puro: nessuna casa, nessuna rete.
 */

const elenco = (testo) => Object.freeze(testo.trim().split(/\s+/));

/** Le famiglie, nell'ordine in cui la pagina le mostra. */
export const FAMIGLIE = Object.freeze(
  Object.entries({
    auto: `ituran starline teslemetry tessie`,
    antifurto: `
      abode ajax alarmdecoder alarmo bosch_alarm comelit concord232 elkm1 elmax envisalink
      hikvision_axpro ialarm ialarm_xr inim konnected lupusec ness_alarm paradox_alarm
      progettihwsw prosegur risco satel_integra sia simplisafe spc totalconnect verisure
      visonic yale_smart_alarm`,
    energia: `
      alphaess anker_solix apsystems apsystems_ecu_reader aurora_abb_powerone autarco
      deye_sunsynk ecoflow_cloud enphase_envoy foxess fronius goalzero goodwe growatt_server
      hoymiles huawei_solar imeon_inverter kostal_plenticore marstek myenergi opendtu
      powerwall pvoutput rct_power rehlko saj_h2_modbus senec sigen sma solaredge
      solaredge_modbus_multi solarman solarlog solax solax_modbus solis sonnenbatterie sunweg
      sungrow victron victron_ble victron_gx_modbus_tcp victron_mqtt victron_remote_monitoring
      zendure_ha zeversolar`,
    ricarica: `
      blue_current chargepoint easee evcc_intg go_echarger_api2 goecharger juicepassproxy keba
      lektrico nrgkick octopus_energy ocpp ohme openevse orbis_viaris peblar smappee technove
      tesla_wall_connector v2c wallbox zaptec`,
    contatori: `
      discovergy dsmr dsmr_reader duke_energy edl21 efergy egauge emoncms emonitor energyid
      flo flume homewizard huisbaasje iometer iotawatt iskra landisgyr_heat_meter opower
      p1_monitor powerfox pure_energie rainforest_eagle rainforest_raven route_b_smart_meter
      rympro sense smart_meter_texas streamlabswater suez_water tibber watergate watts
      watttime youless justnimbus droplet`,
    elettrodomestici: `
      anova candy cookidoo electrolux_status fjaraskupan haier_hon home_connect
      home_connect_alt homeconnect_ws hon kulersky lamarzocco laundrify lg_thinq microbees
      miele smartthings smartthinq_sensors tami4 togrill meater whirlpool`,
    clima: `
      actron_air adax advantage_air airobot airpatrol airtouch4 airtouch5 airzone
      airzone_cloud aosmith aprilaire atag baf bsblan bryant_evolution ccm15 climatix compit
      coolmaster daikin daikin_onecta devolo_home_control ecobee ecoforest econet electrasmart
      eq3btsmart escea flexit_bacnet fujitsu_fglair geniushub gree hisense_aehw4a1 hive
      honeywell huum incomfort intellifire izone lyric melcloud melcloudhome midea_ac_lan mill
      moehlenhoff_alpha2 myuplink nest netatmo nexia nibe_heatpump nobo_hub nuheat
      opentherm_gw osoenergy palazzetti panasonic_cc prana radiotherm renson sensibo senz
      smarty stiebel_eltron tado thermopro tolo toon touchline_sl vallox venstar vicare
      waterfurnace weheat wolflink saunum`,
    acqua: `
      aquacell aseko_pool_live balboa drop_connect eheimdigital fluidra_pool flipr
      gardena_bluetooth hydrawise iaqualink letpot ondilo_ico omnilogic opensprinkler pooldose
      poolsense rachio rainbird rainmachine screenlogic smarttub vegehub yardian fyta`,
    luci: `
      aqara blebox bond bosch_shc broadlink bthome cync deako deconz duotecno dynalite elgato
      enocean energenie_power_sockets evil_genius_labs fibaro flux_led freedompro
      govee_light_local hlk_sw16 homee homematicip_cloud homeworks hue hue_ble inels insteon
      iotty isy994 kasa kmtronic knx lcn led_ble lifx litejet livisi lutron lutron_caseta
      lunatone matter modern_forms mysensors mystrom nanoleaf niko_home_control plugwise pglab
      qbus refoss rfxtrx shelly sunricher_dali switcher_kis switchbee switchbot
      switchbot_cloud tapo tapo_control tasmota tellduslive tplink tradfri tuya tuya_local
      localtuya twinkly upb velbus vera vesync wemo wilight wiz wled xiaomi_aqara xiaomi_ble
      xiaomi_miio yeelight zimi yolink zerproc zwave_js zwave_me zha mqtt esphome
      homekit_controller overkiz`,
    tapparelle: `
      acmeda brunt hunterdouglas_powerview motion_blinds motionblinds_ble slide_local soma
      somfy_mylink velux wmspro`,
    porte: `
      aladdin_connect august dormakaba_dkey ekeybionyx gogogate2 igloohome loqed nice_go nuki
      opengarage schlage tailwind tedee yale yalexs_ble ismartgate gentex_homelink fluss`,
    telecamere: `
      agent_dvr android_ip_webcam arlo aarlo axis blink canary doorbird eufy_security ezviz
      foscam frigate generic hikvision hikvision_next imou_life mjpeg motioneye onvif reolink
      ring skybell unifiprotect vivotek webrtc go2rtc dahua`,
    robot: `
      dreame_vacuum ecovacs eufy_robovac husqvarna_automower husqvarna_automower_ble
      landroid_cloud mammotion navimow neato roborock romy roomba sharkiq worx_landroid
      gardena_smart_system`,
    media: `
      alexa_devices alexa_media androidtv androidtv_remote anthemav apple_tv arcam_fmj
      bang_olufsen bluesound braviatv cambridge_audio cast control4 denonavr devialet directv
      dlna_dmr dunehd enigma2 forked_daapd frontier_silicon fully_kiosk google_home harmony
      heos jellyfin jvc_projector kaleidescape kef kodi lg_netcast lg_soundbar linkplay madvr
      media_extractor monoprice mpd music_assistant nad onkyo openhome panasonic_viera
      philips_js playstation_network plex ps4 roku roon russound_rio samsungtv samsungtv_smart
      sky_remote slimproto snapcast songpal sonos soundtouch squeezebox steamist vizio
      vlc_telnet volumio webostv ws66i xbox yamaha_musiccast spotify hdfury
      nintendo_parental_controls`,
    rete: `
      airos asuswrt adguard apcupsd cpuspeed devolo_home_network fing freebox fritz fritzbox
      fritzbox_callmonitor glances huawei_lte ipp keenetic_ndms2 libre_hardware_monitor
      mikrotik netgear netgear_lte nextdns nmap_tracker nut obihai pi_hole portainer proxmoxve
      qnap qnap_qsw ruckus_unleashed sfr_box starlink synology_dsm syncthru system_bridge
      systemmonitor tplink_omada unifi vodafone_station brother vilfo bluetooth rpi_power
      prusalink octoprint bambu_lab dremel_3d_printer epson`,
    aria: `
      airgradient airq airthings airthings_ble airvisual_pro ambient_station aranet arve awair
      ecowitt epion eufylife_ble inkbird luftdaten meteobridge nam qingping ruuvi_gateway
      ruuvitag_ble sensorpush sensorpush_cloud sensirion_ble thermobeacon uhoo weatherflow
      weatherflow_cloud sanix govee_ble lacrosse_view blitzortung`,
    animali: `fressnapf_tracker litterrobot petkit surepetcare tractive`,
    persone: `
      geofency gpslogger icloud life360 mobile_app owntracks tile traccar traccar_server
      withings fitbit garmin_connect dexcom oralb ibeacon ios locative sleepiq
      google_travel_time here_travel_time waze_travel_time`,
  }).map(([chiave, domini]) => Object.freeze({ chiave, domini: elenco(domini) })),
);

/** Le due famiglie di chi non sta in nessuna delle altre. */
export const SERVIZI = "servizi";
export const ALTRO = "altro";

/** L'ordine intero, con le due in fondo. */
export const ORDINE = Object.freeze([...FAMIGLIE.map((f) => f.chiave), ALTRO, SERVIZI]);

/* Un dominio scritto in due famiglie resta alla prima. */
const DOVE = new Map();
for (const famiglia of FAMIGLIE)
  for (const dominio of famiglia.domini) if (!DOVE.has(dominio)) DOVE.set(dominio, famiglia.chiave);

/** Le integrazioni scritte da GdAHome: la chiave è il nome delle loro porte
 * (`ponte/<chiave>/*`), `famiglia` dove stanno. */
export const NOSTRE = Object.freeze([
  Object.freeze({ chiave: "gdaauto", dominio: "gdaauto", famiglia: "auto" }),
  Object.freeze({ chiave: "gdanav", dominio: "gdanav", famiglia: "auto" }),
  Object.freeze({ chiave: "tecnoalarm", dominio: "tecnoalarm", famiglia: "antifurto" }),
  Object.freeze({ chiave: "antifurto", dominio: "gdahome_antifurto", famiglia: "antifurto" }),
  Object.freeze({ chiave: "audio", dominio: "gdahome_audio", famiglia: "media" }),
]);
for (const una of NOSTRE) DOVE.set(una.dominio, una.famiglia);

const DOMINI_NOSTRI = new Set(NOSTRE.map((una) => una.dominio));

/** Se un dominio è di un'integrazione scritta da noi. */
export const eNostra = (dominio) => DOMINI_NOSTRI.has(dominio);

/**
 * La famiglia di un dominio. `tipo` è quello che dichiara Home Assistant.
 *
 * Le marche dei veicoli non si riscrivono qui: le sa già la nostra
 * integrazione delle auto (`marcheAuto`, i nomi interni delle sue marche), e
 * un dominio che si chiama come una di loro — da solo o con una coda,
 * `marca_connect` — è un veicolo.
 */
export function famigliaDelDominio(dominio, tipo = "", marcheAuto = []) {
  const scritta = DOVE.get(dominio);
  if (scritta) return scritta;
  if (tipo === "service") return SERVIZI;
  if (marcheAuto.some((m) => dominio === m || dominio.startsWith(`${m}_`))) return "auto";
  return ALTRO;
}

/* Cloud o rete di casa, da come Home Assistant la classifica. */
function viaDi(classe) {
  if (/^cloud/.test(classe)) return "internet";
  if (/^local/.test(classe)) return "casa";
  return "";
}

/**
 * Le integrazioni che Home Assistant sa aggiungere, in fila.
 *
 * La sua tabella non è piatta: le marche grandi tengono le loro dentro un
 * gruppo (`philips` → `hue`, `bosch` → `home_connect`), e certe marche sono
 * solo un nome che rimanda a un'altra (`supported_by`: «Siemens» è Home
 * Connect). Guardando solo il primo piano mancavano tutte.
 *
 * Ogni voce: `{ dominio, nome, tipo, via, personalizzata, marca?, alias? }`.
 * Gli alias hanno il `dominio` di quella che li serve.
 */
export function tutteLeIntegrazioni(descrizioni) {
  const fuori = [];
  const viste = new Set();
  const nomi = new Map();
  const daRisolvere = [];
  const passa = (gruppo, personalizzata, marca = "") => {
    for (const [dominio, cosa] of Object.entries(gruppo || {})) {
      if (!/^[a-z0-9_]{1,64}$/.test(dominio) || !cosa || typeof cosa !== "object") continue;
      const nome = String(cosa.name || "").trim() || dominio;
      if (cosa.integrations) passa(cosa.integrations, personalizzata, nome);
      if (cosa.supported_by) {
        daRisolvere.push({ alias: dominio, nome, dominio: cosa.supported_by });
        continue;
      }
      if (cosa.config_flow !== true || viste.has(dominio)) continue;
      viste.add(dominio);
      nomi.set(dominio, nome);
      fuori.push({
        dominio,
        nome,
        tipo: String(cosa.integration_type || "hub"),
        via: viaDi(String(cosa.iot_class || "")),
        personalizzata,
        ...(marca && marca.toLowerCase() !== nome.toLowerCase() ? { marca } : {}),
      });
    }
  };
  passa(descrizioni?.custom?.integration, true);
  passa(descrizioni?.core?.integration, false);
  for (const una of daRisolvere) {
    const vera = fuori.find((i) => i.dominio === una.dominio && !i.alias);
    if (!vera) continue;
    fuori.push({ ...vera, nome: una.nome, alias: una.alias, con: nomi.get(una.dominio) });
  }
  return fuori;
}
