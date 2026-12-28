// Builds the GitHub Pages site: AltStore source (apps.json) + download page (index.html).
// Run by CI after the IPA/APK are attached to a GitHub Release.
// Env: VERSION, BUILD, TAG, REPO (owner/name), IPA_SIZE, APK_SIZE, IOS_META (path to JSON {privacy, entitlements, minOSVersion})
import fs from 'node:fs';
import path from 'node:path';

const env = (k, d = '') => process.env[k] || d;
const VERSION = env('VERSION', '1.0.0');
const BUILD = env('BUILD', '1');
const TAG = env('TAG');
const REPO = env('REPO', 'swlgnt/gkos-admin');
const [OWNER, NAME] = REPO.split('/');
const PAGES = `https://${OWNER}.github.io/${NAME}`;
const DL = `https://github.com/${REPO}/releases/download/${TAG}`;
const IPA_URL = `${DL}/GKostAdmin.ipa`;
const APK_URL = `${DL}/GKostAdmin.apk`;
const IPA_SIZE = Number(env('IPA_SIZE', '0'));
const APK_SIZE = Number(env('APK_SIZE', '0'));
const NOW = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const meta = fs.existsSync(env('IOS_META')) ? JSON.parse(fs.readFileSync(env('IOS_META'), 'utf8')) : {};
const esc = (s) =>
  String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

let notesJson = {};
try {
  if (fs.existsSync('release-notes.json')) {
    notesJson = JSON.parse(fs.readFileSync('release-notes.json', 'utf8')) || {};
  }
} catch {
  notesJson = {};
}
const notesHeadline = typeof notesJson.headline === 'string' ? notesJson.headline.trim() : '';
const notesItems = Array.isArray(notesJson.items)
  ? notesJson.items.map((x) => String(x || '').trim()).filter(Boolean)
  : [];
const releaseNotesText =
  notesHeadline || notesItems.length
    ? [notesHeadline, ...notesItems.map((item) => `• ${item}`)].filter(Boolean).join('\n')
    : `Pembaruan versi ${VERSION} (build ${BUILD}).`;

const out = env('OUT_DIR', 'site');
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync('assets/icon.png', path.join(out, 'icon.png'));
// AltStore caches an icon by its URL forever, so each build gets its own file name.
const ICON_FILE = `icon-${BUILD}.png`;
fs.copyFileSync('assets/icon.png', path.join(out, ICON_FILE));

const DESC =
  'Aplikasi khusus admin Griya Kost Putri (G Kost): verifikasi pesanan dan bukti transfer, kelola 16 kamar, ' +
  'kirim tagihan WA, catat keuangan, laporan perbaikan, kalender hunian, dan pengumuman grup. ' +
  'Login OTP sekali per HP, lalu dibuka dengan Face ID atau PIN.';

const source = {
  name: 'G Kost Admin',
  identifier: 'id.gkost.admin.source',
  sourceURL: `${PAGES}/apps.json`,
  subtitle: 'Aplikasi admin Griya Kost Putri',
  description: 'Sumber AltStore/SideStore/LiveContainer pribadi untuk aplikasi admin G Kost. Hanya bisa dipakai akun admin terdaftar.',
  iconURL: `${PAGES}/${ICON_FILE}`,
  website: PAGES,
  tintColor: '#0D4A38',
  featuredApps: ['id.gkost.admin'],
  apps: [
    {
      name: 'G Kost Admin',
      bundleIdentifier: 'id.gkost.admin',
      developerName: 'Griya Kost Putri',
      subtitle: 'Kelola kos dari HP',
      localizedDescription: DESC,
      iconURL: `${PAGES}/${ICON_FILE}`,
      tintColor: '#0D4A38',
      category: 'utilities',
      beta: false,
      version: VERSION,
      versionDate: NOW,
      versionDescription: releaseNotesText,
      downloadURL: IPA_URL,
      size: IPA_SIZE,
      screenshotURLs: [],
      versions: [
        {
          version: VERSION,
          buildVersion: String(BUILD),
          date: NOW,
          localizedDescription: releaseNotesText,
          downloadURL: IPA_URL,
          size: IPA_SIZE,
          minOSVersion: meta.minOSVersion || '15.1',
        },
      ],
      appPermissions: {
        entitlements: Array.isArray(meta.entitlements) ? meta.entitlements : [],
        privacy: meta.privacy && typeof meta.privacy === 'object' ? meta.privacy : {},
      },
    },
  ],
  news: [],
};
fs.writeFileSync(path.join(out, 'apps.json'), JSON.stringify(source, null, 2));

// Read by the app to offer updates (src/lib/update.ts).
fs.writeFileSync(
  path.join(out, 'version.json'),
  JSON.stringify(
    {
      version: VERSION,
      build: Number(BUILD),
      date: NOW,
      headline: notesHeadline,
      items: notesItems,
      notes: releaseNotesText,
      apkUrl: APK_URL,
      ipaUrl: IPA_URL,
      altstoreSourceUrl: `${PAGES}/apps.json`,
      pageUrl: `${PAGES}/`,
    },
    null,
    2
  )
);

const mb = (n) => (n ? `${(n / 1048576).toFixed(1)} MB` : '');
const date = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
const altUrl = `altstore://source?url=${encodeURIComponent(`${PAGES}/apps.json`)}`;
const sideUrl = `sidestore://source?url=${encodeURIComponent(`${PAGES}/apps.json`)}`;

