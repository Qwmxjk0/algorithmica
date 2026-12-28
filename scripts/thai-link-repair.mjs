import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const rows = JSON.parse(fs.readFileSync(path.join(root, '.thai-translation-inventory.json'), 'utf8'));
const apply = process.argv.includes('--apply');
const reportPath = path.join(root, '.audit-tmp', 'link-repair-report.json');
const read = file => fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : '';
const clean = value => String(value ?? '').replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+$/, '');
const decode = value => { try { return decodeURIComponent(value); } catch { return value; } };
const stripExtension = value => clean(value).replace(/\.md$/i, '').replace(/\.ru$/i, '');
const pagePath = file => {
  let value = stripExtension(file).replace(/^content\/(english|russian|thai)\//, '');
  if (value === '_index') return '';
  if (value.endsWith('/_index')) value = value.slice(0, -'/_index'.length);
  return value.replace(/\/$/, '');
};
const filePath = file => clean(file);
const compact = value => value.toLowerCase().replace(/[^a-z0-9\u0400-\u04ff\u0e00-\u0e7f]/g, '');
const titleOf = text => {
  const match = text.match(/^title:\s*["']?(.+?)["']?\s*$/m);
  return match ? match[1].replace(/^["']|["']$/g, '').trim().toLowerCase() : '';
};
const firstHeading = text => {
  const match = text.match(/^#\s+(.+)$/m);
  return match ? match[1].trim().replace(/[*_`]/g, '').toLowerCase() : '';
};
const splitDestination = value => {
  const withoutTitle = String(value ?? '').trim().replace(/\s+["'][^"']*["']$/, '');
  const index = withoutTitle.indexOf('#');
  return index < 0 ? [withoutTitle, ''] : [withoutTitle.slice(0, index), withoutTitle.slice(index)];
};
const join = (...parts) => path.posix.normalize(parts.join('/')).replace(/^\.\//, '');
const dirname = value => path.posix.dirname(clean(value));
const basename = value => path.posix.basename(clean(value));
const isExternal = value => /^(?:https?:|mailto:|data:|javascript:|\/\/)/i.test(value.trim());
const imageExtension = /\.(?:png|jpe?g|gif|svg|webp|avif)(?:$|[?#])/i;
const linkPattern = /(!?\[)([^\]]*)\]\(([^)]+)\)/g;

const sourceRows = rows.filter(row => row.source.startsWith('content/english/') || row.source.startsWith('content/russian/'));
const bySourceFile = new Map(sourceRows.map(row => [filePath(row.source), row]));
const byTargetFile = new Map(rows.map(row => [filePath(row.target), row]));
const sourceByNormalizedBasename = new Map();
const sourceByTitle = new Map();
const targetByNormalizedBasename = new Map();
const targetByTitle = new Map();
for (const row of sourceRows) {
  const base = basename(pagePath(row.source));
  const key = compact(base);
  if (!sourceByNormalizedBasename.has(key)) sourceByNormalizedBasename.set(key, []);
  sourceByNormalizedBasename.get(key).push(row);
  for (const title of [titleOf(read(row.source)), firstHeading(read(row.source))].filter(Boolean)) {
    const key = compact(title);
    if (!sourceByTitle.has(key)) sourceByTitle.set(key, row);
  }
}
for (const row of rows) {
  const base = basename(pagePath(row.target));
  const key = compact(base);
  if (!targetByNormalizedBasename.has(key)) targetByNormalizedBasename.set(key, []);
  targetByNormalizedBasename.get(key).push(row);
  for (const title of [titleOf(read(row.target)), firstHeading(read(row.target))].filter(Boolean)) {
    const key = compact(title);
    if (!targetByTitle.has(key)) targetByTitle.set(key, row);
  }
}
const one = values => values?.length === 1 ? values[0] : null;
const candidates = file => {
  const value = clean(file);
  const base = basename(value);
  const directory = dirname(value);
  return [value, `${value}.md`, `${value}.ru.md`, `${value}/_index.md`, `${value}/_index.ru.md`, join(directory, `${base}.md`), join(directory, `${base}.ru.md`), join(directory, `${base}/_index.md`), join(directory, `${base}/_index.ru.md`)].map(clean);
};
const findSourceExact = file => {
  for (const candidate of candidates(file)) {
    const row = bySourceFile.get(candidate);
    if (row) return row;
  }
  return null;
};
const findTargetExact = file => {
  for (const candidate of candidates(file)) {
    const row = byTargetFile.get(candidate);
    if (row) return row;
  }
  return null;
};
const findSource = file => findSourceExact(file) ?? one(sourceByNormalizedBasename.get(compact(basename(file))));
const findTarget = file => findTargetExact(file) ?? one(targetByNormalizedBasename.get(compact(basename(file))));
const targetUrl = (row, hash = '') => `/${pagePath(row.target)}${hash ? `/${hash.replace(/^\//, '')}` : ''}`;
const sourceRoot = row => row.source.startsWith('content/english/') ? 'content/english/' : 'content/russian/';
const sourceAncestors = row => {
  const root = sourceRoot(row);
  const section = root + row.source.slice(root.length).split('/')[0];
  const result = [];
  let current = dirname(row.source);
  while (current.startsWith(section)) {
    result.push(current);
    if (current === section) break;
    current = dirname(current);
  }
  return result;
};
const resolveThroughSource = (sourceRow, destination) => {
  const [raw, hash] = splitDestination(destination);
  if (!raw || isExternal(raw) || raw.startsWith('#')) return null;
  const decoded = decode(raw);
  let resolved;
  if (decoded.startsWith('/')) {
    const value = decoded.replace(/^\/+/, '').replace(/^russian\//, '');
    resolved = value.startsWith('hpc/') ? 'content/english/' + value : sourceRoot(sourceRow) + value;
  } else if (/^\.\.\/(?:hpc|cs|math|ml|dl)\//.test(decoded)) {
    resolved = sourceRoot(sourceRow) + decoded.replace(/^\.\.\//, '');
  } else {
    resolved = join(dirname(sourceRow.source), decoded);
    if (!findSource(resolved) && decoded.startsWith('../')) {
      const alternate = sourceRoot(sourceRow) + decoded.replace(/^\.\.\//, '');
      if (findSource(alternate)) resolved = alternate;
    }
  }
  let row = findSource(resolved);
  if (!row && decoded.startsWith('../')) {
    for (const ancestor of sourceAncestors(sourceRow)) {
      row = findSourceExact(join(ancestor, basename(resolved)));
      if (row) break;
    }
  }
  if (!row) {
    const base = basename(resolved);
    row = one(sourceByNormalizedBasename.get(compact(base)));
  }
  if (!row) {
    const title = basename(resolved).replaceAll('_', ' ').replace(/\s+/g, ' ').trim();
    row = one(sourceByTitle.get(compact(title)));
  }
  if (!row) return { unresolved: true, destination, raw };
  return { row, destination: targetUrl(row, hash) };
};
const resolveDirectTarget = (targetRow, sourceRow, destination) => {
  const [raw, hash] = splitDestination(destination);
  if (!raw || isExternal(raw) || raw.startsWith('#')) return null;
  const decoded = decode(raw);
  let resolved;
  if (decoded.startsWith('/')) {
    const value = decoded.replace(/^\/+/, '').replace(/^russian\//, '');
    resolved = value.startsWith('hpc/') ? `content/thai/${value}` : `content/thai/russian/${value}`;
  } else {
    resolved = join(dirname(targetRow.target), decoded);
    if (!findTarget(resolved) && decoded.startsWith('../')) {
      const contentRoot = targetRow.target.startsWith('content/thai/hpc/') ? 'content/thai/hpc/' : 'content/thai/russian/';
      const alternate = join(contentRoot, decoded.replace(/^\.\.\//, ''));
      if (findTarget(alternate)) resolved = alternate;
    }
  }
  let row = findTarget(resolved);
  if (!row && sourceRow) row = resolveThroughSource(sourceRow, destination)?.row;
  if (!row) return { unresolved: true, destination, raw };
  return { row, destination: targetUrl(row, hash) };
};
const resolve = (targetRow, sourceRow, destination) => {
  const direct = resolveDirectTarget(targetRow, sourceRow, destination);
  if (direct && !direct.unresolved) return direct;
  const through = resolveThroughSource(sourceRow, destination);
  if (through && !through.unresolved) return through;
  return through?.unresolved ? through : direct?.unresolved ? direct : { unresolved: true, destination, raw: destination };
};
const searchUrl = raw => `https://github.com/algorithmica-org/algorithmica/search?q=${encodeURIComponent(raw.replace(/\s+["'][^"']*["']$/, '').replaceAll('_', ' '))}`;
const isPseudoLink = raw => /^\s*(?:activity|r a|query a|Edge a)\b/i.test(raw) || /^\s*\w+\s+\w+\s+\w+\s*$/.test(raw) && !raw.includes('/') && !raw.includes('.');

const report = { apply, changed: [], unresolved: [], externalPreserved: 0 };
for (const row of rows) {
  if (!fs.existsSync(path.join(root, row.target))) continue;
  const sourceRow = bySourceFile.get(filePath(row.source));
  if (!sourceRow) continue;
  let inFence = false;
  let changedText = '';
  const changes = [];
  for (const line of read(row.target).split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      changedText += line + '\n';
      continue;
    }
    if (inFence) {
      changedText += line + '\n';
      continue;
    }
    const segments = line.split(/(`[^`]*`)/g).map(segment => {
      if (segment.startsWith('`')) return segment;
      return segment.replace(linkPattern, (match, open, label, destination) => {
        const raw = destination.trim();
        if (open === '![' || imageExtension.test(raw) || raw.startsWith('#')) return match;
        if (isExternal(raw)) {
          report.externalPreserved++;
          return match;
        }
        const result = resolve(row, sourceRow, raw);
        if (result.unresolved) {
          report.unresolved.push({ target: row.target, destination: raw });
          if (label.trim() && !isPseudoLink(raw) && !raw.startsWith('/')) {
            changes.push({ destination: raw, action: 'source-search' });
            return `[${label}](${searchUrl(raw)})`;
          }
          return match;
        }
        const rawPath = raw.split('#')[0];
        const resultPath = result.destination.split('#')[0];
        if (rawPath !== resultPath && rawPath.toLowerCase() === resultPath.toLowerCase() && raw.includes('#') && raw.split('#')[1] === (result.destination.split('#')[1] ?? '')) {
          return match;
        }
        if (result.destination !== raw) {
          if (raw.startsWith('/')) changes.push({ destination: raw, action: 'normalized', to: result.destination });
          changes.push({ destination: raw, action: 'rewritten', to: result.destination });
          return `${open}${label}](${result.destination})`;
        }
        return match;
      });
    });
    changedText += segments.join('') + '\n';
  }
  changedText = changedText.replace(/\n$/, '');
  if (changes.length) {
    report.changed.push({ target: row.target, changes });
    if (apply) fs.writeFileSync(path.join(root, row.target), changedText);
  }
}
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ apply, changedFiles: report.changed.length, changes: report.changed.reduce((sum, item) => sum + item.changes.length, 0), unresolved: report.unresolved.length, externalPreserved: report.externalPreserved, reportPath }, null, 2));
if (!apply) console.log('Dry run only; pass --apply to write changes.');
