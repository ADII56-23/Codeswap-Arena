const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');
const { success, error } = require('../utils/response');
const { logAudit } = require('../utils/auditLogger');
const { emitToContest } = require('../socket/socketManager');

const VALID_TRANSITIONS = {
  preparation: ['bug_introduction'],
  bug_introduction: ['submission_locked', 'swap_configuration'],
  submission_locked: ['swap_configuration'],
  swap_configuration: ['debugging'],
  debugging: ['evaluation'],
  evaluation: ['results'],
  results: ['completed'],
  completed: []
};

function computeServerRemainingSeconds(round, now = new Date()) {
  let serverRemainingSeconds = round.time_remaining_seconds || 0;
  if (round.status === 'bug_introduction' && round.bug_intro_start_time && !round.timer_paused_at) {
    const elapsed = Math.floor((now - new Date(round.bug_intro_start_time)) / 1000);
    const totalSeconds = (round.bug_intro_duration_minutes || 20) * 60;
    serverRemainingSeconds = Math.max(0, totalSeconds - elapsed);
  } else if (round.status === 'debugging' && round.debug_start_time && !round.timer_paused_at) {
    const elapsed = Math.floor((now - new Date(round.debug_start_time)) / 1000);
    const totalSeconds = (round.debug_duration_minutes || 30) * 60;
    serverRemainingSeconds = Math.max(0, totalSeconds - elapsed);
  }
  return serverRemainingSeconds;
}

// GET /api/events/:id/rounds
async function getRoundsByEvent(req, res) {
  try {
    const { id } = req.params;
    const result = await db.query(
      `SELECT r.*,
        (SELECT COUNT(*) FROM code_assignments WHERE round_id = r.id)::int as assignment_count,
        (SELECT COUNT(*) FROM modification_submissions WHERE round_id = r.id)::int as mod_submission_count,
        (SELECT COUNT(*) FROM swap_assignments WHERE round_id = r.id AND is_published = TRUE)::int as swap_count,
        (SELECT COUNT(*) FROM debug_submissions WHERE round_id = r.id)::int as debug_submission_count
       FROM rounds r
       WHERE r.event_id = $1
       ORDER BY r.round_number ASC`,
      [id]
    );

    const now = new Date();
    const rounds = result.rows.map((round) => ({
      ...round,
      server_remaining_seconds: computeServerRemainingSeconds(round, now)
    }));

    return success(res, { rounds });
  } catch (err) {
    console.error('[Get Rounds Error]:', err);
    return error(res, 'Failed to fetch rounds.', 500, err.message);
  }
}

// POST /api/events/:id/rounds (Create Round)
async function createRound(req, res) {
  try {
    const { id } = req.params;
    const { round_name, description, bug_intro_duration_minutes, debug_duration_minutes, max_errors = 6, scoring_config } = req.body;

    const countRes = await db.query(`SELECT COUNT(*) FROM rounds WHERE event_id = $1`, [id]);
    const nextNumber = parseInt(countRes.rows[0].count, 10) + 1;

    // Default decreasing timers based on round number
    const defaultBugMins = Math.max(5, 18 - nextNumber * 2);
    const defaultDebugMins = Math.max(8, 28 - nextNumber * 4);

    const roundId = uuidv4();
    await db.query(
      `INSERT INTO rounds (id, event_id, round_number, round_name, description, bug_intro_duration_minutes, debug_duration_minutes, max_errors, scoring_config, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'preparation')`,
      [
        roundId,
        id,
        nextNumber,
        round_name || `Round ${nextNumber}`,
        description || null,
        parseInt(bug_intro_duration_minutes, 10) || defaultBugMins,
        parseInt(debug_duration_minutes, 10) || defaultDebugMins,
        parseInt(max_errors, 10) || 6,
        scoring_config ? JSON.stringify(scoring_config) : JSON.stringify({ test_cases: 60, organizer_review: 20, explanation: 20 })
      ]
    );

    return success(res, { id: roundId, round_number: nextNumber }, 'Round created successfully.', 201);
  } catch (err) {
    console.error('[Create Round Error]:', err);
    return error(res, 'Failed to create round.', 500, err.message);
  }
}

