const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');
const { success, error } = require('../utils/response');
const { runAutomatedEvaluation } = require('../services/evaluationService');
const { emitToContest, emitToUser } = require('../socket/socketManager');
const { logAudit } = require('../utils/auditLogger');
const { analyzeModifications } = require('../utils/codeDiff');
const { computeServerRemainingSeconds } = require('../utils/roundTimer');

// GET /api/student/my-task (Fetches active assignment or anonymous swapped code)
async function getMyTask(req, res) {
  try {
    const participantId = req.user.participantId || req.user.id;
    const eventId = req.user.eventId;

    if (!eventId || !participantId) {
      return success(res, {
        phase: 'no_contest',
        participantMeta: {
          display_name: req.user.name,
          preferred_language: req.user.preferredLanguage || 'python',
        },
        message: 'You are not in an active contest yet. Join a contest using a Contest Code or PIN to enter the arena.'
      });
    }

    // 0. Check participant elimination status & contest language settings
    const pRes = await db.query(
      `SELECT p.id, p.display_name, p.preferred_language, p.is_eliminated, p.eliminated_round, e.max_errors_per_submission, e.allowed_languages
       FROM participants p
       JOIN events e ON p.event_id = e.id
       WHERE p.id = $1`,
      [participantId]
    );
    const participantMeta = pRes.rows[0] || {};
    const allowedLanguages = Array.isArray(participantMeta.allowed_languages) && participantMeta.allowed_languages.length > 0
      ? participantMeta.allowed_languages.map((l) => String(l).toLowerCase())
      : ['python', 'javascript', 'cpp', 'java', 'c'];

    // Discover which languages actually have organizer-configured code blocks in this contest
    const langBlocksRes = await db.query(
      `SELECT DISTINCT LOWER(language) as language
       FROM code_blocks
       WHERE COALESCE(is_archived, FALSE) = FALSE
         AND (event_id = $1 OR EXISTS (SELECT 1 FROM contest_code_blocks ccb WHERE ccb.event_id = $1 AND ccb.code_block_id = code_blocks.id))`,
      [eventId]
    );
    const configuredLangSet = new Set(langBlocksRes.rows.map((r) => r.language));
    const availableLanguages = allowedLanguages.filter((l) => configuredLangSet.has(l));
    for (const l of configuredLangSet) {
      if (!availableLanguages.includes(l)) availableLanguages.push(l);
    }

    // 1. Get active round for this contest (or latest completed if all done)
    let roundRes = await db.query(
      `SELECT * FROM rounds 
       WHERE event_id = $1 AND status != 'completed' 
       ORDER BY round_number ASC LIMIT 1`,
      [eventId]
    );

    if (roundRes.rows.length === 0) {
      return success(res, { phase: 'idle', participantMeta, message: 'All rounds completed! Check Results & Leaderboard.' });
    }

    const round = roundRes.rows[0];
    if (participantMeta.is_eliminated) {
      return success(res, {
        phase: 'eliminated',
        round,
        participantMeta,
        message: `Your team concluded the tournament in Round ${participantMeta.eliminated_round || round.round_number}.`
      });
    }

    // Compute authoritative server remaining seconds (shared formula with organizer view)
    const now = new Date();
    const serverRemainingSeconds = computeServerRemainingSeconds(round, now);
    const roundWithTimer = {
      ...round,
      max_errors: round.max_errors || participantMeta.max_errors_per_submission || 6,
      server_remaining_seconds: serverRemainingSeconds,
      server_time: now.toISOString()
    };

    // Phase A1: Round is still in Preparation (organizer has not started Bug Introduction yet)
    if (round.status === 'preparation') {
      const assignCheckRes = await db.query(
        `SELECT ca.id, ca.is_locked FROM code_assignments ca WHERE ca.round_id = $1 AND ca.participant_id = $2`,
        [round.id, participantId]
      );
      const hasAssignment = assignCheckRes.rows.length > 0;
      return success(res, {
        phase: 'preparation',
        round: roundWithTimer,
        participantMeta,
        allowed_languages: allowedLanguages,
        available_languages: availableLanguages,
        hasAssignment,
        isLocked: Boolean(assignCheckRes.rows[0]?.is_locked),
        message: hasAssignment
          ? 'Your challenge is ready. Waiting for the organizer to start Bug Introduction.'
          : 'Waiting for the organizer to assign a challenge and start the round.'
      });
    }

const fetchAssignedBugIntroTask = async (roundId, participantId) => {
  const assignRes = await db.query(
    `SELECT ca.*, cb.title, cb.description, cb.language, cb.difficulty, cb.original_code, cb.input_format, cb.expected_output, cb.time_limit_ms, cb.problem_group_id
     FROM code_assignments ca
     JOIN code_blocks cb ON ca.code_block_id = cb.id
     WHERE ca.round_id = $1 AND ca.participant_id = $2`,
    [roundId, participantId]
  );

  if (assignRes.rows.length === 0) {
    return { task: null, existingSubmission: null };
  }

  const assignment = assignRes.rows[0];
  const testRes = await db.query(
    `SELECT id, input_data, expected_output, marks FROM test_cases WHERE code_block_id = $1 AND is_hidden = FALSE`,
    [assignment.code_block_id]
  );
  const subRes = await db.query(
    `SELECT * FROM modification_submissions WHERE round_id = $1 AND participant_id = $2`,
    [roundId, participantId]
  );

  return {
    task: {
      assignment_id: assignment.id,
      code_block_id: assignment.code_block_id,
      problem_group_id: assignment.problem_group_id || null,
      is_locked: Boolean(assignment.is_locked),
      title: assignment.title,
      description: assignment.description,
      language: assignment.language,
      difficulty: assignment.difficulty,
      original_code: assignment.original_code,
      input_format: assignment.input_format,
      expected_output: assignment.expected_output,
      public_test_cases: testRes.rows
    },
    existingSubmission: subRes.rows[0] || null
  };
};

// Phase A2: Bug Introduction (only show question if organizer explicitly assigned it)
    if (round.status === 'bug_introduction') {
      const { task, existingSubmission } = await fetchAssignedBugIntroTask(round.id, participantId);

      if (!task) {
        return success(res, {
          phase: 'unassigned',
          round: roundWithTimer,
          participantMeta,
          allowed_languages: allowedLanguages,
          available_languages: availableLanguages,
          message: 'Organizer has not assigned a code challenge to you yet.'
        });
      }

      return success(res, {
        phase: 'bug_introduction',
        round: roundWithTimer,
        participantMeta,
        allowed_languages: allowedLanguages,
        available_languages: availableLanguages,
        task,
        existingSubmission
      });
    }

    // Phase B: Submission Locked or Swap Configuration
    if (round.status === 'submission_locked' || round.status === 'swap_configuration') {
      const { task, existingSubmission } = await fetchAssignedBugIntroTask(round.id, participantId);
      return success(res, {
        phase: 'waiting_for_swaps',
        round: roundWithTimer,
        participantMeta,
        allowed_languages: allowedLanguages,
        available_languages: availableLanguages,
        task,
        existingSubmission,
        message: 'Swapping in progress. Organizer is currently preparing and publishing anonymous code swaps.'
      });
    }

    // Phase C: Debugging (Anonymous Swapped Code)
    if (round.status === 'debugging') {
      const swapRes = await db.query(
        `SELECT 
          sa.id as swap_assignment_id,
          sa.round_id,
          sa.event_id,
          sa.is_organizer_fallback,
          COALESCE(sa.custom_buggy_code, ms.modified_code) as modified_code,
          COALESCE(sa.custom_error_count, ms.error_count, 1) as inserted_errors_count,
          COALESCE(sa.code_block_id, ms.code_block_id) as code_block_id,
          cb.title,
          cb.description,
          cb.language,
          cb.input_format,
          cb.expected_output,
          cb.time_limit_ms
         FROM swap_assignments sa
         LEFT JOIN modification_submissions ms ON sa.modification_submission_id = ms.id
         JOIN code_blocks cb ON COALESCE(sa.code_block_id, ms.code_block_id) = cb.id
         WHERE sa.round_id = $1 AND sa.recipient_participant_id = $2 AND sa.is_published = TRUE`,
        [round.id, participantId]
      );

      if (swapRes.rows.length === 0) {
        return success(res, {
          phase: 'unassigned_swap',
          round: roundWithTimer,
          participantMeta,
          message: 'No code swap assigned to you in this round.'
        });
      }

      const swapData = swapRes.rows[0];

      // Fetch public test cases ONLY
      const testRes = await db.query(
        `SELECT id, input_data, expected_output, marks FROM test_cases WHERE code_block_id = $1 AND is_hidden = FALSE`,
        [swapData.code_block_id]
      );

      // Check if debugging solution already submitted
      const debugSubRes = await db.query(
        `SELECT ds.*, ev.test_cases_passed, ev.total_test_cases, ev.correct_fixes_count, ev.unresolved_errors_count, ev.is_fully_fixed
         FROM debug_submissions ds
         LEFT JOIN evaluations ev ON ev.debug_submission_id = ds.id
         WHERE ds.round_id = $1 AND ds.recipient_participant_id = $2`,
        [round.id, participantId]
      );

      return success(res, {
        phase: 'debugging',
        round: roundWithTimer,
        participantMeta,
        task: {
          swap_assignment_id: swapData.swap_assignment_id,
          code_block_id: swapData.code_block_id,
          anonymous_challenge_id: `CHAL-${swapData.code_block_id.slice(0, 8).toUpperCase()}`,
          title: swapData.title,
          description: swapData.description,
          language: swapData.language,
          inserted_errors_count: swapData.inserted_errors_count || 1,
          received_buggy_code: swapData.modified_code, // SENDER IDENTITY FULLY ANONYMIZED
          input_format: swapData.input_format,
          expected_output: swapData.expected_output,
          public_test_cases: testRes.rows
        },
        existingSubmission: debugSubRes.rows[0] || null
      });
    }

    // Phase D: Evaluation, Results, Completed
    const phaseDSubRes = await db.query(
      `SELECT ds.id, ds.round_id, ds.time_taken_seconds, ds.submission_time,
              ev.test_cases_passed, ev.total_test_cases, ev.correct_fixes_count, ev.unresolved_errors_count, ev.is_fully_fixed
       FROM debug_submissions ds
       LEFT JOIN evaluations ev ON ev.debug_submission_id = ds.id
       WHERE ds.round_id = $1 AND ds.recipient_participant_id = $2`,
      [round.id, participantId]
    );

    let existingSubmission = phaseDSubRes.rows[0] || null;
    if (!existingSubmission) {
      // Fallback total test cases count if student had a swap assignment but didn't submit before round ended
      const fallbackTcRes = await db.query(
        `SELECT COUNT(tc.id)::int as total_test_cases
         FROM swap_assignments sa
         LEFT JOIN modification_submissions ms ON sa.modification_submission_id = ms.id
         JOIN test_cases tc ON tc.code_block_id = COALESCE(sa.code_block_id, ms.code_block_id)
         WHERE sa.round_id = $1 AND sa.recipient_participant_id = $2`,
        [round.id, participantId]
      );
      if ((fallbackTcRes.rows[0]?.total_test_cases || 0) > 0) {
        existingSubmission = {
          test_cases_passed: 0,
          total_test_cases: fallbackTcRes.rows[0].total_test_cases,
          is_fully_fixed: false,
          time_taken_seconds: 0,
        };
      }
    }

    return success(res, {
      phase: round.status,
      round: roundWithTimer,
      participantMeta,
      existingSubmission,
      message: `Round is currently in ${round.status} phase.`
    });
  } catch (err) {
    console.error('[Get My Task Error]:', err);
    return error(res, 'Failed to fetch student task.', 500, err.message);
  }
}

