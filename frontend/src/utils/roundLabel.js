/**
 * Formats a round title as "Round N: <Name>" without duplicating an existing
 * "Round N" prefix if `round_name` already starts with one.
 *
 * @param {object} round
 * @returns {string}
 */
export function formatRoundTitle(round) {
  if (!round) return '';
  const num = round.round_number;
  const rawName = String(round.round_name || '').trim();
  const stripped = rawName.replace(/^(?:round\s*\d+\s*[:\-–—]?\s*)+/i, '').trim();

  if (num === undefined || num === null || num === '') {
    return rawName;
  }
  return stripped ? `Round ${num}: ${stripped}` : `Round ${num}`;
}

/**
 * Selects the current active round (first round whose status is not 'completed'),
 * falling back to the final round if all rounds are completed.
 *
 * @param {Array<object>} rounds
 * @returns {object|null}
 */
export function pickCurrentRound(rounds) {
  if (!Array.isArray(rounds) || rounds.length === 0) return null;
  return rounds.find((r) => r.status !== 'completed') || rounds[rounds.length - 1];
}
