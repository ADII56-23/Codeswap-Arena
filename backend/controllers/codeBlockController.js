const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');
const { success, error } = require('../utils/response');
const { emitToContest } = require('../socket/socketManager');

// GET /api/code-blocks (List challenges for contest or organizer library)
async function getCodeBlocks(req, res) {
  try {
    const { event_id } = req.query;
    let queryStr = `
      SELECT 
        cb.*,
        e.name as event_name,
        (SELECT COUNT(*) FROM test_cases WHERE code_block_id = cb.id)::int as total_test_cases,
        (SELECT COUNT(*) FROM test_cases WHERE code_block_id = cb.id AND is_hidden = FALSE)::int as public_test_cases,
        (SELECT COUNT(*) FROM test_cases WHERE code_block_id = cb.id AND is_hidden = TRUE)::int as hidden_test_cases
      FROM code_blocks cb
      LEFT JOIN events e ON cb.event_id = e.id
    `;
    const params = [];

    if (event_id) {
      params.push(event_id);
      queryStr += ` WHERE COALESCE(cb.is_archived, FALSE) = FALSE AND (cb.event_id = $1 OR EXISTS (SELECT 1 FROM contest_code_blocks ccb WHERE ccb.event_id = $1 AND ccb.code_block_id = cb.id))`;
    } else {
      params.push(req.user.id);
      queryStr += ` WHERE cb.organizer_id = $1 AND COALESCE(cb.is_archived, FALSE) = FALSE`;
    }

    queryStr += ` ORDER BY cb.created_at DESC`;
    const result = await db.query(queryStr, params);

    return success(res, { codeBlocks: result.rows });
  } catch (err) {
    console.error('[Get Code Blocks Error]:', err);
    return error(res, 'Failed to fetch code blocks.', 500, err.message);
  }
}

// GET /api/code-blocks/:id (Details with test cases)
async function getCodeBlockById(req, res) {
  try {
    const { id } = req.params;

    const blockRes = await db.query(`SELECT * FROM code_blocks WHERE id = $1`, [id]);
    if (blockRes.rows.length === 0) {
      return error(res, 'Code challenge not found.', 404);
    }

    const codeBlock = blockRes.rows[0];

    // Fetch test cases
    // Security check: if participant, NEVER return hidden test cases
    const isParticipant = req.user.role === 'participant' || req.user.role === 'student';
    let testRes;

    if (isParticipant) {
      testRes = await db.query(
        `SELECT id, is_hidden, input_data, expected_output, marks FROM test_cases WHERE code_block_id = $1 AND is_hidden = FALSE ORDER BY created_at ASC`,
        [id]
      );
    } else {
      testRes = await db.query(
        `SELECT * FROM test_cases WHERE code_block_id = $1 ORDER BY is_hidden ASC, created_at ASC`,
        [id]
      );
    }

    let variants = [];
    if (codeBlock.problem_group_id) {
      const varRes = await db.query(
        `SELECT id, language, original_code FROM code_blocks WHERE problem_group_id = $1 ORDER BY created_at ASC`,
        [codeBlock.problem_group_id]
      );
      variants = varRes.rows;
    }

    return success(res, {
      codeBlock,
      testCases: testRes.rows,
      variants
    });
  } catch (err) {
    console.error('[Get Code Block Details Error]:', err);
    return error(res, 'Failed to fetch challenge details.', 500, err.message);
  }
}

