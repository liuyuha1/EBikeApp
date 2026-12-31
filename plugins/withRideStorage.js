const { withGradleProperties } = require('@expo/config-plugins');

// Allow space for 50 local rides with 1,800 rich track points each.
module.exports = config => withGradleProperties(config, mod => {
  const key = 'AsyncStorage_db_size_in_MB';
  if (!mod.modResults.some(item => item.key === key)) {
    mod.modResults.push({ type: 'property', key, value: '32' });
  }
  return mod;
});
