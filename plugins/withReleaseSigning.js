// Signs the Android release APK with the G Kost keystore when CI provides it
// (env GKOS_KEYSTORE_PATH, GKOS_KEYSTORE_PASSWORD, GKOS_KEY_ALIAS, GKOS_KEY_PASSWORD).
// Without those variables the build keeps Expo's default debug signing (local test builds only).
const { withAppBuildGradle } = require('expo/config-plugins');

const RELEASE_BLOCK = `
        release {
            if (System.getenv('GKOS_KEYSTORE_PATH')) {
                storeFile file(System.getenv('GKOS_KEYSTORE_PATH'))
                storePassword System.getenv('GKOS_KEYSTORE_PASSWORD')
                keyAlias System.getenv('GKOS_KEY_ALIAS')
                keyPassword System.getenv('GKOS_KEY_PASSWORD')
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let src = cfg.modResults.contents;
    if (src.includes('GKOS_KEYSTORE_PATH')) return cfg;

    const debugBlock = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
    if (!debugBlock.test(src)) throw new Error('withReleaseSigning: signingConfigs.debug block not found in app/build.gradle');
    src = src.replace(debugBlock, `$1${RELEASE_BLOCK}`);

    const releaseUse = /(release\s*\{[^{}]*?)signingConfig signingConfigs\.debug/;
    if (!releaseUse.test(src)) throw new Error('withReleaseSigning: release buildType signingConfig not found');
    src = src.replace(
      releaseUse,
      `$1signingConfig System.getenv('GKOS_KEYSTORE_PATH') ? signingConfigs.release : signingConfigs.debug`
    );

    cfg.modResults.contents = src;
    return cfg;
  });
};