const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>G Kost Admin · Unduh aplikasi</title>
<link rel="icon" href="${ICON_FILE}">
<style>
  :root{--g:#0D4A38;--bg:#F4F1EA;--ink:#16231E;--mut:#5B6B63;--line:#DCE2DC;--gold:#D6B25E}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  main{max-width:640px;margin:0 auto;padding:28px 18px 48px}
  header{display:flex;gap:14px;align-items:center;margin-bottom:22px}
  header img{width:64px;height:64px;border-radius:16px}
  h1{font-size:24px;margin:0}
  .sub{color:var(--mut);margin:2px 0 0;font-size:14px}
  .card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px;margin:14px 0}
  h2{font-size:18px;margin:0 0 6px}
  .btn{display:block;text-align:center;text-decoration:none;font-weight:700;border-radius:12px;padding:14px 16px;margin:10px 0}
  .pri{background:var(--g);color:#fff}
  .sec{background:#fff;color:var(--ink);border:1px solid var(--line)}
  ol{padding-left:20px;margin:8px 0}
  li{margin:4px 0}
  small,.mut{color:var(--mut);font-size:13px}
  code{background:#EEF2EE;border-radius:6px;padding:1px 6px;font-size:13px;word-break:break-all}
  .tag{display:inline-block;background:#DCEBE4;color:var(--g);border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700}
</style>
</head>
<body>
<main>
  <header>
    <img src="${ICON_FILE}" alt="">
    <div>
      <h1>G Kost Admin</h1>
      <p class="sub">Aplikasi khusus admin Griya Kost Putri · versi ${VERSION} (build ${BUILD}) · ${date}</p>
    </div>
  </header>

  <div class="card">
    <span class="tag">Pembaruan</span>
    <h2>Yang baru di versi ${esc(VERSION)}</h2>
    ${notesHeadline ? `<p style="margin:6px 0 8px;font-weight:700">${esc(notesHeadline)}</p>` : ''}
    ${notesItems.length ? `<ul style="padding-left:20px;margin:6px 0">${notesItems.map((it) => `<li>${esc(it)}</li>`).join('')}</ul>` : `<p class="mut">Pembaruan stabilitas dan keamanan versi ${esc(VERSION)} (build ${esc(BUILD)}).</p>`}
  </div>

  <div class="card">
    <span class="tag">iPhone · SideStore / LiveContainer / AltStore</span>
    <h2>Pasang di iPhone</h2>
    <a class="btn pri" href="${sideUrl}">Tambah sumber ke SideStore</a>
    <a class="btn sec" href="${altUrl}">Tambah sumber ke AltStore</a>
    <ol>
      <li>Pastikan SideStore, LiveContainer, atau AltStore sudah terpasang di iPhone.</li>
      <li>Ketuk tombol di atas, lalu pilih <b>Add Source</b>.</li>
      <li>Untuk LiveContainer / SideStore manual, tambahkan URL lengkap berikut (wajib berakhiran <code>/apps.json</code>, bukan halaman HTML).</li>
      <li>Atau unduh file <b>GKostAdmin.ipa</b> langsung di bawah, lalu impor lewat tab <b>Apps -&gt; tombol +</b> di LiveContainer.</li>
    </ol>
    <small>Alamat sumber manual: <code>${PAGES}/apps.json</code></small>
    <a class="btn sec" href="${IPA_URL}">Unduh file IPA langsung ${mb(IPA_SIZE) ? `(${mb(IPA_SIZE)})` : ''}</a>
  </div>

  <div class="card">
    <span class="tag">Android</span>
    <h2>Pasang di Android</h2>
    <a class="btn pri" href="${APK_URL}">Unduh APK ${mb(APK_SIZE) ? `(${mb(APK_SIZE)})` : ''}</a>
    <ol>
      <li>Buka tautan ini di HP Android, unduh <b>GKostAdmin.apk</b>.</li>
      <li>Buka file yang terunduh. Bila diminta, izinkan <b>Pasang aplikasi tidak dikenal</b> untuk browser/File Manager.</li>
      <li>Untuk pembaruan, unduh APK terbaru dari halaman ini dan pasang di atas versi lama (data login tetap).</li>
    </ol>
  </div>

  <div class="card">
    <h2>Setelah terpasang</h2>
    <ol>
      <li>Masuk dengan email atau nomor WhatsApp admin, lalu masukkan kode OTP.</li>
      <li>Buat PIN 6 digit. Selanjutnya aplikasi dibuka dengan Face ID, sidik jari, atau PIN.</li>
      <li>Izinkan notifikasi agar pesanan baru dan bukti transfer muncul di HP.</li>
    </ol>
    <p class="mut">Hanya akun admin G Kost yang bisa masuk. HP yang hilang bisa dicabut dari panel admin web: Pengaturan → Umum &amp; Email → Perangkat terdaftar.</p>
  </div>

  <p class="mut">Kode sumber: <a href="https://github.com/${REPO}">github.com/${REPO}</a> · Semua rilis: <a href="https://github.com/${REPO}/releases">Releases</a></p>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`site built for ${TAG}: ${PAGES}`);
