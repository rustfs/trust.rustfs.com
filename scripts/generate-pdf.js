#!/usr/bin/env node
/**
 * Generate a clean, self-contained vector PDF verification report directly from
 * the real parsed reports.json and test-results.json data (no external deps).
 * Output: src/downloads/rustfs-trust-report.pdf
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { shortLabel } = require('../src/labels');

const PAGE_W = 595.28; // A4 portrait width (pt)
const PAGE_H = 841.89; // A4 portrait height (pt)
const MARGIN = 44;
const CONTENT_W = PAGE_W - MARGIN * 2;

function pdfEsc(str) {
  return String(str ?? '')
    .replace(/[^\x20-\x7E]/g, ch => ({
      '—': '-', '–': '-', '·': '-', '×': 'x', '±': '+/-', '©': '(c)', '→': '->', '←': '<-',
      '“': '"', '”': '"', '’': "'", '‘': "'",
    }[ch] || ' '))
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function fmtNum(v, digits = 1) {
  if (v == null || Number.isNaN(v)) return '-';
  return Number(v).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function sizeText(s) {
  return String(s || '').replace(/^(\d+(?:\.\d+)?)\s*(KiB|MiB|GiB)/i, '$1 $2');
}

function wrapText(text, maxChars) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    if (!line) {
      line = w;
    } else if (line.length + 1 + w.length <= maxChars) {
      line += ' ' + w;
    } else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines;
}

class PdfBuilder {
  constructor() {
    this.pages = [];
    this.cur = [];
    this.y = PAGE_H - MARGIN;
    this.newPage();
  }

  newPage() {
    if (this.cur.length) this.pages.push(this.cur.join('\n'));
    this.cur = [];
    this.y = PAGE_H - MARGIN;
    // Top subtle brand bar (Signal Blue #0062FF)
    this.rect(0, PAGE_H - 4, PAGE_W, 4, [0, 0.384, 1]);
  }

  ensureSpace(need) {
    if (this.y - need < MARGIN + 24) {
      this.newPage();
    }
  }

  rect(x, y, w, h, rgb) {
    this.cur.push(`q ${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f Q`);
  }

  strokeRect(x, y, w, h, rgb, lw = 0.6) {
    this.cur.push(`q ${lw} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S Q`);
  }

  hline(x, y, w, rgb = [0.86, 0.88, 0.90], lw = 0.6) {
    this.cur.push(`q ${lw} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x.toFixed(2)} ${y.toFixed(2)} m ${(x + w).toFixed(2)} ${y.toFixed(2)} l S Q`);
  }

  text(str, x, y, { font = 'F1', size = 10, rgb = [0.043, 0.055, 0.078], align = 'left' } = {}) {
    const clean = pdfEsc(str);
    let drawX = x;
    if (align === 'right') {
      const approxW = clean.length * size * (font === 'F3' ? 0.6 : 0.52);
      drawX = x - approxW;
    }
    this.cur.push(`BT /${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${drawX.toFixed(2)} ${y.toFixed(2)} Tm (${clean}) Tj ET`);
  }

  sectionHeader(num, title) {
    this.ensureSpace(44);
    this.y -= 10;
    this.text(`0${num}`, MARGIN, this.y, { font: 'F3', size: 9, rgb: [0, 0.384, 1] });
    this.text(title, MARGIN + 22, this.y, { font: 'F2', size: 13, rgb: [0.043, 0.055, 0.078] });
    this.y -= 7;
    this.hline(MARGIN, this.y, CONTENT_W, [0.86, 0.88, 0.90], 0.8);
    this.y -= 14;
  }

  paragraph(str, { size = 9.5, maxChars = 94, rgb = [0.259, 0.282, 0.325] } = {}) {
    const lines = wrapText(str, maxChars);
    for (const line of lines) {
      this.ensureSpace(14);
      this.text(line, MARGIN, this.y, { font: 'F1', size, rgb });
      this.y -= size + 4.5;
    }
  }

  kpiRow(items) {
    this.ensureSpace(58);
    const boxH = 50;
    const gap = 8;
    const w = (CONTENT_W - gap * (items.length - 1)) / items.length;
    const bottomY = this.y - boxH;
    items.forEach((item, idx) => {
      const x = MARGIN + idx * (w + gap);
      this.rect(x, bottomY, w, boxH, [0.957, 0.965, 0.976]);
      this.strokeRect(x, bottomY, w, boxH, [0.863, 0.878, 0.902], 0.7);
      this.rect(x, bottomY + boxH - 2.5, w, 2.5, item.accent || [0, 0.384, 1]);
      this.text(item.label.toUpperCase(), x + 8, bottomY + 34, { font: 'F3', size: 7, rgb: [0.353, 0.380, 0.427] });
      this.text(item.value, x + 8, bottomY + 17, { font: 'F3', size: 12.5, rgb: [0.043, 0.055, 0.078] });
      if (item.foot) {
        this.text(item.foot, x + 8, bottomY + 6, { font: 'F1', size: 7, rgb: [0.353, 0.380, 0.427] });
      }
    });
    this.y = bottomY - 14;
  }

  table(columns, rows) {
    const headerH = 20;
    const rowH = 17;
    this.ensureSpace(headerH + rowH * Math.min(rows.length, 4) + 12);

    const drawHeader = () => {
      const top = this.y;
      const bottom = top - headerH;
      this.rect(MARGIN, bottom, CONTENT_W, headerH, [0.957, 0.965, 0.976]);
      this.strokeRect(MARGIN, bottom, CONTENT_W, headerH, [0.863, 0.878, 0.902], 0.6);
      let x = MARGIN;
      for (const col of columns) {
        const tx = col.align === 'right' ? x + col.w - 6 : x + 6;
        this.text(col.label, tx, bottom + 7, {
          font: 'F3',
          size: 7.0,
          rgb: [0.353, 0.380, 0.427],
          align: col.align || 'left',
        });
        x += col.w;
      }
      this.y = bottom;
    };

    drawHeader();
    for (const row of rows) {
      if (this.y - rowH < MARGIN + 24) {
        this.newPage();
        drawHeader();
      }
      const bottom = this.y - rowH;
      this.hline(MARGIN, bottom, CONTENT_W, [0.863, 0.878, 0.902], 0.5);
      let x = MARGIN;
      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        const cell = String(row[i] ?? '-');
        const maxLen = Math.max(4, Math.floor((col.w - 10) / 4.8));
        const clipped = cell.length > maxLen ? cell.slice(0, maxLen - 2) + '..' : cell;
        const tx = col.align === 'right' ? x + col.w - 6 : x + 6;
        this.text(clipped, tx, bottom + 5.5, {
          font: col.mono ? 'F3' : 'F1',
          size: 8.2,
          rgb: col.rgb ? col.rgb(cell) : [0.043, 0.055, 0.078],
          align: col.align || 'left',
        });
        x += col.w;
      }
      this.y = bottom;
    }
    this.y -= 12;
  }

  finish() {
    if (this.cur.length) this.pages.push(this.cur.join('\n'));
    const total = this.pages.length;
    // Stamp footers on every page
    this.pages = this.pages.map((content, i) => {
      const footer = [
        `q 0.5 w 0.863 0.878 0.902 RG ${MARGIN} 32 m ${(PAGE_W - MARGIN).toFixed(2)} 32 l S Q`,
        `BT /F3 7.5 Tf 0.459 0.486 0.533 rg 1 0 0 1 ${MARGIN} 20 Tm (${pdfEsc('RustFS Trust Center - https://trust.rustfs.com - Apache License 2.0')}) Tj ET`,
        `BT /F3 7.5 Tf 0.459 0.486 0.533 rg 1 0 0 1 ${(PAGE_W - MARGIN - 46).toFixed(2)} 20 Tm (${pdfEsc(`Page ${i + 1} / ${total}`)}) Tj ET`,
      ].join('\n');
      return content + '\n' + footer;
    });

    const objects = [];
    const addObj = body => {
      objects.push(body);
      return objects.length;
    };

    const catalogId = addObj(''); // placeholder 1
    const pagesId = addObj('');   // placeholder 2
    const f1 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    const f2 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
    const f3 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>');

    const pageIds = [];
    for (const stream of this.pages) {
      const len = Buffer.byteLength(stream, 'utf8');
      const contentId = addObj(`<< /Length ${len} >>\nstream\n${stream}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] `
        + `/Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R /F3 ${f3} 0 R >> >> /Contents ${contentId} 0 R >>`,
      );
      pageIds.push(pageId);
    }

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

    let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const offsets = [0];
    for (let i = 0; i < objects.length; i++) {
      offsets.push(Buffer.byteLength(out, 'utf8'));
      out += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    }
    const xrefPos = Buffer.byteLength(out, 'utf8');
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
      out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
    return Buffer.from(out, 'utf8');
  }
}

function summarizeCategory(testResults, cat) {
  const list = testResults.filter(r => r.category === cat).sort((a, b) => b.date.localeCompare(a.date));
  const latest = list[0];
  if (!latest) return { days: 0, date: '-', suites: 0, pass: 0, fail: 0, casePass: 0, caseFail: 0, caseTotal: 0 };
  const sections = latest.sections || [];
  const bySuite = new Map();
  for (const s of sections) bySuite.set(s.suite, s);
  const latestSuites = [...bySuite.values()];
  let casePass = 0;
  let caseFail = 0;
  let caseTotal = 0;
  for (const s of sections) {
    const rows = s.cases || [];
    if (rows.length) {
      caseTotal += rows.length;
      casePass += rows.filter(c => c.status === 'PASS').length;
      caseFail += rows.filter(c => c.status === 'FAIL').length;
    } else if (s.case_count) {
      caseTotal += s.case_count;
      casePass += s.case_counts?.PASS || 0;
      caseFail += s.case_counts?.FAIL || 0;
    }
  }
  return {
    days: list.length,
    date: latest.date,
    suites: latestSuites.length,
    runs: sections.length,
    pass: latestSuites.filter(s => s.result === 'PASS').length,
    fail: latestSuites.filter(s => s.result === 'FAIL').length,
    runPass: sections.filter(s => s.result === 'PASS').length,
    runFail: sections.filter(s => s.result === 'FAIL').length,
    casePass,
    caseFail,
    caseOther: Math.max(0, caseTotal - casePass - caseFail),
    caseTotal,
  };
}

function generateTrustPdf(reports, testResults, outPath) {
  const pdf = new PdfBuilder();
  const nightlies = reports.filter(r => r.kind === 'nightly').sort((a, b) => a.date.localeCompare(b.date));
  const releases = reports.filter(r => r.kind === 'snapshot').sort((a, b) => a.date.localeCompare(b.date));
  const minio = reports.find(r => r.kind === 'minio') || null;
  const latestRustfs = nightlies[nightlies.length - 1] || releases[releases.length - 1] || reports[0] || null;

  const dates = [
    ...reports.map(r => r.date),
    ...testResults.map(r => r.date),
  ].filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const latestDate = dates[dates.length - 1] || new Date().toISOString().slice(0, 10);

  // Header block
  pdf.text('RUSTFS TRUST CENTER  |  PUBLIC VERIFICATION REPORT', MARGIN, pdf.y - 4, {
    font: 'F3', size: 8.5, rgb: [0, 0.384, 1],
  });
  pdf.text(`Published: ${latestDate}`, PAGE_W - MARGIN, pdf.y - 4, {
    font: 'F3', size: 8.5, rgb: [0.353, 0.380, 0.427], align: 'right',
  });
  pdf.y -= 28;

  pdf.text('Tested for Scale and Reliability Across', MARGIN, pdf.y, { font: 'F2', size: 20 });
  pdf.y -= 24;
  pdf.text('256 Nodes and 4,096 Drives', MARGIN, pdf.y, { font: 'F2', size: 20, rgb: [0, 0.384, 1] });
  pdf.y -= 18;

  pdf.paragraph(
    'Scale-qualified up to 256 nodes x 16 drives (4,096 drives) multi-pool clusters. Live verification tracks below compile daily public artifacts from github.com/rustfs/performance across Performance benchmarks (4x4 NVMe nightly & release), 33 cargo-fuzz harnesses, Jepsen consistency (including Hot Expansion Beta), Auto-testing, S3 Chaos, and Deterministic Simulation Testing (DST). Figures are reported as recorded without cross-hardware normalization.',
  );

  // Section 1: Scale & Overview KPIs
  pdf.sectionHeader(1, 'Scale Validation & Verification Tracks');
  pdf.kpiRow([
    { label: 'Scale Validated', value: '256 Nodes', foot: 'Distributed multi-pool cluster' },
    { label: 'Storage Tested', value: '4,096 Drives', foot: 'Erasure-coded durability' },
    { label: 'Warp Reports', value: String(reports.length), foot: `${nightlies.length} nightly, ${releases.length} release, ${minio ? 1 : 0} MinIO` },
    { label: 'Fuzz Targets', value: '33 Targets', foot: 'cargo-fuzz in rustfs/rustfs' },
  ]);

  // Section 2: Latest Warp Performance Summary
  pdf.sectionHeader(2, `Latest Performance Summary (${latestRustfs ? shortLabel(latestRustfs) : 'N/A'})`);
  if (latestRustfs) {
    const get1m = latestRustfs.get.find(r => r.size === '1MiB');
    const getPeak = latestRustfs.get.reduce((best, r) => (r.throughput_mib > (best?.throughput_mib || 0) ? r : best), null);
    const putPeak = latestRustfs.put.reduce((best, r) => (r.throughput_mib > (best?.throughput_mib || 0) ? r : best), null);
    const minioGet1m = minio?.get.find(r => r.size === '1MiB');

    pdf.kpiRow([
      {
        label: '1 MiB GET',
        value: `${fmtNum(get1m?.throughput_mib, 0)} MiB/s`,
        foot: `P99 ${fmtNum(get1m?.p99_ms, 1)} ms (${shortLabel(latestRustfs)})`,
      },
      {
        label: 'Peak GET',
        value: `${fmtNum(getPeak?.throughput_mib, 0)} MiB/s`,
        foot: getPeak ? `At ${sizeText(getPeak.size)}` : '-',
      },
      {
        label: 'Peak PUT',
        value: `${fmtNum(putPeak?.throughput_mib, 0)} MiB/s`,
        foot: putPeak ? `At ${sizeText(putPeak.size)}` : '-',
      },
      {
        label: 'MinIO 1 MiB GET',
        value: `${fmtNum(minioGet1m?.throughput_mib, 0)} MiB/s`,
        foot: minio ? `Reference (${minio.date})` : 'No baseline',
        accent: [0, 0.682, 0.682],
      },
    ]);

    const sizes = latestRustfs.get.map(r => r.size);
    const benchRows = sizes.map(sz => {
      const rg = latestRustfs.get.find(r => r.size === sz);
      const rp = latestRustfs.put.find(r => r.size === sz);
      const mg = minio?.get.find(r => r.size === sz);
      const mp = minio?.put.find(r => r.size === sz);
      return [
        sizeText(sz),
        fmtNum(rg?.throughput_mib, 2),
        fmtNum(rg?.p99_ms, 1),
        fmtNum(rp?.throughput_mib, 2),
        fmtNum(rp?.p99_ms, 1),
        fmtNum(mg?.throughput_mib, 2),
        fmtNum(mp?.throughput_mib, 2),
      ];
    });
    pdf.table(
      [
        { label: 'OBJECT SIZE', w: 62, mono: true },
        { label: 'GET MiB/s', w: 72, align: 'right', mono: true },
        { label: 'GET P99 ms', w: 68, align: 'right', mono: true },
        { label: 'PUT MiB/s', w: 72, align: 'right', mono: true },
        { label: 'PUT P99 ms', w: 68, align: 'right', mono: true },
        { label: 'MinIO GET MiB/s', w: 82, align: 'right', mono: true },
        { label: 'MinIO PUT MiB/s', w: 83.28, align: 'right', mono: true },
      ],
      benchRows,
    );
    pdf.paragraph(
      `Source: reports/${latestRustfs.id}.md${minio ? ` and reports/${minio.id}.md` : ''}. Concurrency: ${latestRustfs.config?.concurrency || 64}, Duration: ${latestRustfs.config?.duration || '5m'} per round, Tool: ${latestRustfs.tool || 'warp'}.`,
      { size: 8.2, maxChars: 108, rgb: [0.353, 0.380, 0.427] },
    );
  }

  // Section 3: Daily Reliability & Chaos Suites
  const jepsen = summarizeCategory(testResults, 'jespen');
  const dst = summarizeCategory(testResults, 'dst');
  const ft = summarizeCategory(testResults, 'ft');
  const pf = summarizeCategory(testResults, 'pf');

  const jepsenCasesSummary = jepsen.caseOther > 0
    ? `${jepsen.casePass} PASS, ${jepsen.caseFail} FAIL, ${jepsen.caseOther} OTHER (${jepsen.caseTotal})`
    : `${jepsen.casePass} PASS, ${jepsen.caseFail} FAIL (${jepsen.caseTotal})`;

  pdf.sectionHeader(3, 'Daily Reliability Suites (Jepsen, Auto-testing, S3 Chaos & DST)');
  pdf.table(
    [
      { label: 'TRACK', w: 120 },
      { label: 'LATEST DATE', w: 70, mono: true },
      { label: 'DAYS', w: 36, align: 'right', mono: true },
      { label: 'SUITE OUTCOME', w: 102, mono: true },
      { label: 'CASE SUMMARY', w: 179.28, mono: true },
    ],
    [
      [
        'Jepsen (expansion)',
        jepsen.date,
        String(jepsen.days),
        `${jepsen.pass} PASS / ${jepsen.fail} FAIL`,
        jepsenCasesSummary,
      ],
      [
        'Auto-testing (FT)',
        ft.date,
        String(ft.days),
        `${ft.suites} subsystems`,
        `${ft.pass} PASS / ${ft.fail} FAIL latest`,
      ],
      [
        'Auto-testing (PF)',
        pf.date,
        String(pf.days),
        `${pf.runPass}/${pf.runs} runs PASS`,
        'Warp lifecycle verified',
      ],
      [
        'S3 Chaos (K8s)',
        'Active CLI',
        '-',
        '6 fault domains',
        'github.com/rustfs/s3chaos',
      ],
      [
        'DST (ecstore)',
        dst.date,
        String(dst.days),
        `${dst.runPass}/${dst.runs} runs PASS`,
        `${dst.casePass}/${dst.caseTotal} cases PASS`,
      ],
    ],
  );

  // Section 4: Continuous Fuzzing & Sources
  pdf.sectionHeader(4, 'Continuous Fuzzing & Public Verification Sources');
  pdf.paragraph(
    'RustFS maintains 33 standalone cargo-fuzz targets under github.com/rustfs/rustfs/tree/main/fuzz/fuzz_targets covering S3 HTTP/XML/Select parsing, SigV4 authentication, IAM/bucket policy ingress, KMS envelopes, bitrot framing, erasure range decoding, filemeta decoding, delete quorum logs, path containment, archive extraction, and heal admission.',
  );
  pdf.table(
    [
      { label: 'REPOSITORY', w: 190, mono: true },
      { label: 'SCOPE', w: 317.28 },
    ],
    [
      ['github.com/rustfs/rustfs', 'Core Rust S3 object store + 33 cargo-fuzz targets'],
      ['github.com/rustfs/jepsen', 'Jepsen distributed consistency & expansion-gate verifier'],
      ['github.com/rustfs/performance', 'Warp benchmark reports & trust.rustfs.com source'],
      ['github.com/rustfs/s3chaos', 'Kubernetes Chaos Mesh & device-mapper fault injection'],
      ['github.com/rustfs/dst', 'Deterministic Simulation Testing (production-ecstore)'],
      ['github.com/rustfs/auto-testing', 'Automated functional & performance CI test suites'],
    ],
  );

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const buf = pdf.finish();
  fs.writeFileSync(outPath, buf);
  return { bytes: buf.length, pages: pdf.pages.length };
}

module.exports = { generateTrustPdf };

if (require.main === module) {
  const reports = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'reports.json'), 'utf8'));
  const testResults = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'src', 'test-results.json'), 'utf8'));
  const out = path.join(__dirname, '..', 'src', 'downloads', 'rustfs-trust-report.pdf');
  const info = generateTrustPdf(reports, testResults, out);
  console.log(`  wrote ${out} (${info.pages} page(s), ${info.bytes} bytes)`);
}
