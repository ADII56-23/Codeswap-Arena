const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');
const { executeCode } = require('./judge0Service');
const { analyzeDebugFixes } = require('../utils/codeDiff');

/**
 * Runs automated evaluation against all hidden and public test cases for a debug submission
 * and tracks correct fixes, unresolved errors, completion status, and repair speed.
 */
async function runAutomatedEvaluation({
  debugSubmissionId,
  roundId,
  eventId,
  recipientParticipantId,
  correctedCode,
  originalCode,
  modifiedCode,
  totalInsertedErrors,
  timeTakenSeconds = 0,
  codeBlockId,
  language
}) {
  // 1. Fetch all test cases for this code block
  const testRes = await db.query(
    `SELECT * FROM test_cases WHERE code_block_id = $1 ORDER BY is_hidden ASC, created_at ASC`,
    [codeBlockId]
  );
  const testCases = testRes.rows;

  // 2. Fetch round scoring config (60 pts hidden test cases + 40 pts shown outputs, no bug explanation marks)
  const roundRes = await db.query(`SELECT scoring_config FROM rounds WHERE id = $1`, [roundId]);
  const scoringConfig = roundRes.rows[0]?.scoring_config || { hidden_tests: 60, shown_tests: 40 };
  const hiddenMax = parseFloat(scoringConfig.hidden_tests ?? scoringConfig.test_cases ?? 60);
  const shownMax = parseFloat(scoringConfig.shown_tests ?? scoringConfig.public_tests ?? 40);

  let passedCount = 0;
  let hiddenPassedCount = 0;
  let hiddenTotalCount = 0;
  let shownPassedCount = 0;
  let shownTotalCount = 0;
  const evaluationDetails = [];

  for (const tc of testCases) {
    const isHidden = Boolean(tc.is_hidden);
    if (isHidden) hiddenTotalCount++;
    else shownTotalCount++;

    try {
      const execResult = await executeCode({
        language,
        sourceCode: correctedCode,
        stdin: tc.input_data,
        timeLimitMs: 3000
      });

      const actualTrimmed = (execResult.stdout || '').trim();
      const expectedTrimmed = (tc.expected_output || '').trim();
      const isPassed = actualTrimmed === expectedTrimmed && execResult.status === 'Accepted';

      if (isPassed) {
        passedCount++;
        if (isHidden) hiddenPassedCount++;
        else shownPassedCount++;
      }

      evaluationDetails.push({
        testCaseId: tc.id,
        isPassed,
        actualOutput: actualTrimmed,
        executionTimeMs: execResult.execution_time_ms,
        errorMessage: isPassed ? null : (execResult.compile_output || execResult.stderr || `Expected "${expectedTrimmed}", received "${actualTrimmed}"`)
      });
    } catch (err) {
      evaluationDetails.push({
        testCaseId: tc.id,
        isPassed: false,
        actualOutput: '',
        executionTimeMs: 0,
        errorMessage: err.message
      });
    }
  }

  // Calculate automatic score:
  // - 60 points split evenly across all hidden test cases
  // - 40 points split evenly across all shown (public) test cases
  const totalTests = testCases.length;
  let hiddenScore = 0;
  let shownScore = 0;
  let autoScore = 0;

  if (hiddenTotalCount > 0 && shownTotalCount > 0) {
    hiddenScore = (hiddenPassedCount / hiddenTotalCount) * hiddenMax;
    shownScore = (shownPassedCount / shownTotalCount) * shownMax;
    autoScore = hiddenScore + shownScore;
  } else if (hiddenTotalCount > 0) {
    hiddenScore = (hiddenPassedCount / hiddenTotalCount) * (hiddenMax + shownMax);
    autoScore = hiddenScore;
  } else if (shownTotalCount > 0) {
    shownScore = (shownPassedCount / shownTotalCount) * (hiddenMax + shownMax);
    autoScore = shownScore;
  }

  const roundedAutoScore = Math.round(autoScore * 100) / 100;
  const roundedHiddenScore = Math.round(hiddenScore * 100) / 100;
  const roundedShownScore = Math.round(shownScore * 100) / 100;

  // Compute resolved vs unresolved error counts automatically
  const fixStats = analyzeDebugFixes({
    originalCode: originalCode || correctedCode,
    modifiedCode: modifiedCode || correctedCode,
    correctedCode,
    totalInsertedErrors: totalInsertedErrors || 1,
    testCasesPassed: passedCount,
    totalTestCases: totalTests
  });

  // 3. Upsert evaluation record (explanation_score is always 0.00)
  const evalId = uuidv4();
  const evalRes = await db.query(
    `INSERT INTO evaluations (
        id, debug_submission_id, round_id, event_id, participant_id,
        automated_score, organizer_score, explanation_score, total_score,
        test_cases_passed, total_test_cases,
        correct_fixes_count, unresolved_errors_count, total_inserted_errors,
        is_fully_fixed, time_taken_seconds, status
      )
     VALUES ($1, $2, $3, $4, $5, $6, 0.00, 0.00, $7, $8, $9, $10, $11, $12, $13, $14, 'completed')
     ON CONFLICT (round_id, participant_id) 
     DO UPDATE SET 
       debug_submission_id = EXCLUDED.debug_submission_id,
       automated_score = EXCLUDED.automated_score,
       explanation_score = 0.00,
       total_score = EXCLUDED.automated_score + evaluations.organizer_score,
       test_cases_passed = EXCLUDED.test_cases_passed,
       total_test_cases = EXCLUDED.total_test_cases,
       correct_fixes_count = EXCLUDED.correct_fixes_count,
       unresolved_errors_count = EXCLUDED.unresolved_errors_count,
       total_inserted_errors = EXCLUDED.total_inserted_errors,
       is_fully_fixed = EXCLUDED.is_fully_fixed,
       time_taken_seconds = EXCLUDED.time_taken_seconds,
       updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      evalId,
      debugSubmissionId,
      roundId,
      eventId,
      recipientParticipantId,
      roundedAutoScore,
      roundedAutoScore,
      passedCount,
      totalTests,
      fixStats.correctFixesCount,
      fixStats.unresolvedErrorsCount,
      fixStats.totalInsertedErrors,
      fixStats.isFullyFixed,
      timeTakenSeconds
    ]
  );

  const actualEvalId = evalRes.rows[0].id;

  // 4. Save evaluation details
  await db.query(`DELETE FROM evaluation_details WHERE evaluation_id = $1`, [actualEvalId]);
  for (const d of evaluationDetails) {
    await db.query(
      `INSERT INTO evaluation_details (id, evaluation_id, test_case_id, is_passed, actual_output, execution_time_ms, error_message)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [uuidv4(), actualEvalId, d.testCaseId, d.isPassed, d.actualOutput, d.executionTimeMs, d.errorMessage]
    );
  }

  return {
    evaluationId: actualEvalId,
    automatedScore: roundedAutoScore,
    totalScore: roundedAutoScore,
    hiddenScore: roundedHiddenScore,
    shownScore: roundedShownScore,
    hiddenPassedCount,
    hiddenTotalCount,
    shownPassedCount,
    shownTotalCount,
    testCasesPassed: passedCount,
    totalTestCases: totalTests,
    correctFixesCount: fixStats.correctFixesCount,
    unresolvedErrorsCount: fixStats.unresolvedErrorsCount,
    totalInsertedErrors: fixStats.totalInsertedErrors,
    isFullyFixed: fixStats.isFullyFixed,
    timeTakenSeconds,
    details: evaluationDetails
  };
}

module.exports = {
  runAutomatedEvaluation
};