// PATCH /api/rounds/:id (Update round durations / max errors before start)
async function updateRound(req, res) {
  try {
    const { id } = req.params;
    const { round_name, description, bug_intro_duration_minutes, debug_duration_minutes, max_errors } = req.body;

    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [id]);
    if (roundRes.rows.length === 0) return error(res, 'Round not found.', 404);
    const round = roundRes.rows[0];

    await db.query(
      `UPDATE rounds SET
        round_name = COALESCE($1, round_name),
        description = COALESCE($2, description),
        bug_intro_duration_minutes = COALESCE($3, bug_intro_duration_minutes),
        debug_duration_minutes = COALESCE($4, debug_duration_minutes),
        max_errors = COALESCE($5, max_errors),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $6`,
      [
        round_name || null,
        description !== undefined ? description : null,
        bug_intro_duration_minutes ? parseInt(bug_intro_duration_minutes, 10) : null,
        debug_duration_minutes ? parseInt(debug_duration_minutes, 10) : null,
        max_errors ? parseInt(max_errors, 10) : null,
        id
      ]
    );

    return success(res, { id }, 'Round settings updated successfully.');
  } catch (err) {
    console.error('[Update Round Error]:', err);
    return error(res, 'Failed to update round.', 500, err.message);
  }
}

// POST /api/rounds/:id/advance (Organizer confirms advancing teams to next round)
// Ranking rule: Fastest fully-fixed team advances; if nobody finishes, fewest unresolved errors wins.
async function decideAdvancement(req, res) {
  try {
    const { id } = req.params;
    const { qualified_participant_ids, top_n, eliminate_others = true } = req.body;

    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [id]);
    if (roundRes.rows.length === 0) return error(res, 'Round not found.', 404);
    const round = roundRes.rows[0];

    // Get ranked evaluations for this round
    const evalRes = await db.query(
      `SELECT ev.id, ev.participant_id, ev.is_fully_fixed, ev.time_taken_seconds, ev.unresolved_errors_count, ev.correct_fixes_count, ev.total_score, p.display_name
       FROM evaluations ev
       JOIN participants p ON ev.participant_id = p.id
       WHERE ev.round_id = $1 AND p.status = 'active'
       ORDER BY
         ev.is_fully_fixed DESC,
         CASE WHEN ev.is_fully_fixed THEN ev.time_taken_seconds ELSE 999999 END ASC,
         ev.unresolved_errors_count ASC,
         ev.correct_fixes_count DESC,
         ev.total_score DESC`,
      [id]
    );

    let advancingIds = Array.isArray(qualified_participant_ids) ? qualified_participant_ids : [];
    if (advancingIds.length === 0 && top_n) {
      const limit = Math.max(1, parseInt(top_n, 10));
      advancingIds = evalRes.rows.slice(0, limit).map((r) => r.participant_id);
    }

    if (advancingIds.length === 0) {
      return error(res, 'Please select at least one advancing team or specify top_n.', 400);
    }

    // Mark qualified flags in evaluations
    await db.query(`UPDATE evaluations SET is_qualified = FALSE WHERE round_id = $1`, [id]);
    await db.query(
      `UPDATE evaluations SET is_qualified = TRUE WHERE round_id = $1 AND participant_id = ANY($2::uuid[])`,
      [id, advancingIds]
    );

    // Ensure advancing participants are not marked eliminated, and optionally eliminate non-advancing active teams
    await db.query(
      `UPDATE participants SET is_eliminated = FALSE, eliminated_round = NULL WHERE event_id = $1 AND id = ANY($2::uuid[])`,
      [round.event_id, advancingIds]
    );

    if (eliminate_others) {
      await db.query(
        `UPDATE participants SET is_eliminated = TRUE, eliminated_round = $1
         WHERE event_id = $2 AND status = 'active' AND NOT (id = ANY($3::uuid[]))`,
        [round.round_number, round.event_id, advancingIds]
      );
    }

    // Mark current round completed if requested or in evaluation/results
    if (round.status === 'evaluation' || round.status === 'results') {
      await db.query(`UPDATE rounds SET status = 'completed', updated_at = CURRENT_TIMESTAMP WHERE id = $1`, [id]);
    }

    await logAudit({
      eventId: round.event_id,
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'ROUND_ADVANCEMENT_DECIDED',
      details: { roundId: id, roundNumber: round.round_number, advancingCount: advancingIds.length, eliminateOthers: eliminate_others }
    });

    emitToContest(round.event_id, 'round_status_change', { roundId: id, status: 'completed', advancementDecided: true });

    return success(res, {
      roundId: id,
      advancing_participant_ids: advancingIds,
      advancing_count: advancingIds.length
    }, `Confirmed ${advancingIds.length} team(s) advancing from Round ${round.round_number}.`);
  } catch (err) {
    console.error('[Decide Advancement Error]:', err);
    return error(res, 'Failed to finalize round advancement.', 500, err.message);
  }
}

