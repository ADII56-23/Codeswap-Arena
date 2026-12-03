/**
 * Line-level LCS diff utility for tracking intentional errors/changes
 * and estimating resolved vs unresolved fixes.
 */

function normalizeLines(code) {
  return String(code || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/\s+$/g, ''));
}

/**
 * Computes LCS DP table for two line arrays.
 */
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

/**
 * Analyzes edits between originalCode and modifiedCode.
 * Returns count of modified/inserted/deleted lines grouped cleanly.
 */
function analyzeModifications(originalCode, modifiedCode) {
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

  // Group adjacent delete/insert operations into edit hunks
  const hunks = [];
  let current = null;
  for (const op of ops) {
    if (op.type === 'equal') {
      if (current) {
        hunks.push(current);
        current = null;
      }
    } else {
      if (!current) {
        current = { deletes: [], inserts: [] };
      }
      if (op.type === 'delete') current.deletes.push(op);
      else current.inserts.push(op);
    }
  }
  if (current) hunks.push(current);

  // Filter out pure blank-line additions/removals so harmless formatting newlines don't inflate count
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
    const origLines = h.deletes.map((d) => d.origLine);
    const modLines = h.inserts.map((ins) => ins.modLine);
    changedLines.push({
      original_lines: origLines,
      modified_lines: modLines,
      span,
      before: h.deletes.map((d) => d.text),
      after: h.inserts.map((ins) => ins.text),
    });
  }

  return {
    errorCount,
    changedLines,
    originalLineCount: orig.filter((l) => l.trim() !== '').length,
    modifiedLineCount: mod.filter((l) => l.trim() !== '').length,
  };
}

/**
 * Estimates resolved vs unresolved errors after debugging by comparing:
 * - automated test results
 * - whether sabotaged lines from modifiedCode remain in correctedCode
 */
function analyzeDebugFixes({ originalCode, modifiedCode, correctedCode, totalInsertedErrors, testCasesPassed, totalTestCases }) {
  const modAnalysis = analyzeModifications(originalCode, modifiedCode);
  const insertedCount = Math.max(1, totalInsertedErrors || modAnalysis.errorCount || 1);

  const isFullyFixed = totalTestCases > 0
    ? testCasesPassed === totalTestCases
    : analyzeModifications(originalCode, correctedCode).errorCount === 0;
  if (isFullyFixed) {
    return {
      totalInsertedErrors: insertedCount,
      correctFixesCount: insertedCount,
      unresolvedErrorsCount: 0,
      isFullyFixed: true,
    };
  }

  // Partial / incomplete fix: check how many sabotaged hunks were fixed/removed vs left intact in correctedCode
  const corrTrimmedLines = new Set(
    normalizeLines(correctedCode)
      .map((l) => l.trim())
      .filter(Boolean)
  );

  const remainAnalysis = analyzeModifications(originalCode, correctedCode);
  let unresolved = remainAnalysis.errorCount;

  // If correctedCode was left identical to modifiedCode, nothing was fixed
  if (normalizeLines(correctedCode).join('\n') === normalizeLines(modifiedCode).join('\n')) {
    unresolved = insertedCount;
  } else {
    // Check how many of the modified-only lines remain in correctedCode
    const origLineSet = new Set(normalizeLines(originalCode).map((l) => l.trim()).filter(Boolean));
    let untouchedBugs = 0;
    for (const hunk of modAnalysis.changedLines) {
      const injectedLines = hunk.after.map((l) => l.trim()).filter((l) => l && !origLineSet.has(l));
      const stillPresent = injectedLines.some((l) => corrTrimmedLines.has(l));
      if (stillPresent) untouchedBugs += hunk.span;
    }
    unresolved = Math.max(1, Math.min(insertedCount, Math.max(untouchedBugs, remainAnalysis.errorCount > 0 ? Math.min(insertedCount, remainAnalysis.errorCount) : 1)));
  }

  const correctFixes = Math.max(0, insertedCount - unresolved);
  return {
    totalInsertedErrors: insertedCount,
    correctFixesCount: correctFixes,
    unresolvedErrorsCount: unresolved,
    isFullyFixed: false,
  };
}

module.exports = {
  analyzeModifications,
  analyzeDebugFixes,
};
