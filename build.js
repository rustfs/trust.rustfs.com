#!/usr/bin/env node
/**
 * Read reports/*.md and write src/reports.json for the performance site.
 * Nightly files use the warp table format published by rustfs/rustfs.
 */
const fs = require('fs');
const path = require('path');
const { generateEvidence } = require('./scripts/generate-evidence');
const { generateTrustPdf } = require('./scripts/generate-pdf');

const REPORTS_DIR = path.join(__dirname, 'reports');
const OUT_FILE = path.join(__dirname, 'src', 'reports.json');
const TEST_OUT_FILE = path.join(__dirname, 'src', 'test-results.json');
const PDF_OUT_FILE = path.join(__dirname, 'src', 'downloads', 'rustfs-trust-report.pdf');

function normHeader(h) {
  return String(h).replace(/\*/g, '').replace(/<br\s*\/?>/gi, ' ').trim().toLowerCase();
}

function splitRow(line) {
  const parts = line.split('|');
  if (parts.length && parts[0].trim() === '') parts.shift();
  if (parts.length && parts[parts.length - 1].trim() === '') parts.pop();
  return parts.map(c => c.trim());
}

function parseNum(s) {
  if (s == null) return null;
  const t = String(s).replace(/\*/g, '').replace(/,/g, '').trim();
  if (!t || t === '-' || t === '—' || t === '–' || /^n\/a$/i.test(t)) return null;
  const m = t.match(/-?\d+(?:\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

function parseDurationMs(s) {
  if (s == null) return null;
  const t = String(s).replace(/\*/g, '').trim();
  if (!t || t === '-' || t === '—' || t === '–' || /^n\/a$/i.test(t)) return null;
  if (/mib|kib|gib|\/s/i.test(t)) return null;
  const compound = t.match(/(\d+(?:\.\d+)?)m(\d+(?:\.\d+)?)s/i);
  if (compound) return parseFloat(compound[1]) * 60000 + parseFloat(compound[2]) * 1000;
  if (/ms$/i.test(t)) return parseFloat(t);
  if (/s$/i.test(t)) return parseFloat(t) * 1000;
  const n = parseFloat(t.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function isSize(s) {
  return /^\d+(?:\.\d+)?\s*(?:KiB|MiB|GiB)\b/i.test(String(s).replace(/\*/g, '').trim());
}

function sectionKind(title) {
  const t = title.replace(/\*/g, '').trim();
  // "GET Results" and numbered headings such as "3. GET Results".
  const head = t.match(/^(?:\d+\.\s*)?(GET|PUT|MIXED)\b/i);
  if (head) return head[1].toLowerCase();
  if (/读取/.test(t) && /GET/i.test(t)) return 'get';
  if (/写入/.test(t) && /PUT/i.test(t)) return 'put';
  if (/混合/.test(t) && /MIXED/i.test(t)) return 'mixed';
  return null;
}

function tablesIn(lines) {
  const found = [];
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].trim().startsWith('|')) continue;
    if (!/^[\s|:-]+$/.test(lines[i + 1]) || !lines[i + 1].includes('-')) continue;
    const header = splitRow(lines[i]);
    const rows = [];
    let j = i + 2;
    for (; j < lines.length; j++) {
      if (!lines[j].trim().startsWith('|')) break;
      rows.push(splitRow(lines[j]));
    }
    found.push({ header, rows });
    i = j;
  }
  return found;
}

function col(headers, pred) {
  return headers.map(normHeader).findIndex(pred);
}

function rowsFromTable(kind, table) {
  const h = table.header;
  const tp = col(h, x => (/throughput|吞吐/.test(x)) && !/obj/.test(x));
  if (tp < 0) return null;
  // "Object Size" contains "obj"; the rate column is "obj/s".
  const obj = col(h, x => /obj/.test(x) && !/size/.test(x));
  const avg = col(h, x => (/avg/.test(x) && /lat|延迟/.test(x)) || x === 'avg');
  const p50 = col(h, x => /^p50\b/.test(x));
  const p90 = col(h, x => /^p90\b/.test(x));
  const p99 = col(h, x => /^p99\b/.test(x) && !/ttfb/.test(x));
  const ttfbAvg = col(h, x => /ttfb/.test(x) && /avg|平均/.test(x) && !/p99|99|worst|最差/.test(x));
  const ttfbP99 = col(h, x => /ttfb/.test(x) && /p99|99/.test(x));
  const ttfbWorst = col(h, x => /ttfb/.test(x) && /worst|最差/.test(x));
  // "throughput" contains the letters "put", so the match has to be a whole word.
  const getAvg = col(h, x => /\bget\b/.test(x) && /avg|平均/.test(x));
  const putAvg = col(h, x => /\bput\b/.test(x) && /avg|平均/.test(x));

  const at = (row, i, parser) => (i >= 0 && i < row.length ? parser(row[i]) : null);
  const out = [];
  const seen = new Set();
  for (const row of table.rows) {
    const size = String(row[0] || '').replace(/\*/g, '').replace(/†/g, '').trim();
    if (!isSize(size) || seen.has(size)) continue;
    seen.add(size);
    const item = {
      size,
      throughput_mib: at(row, tp, parseNum),
      obj_per_sec: at(row, obj, parseNum),
    };
    if (kind === 'mixed') {
      item.get_avg_ms = at(row, getAvg, parseDurationMs);
      item.put_avg_ms = at(row, putAvg, parseDurationMs);
    } else {
      item.avg_ms = at(row, avg, parseDurationMs);
      item.p50_ms = at(row, p50, parseDurationMs);
      item.p90_ms = at(row, p90, parseDurationMs);
      item.p99_ms = at(row, p99, parseDurationMs);
      item.ttfb_avg_ms = at(row, ttfbAvg, parseDurationMs);
      item.ttfb_p99_ms = at(row, ttfbP99, parseDurationMs);
      item.ttfb_worst_ms = at(row, ttfbWorst, parseDurationMs);
    }
    out.push(item);
  }
  return out.length ? out : null;
}

function extractOps(text) {
  const lines = text.split(/\n/);
  const sections = [];
  let current = { title: '', lines: [] };
  for (const line of lines) {
    const h = line.match(/^#{1,6}\s+(.+)$/);
    if (h) {
      sections.push(current);
      current = { title: h[1].trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  sections.push(current);

  const ops = {};
  for (const section of sections) {
    const kind = sectionKind(section.title);
    if (!kind || ops[kind]) continue;
    for (const table of tablesIn(section.lines)) {
      const rows = rowsFromTable(kind, table);
      if (rows) {
        ops[kind] = rows;
        break;
      }
    }
  }
  return {
    get: ops.get || [],
    put: ops.put || [],
    mixed: ops.mixed || [],
  };
}

function field(text, labels) {
  const re = new RegExp(
    `^[-*]\\s*\\**\\s*(?:${labels.join('|')})\\**\\s*[:：]\\s*(.+)$`,
    'im',
  );
  const m = text.match(re);
  return m ? m[1].replace(/\*\*/g, '').trim() : undefined;
}

function kindOf(title, filename) {
  const t = title.trim().toLowerCase();
  if (t.startsWith('minio')) return 'minio';
  if (/^\d{4}-\d{2}-\d{2}\.md$/.test(filename)) return 'nightly';
  return 'snapshot';
}

function isVersionHeading(title) {
  const t = String(title).replace(/^\d+\.\s*/, '').trim();
  return /^version info$/i.test(t) || /^rustfs version$/i.test(t);
}

function extractVersion(text) {
  const lines = String(text).split('\n');
  let start = -1;
  for (let i = 0; i < lines.length; i++) {
    const heading = lines[i].match(/^#{1,6}\s+(.+)$/);
    if (heading && isVersionHeading(heading[1])) {
      start = i + 1;
      break;
    }
  }
  if (start < 0) return null;
  const section = [];
  for (let i = start; i < lines.length; i++) {
    if (/^#{1,6}\s+/.test(lines[i])) break;
    section.push(lines[i]);
  }
  const sectionText = section.join('\n');
  const fences = [];
  const re = /```[a-z]*\n([\s\S]*?)```/gi;
  let match;
  while ((match = re.exec(sectionText))) {
    const body = match[1].replace(/^[ ]{2}/gm, '').trim();
    if (body) fences.push(body);
  }
  if (fences.length) return fences.join('\n\n');
  const plain = sectionText.trim();
  return plain || null;
}

function parseReport(text, filename) {
  const titleMatch = text.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : filename.replace(/\.md$/, '');
  const dateLine = field(text, ['日期', 'Date']);
  const dateFromName = filename.match(/^(\d{4}-\d{2}-\d{2})\.md$/);
  const date = (dateLine && dateLine.match(/\d{4}-\d{2}-\d{2}/) || [])[0]
    || (dateFromName ? dateFromName[1] : filename.replace(/\.md$/, ''));

  const conc = text.match(/(?:并发|concurrency)\**\s*[:：]?\s*(\d+)/i)
    || text.match(/\b(\d+)\s+concurrent\b/i);
  const durRaw = text.match(/(?:单轮|duration)\**\s*[:：]?\s*(\d+\s*[hms]+)/i)
    || text.match(/\b(\d+\s*(?:min|m|s|h))(?:utes?)?\s*\/\s*round\b/i);
  const durNorm = durRaw ? durRaw[1].replace(/\s+/g, '').replace(/min$/i, 'm') : null;
  const run = text.match(/https:\/\/github\.com\/[^\s)]+/);
  const note = field(text, ['Note']);
  const environment = field(text, ['Environment', 'Topology', '环境', '目标', 'Target']);
  const software = field(text, ['Software under test', 'Software']);
  const tool = field(text, ['Benchmark tool', 'Tool']);
  const method = field(text, ['Method']);
  const ops = extractOps(text);

  const report = {
    id: filename.replace(/\.md$/, ''),
    date,
    title,
    kind: kindOf(title, filename),
    config: {
      concurrency: conc ? parseInt(conc[1], 10) : null,
      duration: durNorm,
    },
    environment: environment || null,
    software: software || null,
    tool: tool || null,
    method: method || null,
    note: note || null,
    run_url: run ? run[0] : null,
    version: extractVersion(text),
    get: ops.get,
    put: ops.put,
    mixed: ops.mixed,
  };
  if (!report.version) report.version = null;
  return report;
}

function buildReports(dir = REPORTS_DIR) {
  // Benchmark index sources: root-level reports/*.md plus the performance
  // category reports/pf/*.md where the fleet pipelines publish nightly runs.
  // Other category dirs (ft/jespen/dst) hold functional daily reports and
  // stay in test-results.json only. Root copies win when both exist for the
  // same date, unless the root copy has no benchmark tables.
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const candidates = [];
  for (const entry of entries.filter(e => e.isFile() && e.name.endsWith('.md')).map(e => e.name).sort()) {
    candidates.push({ rel: entry, base: entry, root: true });
  }
  const pfDir = path.join(dir, 'pf');
  if (fs.existsSync(pfDir)) {
    for (const name of fs.readdirSync(pfDir).filter(f => f.endsWith('.md')).sort()) {
      candidates.push({ rel: path.join('pf', name), base: name, root: false });
    }
  }
  const byId = new Map();
  for (const candidate of candidates) {
    const id = candidate.base.replace(/\.md$/, '');
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(candidate);
  }
  const reports = [];
  for (const [id, group] of byId) {
    const parsed = group.map(candidate => {
      const text = fs.readFileSync(path.join(dir, candidate.rel), 'utf8');
      return { candidate, report: parseReport(text, candidate.base) };
    });
    const usable = parsed.find(item => item.report.get.length || item.report.put.length);
    const chosen = usable || parsed[0];
    const { report, candidate } = chosen;
    if (usable) {
      // Preserve the actual source selected for this build without changing reports.json.
      Object.defineProperty(report, 'sourcePath', { value: candidate.rel.split(path.sep).join('/') });
      reports.push(report);
      console.log(`  ok    ${candidate.rel}  GET:${report.get.length} PUT:${report.put.length} MIXED:${report.mixed.length}  ${report.kind}`);
    } else {
      console.log(`  skip  ${candidate.rel}: no GET/PUT table`);
    }
    for (const item of parsed) {
      if (item !== chosen) console.log(`  skip  ${item.candidate.rel}: superseded by another copy of ${id}`);
    }
  }
  reports.sort((a, b) => String(a.date).localeCompare(String(b.date)) || a.id.localeCompare(b.id));
  return reports;
}

function parseCaseRows(text) {
  const rows = [];
  let headers = null;
  const decodeCell = value => value.replace(/&(?:lt;|gt;|quot;|#x27;|#124;|amp;#124;|amp;)/gi, entity => ({
    '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#x27;': "'", '&#124;': '|',
    '&amp;#124;': '|', '&amp;': '&',
  }[entity.toLowerCase()] || entity));
  const caseHeaders = new Set(['case', 'case id', 'test', 'test case', 'test id', 'id']);
  const statusHeaders = new Set(['status', 'result', 'verdict', 'outcome']);
  const knownHeaders = new Set([
    ...caseHeaders, ...statusHeaders, 'name', 'test name', 'description', 'detail',
    'assertions', 'cleanup', 'reason', 'message', 'error', 'duration',
  ]);
  const normalizeStatus = value => {
    const raw = value.toUpperCase().match(
      /^(PASS(?:ED)?|FAIL(?:ED|URE)?|SKIP(?:PED)?|NOT[_ ]RUN|MISSING|UNSUPPORTED|RUNNING|BLOCKED|INCOMPLETE|INFRA[_ ]ERROR|TIMEOUT)\b/,
    );
    if (!raw) return 'UNKNOWN';
    return ({
      PASSED: 'PASS', FAILED: 'FAIL', FAILURE: 'FAIL', SKIP: 'SKIPPED',
      MISSING: 'NOT_RUN',
    }[raw[1]] || raw[1].replace(/ /g, '_'));
  };
  for (const line of String(text).split('\n')) {
    const cells = line.trim().match(/^\|(.*)\|$/);
    if (!cells) {
      headers = null;
      continue;
    }
    const parts = cells[1].split('|').map(value => decodeCell(value.replace(/\*\*/g, '').trim()));
    const lower = parts.map(value => value.toLowerCase());
    const isHeader = lower.some(value => caseHeaders.has(value))
      && lower.some(value => statusHeaders.has(value))
      && lower.every(value => knownHeaders.has(value));
    if (isHeader) {
      headers = lower;
      continue;
    }
    if (!headers) continue;
    if (parts.length !== headers.length) continue;
    if (parts.every(value => /^:?-+:?$/.test(value))) continue;
    const caseIndex = headers.findIndex(value => caseHeaders.has(value));
    const statusIndex = headers.findIndex(value => statusHeaders.has(value));
    const nameIndex = ['detail', 'name', 'test name', 'description', 'message', 'reason', 'error', 'verdict']
      .map(name => headers.indexOf(name))
      .find(index => index >= 0);
    rows.push({
      case: parts[caseIndex] || '—',
      name: nameIndex === undefined ? parts[caseIndex] || '—' : parts[nameIndex] || '—',
      status: normalizeStatus(parts[statusIndex] || ''),
    });
  }
  return rows;
}

function parseCaseSummary(text) {
  const normalized = String(text).replace(/\*\*/g, '');
  const counts = {};
  const legacy = normalized.match(/Case results\s*\((\d+)\s+rows?\)\s*:\s*([^\r\n]*)/i);
  if (legacy) {
    for (const [, label, value] of legacy[2].matchAll(/([A-Z_ ]+)\s*=\s*(\d+)/gi)) {
      const status = label.trim().toUpperCase().replace(/ /g, '_');
      counts[status] = Number(value);
    }
    return { count: Number(legacy[1]), counts };
  }
  const summary = normalized.match(/^### Summary\s*\r?\n([\s\S]*?)(?=^#{2,3}\s|<!--\s*\/daily-report-section)/im);
  if (!summary) return { count: null, counts };
  const statusLabels = {
    passed: 'PASS', pass: 'PASS', failed: 'FAIL', fail: 'FAIL', failures: 'FAIL',
    skipped: 'SKIPPED', skip: 'SKIPPED', 'not run': 'NOT_RUN',
    unsupported: 'UNSUPPORTED', running: 'RUNNING', blocked: 'BLOCKED',
    incomplete: 'INCOMPLETE', 'infrastructure error': 'INFRA_ERROR',
    'infrastructure errors': 'INFRA_ERROR', 'timed out': 'TIMEOUT',
    timeout: 'TIMEOUT', unknown: 'UNKNOWN', unrecognized: 'UNKNOWN',
  };
  let total = null;
  let hasTableHeader = false;
  for (const line of summary[1].split('\n')) {
    const row = line.trim().match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|$/);
    if (!row) {
      hasTableHeader = false;
      continue;
    }
    if (['outcome', 'case outcome'].includes(row[1].trim().toLowerCase())
      && ['cases', 'count'].includes(row[2].trim().toLowerCase())) {
      hasTableHeader = true;
      continue;
    }
    if (!hasTableHeader || /^:?-+:?$/.test(row[1].trim()) || /^:?-+:?$/.test(row[2].trim())) continue;
    const outcome = row[1].trim().toLowerCase();
    const value = Number(row[2].trim());
    if (!Number.isInteger(value) || value < 0) continue;
    if (outcome === 'total') {
      total = value;
    } else if (statusLabels[outcome]) {
      counts[statusLabels[outcome]] = value;
    }
  }
  if (!Object.keys(counts).length) return { count: null, counts };
  return { count: total ?? Object.values(counts).reduce((sum, value) => sum + value, 0), counts };
}

function parseDailyTestReport(text, filename, category) {
  const dateMatch = filename.match(/^(\d{4}-\d{2}-\d{2})\.md$/);
  if (!dateMatch) return null;
  const sections = [];
  const sectionPattern = /<!--\s*daily-report-section\s+([^>]+)-->([\s\S]*?)<!--\s*\/daily-report-section\s*-->/g;
  let match;
  while ((match = sectionPattern.exec(text))) {
    const metadata = Object.fromEntries([...match[1].matchAll(/([a-z_]+)=([^\s]+)/g)]
      .map(([, key, value]) => [key, value]));
    const block = match[2];
    const heading = block.match(/^#{2}\s+(.+)$/m);
    if (!heading) continue;
    const headingTitle = heading[1].replace(/\s+-\s+(PASS|FAIL|INCOMPLETE|SKIPPED|UNSUPPORTED)\s*$/, '');
    const suite = metadata.suite || headingTitle.replace(/\s+/g, '-').toLowerCase();
    const resultMatch = block.match(/^- \*\*Result\*\*: (PASS|FAIL|INCOMPLETE|SKIPPED|UNSUPPORTED)\s*$/m);
    const runMatch = block.match(/^- \*\*Run\*\*: \[([^\]]+)\]\(([^)]+)\)\s*$/m);
    const commitMatch = block.match(/^- \*\*Commit\*\*: `([0-9a-fA-F]{40,64}|unknown)`\s*$/m);
    const triggerMatch = block.match(/^- \*\*Trigger\*\*: `([^`]+)`\s*$/m);
    const caseSummary = parseCaseSummary(block);
    sections.push({
      suite,
      run_id: metadata.run || null,
      attempt: metadata.attempt || null,
      result: resultMatch ? resultMatch[1] : 'INCOMPLETE',
      run_label: runMatch ? runMatch[1] : null,
      run_url: runMatch ? runMatch[2] : null,
      commit: commitMatch ? commitMatch[1] : 'unknown',
      trigger: triggerMatch ? triggerMatch[1] : 'unknown',
      cases: parseCaseRows(block),
      case_count: caseSummary.count,
      case_counts: caseSummary.counts,
    });
  }
  return {
    id: `${category}/${dateMatch[1]}`,
    date: dateMatch[1],
    category,
    sections,
  };
}

function buildTestResults(reportsDir = REPORTS_DIR) {
  const out = [];
  for (const category of ['pf', 'ft', 'jespen', 'dst']) {
    const dir = path.join(reportsDir, category);
    if (!fs.existsSync(dir)) continue;
    for (const filename of fs.readdirSync(dir).filter(name => name.endsWith('.md')).sort()) {
      const report = parseDailyTestReport(
        fs.readFileSync(path.join(dir, filename), 'utf8'),
        filename,
        category,
      );
      if (report) out.push(report);
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.category.localeCompare(b.category));
}

function main() {
  const reports = buildReports();
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(reports, null, 2) + '\n');
  console.log(`\n  wrote ${OUT_FILE} (${reports.length} reports)`);
  const testResults = buildTestResults();
  fs.mkdirSync(path.dirname(TEST_OUT_FILE), { recursive: true });
  fs.writeFileSync(TEST_OUT_FILE, JSON.stringify(testResults, null, 2) + '\n');
  console.log(`  wrote ${TEST_OUT_FILE} (${testResults.length} daily test reports)`);
  generateEvidence(reports, testResults, path.dirname(OUT_FILE));
  console.log('  wrote the benchmark archive, sitemap, llms.txt and api/v1/summary.json');
  const pdfInfo = generateTrustPdf(reports, testResults, PDF_OUT_FILE);
  console.log(`  wrote ${PDF_OUT_FILE} (${pdfInfo.pages} page(s), ${pdfInfo.bytes} bytes)`);
}

module.exports = {
  parseReport,
  parseNum,
  parseDurationMs,
  extractOps,
  extractVersion,
  buildReports,
  parseDailyTestReport,
  parseCaseRows,
  parseCaseSummary,
  buildTestResults,
};

if (require.main === module) main();