// POST /api/submissions/modify (Submit Modified Buggy Code)
async function submitModifiedCode(req, res) {
  try {
    const participantId = req.user.participantId || req.user.id;
    const eventId = req.user.eventId;
    const { round_id, code_block_id, modified_code, auto_submitted = false } = req.body;

    if (!round_id || !code_block_id || (!auto_submitted && !modified_code)) {
      return error(res, 'Round ID, Code Block ID, and Modified Code are required.', 400);
    }

    // Check round state
    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [round_id]);
    if (roundRes.rows.length === 0) return error(res, 'Round not found.', 404);
    const round = roundRes.rows[0];

    if (round.status !== 'bug_introduction') {
      return error(res, `Bug submissions are not accepted. Round status is '${round.status}'.`, 400);
    }

    // Check timer deadline (paused rounds use frozen remaining time; auto-submit gets 120s network grace window)
    if (round.bug_intro_start_time) {
      const remaining = computeServerRemainingSeconds(round, new Date());
      if (remaining <= 0 && !round.timer_paused_at) {
        const elapsed = Math.floor((new Date() - new Date(round.bug_intro_start_time)) / 1000);
        const totalSeconds = (round.bug_intro_duration_minutes || 20) * 60;
        const graceSeconds = auto_submitted ? 120 : 10;
        if (elapsed > totalSeconds + graceSeconds) {
          return error(res, 'Submission deadline has passed for the Bug Introduction stage.', 403);
        }
      }
    }

    // Fetch original code and max error limit
    const blockRes = await db.query(`SELECT original_code FROM code_blocks WHERE id = $1`, [code_block_id]);
    if (blockRes.rows.length === 0) return error(res, 'Code challenge not found.', 404);
    const originalCode = blockRes.rows[0].original_code;
    const finalModifiedCode = modified_code && String(modified_code).length > 0 ? modified_code : originalCode;

    const eventRes = await db.query(`SELECT max_errors_per_submission FROM events WHERE id = $1`, [eventId]);
    const maxErrors = round.max_errors || eventRes.rows[0]?.max_errors_per_submission || 6;

    // Analyze diff between original code and modified code
    const diffAnalysis = analyzeModifications(originalCode, finalModifiedCode);
    if (!auto_submitted && diffAnalysis.errorCount < 1) {
      return error(res, 'You must introduce at least 1 intentional error/change before submitting.', 400);
    }
    if (!auto_submitted && diffAnalysis.errorCount > maxErrors) {
      return error(
        res,
        `Too many modifications detected (${diffAnalysis.errorCount} changes). Maximum ${maxErrors} intentional errors/changes are allowed.`,
        400
      );
    }

    const subId = uuidv4();
    await db.query(
      `INSERT INTO modification_submissions (id, round_id, event_id, participant_id, code_block_id, modified_code, error_count, changed_lines, submission_time)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
       ON CONFLICT (round_id, participant_id)
       DO UPDATE SET 
         modified_code = EXCLUDED.modified_code,
         error_count = EXCLUDED.error_count,
         changed_lines = EXCLUDED.changed_lines,
         submission_time = CURRENT_TIMESTAMP`,
      [subId, round_id, eventId, participantId, code_block_id, finalModifiedCode, diffAnalysis.errorCount, JSON.stringify(diffAnalysis.changedLines)]
    );

    await saveGameHistorySnapshot({
      participantId,
      eventId,
      roundId: round_id,
      codeBlockId: code_block_id,
      stageStatus: 'bug_introduced',
    });

    emitToContest(eventId, 'participant_submitted', {
      roundId: round_id,
      participantId,
      stage: 'bug_introduction',
      errorCount: diffAnalysis.errorCount
    });

    return success(res, {
      submission_id: subId,
      error_count: diffAnalysis.errorCount,
      max_errors: maxErrors,
      changed_lines: diffAnalysis.changedLines,
      auto_submitted: Boolean(auto_submitted)
    }, auto_submitted
      ? 'Time out!! Submitted automatically.'
      : `Buggy code submitted (${diffAnalysis.errorCount}/${maxErrors} changes recorded)!`);
  } catch (err) {
    console.error('[Submit Modified Code Error]:', err);
    return error(res, 'Failed to submit modified code.', 500, err.message);
  }
}

