// Sharing lists/notes out of ORDEXA: native share sheet first (that is
// where WhatsApp, Instagram etc. appear on a phone), with WhatsApp and
// copy fallbacks for desktop browsers without the Web Share API.

export const taskLine = (t) => `${t.isDone ? '✓' : '○'} ${t.title}${t.timeLabel && t.timeLabel !== 'Anytime' ? ` (${t.timeLabel})` : ''}`;

export function listText(title, lines) {
  return [title, ...lines].join('\n');
}

export async function shareNative(title, text, toast) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return true; }
    catch (e) { if (e?.name === 'AbortError') return true; /* fall through */ }
  }
  return copyText(text, toast);
}

export function shareWhatsApp(text) {
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}

export async function copyText(text, toast) {
  try {
    await navigator.clipboard.writeText(text);
    toast?.('Copied — paste it anywhere to share.');
    return true;
  } catch {
    toast?.('Could not copy. Select the text and copy it manually.');
    return false;
  }
}
