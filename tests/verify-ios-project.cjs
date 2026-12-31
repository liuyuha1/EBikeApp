// Run after Expo prebuild. Inspect the target graph, not just matching comments.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const plist = require('@expo/plist').default;
const project = require('xcode').project('ios/EBikeApp.xcodeproj/project.pbxproj').parseSync();
const read = file => fs.readFileSync(file, 'utf8');
const unquote = value => String(value).replaceAll('"', '');
const name = 'EBikeLiveActivityExtension';
const objects = project.hash.project.objects;
const main = project.getFirstTarget().firstTarget;
const matches = project.getFirstProject().firstProject.targets
  .filter(({ value }) => unquote(objects.PBXNativeTarget[value].name) === name);
assert.equal(matches.length, 1);
const id = matches[0].value;
const widget = objects.PBXNativeTarget[id];
assert.equal(unquote(widget.productType), 'com.apple.product-type.app-extension');
assert.equal(unquote(objects.PBXFileReference[widget.productReference].path), name + '.appex');
assert.equal(main.dependencies.filter(d => objects.PBXTargetDependency[d.value].target === id).length, 1);

function phase(target, type, label) {
  const phases = target.buildPhases.filter(p => p.comment === label);
  assert.equal(phases.length, 1, label);
  return objects[type][phases[0].value];
}

const embed = phase(main, 'PBXCopyFilesBuildPhase', 'Embed App Extensions');
assert.equal(Number(embed.dstSubfolderSpec), 13);
assert.equal(unquote(embed.dstPath), '');
const products = embed.files.map(f => objects.PBXBuildFile[f.value]).filter(p => p.fileRef === widget.productReference);
assert.equal(products.length, 1);
assert.deepEqual(products[0].settings.ATTRIBUTES, ['RemoveHeadersOnCopy']);

function files(type, label) {
  return phase(widget, type, label).files.map(({ value }) => {
    const ref = objects.PBXFileReference[objects.PBXBuildFile[value].fileRef];
    assert.notEqual(ref.explicitFileType, 'undefined');
    return unquote(ref.path);
  }).sort();
}
const sources = files('PBXSourcesBuildPhase', 'Sources');
assert.deepEqual(sources, ['EBikeLiveActivityWidget.swift', 'EBikeRideAttributes.swift']);
for (const file of [...sources, 'Info.plist']) {
  assert.equal(read('ios/' + name + '/' + file), read('targets/live-activity/' + file));
}
assert.deepEqual(files('PBXFrameworksBuildPhase', 'Frameworks'),
  ['ActivityKit', 'SwiftUI', 'WidgetKit'].map(f => 'System/Library/Frameworks/' + f + '.framework'));
const settings = objects.XCConfigurationList[widget.buildConfigurationList].buildConfigurations;
assert.equal(settings.length, 2);
for (const { value } of settings) {
  const options = objects.XCBuildConfiguration[value].buildSettings;
  assert.equal(unquote(options.PRODUCT_BUNDLE_IDENTIFIER), 'com.ebikev34.app.liveactivity');
  assert.equal(unquote(options.INFOPLIST_FILE), name + '/Info.plist');
  assert.equal(unquote(options.IPHONEOS_DEPLOYMENT_TARGET), '16.4');
  assert.equal(unquote(options.SWIFT_VERSION), '5.9');
  assert.equal(unquote(options.TARGETED_DEVICE_FAMILY), '1,2');
  assert.equal(options.APPLICATION_EXTENSION_API_ONLY, 'YES');
  assert.equal(options.GENERATE_INFOPLIST_FILE, 'NO');
  assert.equal(options.CODE_SIGN_STYLE, 'Automatic');
  assert.equal(options.CODE_SIGN_ENTITLEMENTS, undefined);
}
const extension = plist.parse(read('ios/' + name + '/Info.plist'));
assert.equal(extension.NSExtension.NSExtensionPointIdentifier, 'com.apple.widgetkit-extension');
const info = plist.parse(read('ios/EBikeApp/Info.plist'));
assert.equal(info.NSSupportsLiveActivities, true);
assert.equal(info.NSSupportsLiveActivitiesFrequentUpdates, true);
assert.ok(info.UIBackgroundModes.includes('location'));
assert.match(info.NSLocationWhenInUseUsageDescription, /真实骑行路线/);
assert.match(info.NSLocationAlwaysAndWhenInUseUsageDescription, /锁屏/);
const entitlements = plist.parse(read('ios/EBikeApp/EBikeApp.entitlements'));
assert.equal(entitlements['com.apple.security.application-groups'], undefined);
assert.equal(entitlements['aps-environment'], undefined);

const original = project.writeSync();
const app = require('../app.json').expo;
const config = require('../plugins/withLiveActivity')({ ...app });
config.mods.ios.xcodeproj({ ...config, modResults: project, modRequest: {} }).then(() => {
  assert.equal(project.writeSync(), original, 'Repeated plugin runs must not change the target graph');
  console.log('Verified iOS app, extension, dependency, embedding, plists, entitlements and plugin idempotency.');
});