// POST /api/submissions/debug (Submit Debugging Solution)
async function submitDebuggingSolution(req, res) {
  try {
    const participantId = req.user.participantId || req.user.id;
    const eventId = req.user.eventId;
    const { swap_assignment_id, round_id, code_block_id, corrected_code, bug_explanation, language, auto_submitted = false } = req.body;

    if (!swap_assignment_id || !round_id || (!auto_submitted && !corrected_code)) {
      return error(res, 'Swap Assignment ID, Round ID, and Corrected Code are required.', 400);
    }

    // Check round state
    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [round_id]);
    if (roundRes.rows.length === 0) return error(res, 'Round not found.', 404);
    const round = roundRes.rows[0];

    if (round.status !== 'debugging') {
      return error(res, `Debugging submissions are closed. Round status is '${round.status}'.`, 400);
    }

    // Calculate elapsed repair time in seconds (respecting paused intervals)
    let timeTakenSeconds = 1;
    if (round.debug_start_time) {
      const now = new Date();
      const totalSeconds = (round.debug_duration_minutes || 25) * 60;
      const remaining = computeServerRemainingSeconds(round, now);
      if (remaining <= 0 && !round.timer_paused_at) {
        const elapsed = Math.floor((now - new Date(round.debug_start_time)) / 1000);
        const graceSeconds = auto_submitted ? 120 : 15;
        if (elapsed > totalSeconds + graceSeconds) {
          return error(res, 'Submission deadline has passed for the Debugging stage.', 403);
        }
      }
      timeTakenSeconds = Math.max(1, Math.min(totalSeconds - remaining, totalSeconds));
    }

    // Fetch swap & original code info to measure correct fixes vs unresolved errors
    const swapContextRes = await db.query(
      `SELECT
        COALESCE(sa.custom_buggy_code, ms.modified_code) as modified_code,
        COALESCE(sa.custom_error_count, ms.error_count, 1) as error_count,
        cb.original_code,
        cb.language as block_language
       FROM swap_assignments sa
       LEFT JOIN modification_submissions ms ON sa.modification_submission_id = ms.id
       JOIN code_blocks cb ON COALESCE(sa.code_block_id, ms.code_block_id) = cb.id
       WHERE sa.id = $1`,
      [swap_assignment_id]
    );
    const swapContext = swapContextRes.rows[0] || {};
    const finalCorrectedCode =
      corrected_code && String(corrected_code).length > 0
        ? corrected_code
        : swapContext.modified_code || '';

    const debugSubId = uuidv4();
    const upsertDebugRes = await db.query(
      `INSERT INTO debug_submissions (id, swap_assignment_id, round_id, event_id, recipient_participant_id, corrected_code, bug_explanation, time_taken_seconds, submission_time)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
       ON CONFLICT (round_id, recipient_participant_id)
       DO UPDATE SET 
         corrected_code = EXCLUDED.corrected_code,
         bug_explanation = EXCLUDED.bug_explanation,
         time_taken_seconds = EXCLUDED.time_taken_seconds,
         submission_time = CURRENT_TIMESTAMP
       RETURNING id`,
      [debugSubId, swap_assignment_id, round_id, eventId, participantId, finalCorrectedCode, bug_explanation || null, timeTakenSeconds]
    );
    const actualDebugSubId = upsertDebugRes.rows[0]?.id || debugSubId;

    // Run automated evaluation against hidden test cases + diff error tracking
    let evalSummary = null;
    try {
      evalSummary = await runAutomatedEvaluation({
        debugSubmissionId: actualDebugSubId,
        roundId: round_id,
        eventId,
        recipientParticipantId: participantId,
        correctedCode: finalCorrectedCode,
        originalCode: swapContext.original_code,
        modifiedCode: swapContext.modified_code,
        totalInsertedErrors: swapContext.error_count || 1,
        timeTakenSeconds,
        codeBlockId: code_block_id,
        language: language || swapContext.block_language || 'python'
      });
    } catch (evalErr) {
      console.error('[Automated Evaluation Background Error]:', evalErr.message);
    }

    await saveGameHistorySnapshot({
      participantId,
      eventId,
      roundId: round_id,
      codeBlockId: code_block_id,
      totalScore: evalSummary?.totalScore ?? null,
      testCasesPassed: evalSummary?.testCasesPassed ?? 0,
      totalTestCases: evalSummary?.totalTestCases ?? 0,
      isFullyFixed: evalSummary?.isFullyFixed ?? false,
      timeTakenSeconds,
      stageStatus: evalSummary ? 'evaluated' : 'debug_submitted',
    });

    emitToContest(eventId, 'participant_submitted', {
      roundId: round_id,
      participantId,
      stage: 'debugging',
      timeTakenSeconds
    });

    return success(res, {
      submission_id: actualDebugSubId,
      time_taken_seconds: timeTakenSeconds,
      evaluation: evalSummary
    }, 'Debugging solution submitted and evaluated successfully!');
  } catch (err) {
    console.error('[Submit Debugging Solution Error]:', err);
    return error(res, 'Failed to submit debugging solution.', 500, err.message);
  }
}

