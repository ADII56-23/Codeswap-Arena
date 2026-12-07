const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');

/**
 * Finds an active contest matching a provided contest code or PIN.
 * Matches `events.contest_code` (case-insensitive) OR `events.pin_hash`.
 */
async function findEventByCode(rawCode) {
  if (!rawCode) return null;
  const trimmed = String(rawCode).trim();
  if (!trimmed) return null;

  // Fast path: direct contest_code match
  const directRes = await db.query(
    `SELECT e.*, o.full_name as organizer_name, o.organization as organizer_organization
     FROM events e
     JOIN organizers o ON e.organizer_id = o.id
     WHERE e.is_deleted = FALSE AND UPPER(e.contest_code) = UPPER($1)
     LIMIT 1`,
    [trimmed]
  );
  if (directRes.rows.length > 0) {
    return directRes.rows[0];
  }

  // Fallback: bcrypt compare against private pin_hash
  const pinEvents = await db.query(
    `SELECT e.*, o.full_name as organizer_name, o.organization as organizer_organization
     FROM events e
     JOIN organizers o ON e.organizer_id = o.id
     WHERE e.is_deleted = FALSE AND e.pin_hash IS NOT NULL`
  );
  for (const ev of pinEvents.rows) {
    if (await bcrypt.compare(trimmed, ev.pin_hash)) {
      return ev;
    }
  }

  return null;
}

/**
 * Automatically assigns a code challenge matching preferredLanguage
 * (or fallback language in the contest) if an early active round exists.
 */
async function autoAssignForDirectJoin(eventId, participantId, preferredLanguage) {
  const roundRes = await db.query(
    `SELECT id, status FROM rounds
     WHERE event_id = $1 AND status IN ('preparation', 'bug_introduction')
     ORDER BY round_number ASC LIMIT 1`,
    [eventId]
  );
  if (roundRes.rows.length === 0) return null;

  const round = roundRes.rows[0];

  // Check if already assigned
  const existingAssign = await db.query(
    `SELECT id FROM code_assignments WHERE round_id = $1 AND participant_id = $2`,
    [round.id, participantId]
  );
  if (existingAssign.rows.length > 0) return existingAssign.rows[0].id;

  // Prefer challenge matching chosen language, then any challenge in the contest
  let blockRes = await db.query(
    `SELECT id FROM code_blocks
     WHERE COALESCE(is_archived, FALSE) = FALSE
       AND (event_id = $1 OR EXISTS (SELECT 1 FROM contest_code_blocks ccb WHERE ccb.event_id = $1 AND ccb.code_block_id = code_blocks.id))
       AND LOWER(language) = LOWER($2)
     ORDER BY created_at ASC`,
    [eventId, preferredLanguage || '']
  );

  if (blockRes.rows.length === 0) {
    blockRes = await db.query(
      `SELECT id FROM code_blocks
       WHERE COALESCE(is_archived, FALSE) = FALSE
         AND (event_id = $1 OR EXISTS (SELECT 1 FROM contest_code_blocks ccb WHERE ccb.event_id = $1 AND ccb.code_block_id = code_blocks.id))
       ORDER BY created_at ASC`,
      [eventId]
    );
  }

  if (blockRes.rows.length === 0) return null;

  // Pick block using participant count mod blocks length for balance
  const countRes = await db.query(`SELECT COUNT(*) FROM code_assignments WHERE round_id = $1`, [round.id]);
  const idx = parseInt(countRes.rows[0].count, 10) % blockRes.rows.length;
  const chosenBlockId = blockRes.rows[idx].id;

  const assignId = uuidv4();
  await db.query(
    `INSERT INTO code_assignments (id, round_id, participant_id, code_block_id)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (round_id, participant_id) DO NOTHING`,
    [assignId, round.id, participantId, chosenBlockId]
  );

  return assignId;
}

/**
 * Computes decreasing round timers for N rounds.
 * E.g. for 4 rounds:
 *  R1: 15m bug / 25m debug
 *  R2: 12m bug / 20m debug
 *  R3: 10m bug / 15m debug
 *  R4:  8m bug / 10m debug
 */
function getRoundScheduleForIndex(roundNumber) {
  const presets = [
    { name: 'Opening Qualifier', bugMinutes: 15, debugMinutes: 25 },
    { name: 'Elimination Round', bugMinutes: 12, debugMinutes: 20 },
    { name: 'Semi-Finals', bugMinutes: 10, debugMinutes: 15 },
    { name: 'Grand Finals', bugMinutes: 8, debugMinutes: 10 },
  ];
  if (roundNumber >= 1 && roundNumber <= presets.length) {
    return presets[roundNumber - 1];
  }
  const extra = roundNumber - presets.length;
  return {
    name: `Stage ${roundNumber}`,
    bugMinutes: Math.max(5, 8 - extra),
    debugMinutes: Math.max(8, 10 - extra),
  };
}

/**
 * Inserts a new participant row while guaranteeing a collision-free
 * `(event_id, participant_code)` value even when prior participants were deleted
 * or concurrent joins race.
 */
async function insertParticipantWithUniqueCode({
  eventId,
  prefix = 'TEAM',
  displayName,
  email = null,
  preferredLanguage = null,
  accessCodeHash = null,
  status = 'active',
  studentId = null,
}) {
  const existingRes = await db.query(
    `SELECT participant_code FROM participants WHERE event_id = $1`,
    [eventId]
  );

  const codeRegex = new RegExp(`^${prefix}(\\d+)$`, 'i');
  const existingCodes = new Set();
  let maxNum = 0;

  for (const row of existingRes.rows) {
    const code = String(row.participant_code || '').trim();
    if (!code) continue;
    existingCodes.add(code.toUpperCase());
    const match = code.match(codeRegex);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  let nextNum = maxNum + 1;
  const maxAttempts = 15;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let pCode = `${prefix}${String(nextNum).padStart(3, '0')}`;
    while (existingCodes.has(pCode.toUpperCase())) {
      nextNum++;
      pCode = `${prefix}${String(nextNum).padStart(3, '0')}`;
    }

    const pId = uuidv4();
    try {
      await db.query(
        `INSERT INTO participants (id, event_id, student_id, participant_code, display_name, email, preferred_language, access_code_hash, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [pId, eventId, studentId, pCode, displayName, email, preferredLanguage, accessCodeHash, status]
      );
      return { id: pId, participant_code: pCode };
    } catch (err) {
      if (
        err &&
        err.code === '23505' &&
        err.constraint === 'participants_event_id_participant_code_key' &&
        attempt < maxAttempts - 1
      ) {
        existingCodes.add(pCode.toUpperCase());
        nextNum++;
        continue;
      }
      throw err;
    }
  }

  throw new Error('Unable to allocate a unique participant code.');
}

module.exports = {
  findEventByCode,
  autoAssignForDirectJoin,
  getRoundScheduleForIndex,
  insertParticipantWithUniqueCode,
};