// POST /api/code-blocks (Create Challenge with Test Cases, optionally across multiple languages)
async function createCodeBlock(req, res) {
  try {
    const {
      event_id,
      problem_group_id,
      title,
      description,
      language,
      difficulty = 'easy',
      original_code,
      variants,
      input_format,
      expected_output,
      time_limit_ms = 2000,
      memory_limit_kb = 128000,
      marks = 100,
      test_cases = []
    } = req.body;

    const normalizedVariants = Array.isArray(variants) && variants.length > 0
      ? variants.filter((v) => v && v.language && v.original_code && String(v.original_code).trim())
      : (language && original_code ? [{ language, original_code }] : []);

    if (!title || !description || normalizedVariants.length === 0) {
      return error(res, 'Title, description, language, and original source code are required.', 400);
    }

    const groupId = problem_group_id || (normalizedVariants.length > 1 ? uuidv4() : null);
    const createdIds = [];

    for (const variant of normalizedVariants) {
      const blockId = uuidv4();
      createdIds.push(blockId);

      await db.query(
        `INSERT INTO code_blocks (id, event_id, organizer_id, problem_group_id, title, description, language, difficulty, original_code, input_format, expected_output, time_limit_ms, memory_limit_kb, marks)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          blockId,
          event_id || null,
          req.user.id,
          groupId,
          title.trim(),
          description.trim(),
          String(variant.language).toLowerCase(),
          difficulty.toLowerCase(),
          variant.original_code,
          input_format || null,
          expected_output || null,
          parseInt(time_limit_ms, 10) || 2000,
          parseInt(memory_limit_kb, 10) || 128000,
          parseInt(marks, 10) || 100
        ]
      );

      if (Array.isArray(test_cases)) {
        for (const tc of test_cases) {
          if (!tc.input_data || !tc.expected_output) continue;
          await db.query(
            `INSERT INTO test_cases (id, code_block_id, is_hidden, input_data, expected_output, marks)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [uuidv4(), blockId, Boolean(tc.is_hidden), tc.input_data, tc.expected_output, parseInt(tc.marks, 10) || 10]
          );
        }
      }
    }

    if (event_id) {
      emitToContest(event_id, 'assignments_updated', { source: 'code_block_created' });
      emitToContest(event_id, 'contest_updated', { eventId: event_id, source: 'code_block_created' });
    }

    return success(
      res,
      {
        id: createdIds[0],
        createdIds,
        problem_group_id: groupId,
        title,
        language: normalizedVariants[0].language
      },
      createdIds.length > 1
        ? `Challenge created across ${createdIds.length} languages successfully.`
        : 'Challenge created successfully.',
      201
    );
  } catch (err) {
    console.error('[Create Code Block Error]:', err);
    return error(res, 'Failed to create code challenge.', 500, err.message);
  }
}

