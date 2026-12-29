import type { MetadataRoute } from 'next';

// Motoarele de căutare văd doar pagina publică de prezentare; restul aplicației e în spatele autentificării
// și primește oricum antetul „X-Robots-Tag: noindex” (next.config.ts).
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', allow: '/$', disallow: '/' }] };
}
