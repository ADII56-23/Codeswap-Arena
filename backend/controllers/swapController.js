const db = require('../database/db');
const { success, error } = require('../utils/response');
const { validateSwapMappings, generateDerangementDraft, publishSwaps } = require('../services/swapEngine');
const { emitToContest } = require('../socket/socketManager');

async function loadSwapRoundContext(roundId) {
  const roundRes = await db.query(
    `SELECT id, event_id, round_number, round_name, max_errors, status FROM rounds WHERE id = $1`,
    [roundId]
  );
  if (roundRes.rows.length === 0) return null;
  const round = roundRes.rows[0];

  const partsRes = await db.query(
    `SELECT
      p.id as participant_id,
      p.participant_code,
      p.display_name,
      LOWER(COALESCE(cb.language, p.preferred_language, 'python')) as language
     FROM participants p
     LEFT JOIN code_assignments ca ON ca.round_id = $1 AND ca.participant_id = p.id
     LEFT JOIN code_blocks cb ON ca.code_block_id = cb.id
     WHERE p.event_id = $2 AND p.status = 'active' AND COALESCE(p.is_eliminated, FALSE) = FALSE
     ORDER BY p.participant_code ASC`,
    [roundId, round.event_id]
  );

  const subsRes = await db.query(
    `SELECT
      ms.id as modification_submission_id,
      ms.participant_id as sender_participant_id,
      LOWER(cb.language) as language
     FROM modification_submissions ms
     JOIN code_blocks cb ON ms.code_block_id = cb.id
     WHERE ms.round_id = $1`,
    [roundId]
  );

  const participantLanguageMap = {};
  for (const p of partsRes.rows) {
    participantLanguageMap[p.participant_id] = String(p.language || 'python').toLowerCase();
  }

  const submissionLanguageMap = {};
  for (const s of subsRes.rows) {
    submissionLanguageMap[s.sender_participant_id] = String(s.language || 'python').toLowerCase();
  }

  return {
    round,
    eligibleRecipients: partsRes.rows,
    eligibleIds: partsRes.rows.map((r) => r.participant_id),
    submittedIds: subsRes.rows.map((r) => r.sender_participant_id),
    participantLanguageMap,
    submissionLanguageMap,
  };
}

// GET /api/rounds/:id/swaps (Organizer Swap Manager View)
async function getRoundSwaps(req, res) {
  try {
    const { id } = req.params;
    const ctx = await loadSwapRoundContext(id);
    if (!ctx) return error(res, 'Round not found.', 404);
    const { round, eligibleRecipients } = ctx;

    // 1. Fetch all bug submissions for this round with sender & swap details
    const subsRes = await db.query(
      `SELECT 
        ms.id as modification_submission_id,
        ms.participant_id as sender_participant_id,
        p.participant_code as sender_participant_code,
        p.display_name as sender_display_name,
        cb.id as code_block_id,
        cb.title as challenge_title,
        LOWER(cb.language) as language,
        cb.difficulty,
        ms.submission_time,
        sa.id as swap_assignment_id,
        sa.recipient_participant_id,
        sa.is_published,
        rp.participant_code as recipient_participant_code,
        rp.display_name as recipient_display_name
       FROM modification_submissions ms
       JOIN participants p ON ms.participant_id = p.id
       JOIN code_blocks cb ON ms.code_block_id = cb.id
       LEFT JOIN swap_assignments sa ON sa.modification_submission_id = ms.id
       LEFT JOIN participants rp ON sa.recipient_participant_id = rp.id
       WHERE ms.round_id = $1
       ORDER BY p.participant_code ASC`,
      [id]
    );

    // 2. Fetch published organizer-fallback assignments (if any)
    const fallbackRes = await db.query(
      `SELECT
        sa.id as swap_assignment_id,
        sa.recipient_participant_id,
        sa.code_block_id,
        sa.custom_buggy_code,
        sa.custom_error_count,
        sa.is_published,
        rp.participant_code as recipient_participant_code,
        rp.display_name as recipient_display_name,
        cb.title as challenge_title,
        LOWER(cb.language) as language
       FROM swap_assignments sa
       JOIN participants rp ON sa.recipient_participant_id = rp.id
       JOIN code_blocks cb ON sa.code_block_id = cb.id
       WHERE sa.round_id = $1 AND COALESCE(sa.is_organizer_fallback, FALSE) = TRUE
       ORDER BY rp.participant_code ASC`,
      [id]
    );

    // 3. Fetch available non-archived code blocks (contest + organizer library) for fallback bug injection
    const blocksRes = await db.query(
      `SELECT cb.id, cb.title, cb.description, LOWER(cb.language) as language, cb.difficulty, cb.original_code, cb.event_id
       FROM code_blocks cb
       WHERE COALESCE(cb.is_archived, FALSE) = FALSE
         AND (cb.event_id = $1 OR EXISTS (SELECT 1 FROM contest_code_blocks ccb WHERE ccb.event_id = $1 AND ccb.code_block_id = cb.id) OR cb.organizer_id = $2)
       ORDER BY CASE WHEN cb.event_id = $1 THEN 0 ELSE 1 END, cb.title ASC`,
      [round.event_id, req.user.id]
    );

    const isPublished =
      subsRes.rows.some((r) => r.is_published) || fallbackRes.rows.some((r) => r.is_published);

    return success(res, {
      round,
      roundStatus: round.status,
      submissions: subsRes.rows,
      fallbackAssignments: fallbackRes.rows,
      eligibleRecipients,
      availableCodeBlocks: blocksRes.rows,
      isPublished,
    });
  } catch (err) {
    console.error('[Get Swaps Error]:', err);
    return error(res, 'Failed to fetch swap configurations.', 500, err.message);
  }
}