// GET /api/rounds/:id
async function getRoundById(req, res) {
  try {
    const { id } = req.params;
    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [id]);
    if (roundRes.rows.length === 0) return error(res, 'Round not found.', 404);

    const round = roundRes.rows[0];

    const now = new Date();
    const serverRemainingSeconds = computeServerRemainingSeconds(round, now);

    return success(res, {
      round: {
        ...round,
        server_remaining_seconds: serverRemainingSeconds,
        server_time: now.toISOString()
      }
    });
  } catch (err) {
    console.error('[Get Round Error]:', err);
    return error(res, 'Failed to fetch round.', 500, err.message);
  }
}

// POST /api/rounds/:id/start (Transitions to bug_introduction or debugging)
async function startRound(req, res) {
  try {
    const { id } = req.params;
    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [id]);
    if (roundRes.rows.length === 0) return error(res, 'Round not found.', 404);

    const round = roundRes.rows[0];
    const now = new Date();
    let nextStatus = round.status;
    let durationSeconds = 0;

    if (round.status === 'preparation') {
      nextStatus = 'bug_introduction';
      durationSeconds = (round.bug_intro_duration_minutes || 20) * 60;
      await db.query(
        `UPDATE rounds 
         SET status = 'bug_introduction', bug_intro_start_time = $1, time_remaining_seconds = $2, timer_paused_at = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [now, durationSeconds, id]
      );
    } else if (round.status === 'swap_configuration') {
      // Swaps should be published through swapController.publishSwaps, but if invoked here:
      nextStatus = 'debugging';
      durationSeconds = (round.debug_duration_minutes || 30) * 60;
      await db.query(
        `UPDATE rounds 
         SET status = 'debugging', debug_start_time = $1, time_remaining_seconds = $2, timer_paused_at = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [now, durationSeconds, id]
      );
    } else {
      return error(res, `Cannot start round from current state '${round.status}'.`, 400);
    }

    // Set parent event status to 'live' if upcoming
    await db.query(`UPDATE events SET status = 'live', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND status = 'upcoming'`, [round.event_id]);

    emitToContest(round.event_id, 'round_status_change', {
      roundId: id,
      status: nextStatus,
      durationSeconds,
      startTime: now.toISOString()
    });

    await logAudit({
      eventId: round.event_id,
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'ROUND_STARTED',
      details: { roundId: id, status: nextStatus }
    });

    return success(res, { id, status: nextStatus, durationSeconds }, `Round transitioned to ${nextStatus}.`);
  } catch (err) {
    console.error('[Start Round Error]:', err);
    return error(res, 'Failed to start round.', 500, err.message);
  }
}

// POST /api/rounds/:id/pause
async function pauseRound(req, res) {
  try {
    const { id } = req.params;
    const now = new Date();

    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [id]);
    const round = roundRes.rows[0];

    await db.query(
      `UPDATE rounds SET timer_paused_at = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [now, id]
    );

    emitToContest(round.event_id, 'timer_paused', { roundId: id, pausedAt: now.toISOString() });

    return success(res, null, 'Round timer paused.');
  } catch (err) {
    console.error('[Pause Round Error]:', err);
    return error(res, 'Failed to pause round.', 500, err.message);
  }
}

// POST /api/rounds/:id/resume
async function resumeRound(req, res) {
  try {
    const { id } = req.params;
    const now = new Date();
    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [id]);
    const round = roundRes.rows[0];

    await db.query(
      `UPDATE rounds SET timer_paused_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [id]
    );

    emitToContest(round.event_id, 'timer_resumed', { roundId: id, resumedAt: now.toISOString() });

    return success(res, null, 'Round timer resumed.');
  } catch (err) {
    console.error('[Resume Round Error]:', err);
    return error(res, 'Failed to resume round.', 500, err.message);
  }
}

