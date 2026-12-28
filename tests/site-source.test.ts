import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');

test('make-site.mjs generates SideStore/LiveContainer/AltStore compliant apps.json and index.html', () => {
  const scriptSrc = fs.readFileSync(path.join(ROOT, 'scripts/make-site.mjs'), 'utf8');
  assert.ok(!scriptSrc.includes('\u2014'), 'Found forbidden em dash in scripts/make-site.mjs');

  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'gkos-site-test-'));
  try {
    execFileSync(process.execPath, ['scripts/make-site.mjs'], {
      cwd: ROOT,
      env: {
        ...process.env,
        OUT_DIR: tmpOut,
        VERSION: '1.8.2',
        BUILD: '99',
        TAG: 'v1.8.2-build99',
        REPO: 'swlgnt/gkos-admin',
        IPA_SIZE: '12345678',
        APK_SIZE: '23456789',
      },
      stdio: 'pipe',
    });

    const source = JSON.parse(fs.readFileSync(path.join(tmpOut, 'apps.json'), 'utf8'));
    assert.equal(source.identifier, 'id.gkost.admin.source');
    assert.equal(source.sourceURL, 'https://swlgnt.github.io/gkos-admin/apps.json');
    assert.ok(Array.isArray(source.apps) && source.apps.length === 1);
    assert.ok(Array.isArray(source.news));

    const app = source.apps[0];
    assert.equal(app.bundleIdentifier, 'id.gkost.admin');
    assert.equal(app.version, '1.8.2');
    assert.ok(app.downloadURL.endsWith('/GKostAdmin.ipa'));
    assert.equal(app.size, 12345678);
    assert.ok(Array.isArray(app.screenshotURLs));

    const isoNoFrac = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
    assert.match(app.versionDate, isoNoFrac);
    assert.match(app.versions[0].date, isoNoFrac);
    assert.equal(app.versions[0].buildVersion, '99');

    const html = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
    assert.ok(html.includes('sidestore://source?url='));
    assert.ok(html.includes('altstore://source?url='));
    assert.ok(html.includes('https://swlgnt.github.io/gkos-admin/apps.json'));
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});