// POST /api/rounds/:id/swaps/draft (Auto-generate language-matched non-self derangement draft)
async function generateDraftMappings(req, res) {
  try {
    const { id } = req.params;

    const roundRes = await db.query(`SELECT event_id FROM rounds WHERE id = $1`, [id]);
    if (roundRes.rows.length === 0) return error(res, 'Round not found.', 404);

    const subsRes = await db.query(
      `SELECT 
        ms.id as modification_submission_id,
        ms.round_id,
        ms.event_id,
        p.id as participant_id,
        p.participant_code,
        p.display_name,
        cb.title as challenge_title,
        LOWER(cb.language) as language
       FROM modification_submissions ms
       JOIN participants p ON ms.participant_id = p.id
       JOIN code_blocks cb ON ms.code_block_id = cb.id
       WHERE ms.round_id = $1`,
      [id]
    );

    if (subsRes.rows.length === 0) {
      return error(res, 'No participant submissions exist yet in this round.', 400);
    }

    const draftMappings = generateDerangementDraft(subsRes.rows);

    return success(res, { draftMappings }, 'Language-matched swap draft generated successfully.');
  } catch (err) {
    console.error('[Draft Mappings Error]:', err);
    return error(res, 'Failed to generate draft mappings.', 500, err.message);
  }
}

// POST /api/rounds/:id/swaps/validate
async function validateMappings(req, res) {
  try {
    const { id } = req.params;
    const { mappings } = req.body;

    const ctx = await loadSwapRoundContext(id);
    if (!ctx) return error(res, 'Round not found.', 404);

    const validation = validateSwapMappings(mappings, ctx.eligibleIds, ctx.submittedIds, {
      participantLanguageMap: ctx.participantLanguageMap,
      submissionLanguageMap: ctx.submissionLanguageMap,
      maxErrorsPerRound: ctx.round.max_errors || 6,
    });

    return success(res, validation);
  } catch (err) {
    console.error('[Validate Swaps Error]:', err);
    return error(res, 'Failed to validate swap mappings.', 500, err.message);
  }
}

// POST /api/rounds/:id/swaps/publish (Atomic DB transaction publishing)
async function publishRoundSwaps(req, res) {
  try {
    const { id } = req.params;
    const { mappings } = req.body;

    const ctx = await loadSwapRoundContext(id);
    if (!ctx) return error(res, 'Round not found.', 404);

    const validation = validateSwapMappings(mappings, ctx.eligibleIds, ctx.submittedIds, {
      participantLanguageMap: ctx.participantLanguageMap,
      submissionLanguageMap: ctx.submissionLanguageMap,
      maxErrorsPerRound: ctx.round.max_errors || 6,
    });
    if (!validation.isValid) {
      return error(res, 'Swap validation failed: ' + validation.errors.join('; '), 400, validation.errors);
    }

    // Publish atomically
    const publishResult = await publishSwaps({
      roundId: id,
      eventId: ctx.round.event_id,
      mappings,
      organizerId: req.user.id,
    });

    // Notify all participants in this contest that swaps have been published and debugging has started!
    emitToContest(ctx.round.event_id, 'swaps_published', {
      roundId: id,
      status: 'debugging',
      publishedAt: publishResult.publishedAt,
    });

    return success(
      res,
      publishResult,
      `Published challenges for ${publishResult.count} participant(s). Debugging phase is now active!`
    );
  } catch (err) {
    console.error('[Publish Swaps Error]:', err);
    return error(res, 'Failed to publish swap assignments.', 500, err.message);
  }
}

module.exports = {
  getRoundSwaps,
  generateDraftMappings,
  validateMappings,
  publishRoundSwaps,
};
