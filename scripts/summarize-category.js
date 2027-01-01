'use strict';

// The PDF and the JSON summary must use the same day and counting rules.
// A suite can run multiple times. Count all runs, and count each case once
// using either the case rows or the aggregate table supplied by that run.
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
  let runsWithCases = 0;
  for (const s of sections) {
    const rows = s.cases || [];
    if (rows.length || s.case_count != null) runsWithCases++;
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
    runsWithCases,
  };
}

module.exports = { summarizeCategory };
