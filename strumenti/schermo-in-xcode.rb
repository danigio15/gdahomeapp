#!/usr/bin/env ruby
# Aggiunge il widget della casa al progetto Xcode dell'iPhone.
#
#   ruby strumenti/schermo-in-xcode.rb
#
# Il target si chiama «LaCasaSulloSchermo», i sorgenti stanno in
# `app/ios/LaCasaSulloSchermo`, e l'estensione viaggia dentro l'app per
# iPhone (Runner.app/PlugIns). Dentro c'e' il widget della casa per la
# schermata Home e il viaggio sulla schermata bloccata (Live Activity).
#
# All'app si aggiungono due cose: `Condiviso.swift` (quello che app e widget
# si dicono, e i tasti, che iOS fa girare nell'app) e
# `NellApp/IlPonteDelloSchermo.swift` (chi scrive la fotografia per il
# widget e chi preme), che l'app accende per nome: senza questo script l'app
# compila lo stesso, senza widget.
#
# Si fa con uno script, come l'orologio e le notifiche. Ci vuole la gemma
# `xcodeproj`, che sui Mac di GitHub c'e' gia'. Si puo' lanciare due volte:
# la seconda non fa niente.
require 'xcodeproj'

QUI = File.expand_path('../app/ios', __dir__)
NOME = 'LaCasaSulloSchermo'
TELEFONO = 'com.gdahome.gdahome'
ESTENSIONE = "#{TELEFONO}.#{NOME}"
# I tasti interattivi del widget ci sono da iOS 17: sotto, il widget non c'e'
# e l'app resta quella di sempre.
MINIMO = '17.0'

progetto = Xcodeproj::Project.open(File.join(QUI, 'Runner.xcodeproj'))
runner = progetto.targets.find { |t| t.name == 'Runner' } or abort 'Runner non c\'e\''

if progetto.targets.any? { |t| t.name == NOME }
  puts "#{NOME} c'e' gia'."
  exit 0
end

estensione = progetto.new_target(:app_extension, NOME, :ios, MINIMO, nil, :swift)
# Come per le notifiche: la gemma ci mette Foundation col percorso dell'SDK
# di questa macchina, e Swift la collega gia' da solo.
estensione.frameworks_build_phase.files.to_a.each do |f|
  ref = f.file_ref
  f.remove_from_project
  ref&.remove_from_project
end

gruppo = progetto.main_group.new_group(NOME, NOME)
impostazioni = gruppo.new_reference("#{NOME}.xcconfig")
gruppo.new_reference('Info.plist')
condiviso = nil
Dir.glob(File.join(QUI, NOME, '*.swift')).sort.each do |file|
  ref = gruppo.new_reference(File.basename(file))
  estensione.source_build_phase.add_file_reference(ref)
  condiviso = ref if File.basename(file) == 'Condiviso.swift'
end
abort 'Condiviso.swift non c\'e\'' unless condiviso

# Nell'app: quello che si dicono, e il ponte.
runner.source_build_phase.add_file_reference(condiviso)
nell_app = gruppo.new_group('NellApp', 'NellApp')
Dir.glob(File.join(QUI, NOME, 'NellApp', '*.swift')).sort.each do |file|
  runner.source_build_phase.add_file_reference(nell_app.new_reference(File.basename(file)))
end

estensione.build_configurations.each do |c|
  c.base_configuration_reference = impostazioni
  s = c.build_settings
  s['PRODUCT_NAME'] = '$(TARGET_NAME)'
  s['PRODUCT_BUNDLE_IDENTIFIER'] = ESTENSIONE
  s['INFOPLIST_FILE'] = "#{NOME}/Info.plist"
  s['GENERATE_INFOPLIST_FILE'] = 'NO'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = MINIMO
  s['TARGETED_DEVICE_FAMILY'] = '1,2'
  s['SWIFT_VERSION'] = '5.0'
  s['SKIP_INSTALL'] = 'YES'
  s['CODE_SIGN_STYLE'] = 'Automatic'
  s['APPLICATION_EXTENSION_API_ONLY'] = 'YES'
  s['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']
  # La versione la prende da LaCasaSulloSchermo.xcconfig.
  s.delete('MARKETING_VERSION')
  s.delete('CURRENT_PROJECT_VERSION')
end

# Dentro l'app per iPhone, in `PlugIns/`, prima di «Thin Binary» di Flutter
# (come le notifiche: dopo, le due fasi si aspettano a vicenda). Se le
# notifiche hanno gia' la loro fase, si usa quella.
runner.add_dependency(estensione)
dentro = runner.copy_files_build_phases.find { |f| f.dst_subfolder_spec == '13' }
unless dentro
  dentro = runner.new_copy_files_build_phase('Embed App Extensions')
  dentro.dst_subfolder_spec = '13'
  sottile = runner.build_phases.find { |f| f.respond_to?(:name) && f.name == 'Thin Binary' }
  if sottile
    runner.build_phases.delete(dentro)
    runner.build_phases.insert(runner.build_phases.index(sottile), dentro)
  end
end
file = dentro.add_file_reference(estensione.product_reference)
file.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }

progetto.save
puts "Aggiunto #{NOME} (#{ESTENSIONE}), dentro Runner.app/PlugIns."
