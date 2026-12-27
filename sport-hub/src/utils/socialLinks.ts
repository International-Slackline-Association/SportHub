import { networkFor } from 'react-social-icons';
import { normalizeUrl } from '@utils/urls';

function networkOverrideForUrl(url: URL): string | undefined {
  const host = url.hostname.replace(/^www\./, '');

  if (
    host === 'fb.me'
    || host.endsWith('.fb.me')
    || host === 'facebook.com'
    || host.endsWith('.facebook.com')
    || host === 'l.facebook.com'
  ) {
    return 'facebook';
  }

  if (host === 'maps.app.goo.gl' || host.endsWith('.maps.app.goo.gl')) {
    return 'google';
  }

  if (host === 'maps.google.com' || host.endsWith('.maps.google.com')) {
    return 'google';
  }

  if ((host === 'google.com' || host.endsWith('.google.com')) && url.pathname.startsWith('/maps')) {
    return 'google';
  }

  if (host === 'goo.gl' && url.pathname.includes('/maps')) {
    return 'google';
  }

  return undefined;
}

export function socialNetworkFromUrl(link: string): string {
  const normalized = normalizeUrl(link);
  try {
    const override = networkOverrideForUrl(new URL(normalized));
    if (override) return override;
  } catch {
    // fall through to library default
  }
  return networkFor(normalized);
}