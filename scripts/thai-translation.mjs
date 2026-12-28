import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const root = process.cwd();
const inventoryPath = join(root, '.thai-translation-inventory.json');
const sources = [
  {
    key: 'english',
    source: 'content/english',
    target: 'content/thai',
    baseUrl: 'https://en.algorithmica.org',
  },
  {
    key: 'russian',
    source: 'content/russian',
    target: 'content/thai/russian',
    baseUrl: 'https://ru.algorithmica.org',
  },
];

const slash = path => path.split(sep).join('/');
const cleanLanguageSuffix = path => path.replace(/\.(en|ru)(?=\.md$)/, '');

function walk(directory) {
  if (!existsSync(directory)) return [];
  return readdirSync(directory).flatMap(name => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function targetFor(language, sourcePath) {
  const clean = cleanLanguageSuffix(sourcePath);
  if (language.key === 'english' && clean === '_index.md') {
    return 'content/thai/_index.md';
  }
  return slash(join(language.target, clean));
}

function titleOf(text) {
  return text.match(/^title:\s*(.+)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, '') ?? '';
}

function bodyOf(text) {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim();
}

function assetPaths(file, reference) {
  const clean = reference.replace(/\s+["'][\s\S]*["']$/, '').trim();
  if (/^(https?:|data:|#)/.test(clean)) return [];
  if (/!\[|\]\(|\.\.\/.*\/.*\.\.\//.test(clean)) return [join(root, '__invalid_image_reference__')];
  let decoded;
  try {
    decoded = decodeURIComponent(clean.split('#')[0].split('?')[0]);
  } catch {
    return [];
  }
  if (decoded.startsWith('/')) {
    return [
      join(root, 'static', decoded.slice(1)),
      join(root, 'content/thai', decoded.slice(1)),
    ];
  }
  const candidates = [resolve(dirname(file), decoded)];
  const relativeTarget = relative(join(root, 'content/thai'), file);
  const rawBase = relativeTarget.split(sep).pop().replace(/\.md$/, '');
  const cleanBase = cleanLanguageSuffix(rawBase);
  if (!rawBase.startsWith('_index')) {
    candidates.push(resolve(join(root, 'content/thai', dirname(relativeTarget)), decoded));
    candidates.push(resolve(join(root, 'content/thai', dirname(relativeTarget), cleanBase), decoded));
  }
  return candidates;
}

function buildManifest() {
  const rows = [];
  for (const language of sources) {
    const sourceDirectory = join(root, language.source);
    for (const file of walk(sourceDirectory).filter(path => path.endsWith('.md'))) {
      const sourcePath = slash(relative(sourceDirectory, file));
      const source = slash(relative(root, file));
      const target = targetFor(language, sourcePath);
      rows.push({
        language: language.key,
        source,
        target,
        title: titleOf(readFileSync(file, 'utf8')),
        baseUrl: language.baseUrl,
      });
    }
  }
  return rows;
}

function imageEvents(text) {
  const mask = value => value.replace(/[^\n]/g, ' ');
  const withoutComments = text
    .replace(/```[\s\S]*?```/g, mask)
    .replace(/`[^`\n]*`/g, mask)
    .replace(/<!--[\s\S]*?-->/g, mask);
  const codeBlocks = [...text.matchAll(/```[\s\S]*?```/g)].map(match => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
  const headings = [...withoutComments.matchAll(/^#{1,6}\s+.*$/gm)].map(match => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
  const events = [];
  const pattern = /!\[[^\]]*\]\(|<img\b[^>]*>/gi;
  let match;
  while ((match = pattern.exec(withoutComments))) {
    if (match[0].toLowerCase().startsWith('<img')) {
      const source = match[0].match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i);
      if (source) {
        events.push({
          reference: source[1],
          start: match.index,
          end: match.index + match[0].length,
          codeBefore: codeBlocks.filter(block => block.end <= match.index).length,
          codeAfter: codeBlocks.filter(block => block.start >= match.index + match[0].length).length,
          headingBefore: headings.filter(heading => heading.end <= match.index).length,
          headingAfter: headings.filter(heading => heading.start >= match.index + match[0].length).length,
        });
      }
      continue;
    }
    const start = pattern.lastIndex;
    let depth = 1;
    let quoted = false;
    let quote = '';
    let end = start;
    for (let i = start; i < withoutComments.length; i++) {
      const char = withoutComments[i];
      if (quoted) {
        if (char === quote && withoutComments[i - 1] !== '\\') quoted = false;
      } else if (char === '"' || char === "'") {
        quoted = true;
        quote = char;
      } else if (char === '(') {
        depth++;
      } else if (char === ')' && --depth === 0) {
        end = i + 1;
        break;
      }
    }
    if (end > start) {
      events.push({
        reference: withoutComments.slice(start, end - 1).trim(),
        start: match.index,
        end,
        codeBefore: codeBlocks.filter(block => block.end <= match.index).length,
        codeAfter: codeBlocks.filter(block => block.start >= end).length,
        headingBefore: headings.filter(heading => heading.end <= match.index).length,
        headingAfter: headings.filter(heading => heading.start >= end).length,
      });
      pattern.lastIndex = end;
    }
  }
  return events;
}

function imageReferences(text) {
  return imageEvents(text).map(event => event.reference);
}

function imageKey(reference) {
  const clean = reference
    .replace(/\s+["'][\s\S]*["']$/, '')
    .replace(/\s+=\d+x(?:\d+)?$/, '')
    .trim();
  let decoded = clean;
  try {
    decoded = decodeURIComponent(clean.split('#')[0].split('?')[0]);
  } catch {
    // Keep the original reference when it contains an invalid escape.
  }
  return decoded.split('/').pop() || decoded;
}

function imagePosition(event) {
  return [event.codeBefore, event.codeAfter, event.headingBefore].join('/');
}

function sourceImageAvailable(row, reference) {
  if (/^(https?:|data:|#)/.test(reference)) return true;
  return assetPaths(join(root, row.source), reference).some(path => existsSync(path));
}

function proseForCheck(text) {
  return bodyOf(text)
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[[^\]]*\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/[^\s)]+/g, '');
}

function localImageExists(target, reference) {
  const paths = assetPaths(join(root, target), reference);
  return paths.length === 0 || paths.some(path => existsSync(path));
}

function verify(rows) {
  const errors = [];
  const warnings = [];
  const targets = new Map();
  let checked = 0;

  for (const row of rows) {
    if (targets.has(row.target)) {
      errors.push(`DUPLICATE TARGET: ${row.target} (${targets.get(row.target)} and ${row.source})`);
    } else {
      targets.set(row.target, row.source);
    }

    const targetPath = join(root, row.target);
    if (!existsSync(targetPath)) {
      errors.push(`MISSING: ${row.source} -> ${row.target}`);
      continue;
    }
    checked++;
    const text = readFileSync(targetPath, 'utf8');
    const sourceText = readFileSync(join(root, row.source), 'utf8');
    const targetBody = bodyOf(text);
    const sourceBody = bodyOf(sourceText);
    if (!/^title:\s*.+$/m.test(text)) errors.push(`NO TITLE: ${row.target}`);
    if (!/Sergey Slotin|Algorithmica/.test(text)) errors.push(`NO CREDIT: ${row.target}`);
    const sourceUrl = `https://github.com/algorithmica-org/algorithmica/blob/master/${row.source}`;
    if (!text.includes(row.baseUrl) && !text.includes(sourceUrl)) {
      errors.push(`NO EXACT SOURCE URL: ${row.target}`);
    }
    const hasRightsNotice = row.language === 'russian'
      ? /CC BY-SA/i.test(text)
      : /\[สถานะสิทธิ์และเครดิต\]\(\/rights\/\)/.test(text);
    if (!hasRightsNotice) {
      errors.push(`NO RIGHTS NOTICE: ${row.target}`);
    }
    const prose = proseForCheck(text);
    if (/[\u3400-\u9fff]/.test(prose)) errors.push(`CHINESE CHARACTER: ${row.target}`);
    if (/[\u0400-\u04ff]/.test(prose)) errors.push(`CYRILLIC CHARACTER: ${row.target}`);
    if (!/[\u0e00-\u0e7f]/.test(targetBody)) errors.push(`NO THAI TEXT: ${row.target}`);
    if (sourceBody && !targetBody) errors.push(`EMPTY BODY: ${row.target}`);
    if (sourceBody.length > 80 && targetBody.includes(sourceBody)) {
      errors.push(`UNCHANGED SOURCE BODY: ${row.target}`);
    }
    if (sourceBody.length > 500 && targetBody.length < sourceBody.length * 0.08) {
      errors.push(`TOO SHORT: ${row.target} (${targetBody.length}/${sourceBody.length} characters)`);
    }
    if (/(TODO|PLACEHOLDER|Lorem ipsum|ยังไม่ได้แปล|ยังไม่มีเนื้อหา)/.test(prose)) {
      errors.push(`PLACEHOLDER: ${row.target}`);
    }
    const sourceEvents = imageEvents(sourceText);
    const targetEvents = imageEvents(text);
    for (const reference of targetEvents.map(event => event.reference)) {
      if (/!\[|\]\(|\.\.\/.*\/.*\.\.\//.test(reference)) {
        errors.push(`MALFORMED IMAGE: ${row.target} -> ${reference}`);
      } else if (!localImageExists(row.target, reference)) {
        errors.push(`MISSING IMAGE: ${row.target} -> ${reference}`);
      }
    }
    const availableSourceKeys = new Set(
      sourceEvents
        .filter(event => sourceImageAvailable(row, event.reference))
        .map(event => imageKey(event.reference)),
    );
    const targetKeys = targetEvents.map(event => imageKey(event.reference));
    for (const key of availableSourceKeys) {
      if (!targetKeys.includes(key)) {
        warnings.push(`SOURCE IMAGE REPLACED OR MISSING: ${row.target} -> ${key}`);
      }
    }
    const counts = values => values.reduce((result, value) => {
      result.set(value, (result.get(value) ?? 0) + 1);
      return result;
    }, new Map());
    const sourceCounts = counts(sourceEvents.map(event => imageKey(event.reference)));
    const targetCounts = counts(targetKeys);
    for (const [key, count] of targetCounts) {
      if (count > (sourceCounts.get(key) ?? 0) && (sourceCounts.has(key) || targetPath.endsWith('gcd.md'))) {
        warnings.push(`DUPLICATE IMAGE: ${row.target} -> ${key} (source ${sourceCounts.get(key) ?? 0}, target ${count})`);
      }
    }
    if (availableSourceKeys.size && sourceEvents.length !== targetEvents.length) {
      warnings.push(`IMAGE COUNT MISMATCH: ${row.target} (source ${sourceEvents.length}, target ${targetEvents.length})`);
    }
    const firstSourcePosition = sourceEvents.length ? imagePosition(sourceEvents[0]) : null;
    const firstTargetPosition = targetEvents.length ? imagePosition(targetEvents[0]) : null;
    if (firstSourcePosition !== null && firstTargetPosition !== null && firstSourcePosition !== firstTargetPosition) {
      warnings.push(`IMAGE POSITION MISMATCH: ${row.target} (source ${firstSourcePosition}, target ${firstTargetPosition})`);
    }
    const codeBlocks = value => [...value.matchAll(/```[^\n]*\n[\s\S]*?```/g)];
    if ((text.match(/```/g) ?? []).length % 2 !== 0) {
      errors.push(`UNCLOSED CODE FENCE: ${row.target}`);
    }
    if (codeBlocks(sourceText).length > codeBlocks(text).length) {
      errors.push(`MISSING SOURCE CODE BLOCK: ${row.target}`);
    }
  }

  const byLanguage = sources.map(language => {
    const languageRows = rows.filter(row => row.language === language.key);
    const missingRows = languageRows.filter(row => !existsSync(join(root, row.target)));
    const missingByDirectory = new Map();
    for (const row of missingRows) {
      const directory = dirname(row.target);
      missingByDirectory.set(directory, (missingByDirectory.get(directory) ?? 0) + 1);
    }
    return `${language.key}: ${languageRows.length - missingRows.length}/${languageRows.length} translated; ${missingRows.length} missing in ${missingByDirectory.size} directories`;
  });
  const missing = errors.filter(error => error.startsWith('MISSING:'));
  const imageErrors = errors.filter(error => error.startsWith('MISSING IMAGE:'));
  const qualityErrors = errors.filter(error => !error.startsWith('MISSING:') && !error.startsWith('MISSING IMAGE:'));

  console.log(`Verified ${checked}/${rows.length} source Markdown files.`);
  console.log(byLanguage.join('\n'));
  if (warnings.length) console.log(`\n${warnings.length} image audit warning(s):\n${warnings.join('\n')}`);
  if (errors.length) {
    console.error(`\n${errors.length} issue(s): ${missing.length} missing files, ${imageErrors.length} missing images, ${qualityErrors.length} quality issues`);
    const details = [...missing, ...imageErrors, ...qualityErrors];
    console.error(details.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('All source files have Thai targets, credits, and local images.');
  }
}

function syncAssets() {
  let copied = 0;
  for (const language of sources) {
    const sourceDirectory = join(root, language.source);
    for (const file of walk(sourceDirectory).filter(path => !path.endsWith('.md'))) {
      const sourcePath = slash(relative(sourceDirectory, file));
      const target = slash(join(language.target, sourcePath));
      const destination = join(root, target);
      mkdirSync(dirname(destination), { recursive: true });
      copyFileSync(file, destination);
      copied++;
    }
  }
  console.log(`Copied ${copied} source asset(s).`);
}

const command = process.argv[2] ?? 'inventory';
const rows = buildManifest();

if (command === 'inventory' || command === 'loop') {
  writeFileSync(inventoryPath, `${JSON.stringify(rows, null, 2)}\n`);
  console.log(`Inventoried ${rows.length} source Markdown files.`);
  for (const language of sources) {
    const languageRows = rows.filter(row => row.language === language.key);
    const existing = languageRows.filter(row => existsSync(join(root, row.target))).length;
    console.log(`${language.key}: ${existing}/${languageRows.length} existing Thai targets`);
  }
}

if (command === 'sync-assets' || command === 'loop') syncAssets();
if (command === 'missing') {
  const filter = process.argv[3] ?? '';
  const missing = rows.filter(row => !existsSync(join(root, row.target)) && row.target.includes(filter));
  console.log(missing.map(row => `${row.source} -> ${row.target}`).join('\n'));
  console.log(`${missing.length} missing target(s).`);
}
if (command === 'verify' || command === 'loop') verify(rows);
if (!['inventory', 'loop', 'sync-assets', 'missing', 'verify'].includes(command)) {
  console.error('Usage: node scripts/thai-translation.mjs [inventory|loop|sync-assets|missing|verify] [filter]');
  process.exitCode = 2;
}
