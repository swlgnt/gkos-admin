export type LoginStatusReason = 'inactive' | 'not_registered' | 'not_admin';

export function loginRejectionNotice(reason?: LoginStatusReason | string): { title: string; body: string } {
  if (reason === 'not_admin') {
    return {
      title: 'Bukan akun Admin',
      body: 'Email atau nomor WhatsApp ini terdaftar sebagai penghuni, bukan admin G Kost. Aplikasi ini khusus untuk pengelola (peran Admin).',
    };
  }
  if (reason === 'inactive') {
    return {
      title: 'Akun Admin nonaktif',
      body: 'Akun ini sedang nonaktif. Minta admin utama mengaktifkannya lagi di panel web (Pengguna).',
    };
  }
  return {
    title: 'Bukan admin terdaftar',
    body: 'Email atau nomor WhatsApp ini tidak terdaftar sebagai admin G Kost. Periksa penulisannya, atau minta admin utama menambahkannya di panel web (Pengguna, peran Admin).',
  };
}
