// Adds alternate iOS appiconsets (Xcode 16+ Asset Catalog) and Android activity-aliases
// so G Kost Admin can switch home-screen icons dynamically at runtime.
const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withXcodeProject,
} = require('expo/config-plugins');

const ALTERNATE_ICON_IDS = [
  'royal_home',
  'obsidian_home',
  'minimal_light',
  'emerald_monogram',
  'ocean_monogram',
  'berry_monogram',
  'sunrise_key',
  'violet_key',
  'gold_shield',
];

function writeIosAlternateIcons(config) {
  return withDangerousMod(config, [
    'ios',
    (cfg) => {
      const projectRoot = cfg.modRequest.projectRoot;
      const projectName = cfg.modRequest.projectName;
      const srcDir = path.join(projectRoot, 'assets', 'app-icons');
      const xcassetsDir = path.join(cfg.modRequest.platformProjectRoot, projectName, 'Images.xcassets');

      for (const id of ALTERNATE_ICON_IDS) {
        const srcPng = path.join(srcDir, `${id}.png`);
        if (!fs.existsSync(srcPng)) {
          throw new Error(`withAlternateAppIcons: missing iOS icon asset ${srcPng}`);
        }
        const iconSetDir = path.join(xcassetsDir, `${id}.appiconset`);
        fs.mkdirSync(iconSetDir, { recursive: true });
        fs.copyFileSync(srcPng, path.join(iconSetDir, 'icon.png'));
        const contents = {
          images: [
            {
              filename: 'icon.png',
              idiom: 'universal',
              platform: 'ios',
              size: '1024x1024',
            },
          ],
          info: {
            author: 'xcode',
            version: 1,
          },
        };
        fs.writeFileSync(path.join(iconSetDir, 'Contents.json'), JSON.stringify(contents, null, 2));
      }
      return cfg;
    },
  ]);
}

function configureIosBuildSettings(config) {
  return withXcodeProject(config, (cfg) => {
    const project = cfg.modResults;
    const altNamesValue = `"${ALTERNATE_ICON_IDS.join(' ')}"`;
    const configs = project.pbxXCBuildConfigurationSection();
    for (const key of Object.keys(configs)) {
      const entry = configs[key];
      if (!entry || typeof entry !== 'object' || !entry.buildSettings) continue;
      if (entry.buildSettings.ASSETCATALOG_COMPILER_APPICON_NAME) {
        entry.buildSettings.ASSETCATALOG_COMPILER_INCLUDE_ALL_APPICON_ASSETS = 'YES';
        entry.buildSettings.ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES = altNamesValue;
      }
    }
    return cfg;
  });
}

function writeAndroidAlternateIcons(config) {
  return withDangerousMod(config, [
    'android',
    (cfg) => {
      const projectRoot = cfg.modRequest.projectRoot;
      const srcDir = path.join(projectRoot, 'assets', 'app-icons');
      const mipmapDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'mipmap-xxxhdpi'
      );
      fs.mkdirSync(mipmapDir, { recursive: true });

      for (const id of ALTERNATE_ICON_IDS) {
        const srcPng = path.join(srcDir, `${id}.png`);
        if (!fs.existsSync(srcPng)) {
          throw new Error(`withAlternateAppIcons: missing Android icon asset ${srcPng}`);
        }
        fs.copyFileSync(srcPng, path.join(mipmapDir, `ic_launcher_${id}.png`));
      }
      return cfg;
    },
  ]);
}

function makeLauncherIntentFilter() {
  return {
    action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
    category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
  };
}

function isMainLauncherFilter(filter) {
  const actions = (filter.action || []).map((a) => a.$?.['android:name']);
  const categories = (filter.category || []).map((c) => c.$?.['android:name']);
  return (
    actions.includes('android.intent.action.MAIN') &&
    categories.includes('android.intent.category.LAUNCHER')
  );
}

function configureAndroidManifestAliases(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    const app = manifest.application && manifest.application[0];
    if (!app || !Array.isArray(app.activity)) return cfg;

    const mainActivity = app.activity.find((a) => a.$?.['android:name'] === '.MainActivity');
    if (!mainActivity) return cfg;

    mainActivity.$['android:exported'] = 'true';
    if (Array.isArray(mainActivity['intent-filter'])) {
      mainActivity['intent-filter'] = mainActivity['intent-filter'].filter((f) => !isMainLauncherFilter(f));
    }

    const managedNames = new Set([
      '.MainActivityDefault',
      ...ALTERNATE_ICON_IDS.map((id) => `.MainActivity_${id}`),
    ]);
    const existingAliases = Array.isArray(app['activity-alias'])
      ? app['activity-alias'].filter((a) => !managedNames.has(a.$?.['android:name']))
      : [];

    const appLabel = mainActivity.$['android:label'] || '@string/app_name';

    const defaultAlias = {
      $: {
        'android:name': '.MainActivityDefault',
        'android:enabled': 'true',
        'android:exported': 'true',
        'android:icon': '@mipmap/ic_launcher',
        'android:roundIcon': '@mipmap/ic_launcher_round',
        'android:label': appLabel,
        'android:targetActivity': '.MainActivity',
      },
      'intent-filter': [makeLauncherIntentFilter()],
    };

    const alternateAliases = ALTERNATE_ICON_IDS.map((id) => ({
      $: {
        'android:name': `.MainActivity_${id}`,
        'android:enabled': 'false',
        'android:exported': 'true',
        'android:icon': `@mipmap/ic_launcher_${id}`,
        'android:roundIcon': `@mipmap/ic_launcher_${id}`,
        'android:label': appLabel,
        'android:targetActivity': '.MainActivity',
      },
      'intent-filter': [makeLauncherIntentFilter()],
    }));

    app['activity-alias'] = [...existingAliases, defaultAlias, ...alternateAliases];
    return cfg;
  });
}

function withAlternateAppIcons(config) {
  config = writeIosAlternateIcons(config);
  config = configureIosBuildSettings(config);
  config = writeAndroidAlternateIcons(config);
  config = configureAndroidManifestAliases(config);
  return config;
}

withAlternateAppIcons.ALTERNATE_ICON_IDS = ALTERNATE_ICON_IDS;
module.exports = withAlternateAppIcons;
