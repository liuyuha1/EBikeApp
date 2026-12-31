const fs = require('node:fs/promises');
const path = require('node:path');
const { withDangerousMod, withInfoPlist, withXcodeProject } = require('@expo/config-plugins');

const targetName = 'EBikeLiveActivityExtension';
const embedName = 'Embed App Extensions';
const sources = ['EBikeRideAttributes.swift', 'EBikeLiveActivityWidget.swift'];

function installTarget(project, config) {
  const objects = project.hash.project.objects;
  if (Object.values(objects.PBXNativeTarget).some(t => t.name?.replaceAll('"', '') === targetName)) return;

  const main = project.getFirstTarget().firstTarget;
  // node-xcode's addTarget creates a product, copy phase and dependency. Its
  // dependency helper silently skips projects without these two sections.
  objects.PBXTargetDependency ??= {};
  objects.PBXContainerItemProxy ??= {};
  const bundleId = config.ios.bundleIdentifier + '.liveactivity';
  const { uuid, pbxNativeTarget: target } = project.addTarget(targetName, 'app_extension', targetName, bundleId);
  const list = objects.XCConfigurationList[target.buildConfigurationList];
  for (const { value } of list.buildConfigurations) {
    Object.assign(objects.XCBuildConfiguration[value].buildSettings, {
      IPHONEOS_DEPLOYMENT_TARGET: '16.4',
      SWIFT_VERSION: '5.9',
      TARGETED_DEVICE_FAMILY: '"1,2"',
      INFOPLIST_FILE: '"' + targetName + '/Info.plist"',
      GENERATE_INFOPLIST_FILE: 'NO',
      SKIP_INSTALL: 'YES',
      APPLICATION_EXTENSION_API_ONLY: 'YES',
      MARKETING_VERSION: config.version ?? '1.0.0',
      CURRENT_PROJECT_VERSION: config.ios.buildNumber ?? '1',
      LD_RUNPATH_SEARCH_PATHS: '"$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"',
      CODE_SIGN_STYLE: 'Automatic',
    });
  }

  const group = project.addPbxGroup([], targetName, targetName);
  project.addToPbxGroup(group.uuid, project.getFirstProject().firstProject.mainGroup);
  project.addBuildPhase([], 'PBXSourcesBuildPhase', 'Sources', uuid);
  for (const source of sources) project.addSourceFile(source, { target: uuid }, group.uuid);
  project.addFile('Info.plist', group.uuid);
  project.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', uuid);
  for (const name of ['ActivityKit', 'WidgetKit', 'SwiftUI']) {
    project.addFramework(name + '.framework', { target: uuid });
  }
  // The OpenStep writer otherwise serializes missing types as the literal
  // "undefined", which can override Swift source type detection in Xcode.
  for (const ref of Object.values(objects.PBXFileReference)) {
    if (typeof ref === 'object') {
      for (const key of Object.keys(ref)) if (ref[key] === undefined) delete ref[key];
    }
  }

  const copy = main.buildPhases.find(({ value }) =>
    objects.PBXCopyFilesBuildPhase[value]?.files.some(file =>
      objects.PBXBuildFile[file.value].fileRef === target.productReference));
  const phase = objects.PBXCopyFilesBuildPhase[copy.value];
  copy.comment = objects.PBXCopyFilesBuildPhase[copy.value + '_comment'] = embedName;
  Object.assign(phase, { name: '"' + embedName + '"', dstPath: '""', dstSubfolderSpec: 13 });
  const product = phase.files.find(file => objects.PBXBuildFile[file.value].fileRef === target.productReference);
  objects.PBXBuildFile[product.value].settings = { ATTRIBUTES: ['RemoveHeadersOnCopy'] };
  product.comment = objects.PBXBuildFile[product.value + '_comment'] = targetName + '.appex in ' + embedName;
  // Embed before the RN bundle and CocoaPods scripts that read the app bundle.
  const resources = main.buildPhases.findIndex(p => objects.PBXResourcesBuildPhase[p.value]);
  if (resources >= 0) {
    main.buildPhases.splice(main.buildPhases.indexOf(copy), 1);
    main.buildPhases.splice(resources + 1, 0, copy);
  }
}

module.exports = function withLiveActivity(config) {
  config = withInfoPlist(config, mod => {
    mod.modResults.NSSupportsLiveActivities = true;
    mod.modResults.NSSupportsLiveActivitiesFrequentUpdates = true;
    return mod;
  });
  config = withDangerousMod(config, ['ios', async mod => {
    const { projectRoot, platformProjectRoot } = mod.modRequest;
    const from = path.join(projectRoot, 'targets', 'live-activity');
    const to = path.join(platformProjectRoot, targetName);
    await fs.mkdir(to, { recursive: true });
    await Promise.all([...sources, 'Info.plist'].map(file => fs.copyFile(path.join(from, file), path.join(to, file))));
    return mod;
  }]);
  return withXcodeProject(config, mod => {
    installTarget(mod.modResults, mod);
    return mod;
  });
};
