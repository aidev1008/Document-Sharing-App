// Backend response messages are prefixed with status glyphs (✅, ❌, 🔐, 🔒,
// 🔓, 📁, 📤, 📥, ⚠️, ⏰, 🚀). Toast/alert components already render their own
// status icon, so the emoji is redundant — and on systems whose UI font lacks
// emoji glyphs it falls back to "?" or "□", which looks broken.
//
// This helper strips any leading non-ASCII characters (followed by optional
// whitespace) before display. ASCII U+0020..U+007E is preserved, so everyday
// punctuation, digits, and Latin letters pass through untouched.
export const cleanMessage = (msg) => {
  if (msg == null) return '';
  return String(msg).replace(/^[^ -~]+\s*/u, '').trim();
};

export default cleanMessage;
