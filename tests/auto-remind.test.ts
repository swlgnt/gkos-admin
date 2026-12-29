import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (file: string) => fs.readFileSync(path.resolve(import.meta.dirname, '..', file), 'utf8');

test('Payment reminder settings expose all channels, stages and confirmed manual actions', () => {
  const screen = read('src/app/auto-remind.tsx');
  for (const stage of ['-7', '-3', '-1', '0', '3', '7']) assert.ok(screen.includes(`'${stage}'`));
  for (const action of ['saveSettings', 'toggleAutoBillingReminder', 'previewAutoBillingReminders', 'runAutoBillingRemindersNow']) {
    assert.ok(screen.includes(`'${action}'`));
  }
  assert.equal(screen.match(/<SwitchRow /g)?.length, 3);
  assert.match(screen, /Alert\.alert[\s\S]*onPress:.*run\(true\)/);
  assert.match(screen, /autoRemindHour \?\? 9/);
  assert.ok(screen.includes('dirty'));
});

test('Reminder route is reachable from settings and more, and release metadata matches', () => {
  assert.ok(read('src/app/_layout.tsx').includes('name="auto-remind"'));
  for (const file of ['src/app/(tabs)/more.tsx', 'src/app/settings.tsx']) assert.ok(read(file).includes("router.push('/auto-remind')"));
  const { expo } = JSON.parse(read('app.json'));
  assert.ok(expo.ios.infoPlist.LSApplicationQueriesSchemes.includes('sidestore'));
  assert.equal(expo.version, JSON.parse(read('release-notes.json')).version);
  assert.ok(expo.version.localeCompare('1.8.3', 'en', { numeric: true }) >= 0);
  for (const file of ['src/app/auto-remind.tsx', 'src/app/settings.tsx', 'src/app/_layout.tsx', 'src/app/(tabs)/more.tsx', 'app.json', 'release-notes.json']) {
    assert.ok(!read(file).includes('\u2014'), file);
  }
});
