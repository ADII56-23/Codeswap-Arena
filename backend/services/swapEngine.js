const { v4: uuidv4 } = require('uuid');
const db = require('../database/db');
const { analyzeModifications } = require('../utils/codeDiff');

function normalizeLang(lang) {
  return String(lang || 'python').trim().toLowerCase();
}

/**
 * Validates a complete swap mapping configuration (peer same-language swaps + optional organizer fallbacks).
 */
function validateSwapMappings(
  mappings,
  eligibleParticipantIds,
  submittedParticipantIds,
  {
    participantLanguageMap = {},
    submissionLanguageMap = {},
    maxErrorsPerRound = 6,
  } = {}
) {
  const errors = [];

  if (!mappings || !Array.isArray(mappings) || mappings.length === 0) {
    errors.push('No swap mappings or organizer fallback assignments provided.');
    return { isValid: false, errors };
  }

  const senders = new Set();
  const recipients = new Set();

  for (const m of mappings) {
    const isFallback = Boolean(m.is_organizer_fallback || m.mapping_type === 'organizer_fallback');
    const { sender_participant_id, recipient_participant_id } = m;

    if (!recipient_participant_id) {
      errors.push('Every mapping must specify a recipient participant.');
      continue;
    }

    if (!eligibleParticipantIds.includes(recipient_participant_id)) {
      errors.push(`Recipient ${recipient_participant_id} is not an active eligible participant in this contest.`);
    }

    if (recipients.has(recipient_participant_id)) {
      errors.push(`Duplicate recipient detected: Participant receives multiple assignments.`);
    }
    recipients.add(recipient_participant_id);

    if (isFallback) {
      if (!m.custom_buggy_code || !String(m.custom_buggy_code).trim()) {
        errors.push(`Organizer fallback buggy code is empty for recipient ${recipient_participant_id}.`);
      }
      if (!m.code_block_id && !m.language) {
        errors.push(`Organizer fallback must specify a challenge or programming language.`);
      }
      const errCount = Number(m.custom_error_count ?? 1);
      if (errCount < 1 || errCount > maxErrorsPerRound) {
        errors.push(
          `Organizer fallback error count (${errCount}) must be between 1 and ${maxErrorsPerRound} for this round.`
        );
      }
      continue;
    }

    // Standard peer-to-peer swap mapping
    if (!sender_participant_id) {
      errors.push('Peer swap mapping must specify both sender and recipient.');
      continue;
    }

    if (sender_participant_id === recipient_participant_id) {
      errors.push(`Self-assignment detected: Participant cannot receive their own buggy code.`);
    }

    if (senders.has(sender_participant_id)) {
      errors.push(`Duplicate sender detected: Participant ${sender_participant_id} mapped more than once.`);
    }
    senders.add(sender_participant_id);

    if (!submittedParticipantIds.includes(sender_participant_id)) {
      errors.push(`Sender ${sender_participant_id} has not submitted any code modification.`);
    }

    // Strict same-language enforcement
    const senderLang = submissionLanguageMap[sender_participant_id] || normalizeLang(m.language);
    const recipientLang = participantLanguageMap[recipient_participant_id];
    if (senderLang && recipientLang && senderLang !== recipientLang) {
      errors.push(
        `Language mismatch: Recipient chose ${recipientLang.toUpperCase()} and cannot receive ${senderLang.toUpperCase()} code.`
      );
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Generates language-matched non-self derangements (`sender.language === recipient.language`).
 * Solo participants in a language group are left with `recipient_participant_id: null`
 * and `needs_organizer_fallback: true` so the organizer can inject buggy code in that language.
 */
function generateDerangementDraft(participantsWithSubmissions) {
  const byLanguage = new Map();
  for (const s of participantsWithSubmissions) {
    const lang = normalizeLang(s.language);
    if (!byLanguage.has(lang)) byLanguage.set(lang, []);
    byLanguage.get(lang).push(s);
  }

  const draftResults = [];

  for (const [lang, group] of byLanguage.entries()) {
    const n = group.length;
    if (n < 2) {
      const solo = group[0];
      draftResults.push({
        round_id: solo.round_id,
        event_id: solo.event_id,
        modification_submission_id: solo.modification_submission_id,
        sender_participant_id: solo.participant_id,
        sender_display_name: solo.display_name,
        sender_participant_code: solo.participant_code,
        language: lang,
        challenge_title: solo.challenge_title,
        recipient_participant_id: null,
        recipient_display_name: null,
        recipient_participant_code: null,
        needs_organizer_fallback: true,
      });
      continue;
    }

    const senders = [...group];
    let recipients = [...group];
    let isValidDerangement = false;
    let attempts = 0;

    while (!isValidDerangement && attempts < 100) {
      attempts++;
      for (let i = recipients.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [recipients[i], recipients[j]] = [recipients[j], recipients[i]];
      }
      isValidDerangement = senders.every((s, idx) => s.participant_id !== recipients[idx].participant_id);
    }

    if (!isValidDerangement) {
      recipients = senders.map((_, idx) => senders[(idx + 1) % n]);
    }

    for (let idx = 0; idx < senders.length; idx++) {
      const s = senders[idx];
      const r = recipients[idx];
      draftResults.push({
        round_id: s.round_id,
        event_id: s.event_id,
        modification_submission_id: s.modification_submission_id,
        sender_participant_id: s.participant_id,
        sender_display_name: s.display_name,
        sender_participant_code: s.participant_code,
        language: lang,
        challenge_title: s.challenge_title,
        recipient_participant_id: r.participant_id,
        recipient_display_name: r.display_name,
        recipient_participant_code: r.participant_code,
        needs_organizer_fallback: false,
      });
    }
  }

  return draftResults;
}

/**
 * Atomic publication of peer swaps & organizer fallback buggy challenges.
 */
async function publishSwaps({ roundId, eventId, mappings, organizerId }) {
  const client = await db.getClient();

  try {
    // 1. Delete previous unpublished draft mappings for this round
    await client.query(
      `DELETE FROM swap_assignments WHERE round_id = $1 AND is_published = FALSE`,
      [roundId]
    );

    const now = new Date();
    const roundRes = await client.query(
      `SELECT debug_duration_minutes, round_number, max_errors FROM rounds WHERE id = $1`,
      [roundId]
    );
    const roundRow = roundRes.rows[0] || {};
    const durationMinutes = roundRow.debug_duration_minutes || 30;
    const roundNumber = roundRow.round_number || 1;
    const maxErrors = roundRow.max_errors || 6;

    // 2. Insert new published mappings (peer swaps OR organizer-crafted fallback code)
    for (const m of mappings) {
      const swapId = uuidv4();
      const isFallback = Boolean(m.is_organizer_fallback || m.mapping_type === 'organizer_fallback');

      if (isFallback) {
        let blockId = m.code_block_id || null;
        const lang = normalizeLang(m.language);
        const cleanOriginal = m.original_code || m.custom_buggy_code;
        const buggyCode = m.custom_buggy_code;

        if (!blockId) {
          // Create a challenge block in this contest & language if organizer wrote custom standalone code
          blockId = uuidv4();
          await client.query(
            `INSERT INTO code_blocks (id, event_id, organizer_id, title, description, language, difficulty, original_code, input_format, expected_output)
             VALUES ($1, $2, $3, $4, $5, $6, 'medium', $7, $8, $9)`,
            [
              blockId,
              eventId,
              organizerId,
              (m.title || `Round ${roundNumber} Organizer Debug (${lang.toUpperCase()})`).trim(),
              (m.description || `Fix the intentional errors introduced by the organizer in this ${lang.toUpperCase()} challenge.`).trim(),
              lang,
              cleanOriginal,
              m.sample_input || null,
              m.sample_output || null,
            ]
          );

          if (m.sample_input && m.sample_output) {
            await client.query(
              `INSERT INTO test_cases (id, code_block_id, is_hidden, input_data, expected_output, marks)
               VALUES ($1, $2, FALSE, $3, $4, 50)`,
              [uuidv4(), blockId, m.sample_input, m.sample_output]
            );
          }
        }

        const blockOrigRes = await client.query(`SELECT original_code FROM code_blocks WHERE id = $1`, [blockId]);
        const baseOriginal = blockOrigRes.rows[0]?.original_code || cleanOriginal;
        const diff = analyzeModifications(baseOriginal, buggyCode);
        const errCount = Math.max(1, Math.min(maxErrors, Number(m.custom_error_count || diff.errorCount || 1)));

        await client.query(
          `INSERT INTO swap_assignments (
            id, round_id, event_id, modification_submission_id, sender_participant_id,
            recipient_participant_id, code_block_id, custom_buggy_code, custom_error_count,
            is_organizer_fallback, is_published, published_at
          ) VALUES ($1, $2, $3, NULL, NULL, $4, $5, $6, $7, TRUE, TRUE, $8)`,
          [swapId, roundId, eventId, m.recipient_participant_id, blockId, buggyCode, errCount, now]
        );
      } else {
        await client.query(
          `INSERT INTO swap_assignments (
            id, round_id, event_id, modification_submission_id, sender_participant_id,
            recipient_participant_id, is_organizer_fallback, is_published, published_at
          ) VALUES ($1, $2, $3, $4, $5, $6, FALSE, TRUE, $7)`,
          [swapId, roundId, eventId, m.modification_submission_id, m.sender_participant_id, m.recipient_participant_id, now]
        );
      }
    }

    // 3. Advance round state to 'debugging' and set debug_start_time
    await client.query(
      `UPDATE rounds 
       SET status = 'debugging', 
           debug_start_time = $1, 
           timer_paused_at = NULL,
           time_remaining_seconds = $2,
           updated_at = $3
       WHERE id = $4`,
      [now, durationMinutes * 60, now, roundId]
    );

    // 4. Audit log
    await client.query(
      `INSERT INTO audit_logs (id, event_id, actor_id, actor_role, action, details)
       VALUES ($1, $2, $3, 'organizer', 'SWAPS_PUBLISHED', $4)`,
      [
        uuidv4(),
        eventId,
        organizerId,
        JSON.stringify({ roundId, count: mappings.length, timestamp: now })
      ]
    );

    await client.commit();
    return { success: true, count: mappings.length, publishedAt: now };
  } catch (err) {
    await client.rollback();
    throw err;
  }
}

module.exports = {
  validateSwapMappings,
  generateDerangementDraft,
  publishSwaps
};
