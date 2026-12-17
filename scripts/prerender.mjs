import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const outputRoot = path.join(projectRoot, 'dist');
function replaceMeta(html, expression, replacement) {
  if (!expression.test(html)) {
    throw new Error(`Could not find expected metadata pattern: ${expression}`);
  }
  return html.replace(expression, replacement);
}

const template = await readFile(path.join(outputRoot, 'index.html'), 'utf8');
const server = await createServer({
  root: projectRoot,
  configFile: path.join(projectRoot, 'vite.config.ts'),
  server: { middlewareMode: true },
  appType: 'custom',
});

try {
  const [{ default: App }, { useAppStore, viewFromPath }, { publicRoutes }] = await Promise.all([
    server.ssrLoadModule('/src/App.tsx'),
    server.ssrLoadModule('/src/lib/store.ts'),
    server.ssrLoadModule('/src/lib/publicRoutes.ts'),
  ]);

  const titles = new Set();
  for (const route of publicRoutes) {
    const titleLength = route.title.length;
    if (titleLength < 30 || titleLength > 60) {
      throw new Error(`SEO title for ${route.path} is ${titleLength} characters; expected 30–60.`);
    }
    if (titles.has(route.title)) {
      throw new Error(`Duplicate SEO title for ${route.path}: ${route.title}`);
    }
    titles.add(route.title);
    useAppStore.setState({
      view: viewFromPath(route.path),
      user: null,
      isAdmin: false,
      mobileNavOpen: false,
    });

    const markup = renderToString(React.createElement(App, { initialPath: route.path }));
    const canonical = `https://planetlion.com${route.path === '/' ? '/' : route.path}`;
    let html = template.replace('<div id="root"></div>', `<div id="root">${markup}</div>`);
    html = replaceMeta(html, /<title>[^<]*<\/title>/, `<title>${route.title}</title>`);
    html = replaceMeta(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${route.description}" />`);
    html = replaceMeta(html, /<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${canonical}" />`);
    html = replaceMeta(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${route.title}" />`);
    html = replaceMeta(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${route.description}" />`);
    html = replaceMeta(html, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${canonical}" />`);
    html = replaceMeta(html, /<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${route.title}" />`);
    html = replaceMeta(html, /<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${route.description}" />`);
    const pageStructuredData = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: route.title,
      headline: route.title,
      description: route.description,
      url: canonical,
      mainEntityOfPage: canonical,
    };
    const structuredDataScript = `<script type="application/ld+json">${JSON.stringify(pageStructuredData).replace(/</g, '\\u003c')}</script>`;
    html = html.replace('</head>', `${structuredDataScript}</head>`);

    const outputPath = path.join(outputRoot, route.output);
    await mkdir(path.dirname(outputPath), { recursive: true });
    await writeFile(outputPath, html);
  }

  const urls = publicRoutes.map((route) => {
    const loc = `https://planetlion.com${route.path}`;
    return `  <url>\n    <loc>${loc}</loc>${route.lastmod ? `\n    <lastmod>${route.lastmod}</lastmod>` : ''}\n  </url>`;
  });
  await writeFile(path.join(outputRoot, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
} finally {
  await server.close();
}
