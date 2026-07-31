import { useEffect } from 'react';
import { Platform } from 'react-native';

const SITE_URL = 'https://fitro.in';

/**
 * Sets document title, meta description, and canonical URL on web.
 * No-op on native.
 */
export function SeoHead({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path?: string;
}) {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (typeof document === 'undefined') return;

    document.title = title;

    const ensureMeta = (name: string, attr: 'name' | 'property' = 'name') => {
      let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, name);
        document.head.appendChild(el);
      }
      return el;
    };
    ensureMeta('description').setAttribute('content', description);
    ensureMeta('og:title', 'property').setAttribute('content', title);
    ensureMeta('og:description', 'property').setAttribute('content', description);
    ensureMeta('og:type', 'property').setAttribute('content', 'website');
    ensureMeta('twitter:card').setAttribute('content', 'summary_large_image');
    ensureMeta('twitter:title').setAttribute('content', title);
    ensureMeta('twitter:description').setAttribute('content', description);

    if (path) {
      let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', `${SITE_URL}${path}`);
      ensureMeta('og:url', 'property').setAttribute('content', `${SITE_URL}${path}`);
    }
  }, [title, description, path]);

  return null;
}
