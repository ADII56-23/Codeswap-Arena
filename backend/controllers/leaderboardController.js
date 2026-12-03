const db = require('../database/db');
const { success, error } = require('../utils/response');

// GET /api/rounds/:id/leaderboard (Round Leaderboard)
async function getRoundLeaderboard(req, res) {
  try {
    const { id } = req.params;

    const roundRes = await db.query(`SELECT id, event_id, round_number, round_name, status FROM rounds WHERE id = $1`, [id]);
    if (roundRes.rows.length === 0) return error(res, 'Round not found.', 404);
    const round = roundRes.rows[0];

    // Qualification Ranking Priority:
    // 1. Fully fixed teams first (is_fully_fixed DESC)
    // 2. Fastest completion time among fully fixed teams (time_taken_seconds ASC)
    // 3. If incomplete: fewest unresolved errors (unresolved_errors_count ASC)
    // 4. Most correct fixes (correct_fixes_count DESC)
    // 5. Higher total score & earlier submission
    const result = await db.query(
      `SELECT 
        p.id as participant_id,
        p.participant_code,
        p.display_name,
        p.preferred_language,
        p.is_eliminated,
        ev.automated_score,
        ev.organizer_score,
        ev.explanation_score,
        ev.total_score,
        ev.test_cases_passed,
        ev.total_test_cases,
        ev.correct_fixes_count,
        ev.unresolved_errors_count,
        ev.total_inserted_errors,
        ev.is_fully_fixed,
        ev.time_taken_seconds,
        ev.is_qualified,
        ev.status as evaluation_status,
        ds.submission_time
       FROM participants p
       JOIN evaluations ev ON ev.participant_id = p.id AND ev.round_id = $1
       JOIN debug_submissions ds ON ev.debug_submission_id = ds.id
       WHERE p.event_id = $2 AND p.status = 'active'
       ORDER BY 
         ev.is_fully_fixed DESC,
         CASE WHEN ev.is_fully_fixed THEN ev.time_taken_seconds ELSE 999999 END ASC,
         ev.unresolved_errors_count ASC,
         ev.correct_fixes_count DESC,
         ev.total_score DESC, 
         ds.submission_time ASC`,
      [id, round.event_id]
    );

    // Assign rank
    const leaderboard = result.rows.map((row, index) => ({
      rank: index + 1,
      ...row
    }));

    return success(res, {
      round,
      leaderboard
    });
  } catch (err) {
    console.error('[Round Leaderboard Error]:', err);
    return error(res, 'Failed to fetch round leaderboard.', 500, err.message);
  }
}

// GET /api/events/:id/leaderboard (Overall Contest Leaderboard across all rounds)
async function getEventLeaderboard(req, res) {
  try {
    const { id } = req.params;

    const eventRes = await db.query(`SELECT id, name, status FROM events WHERE id = $1`, [id]);
    if (eventRes.rows.length === 0) return error(res, 'Contest not found.', 404);
    const contest = eventRes.rows[0];

    // Aggregate overall scores across all completed rounds
    const result = await db.query(
      `SELECT 
        p.id as participant_id,
        p.participant_code,
        p.display_name,
        p.preferred_language,
        p.is_eliminated,
        COALESCE(SUM(ev.automated_score), 0)::numeric as total_auto_score,
        COALESCE(SUM(ev.organizer_score + ev.explanation_score), 0)::numeric as total_manual_score,
        COALESCE(SUM(ev.total_score), 0)::numeric as total_score,
        COALESCE(SUM(ev.test_cases_passed), 0)::int as total_tests_passed,
        COALESCE(SUM(ev.correct_fixes_count), 0)::int as correct_fixes_count,
        COALESCE(SUM(ev.unresolved_errors_count), 0)::int as unresolved_errors_count,
        COALESCE(SUM(ev.time_taken_seconds), 0)::int as time_taken_seconds,
        BOOL_OR(ev.is_fully_fixed) as is_fully_fixed,
        BOOL_OR(ev.is_qualified) as is_qualified,
        COUNT(ev.id)::int as completed_rounds_count
       FROM participants p
       LEFT JOIN evaluations ev ON ev.participant_id = p.id AND ev.event_id = $1
       WHERE p.event_id = $1 AND p.status = 'active'
       GROUP BY p.id, p.participant_code, p.display_name, p.preferred_language, p.is_eliminated
       ORDER BY 
         COALESCE(p.is_eliminated, FALSE) ASC,
         total_score DESC, 
         unresolved_errors_count ASC,
         time_taken_seconds ASC`,
      [id]
    );

    const leaderboard = result.rows.map((row, index) => ({
      rank: index + 1,
      ...row
    }));

    return success(res, {
      contest,
      leaderboard
    });
  } catch (err) {
    console.error('[Contest Leaderboard Error]:', err);
    return error(res, 'Failed to fetch contest leaderboard.', 500, err.message);
  }
}

module.exports = {
  getRoundLeaderboard,
  getEventLeaderboard
};