// PATCH /api/code-blocks/:id (Edit Challenge)
async function updateCodeBlock(req, res) {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      language,
      difficulty,
      original_code,
      input_format,
      expected_output,
      time_limit_ms,
      memory_limit_kb,
      marks,
      test_cases
    } = req.body;

    await db.query(
      `UPDATE code_blocks SET
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        language = COALESCE($3, language),
        difficulty = COALESCE($4, difficulty),
        original_code = COALESCE($5, original_code),
        input_format = COALESCE($6, input_format),
        expected_output = COALESCE($7, expected_output),
        time_limit_ms = COALESCE($8, time_limit_ms),
        memory_limit_kb = COALESCE($9, memory_limit_kb),
        marks = COALESCE($10, marks),
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $11`,
      [
        title,
        description,
        language,
        difficulty,
        original_code,
        input_format,
        expected_output,
        time_limit_ms,
        memory_limit_kb,
        marks,
        id
      ]
    );

    // If test cases provided, replace them
    if (Array.isArray(test_cases)) {
      await db.query(`DELETE FROM test_cases WHERE code_block_id = $1`, [id]);
      for (const tc of test_cases) {
        if (!tc.input_data || !tc.expected_output) continue;
        await db.query(
          `INSERT INTO test_cases (id, code_block_id, is_hidden, input_data, expected_output, marks)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [uuidv4(), id, Boolean(tc.is_hidden), tc.input_data, tc.expected_output, parseInt(tc.marks, 10) || 10]
        );
      }
    }

    const blockEventRes = await db.query(`SELECT event_id FROM code_blocks WHERE id = $1`, [id]);
    const blockEventId = blockEventRes.rows[0]?.event_id;
    if (blockEventId) {
      emitToContest(blockEventId, 'assignments_updated', { codeBlockId: id, source: 'code_block_updated' });
      emitToContest(blockEventId, 'contest_updated', { eventId: blockEventId, source: 'code_block_updated' });
    }

    return success(res, { id }, 'Challenge updated successfully.');
  } catch (err) {
    console.error('[Update Code Block Error]:', err);
    return error(res, 'Failed to update code challenge.', 500, err.message);
  }
}

// DELETE /api/code-blocks/:id
async function deleteCodeBlock(req, res) {
  const client = await db.getClient();
  try {
    const { id } = req.params;
    const existingBlock = await client.query(
      `SELECT id, event_id, organizer_id FROM code_blocks WHERE id = $1`,
      [id]
    );
    if (existingBlock.rows.length === 0) {
      await client.rollback();
      return error(res, 'Code challenge not found.', 404);
    }

    const block = existingBlock.rows[0];
    if (req.user.role !== 'admin' && block.organizer_id !== req.user.id) {
      await client.rollback();
      return error(res, 'You do not have permission to delete this challenge.', 403);
    }

    // Collect affected contest IDs for live UI sync
    const affectedEventsRes = await client.query(
      `SELECT DISTINCT r.event_id
       FROM code_assignments ca
       JOIN rounds r ON ca.round_id = r.id
       WHERE ca.code_block_id = $1
       UNION
       SELECT event_id FROM contest_code_blocks WHERE code_block_id = $1`,
      [id]
    );
    const affectedEventIds = new Set(affectedEventsRes.rows.map((r) => r.event_id).filter(Boolean));
    if (block.event_id) affectedEventIds.add(block.event_id);

    // 1. Remove pending/unsubmitted student assignments referencing this challenge
    await client.query(
      `DELETE FROM code_assignments ca
       WHERE ca.code_block_id = $1
         AND NOT EXISTS (
           SELECT 1 FROM modification_submissions ms
           WHERE ms.round_id = ca.round_id AND ms.participant_id = ca.participant_id
         )`,
      [id]
    );

    // 2. Unlink from contest_code_blocks
    await client.query(`DELETE FROM contest_code_blocks WHERE code_block_id = $1`, [id]);

    // 3. Check if any historical submissions or locked assignments still reference this block
    const modCheck = await client.query(
      `SELECT
        (SELECT COUNT(*) FROM modification_submissions WHERE code_block_id = $1)::int as mod_count,
        (SELECT COUNT(*) FROM code_assignments WHERE code_block_id = $1)::int as assign_count`,
      [id]
    );
    const hasHistory =
      (modCheck.rows[0]?.mod_count || 0) > 0 || (modCheck.rows[0]?.assign_count || 0) > 0;

    if (hasHistory) {
      // Preserve FK integrity for past round evaluations while removing from library & active pools
      await client.query(
        `UPDATE code_blocks SET is_archived = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [id]
      );
    } else {
      await client.query(`DELETE FROM code_blocks WHERE id = $1`, [id]);
    }

    await client.commit();

    for (const evId of affectedEventIds) {
      emitToContest(evId, 'assignments_updated', { codeBlockId: id, source: 'code_block_deleted' });
      emitToContest(evId, 'contest_updated', { eventId: evId, source: 'code_block_deleted' });
    }

    return success(res, { id, archived: hasHistory }, 'Challenge removed from library successfully.');
  } catch (err) {
    await client.rollback();
    console.error('[Delete Code Block Error]:', err);
    return error(res, 'Failed to delete challenge.', 500, err.message);
  }
}

