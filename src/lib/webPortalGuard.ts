export type WebPortalNavDecision = 'allow' | 'external' | 'block';

export interface WebPortalNavRequest {
  url?: string;
  isTopFrame?: boolean;
  navigationType?: string;
}

function isAllowedEmbeddedHost(urlObj: URL): boolean {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname.toLowerCase();

  if (
    host === 'cloudflare.com' ||
    host.endsWith('.cloudflare.com') ||
    host === 'cloudflareinsights.com' ||
    host.endsWith('.cloudflareinsights.com')
  ) {
    return true;
  }
  if (host === 'maps.googleapis.com') return true;
  if ((host === 'www.google.com' || host === 'google.com' || host === 'maps.google.com') && path.includes('/maps/embed')) {
    return true;
  }
  if (host === 'maps.google.com' && urlObj.searchParams.get('output') === 'embed') {
    return true;
  }
  if ((host === 'www.google.com' || host === 'google.com') && path.startsWith('/maps') && urlObj.searchParams.get('output') === 'embed') {
    return true;
  }
  return false;
}

/**
 * Decides whether a WebView navigation should stay inside the portal, open an external app,
 * or be silently blocked (preventing embedded iframes like Google Maps from opening Maps).
 */
export function decideWebPortalNavigation(req: WebPortalNavRequest, allowedHost: string): WebPortalNavDecision {
  const rawUrl = String(req.url || '').trim();
  if (!rawUrl) return 'allow';

  // Never hijack subframe/iframe loads (Google Maps embed, Turnstile, etc.)
  if (req.isTopFrame === false) return 'allow';

  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return 'allow';
  }

  const proto = u.protocol.toLowerCase();
  if (proto === 'about:' || proto === 'blob:' || proto === 'data:' || proto === 'javascript:') {
    return 'allow';
  }

  if (proto === 'http:' || proto === 'https:') {
    if (u.host.toLowerCase() === String(allowedHost || '').toLowerCase()) return 'allow';
    if (isAllowedEmbeddedHost(u)) return 'allow';

    // On iOS WKWebView, automatic redirects or background navigations report navigationType !== 'click'.
    // Block them instead of kicking the user out to Maps/Safari unexpectedly.
    if (req.navigationType && req.navigationType !== 'click') {
      return 'block';
    }
    return 'external';
  }

  // Non-http schemes (tel:, mailto:, whatsapp:, geo:, maps:) open external apps only on real clicks or explicit requests.
  if (req.navigationType && req.navigationType !== 'click') {
    return 'block';
  }
  return 'external';
}
