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
      queryStr += ` WHERE cb.event_id = $1`;
    } else {
      params.push(req.user.id);
      queryStr += ` WHERE cb.organizer_id = $1`;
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
  try {
    const { id } = req.params;
    const existingBlock = await db.query(`SELECT event_id FROM code_blocks WHERE id = $1`, [id]);
    const blockEventId = existingBlock.rows[0]?.event_id;
    await db.query(`DELETE FROM code_blocks WHERE id = $1`, [id]);
    if (blockEventId) {
      emitToContest(blockEventId, 'assignments_updated', { codeBlockId: id, source: 'code_block_deleted' });
      emitToContest(blockEventId, 'contest_updated', { eventId: blockEventId, source: 'code_block_deleted' });
    }
    return success(res, null, 'Challenge deleted successfully.');
  } catch (err) {
    console.error('[Delete Code Block Error]:', err);
    return error(res, 'Failed to delete challenge.', 500, err.message);
  }
}

// POST /api/code-blocks/:id/assign-to-contest
// Copies a library challenge (and its multi-language variants if any) into a contest
// and optionally assigns it to students in a chosen round.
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
    const sourceRes = await db.query(`SELECT * FROM code_blocks WHERE id = $1`, [id]);
    if (sourceRes.rows.length === 0) {
      return error(res, 'Code challenge not found.', 404);
    }
    const sourceBlock = sourceRes.rows[0];

    // Collect source block + sibling variants if grouped
    let sourceVariants = [sourceBlock];
    if (sourceBlock.problem_group_id) {
      const groupRes = await db.query(
        `SELECT * FROM code_blocks WHERE problem_group_id = $1 ORDER BY created_at ASC`,
        [sourceBlock.problem_group_id]
      );
      if (groupRes.rows.length > 0) {
        sourceVariants = groupRes.rows;
      }
    }

    const importedBlocks = [];

    if (sourceBlock.event_id === event_id) {
      // Already belongs to target contest — reuse existing block(s)
      importedBlocks.push(...sourceVariants);
    } else {
      const newGroupId = sourceVariants.length > 1 ? uuidv4() : null;

      for (const variant of sourceVariants) {
        // Reuse if an identical title + language already exists in target contest
        const dupRes = await db.query(
          `SELECT * FROM code_blocks
           WHERE event_id = $1 AND LOWER(title) = LOWER($2) AND LOWER(language) = LOWER($3)
           LIMIT 1`,
          [event_id, variant.title, variant.language]
        );
        if (dupRes.rows.length > 0) {
          importedBlocks.push(dupRes.rows[0]);
          continue;
        }

        const newBlockId = uuidv4();
        await db.query(
          `INSERT INTO code_blocks (
            id, event_id, organizer_id, problem_group_id, title, description,
            language, difficulty, original_code, input_format, expected_output,
            time_limit_ms, memory_limit_kb, marks
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [
            newBlockId,
            event_id,
            req.user.id,
            newGroupId,
            variant.title,
            variant.description,
            variant.language,
            variant.difficulty,
            variant.original_code,
            variant.input_format,
            variant.expected_output,
            variant.time_limit_ms || 2000,
            variant.memory_limit_kb || 128000,
            variant.marks || 100
          ]
        );

        const tcRes = await db.query(
          `SELECT is_hidden, input_data, expected_output, marks
           FROM test_cases WHERE code_block_id = $1 ORDER BY created_at ASC`,
          [variant.id]
        );
        for (const tc of tcRes.rows) {
          await db.query(
            `INSERT INTO test_cases (id, code_block_id, is_hidden, input_data, expected_output, marks)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [uuidv4(), newBlockId, tc.is_hidden, tc.input_data, tc.expected_output, tc.marks || 10]
          );
        }

        importedBlocks.push({ ...variant, id: newBlockId, event_id });
      }
    }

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
      ? `Fetched "${sourceBlock.title}" into ${targetEvent.name} and assigned to ${assignedCount} active student(s).`
      : `Fetched "${sourceBlock.title}" into ${targetEvent.name}'s contest library.`;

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
