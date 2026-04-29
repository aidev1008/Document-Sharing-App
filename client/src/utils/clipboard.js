// Copy `text` to the clipboard. Returns a Promise<boolean> — true on success.
//
// Why this exists:
//   navigator.clipboard.writeText() is the modern API but only works in a
//   secure context (https:// or localhost). On a plain-http production
//   origin (e.g. http://<ec2-ip>/), `navigator.clipboard` is undefined and
//   calling `.writeText` throws synchronously. We fall back to the legacy
//   document.execCommand('copy') flow on a hidden textarea, which works
//   over plain HTTP in every still-supported browser.
//
// The real long-term fix is to serve the site over HTTPS; this helper is
// a portable safety net.
export async function copyToClipboard(text) {
  if (typeof text !== 'string') return false;

  // Modern path — only available in secure contexts
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to legacy path
    }
  }

  // Legacy fallback for non-secure contexts
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    // Keep it off-screen but still selectable
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    ta.style.pointerEvents = 'none';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
