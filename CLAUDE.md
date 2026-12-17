# G Kost Admin (aplikasi Android & iOS)

Aplikasi khusus admin Griya Kost Putri. Expo SDK 58 + Expo Router + TypeScript. Satu kode untuk Android dan iOS.
Baca juga `AGENTS.md` (aturan umum Expo: cek API di node_modules / docs versi 58, jangan edit `android/` `ios/`).

## Arsitektur
- Backend sama dengan web: `https://griyakos.vercel.app/api/rpc` (Vercel, repo `swlgnt/gkos` branch `nextjs`) yang meneruskan ke Apps Script `Code.gs` + Google Sheets. URL Apps Script tidak pernah ada di aplikasi.
- Header `X-GKos-Client: admin-app` membuat `verifyCode` mengembalikan token di body (bukan cookie).
- Login: OTP sekali, lalu `registerAdminDevice` memberi **token perangkat** `dev_...` (90 hari bergeser, sheet `Perangkat Admin`, bisa dicabut dari web). Token di SecureStore (`src/lib/secure.ts`), dibuka dengan biometrik/PIN (`src/components/auth.tsx`).
- Notifikasi: bukan push. `adminPulse` dicek tiap 60 dtk saat aplikasi terbuka + background task (`src/lib/notify.ts`, logika murni di `src/lib/pulseDiff.ts`). AltStore (Apple ID gratis) tidak bisa push.
- `src/shared/` = salinan dari web `src/lib/`. Jangan diedit di sini; `npm run sync-shared`.

## Struktur
- `src/app/` layar (Expo Router). `(tabs)/` = Hari ini, Pesanan, Kamar, Lainnya.
- `src/lib/` api, store (state + auto-lock 5 mnt), derive (ringkasan/tagihan), notify, secure.
- `src/components/ui.tsx` komponen dasar + warna. `auth.tsx` login/PIN/kunci.
- `plugins/withReleaseSigning.js` tanda tangan APK dari env CI. `app.config.js` build number dari CI.
- `scripts/make-site.mjs` membuat `apps.json` AltStore + `index.html` untuk GitHub Pages.

## Perintah
- `npx tsc --noEmit` dan `npm test` sebelum commit.
- Push ke `main` = build APK + IPA, GitHub Release, dan update halaman https://swlgnt.github.io/gkos-admin/ (workflow `.github/workflows/build.yml`). Secret Android: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
- Aksi RPC baru: tambahkan di `Code.gs` (MAP) dan di web `src/lib/types.ts` + `route.ts` (`AUTH_TOKEN_FIRST_ACTIONS`), lalu sync-shared.

## Aturan
- Teks UI bahasa Indonesia. Tanpa em-dash (tes web menolaknya).
- Aksi yang mengubah data: konfirmasi dulu bila tidak bisa dibatalkan (konfirmasi bayar, batalkan pesanan, kosongkan kamar, hapus).
