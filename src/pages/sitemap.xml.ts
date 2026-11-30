import type { APIRoute } from 'astro';
import { getAllProducts, slugify } from '../lib/db';

const SITE_URL = 'https://paremtoners.co.ke';

const staticPages = [
  '/',
  '/shop/',
  '/about/',
  '/contact/',
  '/delivery/',
  '/faq/',
  '/inquiry/',
  '/privacy/',
  '/terms/',
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = async () => {
  try {
    const products = await getAllProducts();

    const urls = new Set<string>(staticPages);

    for (const product of products) {
      if (product.slug) {
        urls.add(`/products/${encodeURIComponent(product.slug)}/`);
      }

      if (product.brand) {
        const brandSlug = slugify(product.brand);
        if (brandSlug) urls.add(`/brands/${brandSlug}/`);
      }

      if (product.category) {
        const categorySlug = slugify(product.category);
        if (categorySlug) urls.add(`/categories/${categorySlug}/`);
      }
    }

    const xmlUrls = [...urls]
      .map((path) => {
        const loc = escapeXml(new URL(path, SITE_URL).toString());
        return `  <url>\n    <loc>${loc}</loc>\n  </url>`;
      })
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${xmlUrls}
</urlset>`;

    return new Response(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300, s-maxage=300',
      },
    });
  } catch (error) {
    console.error('Sitemap generation failed:', error);

    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }
};
