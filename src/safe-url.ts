/**
 * URL checks for links and images whose address may come from data (a league or team file, a
 * replay, a team's logo field), so a value cannot run script or load an unexpected kind of URL.
 */

/** A URL's scheme, read the way a browser does: ignoring spaces and control characters. */
function schemeOf(url: string): string | null {
  // eslint-disable-next-line no-control-regex
  const cleaned = url.replace(/[\u0000-\u0020\u007f]/g, '');
  const match = /^([a-z][a-z0-9+.-]*):/i.exec(cleaned);
  return match ? match[1].toLowerCase() : null;
}

/**
 * The link target if it is safe to follow: a relative URL, or an `http:` or `https:` one. Other
 * schemes (`javascript:`, `data:`, `vbscript:` and so on) give null, so the caller renders no link.
 */
export function safeHref(href: string | null | undefined): string | null {
  if (href == null) return null;
  const trimmed = href.trim();
  if (trimmed === '') return null;
  const scheme = schemeOf(trimmed);
  return scheme === null || scheme === 'http' || scheme === 'https' ? trimmed : null;
}

/**
 * The image address if it is one to load: a relative URL, an `http:` or `https:` one, or an
 * inline `data:image/` one. Anything else gives an empty string, so the image shows nothing.
 */
export function safeImageUrl(url: string | null | undefined): string {
  if (url == null) return '';
  const trimmed = url.trim();
  if (trimmed === '') return '';
  const scheme = schemeOf(trimmed);
  if (scheme === null || scheme === 'http' || scheme === 'https') return trimmed;
  // eslint-disable-next-line no-control-regex
  const cleaned = trimmed.replace(/[\u0000-\u0020\u007f]/g, '').toLowerCase();
  return scheme === 'data' && cleaned.startsWith('data:image/') ? trimmed : '';
}
