/**
 * Computes authoritative remaining seconds for a round using server timestamps.
 * Ensures paused rounds preserve exact frozen time and unstarted stages reflect
 * their configured duration instead of 0.
 *
 * @param {object} round
 * @param {Date} now
 * @returns {number}
 */
function computeServerRemainingSeconds(round, now = new Date()) {
  if (!round) return 0;

  if (round.status === 'preparation') {
    if (round.time_remaining_seconds !== null && round.time_remaining_seconds !== undefined) {
      return Math.max(0, round.time_remaining_seconds);
    }
    return (round.bug_intro_duration_minutes || 15) * 60;
  }

  if (round.status === 'submission_locked' || round.status === 'swap_configuration') {
    if (round.time_remaining_seconds !== null && round.time_remaining_seconds !== undefined) {
      return Math.max(0, round.time_remaining_seconds);
    }
    return (round.debug_duration_minutes || 25) * 60;
  }

  if (round.status === 'bug_introduction') {
    const totalSeconds = (round.bug_intro_duration_minutes || 15) * 60;
    if (round.timer_paused_at) {
      if (round.time_remaining_seconds !== null && round.time_remaining_seconds !== undefined) {
        return Math.max(0, round.time_remaining_seconds);
      }
      if (round.bug_intro_start_time) {
        const elapsedAtPause = Math.floor((new Date(round.timer_paused_at) - new Date(round.bug_intro_start_time)) / 1000);
        return Math.max(0, totalSeconds - Math.max(0, elapsedAtPause));
      }
      return totalSeconds;
    }
    if (round.bug_intro_start_time) {
      const elapsed = Math.floor((now - new Date(round.bug_intro_start_time)) / 1000);
      return Math.max(0, totalSeconds - Math.max(0, elapsed));
    }
    return Math.max(0, round.time_remaining_seconds ?? totalSeconds);
  }

  if (round.status === 'debugging') {
    const totalSeconds = (round.debug_duration_minutes || 25) * 60;
    if (round.timer_paused_at) {
      if (round.time_remaining_seconds !== null && round.time_remaining_seconds !== undefined) {
        return Math.max(0, round.time_remaining_seconds);
      }
      if (round.debug_start_time) {
        const elapsedAtPause = Math.floor((new Date(round.timer_paused_at) - new Date(round.debug_start_time)) / 1000);
        return Math.max(0, totalSeconds - Math.max(0, elapsedAtPause));
      }
      return totalSeconds;
    }
    if (round.debug_start_time) {
      const elapsed = Math.floor((now - new Date(round.debug_start_time)) / 1000);
      return Math.max(0, totalSeconds - Math.max(0, elapsed));
    }
    return Math.max(0, round.time_remaining_seconds ?? totalSeconds);
  }

  return Math.max(0, round.time_remaining_seconds || 0);
}

module.exports = {
  computeServerRemainingSeconds,
};
