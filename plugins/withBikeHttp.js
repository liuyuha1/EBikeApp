const { withAndroidManifest } = require('expo/config-plugins');

// Controllers and user-configured bridge endpoints support HTTP and ws://.
module.exports = config => withAndroidManifest(config, config => {
  config.modResults.manifest.application[0].$['android:usesCleartextTraffic'] = 'true';
  return config;
});