// POST /api/rounds/:id/lock (Lock bug introduction submissions)
async function lockSubmissions(req, res) {
  try {
    const { id } = req.params;
    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [id]);
    const round = roundRes.rows[0];

    await db.query(
      `UPDATE rounds SET status = 'swap_configuration', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [id]
    );

    emitToContest(round.event_id, 'submissions_locked', { roundId: id });

    return success(res, { status: 'swap_configuration' }, 'Bug submissions locked. Round is now in Swap Configuration.');
  } catch (err) {
    console.error('[Lock Submissions Error]:', err);
    return error(res, 'Failed to lock submissions.', 500, err.message);
  }
}

// POST /api/rounds/:id/end (Move to evaluation or completed)
async function endRound(req, res) {
  try {
    const { id } = req.params;
    const { next_status } = req.body;

    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [id]);
    const round = roundRes.rows[0];

    const targetStatus = next_status || (round.status === 'debugging' ? 'evaluation' : 'completed');

    await db.query(
      `UPDATE rounds SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
      [targetStatus, id]
    );

    emitToContest(round.event_id, 'round_status_change', { roundId: id, status: targetStatus });

    return success(res, { status: targetStatus }, `Round transitioned to ${targetStatus}.`);
  } catch (err) {
    console.error('[End Round Error]:', err);
    return error(res, 'Failed to end round.', 500, err.message);
  }
}

// POST /api/rounds/:id/restart (Reset round to preparation, reset timer, and clear round submissions/swaps/evaluations)
async function restartRound(req, res) {
  try {
    const { id } = req.params;
    const roundRes = await db.query(`SELECT * FROM rounds WHERE id = $1`, [id]);
    if (roundRes.rows.length === 0) return error(res, 'Round not found.', 404);

    const round = roundRes.rows[0];
    const durationSeconds = (round.bug_intro_duration_minutes || 15) * 60;

    // Delete dependent records in FK order (all reference parent tables with RESTRICT)
    await db.query(`DELETE FROM evaluations WHERE round_id = $1`, [id]);
    await db.query(`DELETE FROM debug_submissions WHERE round_id = $1`, [id]);
    await db.query(`DELETE FROM swap_assignments WHERE round_id = $1`, [id]);
    await db.query(`DELETE FROM modification_submissions WHERE round_id = $1`, [id]);
    await db.query(`UPDATE code_assignments SET is_locked = FALSE WHERE round_id = $1`, [id]);
    await db.query(
      `UPDATE participants SET is_eliminated = FALSE, eliminated_round = NULL
       WHERE event_id = $1 AND eliminated_round = $2`,
      [round.event_id, round.round_number]
    );

    await db.query(
      `UPDATE rounds
       SET status = 'preparation',
           bug_intro_start_time = NULL,
           debug_start_time = NULL,
           timer_paused_at = NULL,
           time_remaining_seconds = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [durationSeconds, id]
    );

    emitToContest(round.event_id, 'round_status_change', {
      roundId: id,
      status: 'preparation',
      restarted: true,
      durationSeconds
    });

    await logAudit({
      eventId: round.event_id,
      actorId: req.user.id,
      actorRole: req.user.role,
      action: 'ROUND_RESTARTED',
      details: { roundId: id, roundNumber: round.round_number }
    });

    return success(
      res,
      { id, status: 'preparation', durationSeconds },
      `Round ${round.round_number} restarted to Preparation.`
    );
  } catch (err) {
    console.error('[Restart Round Error]:', err);
    return error(res, 'Failed to restart round.', 500, err.message);
  }
}

module.exports = {
  getRoundsByEvent,
  createRound,
  updateRound,
  decideAdvancement,
  getRoundById,
  startRound,
  pauseRound,
  resumeRound,
  lockSubmissions,
  endRound,
  restartRound
};
