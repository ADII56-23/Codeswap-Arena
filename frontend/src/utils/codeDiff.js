/**
 * Client-side line diff analyzer mirroring backend/utils/codeDiff.js
 * for live error/change tracking inside BugIntroWorkspace.
 */

function normalizeLines(code) {
  return String(code || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+$/g, ''));
}

function buildLcsTable(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }
  return dp;
}

export function analyzeModifications(originalCode, modifiedCode) {
  const orig = normalizeLines(originalCode);
  const mod = normalizeLines(modifiedCode);
  const dp = buildLcsTable(orig, mod);

  const ops = [];
  let i = 0;
  let j = 0;
  while (i < orig.length && j < mod.length) {
    if (orig[i] === mod[j]) {
      ops.push({ type: 'equal', origLine: i + 1, modLine: j + 1, origText: orig[i], modText: mod[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'delete', origLine: i + 1, text: orig[i] });
      i++;
    } else {
      ops.push({ type: 'insert', modLine: j + 1, text: mod[j] });
      j++;
    }
  }
  while (i < orig.length) {
    ops.push({ type: 'delete', origLine: i + 1, text: orig[i] });
    i++;
  }
  while (j < mod.length) {
    ops.push({ type: 'insert', modLine: j + 1, text: mod[j] });
    j++;
  }

  const hunks = [];
  let current = null;
  for (const op of ops) {
    if (op.type === 'equal') {
      if (current) {
        hunks.push(current);
        current = null;
      }
    } else {
      if (!current) current = { deletes: [], inserts: [] };
      if (op.type === 'delete') current.deletes.push(op);
      else current.inserts.push(op);
    }
  }
  if (current) hunks.push(current);

  const meaningfulHunks = hunks
    .map((h) => ({
      deletes: h.deletes.filter((d) => d.text.trim() !== ''),
      inserts: h.inserts.filter((ins) => ins.text.trim() !== ''),
    }))
    .filter((h) => h.deletes.length > 0 || h.inserts.length > 0);

  let errorCount = 0;
  const changedLines = [];

  for (const h of meaningfulHunks) {
    const span = Math.max(h.deletes.length, h.inserts.length);
    errorCount += span;
    changedLines.push({
      original_lines: h.deletes.map((d) => d.origLine),
      modified_lines: h.inserts.map((ins) => ins.modLine),
      span,
    });
  }

  return {
    errorCount,
    changedLines,
    totalLines: mod.length,
  };
}
