const AUTO_PDF_MARKER_RE = /\[Tautan cetak PDF resmi disisipkan otomatis oleh Bot\]/gi;

/**
 * Returns true if the message still contains manual `[isian]` placeholders
 * after ignoring automatic bot markers such as the PDF link marker.
 */
export function hasUnfilledManualBracket(text: string): boolean {
  const cleaned = String(text || '').replace(AUTO_PDF_MARKER_RE, '');
  return /\[[^\]]+\]/.test(cleaned);
}