// POST /api/code-blocks/:id/assign-to-contest
// Links a library challenge (and its multi-language variants if any) into a contest
// without duplicating code_blocks rows, and optionally assigns it to students in a chosen round.
async function assignFromLibrary(req, res) {
  try {
    const { id } = req.params;
    const { event_id, round_id, assign_to_students = false, only_unassigned = false } = req.body;

    if (!event_id) {
      return error(res, 'Target contest (event_id) is required.', 400);
    }

    // Verify access to target contest
    const eventRes = await db.query(
      `SELECT id, organizer_id, name FROM events WHERE id = $1 AND is_deleted = FALSE`,
      [event_id]
    );
    if (eventRes.rows.length === 0) {
      return error(res, 'Target contest not found.', 404);
    }
    const targetEvent = eventRes.rows[0];

    if (req.user.role !== 'admin' && targetEvent.organizer_id !== req.user.id) {
      const memberRes = await db.query(
        `SELECT id FROM organizer_members
         WHERE event_id = $1 AND (organizer_id = $2 OR invited_email = $3) AND status = 'accepted'`,
        [event_id, req.user.id, req.user.email]
      );
      if (memberRes.rows.length === 0) {
        return error(res, 'You do not have permission to assign challenges to this contest.', 403);
      }
    }

    // Fetch source block
    const sourceRes = await db.query(`SELECT * FROM code_blocks WHERE id = $1 AND COALESCE(is_archived, FALSE) = FALSE`, [id]);
    if (sourceRes.rows.length === 0) {
      return error(res, 'Code challenge not found.', 404);
    }
    const sourceBlock = sourceRes.rows[0];

    // Collect source block + sibling variants if grouped
    let sourceVariants = [sourceBlock];
    if (sourceBlock.problem_group_id) {
      const groupRes = await db.query(
        `SELECT * FROM code_blocks WHERE problem_group_id = $1 AND COALESCE(is_archived, FALSE) = FALSE ORDER BY created_at ASC`,
        [sourceBlock.problem_group_id]
      );
      if (groupRes.rows.length > 0) {
        sourceVariants = groupRes.rows;
      }
    }

    // Reuse existing code_blocks rows by linking them to target contest via contest_code_blocks (no duplicate copies!)
    for (const variant of sourceVariants) {
      if (variant.event_id !== event_id) {
        await db.query(
          `INSERT INTO contest_code_blocks (id, event_id, code_block_id)
           VALUES ($1, $2, $3)
           ON CONFLICT (event_id, code_block_id) DO NOTHING`,
          [uuidv4(), event_id, variant.id]
        );
      }
    }

    const importedBlocks = sourceVariants;

    let assignedCount = 0;
    if (assign_to_students) {
      if (!round_id) {
        return error(res, 'Please select a round to assign this challenge to students.', 400);
      }

      const roundRes = await db.query(
        `SELECT id FROM rounds WHERE id = $1 AND event_id = $2`,
        [round_id, event_id]
      );
      if (roundRes.rows.length === 0) {
        return error(res, 'Selected round does not belong to the target contest.', 400);
      }

      const participantsRes = await db.query(
        `SELECT p.id, p.preferred_language, ca.id as existing_assignment_id
         FROM participants p
         LEFT JOIN code_assignments ca ON ca.participant_id = p.id AND ca.round_id = $1
         WHERE p.event_id = $2 AND p.status = 'active' AND COALESCE(p.is_eliminated, FALSE) = FALSE`,
        [round_id, event_id]
      );

      for (const participant of participantsRes.rows) {
        if (only_unassigned && participant.existing_assignment_id) continue;

        const langMatch = participant.preferred_language
          ? importedBlocks.find((b) => String(b.language).toLowerCase() === String(participant.preferred_language).toLowerCase())
          : null;
        const chosenBlock = langMatch || importedBlocks[0];
        if (!chosenBlock) continue;

        await db.query(
          `INSERT INTO code_assignments (id, round_id, participant_id, code_block_id)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (round_id, participant_id)
           DO UPDATE SET code_block_id = EXCLUDED.code_block_id, assigned_at = CURRENT_TIMESTAMP`,
          [uuidv4(), round_id, participant.id, chosenBlock.id]
        );
        assignedCount++;
      }
    }

    const message = assign_to_students
      ? `Linked "${sourceBlock.title}" to ${targetEvent.name} and assigned to ${assignedCount} active student(s).`
      : `Linked "${sourceBlock.title}" into ${targetEvent.name}'s contest library.`;

    emitToContest(event_id, 'assignments_updated', { roundId: round_id || null, source: 'library_assign' });
    emitToContest(event_id, 'contest_updated', { eventId: event_id, source: 'library_assign' });

    return success(
      res,
      {
        event_id,
        round_id: round_id || null,
        importedCount: importedBlocks.length,
        importedBlockIds: importedBlocks.map((b) => b.id),
        assignedCount,
      },
      message
    );
  } catch (err) {
    console.error('[Assign From Library Error]:', err);
    return error(res, 'Failed to fetch challenge from library.', 500, err.message);
  }
}

module.exports = {
  getCodeBlocks,
  getCodeBlockById,
  createCodeBlock,
  updateCodeBlock,
  deleteCodeBlock,
  assignFromLibrary
};