// GET /api/student/my-results
async function getMyResults(req, res) {
  try {
    const participantId = req.user.participantId || req.user.id;
    const eventId = req.user.eventId;

    if (!eventId || !participantId) {
      return success(res, { results: [] });
    }

    const result = await db.query(
      `SELECT 
        ev.*,
        r.round_number,
        r.round_name,
        ds.bug_explanation,
        ds.submission_time
       FROM evaluations ev
       JOIN rounds r ON ev.round_id = r.id
       LEFT JOIN debug_submissions ds ON ev.debug_submission_id = ds.id
       WHERE ev.participant_id = $1 AND ev.event_id = $2
       ORDER BY r.round_number ASC`,
      [participantId, eventId]
    );

    return success(res, { results: result.rows });
  } catch (err) {
    console.error('[Get My Results Error]:', err);
    return error(res, 'Failed to fetch participant results.', 500, err.message);
  }
}

// POST /api/student/change-language (Switch participant preferred language & load organizer's question for that language)
async function changeParticipantLanguage(req, res) {
  try {
    const participantId = req.user.participantId || req.user.id;
    const eventId = req.user.eventId;
    const targetLang = String(req.body?.language || '').trim().toLowerCase();

    if (!eventId || !participantId) {
      return error(res, 'Join a contest first before switching contest challenge language.', 400);
    }

    if (!targetLang) {
      return error(res, 'Programming language is required.', 400);
    }

    const pRes = await db.query(
      `SELECT p.id, p.is_eliminated, e.allowed_languages
       FROM participants p
       JOIN events e ON p.event_id = e.id
       WHERE p.id = $1 AND p.event_id = $2`,
      [participantId, eventId]
    );
    if (pRes.rows.length === 0) return error(res, 'Participant not found.', 404);
    const participant = pRes.rows[0];
    if (participant.is_eliminated) {
      return error(res, 'Eliminated participants cannot switch languages.', 403);
    }

    const allowedLangs = Array.isArray(participant.allowed_languages) && participant.allowed_languages.length > 0
      ? participant.allowed_languages.map((l) => String(l).toLowerCase())
      : ['python', 'javascript', 'cpp', 'java', 'c'];

    if (!allowedLangs.includes(targetLang)) {
      return error(res, `Language '${targetLang}' is not enabled for this contest.`, 400);
    }

    const roundRes = await db.query(
      `SELECT * FROM rounds WHERE event_id = $1 AND status != 'completed' ORDER BY round_number ASC LIMIT 1`,
      [eventId]
    );
    if (roundRes.rows.length === 0) {
      return error(res, 'No active round found.', 400);
    }
    const round = roundRes.rows[0];

    if (round.status !== 'preparation' && round.status !== 'bug_introduction') {
      return error(res, `Cannot switch language while round is in '${round.status}' stage.`, 400);
    }

    // Prevent switching after submitting modified code
    const existingSub = await db.query(
      `SELECT id FROM modification_submissions WHERE round_id = $1 AND participant_id = $2`,
      [round.id, participantId]
    );
    if (existingSub.rows.length > 0) {
      return error(res, 'You have already submitted your modified code for this round.', 400);
    }

    // Inspect current assignment (if any) for problem_group_id / lock check
    const curAssignRes = await db.query(
      `SELECT ca.id, ca.is_locked, cb.problem_group_id, cb.title
       FROM code_assignments ca
       JOIN code_blocks cb ON ca.code_block_id = cb.id
       WHERE ca.round_id = $1 AND ca.participant_id = $2`,
      [round.id, participantId]
    );
    const curAssign = curAssignRes.rows[0] || null;
    if (curAssign?.is_locked) {
      return error(res, 'Your challenge assignment has been locked by the organizer.', 403);
    }

    // If organizer has not assigned a challenge yet, save preferred_language only without auto-assigning a block
    if (!curAssign) {
      await db.query(
        `UPDATE participants SET preferred_language = $1 WHERE id = $2`,
        [targetLang, participantId]
      );
      return getMyTask(req, res);
    }

    // Find matching organizer code_block for targetLang:
    // 1. Same problem_group_id
    let targetBlock = null;
    if (curAssign?.problem_group_id) {
      const groupRes = await db.query(
        `SELECT * FROM code_blocks
         WHERE COALESCE(is_archived, FALSE) = FALSE
           AND (event_id = $1 OR EXISTS (SELECT 1 FROM contest_code_blocks ccb WHERE ccb.event_id = $1 AND ccb.code_block_id = code_blocks.id))
           AND problem_group_id = $2
           AND LOWER(language) = $3
         LIMIT 1`,
        [eventId, curAssign.problem_group_id, targetLang]
      );
      targetBlock = groupRes.rows[0] || null;
    }

    // 2. Same title (or stripped language prefix)
    if (!targetBlock && curAssign?.title) {
      const baseTitle = curAssign.title.replace(/^(python|javascript|js|c\+\+|cpp|java|c)\s*:\s*/i, '').trim().toLowerCase();
      const candRes = await db.query(
        `SELECT * FROM code_blocks
         WHERE COALESCE(is_archived, FALSE) = FALSE
           AND (event_id = $1 OR EXISTS (SELECT 1 FROM contest_code_blocks ccb WHERE ccb.event_id = $1 AND ccb.code_block_id = code_blocks.id))
           AND LOWER(language) = $2
         ORDER BY created_at ASC`,
        [eventId, targetLang]
      );
      targetBlock = candRes.rows.find((b) => {
        const bBase = b.title.replace(/^(python|javascript|js|c\+\+|cpp|java|c)\s*:\s*/i, '').trim().toLowerCase();
        return bBase === baseTitle;
      }) || candRes.rows[0] || null;
    }

    // 3. Any challenge in this contest matching targetLang
    if (!targetBlock) {
      const anyRes = await db.query(
        `SELECT * FROM code_blocks
         WHERE COALESCE(is_archived, FALSE) = FALSE
           AND (event_id = $1 OR EXISTS (SELECT 1 FROM contest_code_blocks ccb WHERE ccb.event_id = $1 AND ccb.code_block_id = code_blocks.id))
           AND LOWER(language) = $2
         ORDER BY created_at ASC LIMIT 1`,
        [eventId, targetLang]
      );
      targetBlock = anyRes.rows[0] || null;
    }

    if (!targetBlock) {
      return error(res, `No question has been configured by the organizer for ${targetLang.toUpperCase()} yet.`, 404);
    }

    await db.query(
      `UPDATE participants SET preferred_language = $1 WHERE id = $2`,
      [targetLang, participantId]
    );

    await db.query(
      `INSERT INTO code_assignments (id, round_id, participant_id, code_block_id)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (round_id, participant_id)
       DO UPDATE SET code_block_id = EXCLUDED.code_block_id, assigned_at = CURRENT_TIMESTAMP`,
      [uuidv4(), round.id, participantId, targetBlock.id]
    );

    return getMyTask(req, res);
  } catch (err) {
    console.error('[Change Participant Language Error]:', err);
    return error(res, 'Failed to change programming language.', 500, err.message);
  }
}

