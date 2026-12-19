import React from 'react';
import Templates from './templates';

/** Alias route kept for backwards compatibility; renders the unified Pesan & Pengumuman WA screen. */
export default function Announce() {
  return <Templates defaultTarget="tenant" />;
}
