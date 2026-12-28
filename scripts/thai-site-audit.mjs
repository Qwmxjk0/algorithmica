import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? '.hugo-tmp/all-pages-repaired-audit');
const reportPath = path.resolve(process.argv[3] ?? '.audit-tmp/static-audit.json');
const basePathArgument = process.argv.slice(4).find(argument => argument.startsWith('--base-path='));
const basePath = `/${(basePathArgument?.split('=')[1] ?? '').replace(/^\/+|\/+$/g, '')}${basePathArgument ? '/' : ''}`;
const localUrlHosts = new Set(['qwmxjk0.github.io']);
const languagePrefixes = new Set(['en', 'ru', 'th']);
const imageExtension = /\.(?:png|jpe?g|gif|svg|webp|avif)(?:$|[?#])/i;
const assetExtension = /\.(?:png|jpe?g|gif|svg|webp|avif|css|js|ico|woff2?|ttf|pdf|zip)(?:$|[?#])/i;
const decode = value => {
  try { return decodeURIComponent(value); } catch { return value; }
};
const decodeEntities = value => value.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");
const stripBasePath = (value, page) => {
  if (!value.startsWith('/')) return value;
  if (basePath !== '/' && value.startsWith(basePath)) return value.slice(basePath.length - 1);
  const match = value.match(/^\/(img|icons|scripts|fonts|highlight-js|reveal-js|reveal-hugo|style\.|syntax|favicon|searchindex|sitemap)(?:\/|$)/);
  if (!match) return value;
  const languagePrefix = multilingual ? `${page.split('/')[0]}/` : '';
  return languagePrefix + value.slice(1);
};
const walk = directory => fs.readdirSync(directory).flatMap(name => {
  const file = path.join(directory, name);
  return fs.statSync(file).isDirectory() ? walk(file) : [file];
});
const htmlFiles = walk(root).filter(file => file.endsWith('.html'));
const multilingual = htmlFiles.length > 0 && htmlFiles.every(file => {
  const relativePath = path.relative(root, file).split(path.sep).join('/');
  return languagePrefixes.has(relativePath.split('/')[0]);
});
const exists = file => fs.existsSync(file);
const caseSensitiveExists = (rootDirectory, relativePath) => {
  let current = rootDirectory;
  const parts = relativePath.split('/').filter(Boolean);
  for (const part of parts) {
    if (!fs.existsSync(current)) return false;
    if (!fs.readdirSync(current).includes(part)) return false;
    current = path.join(current, part);
  }
  return fs.statSync(current).isFile();
};
const errors = { image_errors: [], link_errors: [], asset_errors: [], anchor_errors: [] };
const htmlCache = new Map();
const anchorCache = new Map();
const anchorsFor = file => {
  if (!anchorCache.has(file)) {
    const html = htmlCache.get(file) ?? fs.readFileSync(file, 'utf8');
    const ids = new Set();
    for (const match of html.matchAll(/\bid=(?:["']([^"']*)["']|([^\s>]+))/gi)) ids.add(decodeEntities(match[1] ?? match[2]));
    anchorCache.set(file, ids);
  }
  return anchorCache.get(file);
};
const counts = { local_links: 0, local_assets: 0, runtime_assets: 0 };
const runtimeAssets = [];

function resolveLocal(page, raw) {
  const value = decodeEntities(raw.trim());
  if (!value || /^(?:https?:|data:|#|mailto:|javascript:|tel:)/i.test(value) && !/^https?:\/\/qwmxjk0\.github\.io/i.test(value)) return null;
  let pathname;
  if (/^https?:\/\//i.test(value)) {
    const url = new URL(value);
    if (!localUrlHosts.has(url.hostname)) return null;
    pathname = url.pathname;
  } else if (value.startsWith('//')) {
    return null;
  } else {
    pathname = value.split('#')[0].split('?')[0];
  }
  pathname = decode(pathname);
  if (!pathname) return null;
  if (pathname.startsWith('/algorithmica/')) pathname = pathname.slice('/algorithmica'.length);
  else if (pathname.startsWith('/')) {
    // Hugo emits root-relative URLs for static assets even when the site is
    // served below /algorithmica/ or under a multilingual language prefix.
    pathname = stripBasePath(pathname, page).replace(/^\/+/, '');
    if (multilingual) {
      const language = page.split('/')[0];
      if (languagePrefixes.has(language) && !pathname.startsWith(`${language}/`)) pathname = `${language}/${pathname}`;
    }
  } else pathname = path.posix.join(path.posix.dirname(page), pathname);
  pathname = path.posix.normalize(pathname).replace(/^\.\//, '');
  if (pathname === '.' || pathname === '') pathname = 'index.html';
  const candidates = [pathname];
  if (!path.posix.extname(pathname)) {
    candidates.push(`${pathname.replace(/\/$/, '')}/index.html`, `${pathname}/index.html`, `${pathname}.html`);
  }
    const found = candidates.find(candidate => caseSensitiveExists(root, candidate));
    return { found: Boolean(found), pathname, candidates, file: found ? path.join(root, found) : null, fragment: new URL(value, 'https://local.invalid').hash.slice(1) };
}

for (const file of htmlFiles) {
  const page = path.relative(root, file).split(path.sep).join('/');
  const html = fs.readFileSync(file, 'utf8');
  const pattern = /<(img|a|link|script|source)\b[^>]*?\b(src|href)=(?:["']([^"']*)["']|([^\s>]+))/gi;
  for (const match of html.matchAll(pattern)) {
    const [, tag, attribute, quoted, unquoted] = match;
    const raw = quoted ?? unquoted;
    const result = resolveLocal(page, raw);
    if (!result) continue;
    const isLink = tag.toLowerCase() === 'a';
    const isAsset = !isLink && (attribute.toLowerCase() === 'src' || tag.toLowerCase() === 'link');
    if (!isLink && !isAsset) continue;
    // Reveal's notes server provides these two URLs at runtime; marked.js is
    // shipped below reveal-js/, while socket.io is supplied by the server.
    if (page === 'reveal-js/plugin/notes-server/notes.html' || (multilingual && /(^|\/)(en|ru|th)\/reveal-js\/plugin\/notes-server\/notes\.html$/.test(page))) {
      if (raw === '/socket.io/socket.io.js' || raw === '/plugin/markdown/marked.js') {
        counts.runtime_assets++;
        runtimeAssets.push({ page, url: raw });
        continue;
      }
    }
    // Reveal's print stylesheet URL is a configuration value consumed by
    // its inline script, not a navigable HTML page. The directory contains
    // paper.css/pdf.css and is loaded with those filenames at runtime.
    if (isLink && /\/reveal-js\/css\/print\/$/.test(raw)) {
      counts.runtime_assets++;
      runtimeAssets.push({ page, url: raw, reason: 'reveal-print-config' });
      continue;
    }
    const kind = isLink ? 'link' : imageExtension.test(raw) ? 'image' : 'asset';
    counts[isLink ? 'local_links' : 'local_assets']++;
    // A root-relative URL is outside the configured deployment base path.
    // Do not mistake a same-named file at the audit directory root for a
    // working URL when the site is served below /algorithmica/.
    const rawPath = decode(raw.split('#')[0].split('?')[0]);
    if (!multilingual && basePath !== '/' && rawPath.startsWith('/') && !rawPath.startsWith(basePath) && !rawPath.startsWith('//')) {
      const item = { page, url: raw, path: result.pathname, reason: 'outside_base_path' };
      if (kind === 'image') errors.image_errors.push(item);
      else if (kind === 'link') errors.link_errors.push(item);
      else errors.asset_errors.push(item);
      continue;
    }
    if (result.found) {
      if (isLink && result.fragment) {
        htmlCache.set(result.file, fs.readFileSync(result.file, 'utf8'));
        if (!anchorsFor(result.file).has(decode(result.fragment))) {
          errors.anchor_errors.push({ page, url: raw, target: result.pathname, fragment: result.fragment });
        }
      }
      continue;
    }
    const item = { page, url: raw, path: result.pathname };
    if (kind === 'image') errors.image_errors.push(item);
    else if (kind === 'link') errors.link_errors.push(item);
    else errors.asset_errors.push(item);
  }
}

const report = { root, base_path: basePath, html_files: htmlFiles.length, multilingual, counts, runtime_assets: runtimeAssets, ...errors };
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ html_files: report.html_files, multilingual, counts, image_errors: errors.image_errors.length, link_errors: errors.link_errors.length, asset_errors: errors.asset_errors.length, anchor_errors: errors.anchor_errors.length, report: reportPath }, null, 2));
if (errors.image_errors.length || errors.link_errors.length || errors.asset_errors.length || errors.anchor_errors.length) {
  console.error(JSON.stringify({ image_errors: errors.image_errors.slice(0, 30), link_errors: errors.link_errors.slice(0, 30), asset_errors: errors.asset_errors.slice(0, 30), anchor_errors: errors.anchor_errors.slice(0, 30) }, null, 2));
  process.exitCode = 1;
}