/**
 * Persists round score summary keyed by the participant's assigned Team ID (participant_code)
 * without storing submitted source code.
 */
async function saveGameHistorySnapshot({
  participantId,
  eventId,
  roundId,
  codeBlockId,
  totalScore = null,
  testCasesPassed = null,
  totalTestCases = null,
  isFullyFixed = null,
  timeTakenSeconds = null,
  stageStatus = 'bug_introduced',
}) {
  try {
    const metaRes = await db.query(
      `SELECT
        p.participant_code,
        p.display_name,
        p.preferred_language,
        e.name as event_name,
        r.round_number,
        r.round_name,
        cb.title as challenge_title,
        cb.language as block_language
       FROM participants p
       LEFT JOIN events e ON p.event_id = e.id
       LEFT JOIN rounds r ON r.id = $2
       LEFT JOIN code_blocks cb ON cb.id = $3
       WHERE p.id = $1`,
      [participantId, roundId, codeBlockId || null]
    );
    const meta = metaRes.rows[0];
    if (!meta || !meta.participant_code) return;

    await db.query(
      `INSERT INTO participant_game_history (
        id, team_id, participant_id, display_name, event_id, event_name,
        round_id, round_number, round_name, challenge_title, language,
        total_score, test_cases_passed, total_test_cases, is_fully_fixed,
        time_taken_seconds, stage_status, played_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11,
        $12, $13, $14, $15,
        $16, $17, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      ON CONFLICT (team_id, round_id)
      DO UPDATE SET
        participant_id = COALESCE(EXCLUDED.participant_id, participant_game_history.participant_id),
        display_name = COALESCE(EXCLUDED.display_name, participant_game_history.display_name),
        challenge_title = COALESCE(EXCLUDED.challenge_title, participant_game_history.challenge_title),
        language = COALESCE(EXCLUDED.language, participant_game_history.language),
        total_score = COALESCE(EXCLUDED.total_score, participant_game_history.total_score),
        test_cases_passed = COALESCE(EXCLUDED.test_cases_passed, participant_game_history.test_cases_passed),
        total_test_cases = COALESCE(EXCLUDED.total_test_cases, participant_game_history.total_test_cases),
        is_fully_fixed = COALESCE(EXCLUDED.is_fully_fixed, participant_game_history.is_fully_fixed),
        time_taken_seconds = COALESCE(EXCLUDED.time_taken_seconds, participant_game_history.time_taken_seconds),
        stage_status = EXCLUDED.stage_status,
        played_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP`,
      [
        uuidv4(),
        meta.participant_code,
        participantId,
        meta.display_name,
        eventId,
        meta.event_name,
        roundId,
        meta.round_number,
        meta.round_name,
        meta.challenge_title,
        meta.block_language || meta.preferred_language || 'python',
        totalScore,
        testCasesPassed,
        totalTestCases,
        isFullyFixed,
        timeTakenSeconds,
        stageStatus,
      ]
    );
  } catch (err) {
    console.warn('[Save Game History Warning]:', err.message);
  }
}

