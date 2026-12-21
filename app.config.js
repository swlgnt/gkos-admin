// Build numbers come from CI (GitHub Actions run number) so every build installs as an update.
module.exports = ({ config }) => {
  const build = Number(process.env.BUILD_NUMBER || 0);
  return {
    ...config,
    ios: { ...config.ios, buildNumber: build ? String(build) : config.ios.buildNumber },
    android: { ...config.android, versionCode: build || config.android.versionCode },
    plugins: [...(config.plugins || []), './plugins/withReleaseSigning', './plugins/withAlternateAppIcons'],
  };
};
