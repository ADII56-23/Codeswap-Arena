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