// GET /api/student/my-history (Fetch round score history saved under participant's assigned Team ID or Student Account)
async function getMyHistory(req, res) {
  try {
    const participantId = req.user.participantId || req.user.id;
    const eventId = req.user.eventId || null;
    const studentId = req.user.studentId || null;

    if (!eventId && !studentId) {
      return success(res, { teamId: '', displayName: req.user.name || '', history: [] });
    }

    let participantIds = [];
    let teamId = req.user.participantCode || '';
    let displayName = req.user.name || '';

    if (studentId) {
      const allPartsRes = await db.query(
        `SELECT id, participant_code, display_name FROM participants WHERE student_id = $1 ORDER BY joined_at DESC`,
        [studentId]
      );
      participantIds = allPartsRes.rows.map((r) => r.id);
      if (allPartsRes.rows[0]) {
        teamId = teamId || allPartsRes.rows[0].participant_code;
        displayName = displayName || allPartsRes.rows[0].display_name;
      }
    }

    if (participantIds.length === 0 && eventId) {
      const pRes = await db.query(
        `SELECT id, participant_code, display_name FROM participants WHERE id = $1`,
        [participantId]
      );
      const participant = pRes.rows[0];
      if (participant) {
        participantIds = [participant.id];
        teamId = participant.participant_code || teamId;
        displayName = participant.display_name || displayName;
      }
    }

    if (participantIds.length === 0) {
      return success(res, { teamId, displayName, history: [] });
    }

    // 1. Saved durable round score history rows scoped to this student / Team ID
    const savedRes = await db.query(
      `SELECT
        id, team_id, participant_id, display_name, event_id, event_name,
        round_id, round_number, round_name, challenge_title, language,
        total_score, test_cases_passed, total_test_cases, is_fully_fixed,
        time_taken_seconds, stage_status, played_at, updated_at
       FROM participant_game_history
       WHERE participant_id = ANY($1::uuid[])
          OR (UPPER(team_id) = UPPER($2) AND ($3::uuid IS NOT NULL AND event_id = $3::uuid OR LOWER(COALESCE(display_name, '')) = LOWER($4)))
       ORDER BY played_at DESC`,
      [participantIds, teamId, eventId, displayName]
    );

    const byRoundMap = new Map();
    for (const row of savedRes.rows) {
      byRoundMap.set(row.round_id, row);
    }

    // 2. Backfill / merge live round scores made prior to history table creation
    const liveRes = await db.query(
      `SELECT
        r.id as round_id,
        r.round_number,
        r.round_name,
        e.id as event_id,
        e.name as event_name,
        p.id as participant_id,
        p.participant_code as team_id,
        p.display_name,
        cb.title as challenge_title,
        cb.language,
        ds.id as debug_submission_id,
        ds.time_taken_seconds,
        ev.total_score,
        ev.test_cases_passed,
        ev.total_test_cases,
        ev.is_fully_fixed,
        COALESCE(ds.submission_time, ms.submission_time) as played_at
       FROM participants p
       JOIN events e ON p.event_id = e.id
       JOIN rounds r ON r.event_id = e.id
       LEFT JOIN modification_submissions ms ON ms.round_id = r.id AND ms.participant_id = p.id
       LEFT JOIN debug_submissions ds ON ds.round_id = r.id AND ds.recipient_participant_id = p.id
       LEFT JOIN evaluations ev ON ev.round_id = r.id AND ev.participant_id = p.id
       LEFT JOIN code_blocks cb ON cb.id = COALESCE(ms.code_block_id, (SELECT ca.code_block_id FROM code_assignments ca WHERE ca.round_id = r.id AND ca.participant_id = p.id LIMIT 1))
       WHERE p.id = ANY($1::uuid[]) AND (ms.id IS NOT NULL OR ds.id IS NOT NULL OR ev.id IS NOT NULL)
       ORDER BY r.round_number DESC`,
      [participantIds]
    );

    for (const row of liveRes.rows) {
      if (!byRoundMap.has(row.round_id)) {
        const stageStatus = row.total_score !== null && row.total_score !== undefined
          ? 'evaluated'
          : row.debug_submission_id
          ? 'debug_submitted'
          : 'bug_introduced';
        const { debug_submission_id, ...scoreFields } = row;
        byRoundMap.set(row.round_id, {
          id: `${row.team_id || teamId}-${row.round_id}`,
          ...scoreFields,
          stage_status: stageStatus,
        });
      }
    }

    const history = Array.from(byRoundMap.values()).sort(
      (a, b) => new Date(b.played_at || 0) - new Date(a.played_at || 0)
    );

    return success(res, {
      teamId,
      displayName,
      history,
    });
  } catch (err) {
    console.error('[Get My History Error]:', err);
    return error(res, 'Failed to fetch played history.', 500, err.message);
  }
}

module.exports = {
  getMyTask,
  changeParticipantLanguage,
  submitModifiedCode,
  submitDebuggingSolution,
  getMyResults,
  getMyHistory
};
