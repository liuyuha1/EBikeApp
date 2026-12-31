require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name = 'EBikeLiveActivity'
  s.version = package['version']
  s.summary = 'Local ActivityKit bridge for EBikeApp rides'
  s.license = 'MIT'
  s.author = 'EBikeApp'
  s.homepage = 'https://developer.apple.com/documentation/activitykit'
  s.source = { :path => '.' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'ActivityKit'
  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
