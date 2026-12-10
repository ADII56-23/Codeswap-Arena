import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { roundApi, swapApi } from '../../services/api';
import { pickCurrentRound } from '../../utils/roundLabel';
import { analyzeModifications } from '../../utils/codeDiff';
import { SUPPORTED_LANGUAGES } from '../../utils/languages';
import { useContestTimerSync } from '../../hooks/useContestTimerSync';
import { useCodeExecution } from '../../hooks/useCodeExecution';
import CodeEditor from '../../components/CodeEditor';
import OutputPanel from '../../components/OutputPanel';
import Loading from '../../components/Loading';
import {
  Repeat2,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowRight,
  Send,
  Lock,
  Bug,
  X,
  Edit3
} from 'lucide-react';

const FALLBACK_STARTERS = {
  python: `def solve(arr):\n    # Introduce up to max round errors here\n    total = 0\n    for x in arr:\n        total += x\n    return total\n\nprint(solve([1, 2, 3]))\n`,
  javascript: `function solve(arr) {\n  // Introduce up to max round errors here\n  return arr.reduce((a, b) => a + b, 0);\n}\n\nconsole.log(solve([1, 2, 3]));\n`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    int a = 5, b = 10;\n    cout << (a + b) << endl;\n    return 0;\n}\n`,
  java: `public class Main {\n    public static void main(String[] args) {\n        int a = 5, b = 10;\n        System.out.println(a + b);\n    }\n}\n`,
  c: `#include <stdio.h>\n\nint main() {\n    int a = 5, b = 10;\n    printf("%d\\n", a + b);\n    return 0;\n}\n`,
};

export default function SwapManager() {
  const { id: eventId } = useParams();
  const [rounds, setRounds] = useState([]);
  const [selectedRoundId, setSelectedRoundId] = useState('');
  const [roundMeta, setRoundMeta] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [eligibleRecipients, setEligibleRecipients] = useState([]);
  const [availableCodeBlocks, setAvailableCodeBlocks] = useState([]);
  const [mappings, setMappings] = useState([]);
  const [fallbackMappings, setFallbackMappings] = useState({}); // keyed by recipient_participant_id
  const [isPublished, setIsPublished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [publishSuccess, setPublishSuccess] = useState(false);
  const manualRoundSelectRef = useRef(false);

  // Organizer Fallback Bug Injection Modal State
  const [fallbackModalOpen, setFallbackModalOpen] = useState(false);
  const [fallbackRecipient, setFallbackRecipient] = useState(null);
  const [fbLanguage, setFbLanguage] = useState('java');
  const [fbBlockId, setFbBlockId] = useState('');
  const [fbTitle, setFbTitle] = useState('');
  const [fbOriginalCode, setFbOriginalCode] = useState('');
  const [fbBuggyCode, setFbBuggyCode] = useState('');
  const [fbSampleInput, setFbSampleInput] = useState('');
  const [fbSampleOutput, setFbSampleOutput] = useState('');
  const { customInput, setCustomInput, execResult, isRunning, runCode, resetExecution } = useCodeExecution();

  const loadRounds = useCallback(async () => {
    try {
      const res = await roundApi.getRounds(eventId);
      if (res.success && res.data?.rounds) {
        const list = res.data.rounds;
        setRounds(list);
        setSelectedRoundId((prevId) => {
          if (manualRoundSelectRef.current && prevId && list.some((r) => r.id === prevId)) {
            return prevId;
          }
          const defaultRound = pickCurrentRound(list);
          return defaultRound ? defaultRound.id : prevId;
        });
      }
    } catch (err) {
      console.error('Failed to load rounds:', err);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadRounds();
  }, [loadRounds]);

  const fetchSwapsData = useCallback(async () => {
    if (!selectedRoundId) return;
    try {
      const res = await swapApi.getSwaps(selectedRoundId);
      if (res.success && res.data) {
        const subs = res.data.submissions || [];
        setRoundMeta(res.data.round || null);
        setSubmissions(subs);
        setEligibleRecipients(res.data.eligibleRecipients || []);
        setAvailableCodeBlocks(res.data.availableCodeBlocks || []);
        setIsPublished(Boolean(res.data.isPublished));

        setMappings((prev) =>
          subs.map((s) => {
            const existingDraft = !res.data.isPublished
              ? prev.find((m) => m.modification_submission_id === s.modification_submission_id)
              : null;
            return {
              modification_submission_id: s.modification_submission_id,
              sender_participant_id: s.sender_participant_id,
              sender_display_name: s.sender_display_name,
              sender_participant_code: s.sender_participant_code,
              language: String(s.language || 'python').toLowerCase(),
              recipient_participant_id: s.recipient_participant_id || existingDraft?.recipient_participant_id || '',
            };
          })
        );

        // Prepopulate published fallback assignments if round was already published
        const publishedFallbacks = res.data.fallbackAssignments || [];
        if (publishedFallbacks.length > 0) {
          const map = {};
          for (const fb of publishedFallbacks) {
            map[fb.recipient_participant_id] = {
              mapping_type: 'organizer_fallback',
              is_organizer_fallback: true,
              recipient_participant_id: fb.recipient_participant_id,
              code_block_id: fb.code_block_id,
              language: fb.language,
              challenge_title: fb.challenge_title,
              custom_buggy_code: fb.custom_buggy_code,
              custom_error_count: fb.custom_error_count,
            };
          }
          setFallbackMappings(map);
        }
      }
    } catch (err) {
      console.error('Failed to load swaps:', err);
    }
  }, [selectedRoundId]);

  useEffect(() => {
    setFallbackMappings({});
    fetchSwapsData();
  }, [selectedRoundId, fetchSwapsData]);

  useContestTimerSync(
    eventId,
    () => {
      loadRounds();
      fetchSwapsData();
    },
    Boolean(eventId)
  );

  const maxRoundErrors = roundMeta?.max_errors || 6;

  // Auto-derangement draft generator (language-matched)
  const handleGenerateDraft = async () => {
    try {
      const res = await swapApi.generateDraft(selectedRoundId);
      if (res.success && res.data?.draftMappings) {
        const drafts = res.data.draftMappings;
        const newMappings = submissions.map((s) => {
          const matchedDraft = drafts.find((d) => d.modification_submission_id === s.modification_submission_id);
          return {
            modification_submission_id: s.modification_submission_id,
            sender_participant_id: s.sender_participant_id,
            sender_display_name: s.sender_display_name,
            sender_participant_code: s.sender_participant_code,
            language: String(s.language || 'python').toLowerCase(),
            recipient_participant_id: matchedDraft?.recipient_participant_id || '',
          };
        });
        setMappings(newMappings);
      }
    } catch (err) {
      alert(err.message || 'Failed to generate swap draft.');
    }
  };

  const handleRecipientChange = (senderId, recipientId) => {
    setMappings((prev) =>
      prev.map((m) =>
        m.sender_participant_id === senderId ? { ...m, recipient_participant_id: recipientId } : m
      )
    );
  };

  // Determine recipients already receiving a peer swap
  const peerAssignedRecipientIds = useMemo(() => {
    const set = new Set();
    for (const m of mappings) {
      if (m.recipient_participant_id) set.add(m.recipient_participant_id);
    }
    return set;
  }, [mappings]);

  // Any active eligible participant who is NOT receiving a peer swap needs an Organizer Fallback in their language
  const unpairedRecipients = useMemo(
    () => eligibleRecipients.filter((r) => !peerAssignedRecipientIds.has(r.participant_id)),
    [eligibleRecipients, peerAssignedRecipientIds]
  );

  // Validation across peer mappings + fallback mappings
  const validationErrors = [];
  const seenRecipients = new Set();

  for (const m of mappings) {
    const senderLang = String(m.language || 'python').toLowerCase();
    const sameLangPeers = eligibleRecipients.filter(
      (r) =>
        r.participant_id !== m.sender_participant_id &&
        String(r.language || 'python').toLowerCase() === senderLang
    );

    if (!m.recipient_participant_id) {
      if (sameLangPeers.length > 0) {
        validationErrors.push(
          `Sender ${m.sender_participant_code} (${senderLang.toUpperCase()}) needs a same-language recipient selected.`
        );
      }
      continue;
    }

    if (m.sender_participant_id === m.recipient_participant_id) {
      validationErrors.push(`Self-assignment: ${m.sender_participant_code} cannot receive their own code.`);
    }

    const recipObj = eligibleRecipients.find((r) => r.participant_id === m.recipient_participant_id);
    if (recipObj && String(recipObj.language || '').toLowerCase() !== senderLang) {
      validationErrors.push(
        `Language mismatch: ${recipObj.display_name} (${recipObj.language?.toUpperCase()}) cannot receive ${senderLang.toUpperCase()} code.`
      );
    }

    if (seenRecipients.has(m.recipient_participant_id)) {
      validationErrors.push(
        `Duplicate recipient: ${recipObj?.display_name || m.recipient_participant_id} receives multiple submissions.`
      );
    }
    seenRecipients.add(m.recipient_participant_id);
  }

  for (const recip of unpairedRecipients) {
    if (!fallbackMappings[recip.participant_id]) {
      validationErrors.push(
        `${recip.display_name} (${recip.participant_code} • ${String(recip.language || 'python').toUpperCase()}) has no opponent to swap with — inject organizer buggy code.`
      );
    }
  }

  const combinedMappingsForPublish = useMemo(() => {
    const peerList = mappings
      .filter((m) => Boolean(m.recipient_participant_id))
      .map((m) => ({
        mapping_type: 'peer',
        is_organizer_fallback: false,
        modification_submission_id: m.modification_submission_id,
        sender_participant_id: m.sender_participant_id,
        recipient_participant_id: m.recipient_participant_id,
        language: m.language,
      }));
    const fbList = unpairedRecipients
      .map((r) => fallbackMappings[r.participant_id])
      .filter(Boolean);
    return [...peerList, ...fbList];
  }, [mappings, unpairedRecipients, fallbackMappings]);

  const isValid = validationErrors.length === 0 && combinedMappingsForPublish.length > 0;

  // Open Organizer Bug Injection Modal for an unpaired participant
  const openFallbackModal = (recipient) => {
    const existing = fallbackMappings[recipient.participant_id];
    const targetLang = String(existing?.language || recipient.language || 'java').toLowerCase();
    const matchingBlocks = availableCodeBlocks.filter(
      (b) => String(b.language || '').toLowerCase() === targetLang
    );
    const initialBlock = existing?.code_block_id
      ? availableCodeBlocks.find((b) => b.id === existing.code_block_id) || matchingBlocks[0]
      : matchingBlocks[0] || null;

    setFallbackRecipient(recipient);
    setFbLanguage(targetLang);
    setFbBlockId(initialBlock?.id || '');
    setFbTitle(existing?.title || initialBlock?.title || `Round ${roundMeta?.round_number || 1} Debug Challenge`);
    const baseCode = initialBlock?.original_code || existing?.original_code || FALLBACK_STARTERS[targetLang] || '';
    setFbOriginalCode(baseCode);
    setFbBuggyCode(existing?.custom_buggy_code || baseCode);
    setFbSampleInput(existing?.sample_input || '');
    setFbSampleOutput(existing?.sample_output || '');
    resetExecution('');
    setFallbackModalOpen(true);
  };

  const handleFallbackLangChange = (nextLang) => {
    setFbLanguage(nextLang);
    const matchingBlocks = availableCodeBlocks.filter(
      (b) => String(b.language || '').toLowerCase() === nextLang
    );
    const firstBlock = matchingBlocks[0] || null;
    setFbBlockId(firstBlock?.id || '');
    setFbTitle(firstBlock?.title || `Round ${roundMeta?.round_number || 1} Debug (${nextLang.toUpperCase()})`);
    const base = firstBlock?.original_code || FALLBACK_STARTERS[nextLang] || '';
    setFbOriginalCode(base);
    setFbBuggyCode(base);
  };

  const handleFallbackBlockChange = (nextBlockId) => {
    setFbBlockId(nextBlockId);
    if (!nextBlockId) {
      const starter = FALLBACK_STARTERS[fbLanguage] || '';
      setFbOriginalCode(starter);
      setFbBuggyCode(starter);
      setFbTitle(`Round ${roundMeta?.round_number || 1} Custom (${fbLanguage.toUpperCase()})`);
      return;
    }
    const block = availableCodeBlocks.find((b) => b.id === nextBlockId);
    if (block) {
      setFbLanguage(String(block.language || fbLanguage).toLowerCase());
      setFbTitle(block.title);
      setFbOriginalCode(block.original_code || '');
      setFbBuggyCode(block.original_code || '');
    }
  };

  const fbDiff = useMemo(
    () => analyzeModifications(fbOriginalCode || '', fbBuggyCode || ''),
    [fbOriginalCode, fbBuggyCode]
  );

  const isFbCountValid = fbDiff.errorCount >= 1 && fbDiff.errorCount <= maxRoundErrors;

  const handleSaveFallback = (e) => {
    e.preventDefault();
    if (!fallbackRecipient || !fbBuggyCode.trim()) return;
    if (!isFbCountValid) {
      alert(`Please introduce between 1 and ${maxRoundErrors} intentional errors for Round ${roundMeta?.round_number || 1}.`);
      return;
    }

    setFallbackMappings((prev) => ({
      ...prev,
      [fallbackRecipient.participant_id]: {
        mapping_type: 'organizer_fallback',
        is_organizer_fallback: true,
        recipient_participant_id: fallbackRecipient.participant_id,
        language: fbLanguage,
        code_block_id: fbBlockId || null,
        title: fbTitle.trim() || `Round ${roundMeta?.round_number || 1} Debug (${fbLanguage.toUpperCase()})`,
        original_code: fbOriginalCode,
        custom_buggy_code: fbBuggyCode,
        custom_error_count: fbDiff.errorCount,
        sample_input: fbSampleInput,
        sample_output: fbSampleOutput,
      },
    }));
    setFallbackModalOpen(false);
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const res = await swapApi.publishSwaps(selectedRoundId, combinedMappingsForPublish);
      if (res.success) {
        setPublishSuccess(true);
        setConfirmModalOpen(false);
        fetchSwapsData();
      }
    } catch (err) {
      alert(err.message || 'Failed to publish swap assignments.');
    } finally {
      setPublishing(false);
    }
  };

  if (loading) return <Loading message="Loading swap manager engine..." />;

  const matchingFallbackBlocks = availableCodeBlocks.filter(
    (b) => String(b.language || '').toLowerCase() === fbLanguage
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/30 text-[11px] font-bold uppercase tracking-wider whitespace-nowrap">
              <Sparkles className="w-3.5 h-3.5 text-[#facc15] shrink-0" /> Language-Matched Swap Engine
            </span>
            {roundMeta && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#18181c] text-zinc-200 border border-[#27272e] text-[11px] font-mono font-bold whitespace-nowrap">
                Round {roundMeta.round_number} • Max {maxRoundErrors} Error{maxRoundErrors === 1 ? '' : 's'}
              </span>
            )}
            {isPublished && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-bold border border-emerald-500/30 whitespace-nowrap">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> Swaps Published &amp; Live
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Anonymous Code Swap Manager
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
            Swaps strictly match each participant&apos;s chosen programming language (e.g., Java ↔ Java). If a participant has no same-language opponent, inject an organizer buggy challenge for that round and language below.
          </p>
        </div>

        {/* Round Switcher */}
        {rounds.length > 0 && (
          <div className="flex items-center gap-1 bg-[#18181c] p-1 rounded-xl border border-[#27272e] overflow-x-auto max-w-full self-start shrink-0">
            {rounds.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  manualRoundSelectRef.current = true;
                  setPublishSuccess(false);
                  setSelectedRoundId(r.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                  selectedRoundId === r.id
                    ? 'bg-[#121215] text-[#facc15] shadow-sm'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Round {r.round_number}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Action Toolbar */}
      {!isPublished && (
        <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#18181c] border border-[#27272e] text-zinc-200 font-semibold">
              <Repeat2 className="w-3.5 h-3.5 text-[#facc15]" />
              {submissions.length} Submission{submissions.length === 1 ? '' : 's'}
            </span>
            {unpairedRecipients.length > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300 font-semibold">
                <Bug className="w-3.5 h-3.5" />
                {unpairedRecipients.length} Solo / Unpaired
              </span>
            )}
            <span className="text-zinc-500 hidden md:inline">
              {combinedMappingsForPublish.length} / {eligibleRecipients.length} participant{eligibleRecipients.length === 1 ? '' : 's'} assigned
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleGenerateDraft}
              disabled={submissions.length === 0}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] disabled:opacity-50 text-white border border-[#2d2d36] font-semibold text-xs shadow-sm whitespace-nowrap transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#facc15] shrink-0" /> Auto-Draft Same-Language Swap
            </button>

            <button
              type="button"
              onClick={() => setConfirmModalOpen(true)}
              disabled={!isValid || isPublished}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-xs shadow-md shadow-[#facc15]/15 whitespace-nowrap transition-all"
            >
              <Send className="w-3.5 h-3.5 shrink-0" /> Publish &amp; Launch Debugging
            </button>
          </div>
        </div>
      )}

      {/* Validation Status Banner */}
      {!isPublished && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-start justify-between gap-3 ${
            isValid
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-[#facc15]/10 border-[#facc15]/30 text-[#facc15]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {isValid ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            )}
            <div>
              <span className="font-bold">
                {isValid
                  ? 'All Language-Matched Assignments Ready!'
                  : `Action Needed (${validationErrors.length} Issue${validationErrors.length > 1 ? 's' : ''}):`}
              </span>
              {isValid ? (
                <p className="mt-0.5 text-emerald-400">
                  Every active participant receives a challenge in their exact language ({combinedMappingsForPublish.length} total assignments ready).
                </p>
              ) : (
                <ul className="list-disc list-inside mt-1 space-y-0.5 text-[#facc15] font-sans">
                  {validationErrors.slice(0, 4).map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                  {validationErrors.length > 4 && (
                    <li>...and {validationErrors.length - 4} more issues.</li>
                  )}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Published Success Alert */}
      {publishSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-950/35 border border-emerald-500/25 text-emerald-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-bold text-sm block">Challenges Successfully Published!</span>
              <p className="text-xs text-emerald-400 mt-0.5">
                The round has moved to Debugging. Every participant received buggy code in their chosen language.
              </p>
            </div>
          </div>
          <Link
            to={`/organizer/contests/${eventId}/rounds`}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs text-center whitespace-nowrap shrink-0 transition-colors"
          >
            View Round Status
          </Link>
        </div>
      )}

      {/* Organizer Fallback Bug Injection Card (when any participant has no same-language opponent) */}
      {unpairedRecipients.length > 0 && (
        <div className="bg-[#121215] rounded-2xl border border-[#facc15]/35 shadow-sm overflow-hidden">
          <div className="p-4 bg-[#1c1a0e]/70 border-b border-[#facc15]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bug className="w-4 h-4 text-[#facc15] shrink-0" />
              <span className="text-xs font-bold text-white uppercase tracking-wider leading-snug">
                Organizer Bug Injection — Solo / Unpaired Language Participants ({unpairedRecipients.length})
              </span>
            </div>
            <span className="text-[11px] font-mono text-[#facc15] whitespace-nowrap shrink-0">
              Round {roundMeta?.round_number || 1} Limit: 1 – {maxRoundErrors} Error(s)
            </span>
          </div>

          <div className="divide-y divide-[#1f1f24]">
            {unpairedRecipients.map((recip) => {
              const fb = fallbackMappings[recip.participant_id];
              const langLabel = String(fb?.language || recip.language || 'python').toUpperCase();
              return (
                <div key={recip.participant_id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white text-sm">{recip.display_name}</span>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#18181c] text-zinc-300 border border-[#27272e] font-bold">
                        {recip.participant_code}
                      </span>
                      <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25">
                        {langLabel}
                      </span>
                      {fb ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3 shrink-0" /> Buggy Code Ready ({fb.custom_error_count}/{maxRoundErrors} errors)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 bg-amber-500/15 px-2 py-0.5 rounded border border-amber-500/30">
                          No {langLabel} opponent to swap with
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {fb
                        ? `Assigned challenge: "${fb.title || fb.challenge_title}" in ${langLabel}`
                        : `Inject intentional ${langLabel} errors (respecting Round ${roundMeta?.round_number || 1}'s ${maxRoundErrors}-error cap) so this team can debug in ${langLabel}.`}
                    </p>
                  </div>

                  {!isPublished && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openFallbackModal(recip)}
                        className={`w-full sm:w-auto justify-center px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                          fb
                            ? 'bg-[#18181c] hover:bg-[#222229] text-white border border-[#2d2d36]'
                            : 'bg-[#facc15] hover:bg-[#fde047] text-black shadow-md shadow-[#facc15]/15'
                        }`}
                      >
                        {fb ? <Edit3 className="w-3.5 h-3.5 shrink-0" /> : <Bug className="w-3.5 h-3.5 shrink-0" />}
                        {fb ? 'Edit Buggy Code' : `Inject Buggy ${langLabel} Code`}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Swap Mapping Matrix */}
      <div className="bg-[#121215] rounded-2xl border border-[#27272e] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#1f1f24] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
            Peer Language-Matched Mapping Matrix ({submissions.length} Submissions)
          </span>
          {isPublished && (
            <span className="text-xs font-mono text-zinc-500 flex items-center gap-1 whitespace-nowrap">
              <Lock className="w-3.5 h-3.5 shrink-0" /> Immutable Published Configuration
            </span>
          )}
        </div>

        {/* Mobile Cards (< md) */}
        <div className="md:hidden divide-y divide-[#1f1f24]">
          {submissions.length === 0 ? (
            <div className="py-10 px-4 text-center text-zinc-500 text-xs leading-relaxed">
              No bug introduction submissions received in this round. You can use Organizer Bug Injection above to assign buggy code directly to participants.
            </div>
          ) : (
            submissions.map((sub) => {
              const senderLang = String(sub.language || 'python').toLowerCase();
              const currentMapping = mappings.find(
                (m) => m.modification_submission_id === sub.modification_submission_id
              );
              const selectedRecipientId = currentMapping?.recipient_participant_id || '';
              const isSelf = selectedRecipientId === sub.sender_participant_id;
              const sameLangPeers = eligibleRecipients.filter(
                (r) =>
                  r.participant_id !== sub.sender_participant_id &&
                  String(r.language || 'python').toLowerCase() === senderLang
              );

              return (
                <div
                  key={sub.modification_submission_id}
                  className={`p-4 space-y-3 ${isSelf ? 'bg-rose-950/30' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white text-sm">{sub.sender_display_name}</span>
                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#18181c] text-zinc-300 border border-[#27272e] font-bold">
                          {sub.sender_participant_code}
                        </span>
                        <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25">
                          {senderLang}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1 truncate">{sub.challenge_title}</p>
                    </div>

                    <div className="shrink-0">
                      {isSelf ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 bg-rose-500/15 px-2 py-0.5 rounded-md border border-rose-500/30">
                          <XCircle className="w-3 h-3" /> Self
                        </span>
                      ) : selectedRecipientId ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" /> Matched
                        </span>
                      ) : sameLangPeers.length === 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-400 bg-[#18181c] px-2 py-0.5 rounded-md border border-[#27272e]">
                          Solo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#facc15] bg-[#facc15]/15 px-2 py-0.5 rounded-md border border-[#facc15]/30">
                          Unassigned
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">
                      Assigned Same-Language Recipient
                    </label>
                    {isPublished ? (
                      sub.recipient_display_name ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-white text-xs">{sub.recipient_display_name}</span>
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#18181c] text-zinc-300 border border-[#27272e] font-bold">
                            {sub.recipient_participant_code}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-500 italic">No same-language peer</span>
                      )
                    ) : sameLangPeers.length === 0 ? (
                      <span className="text-xs text-amber-300 font-semibold block">
                        No other {senderLang.toUpperCase()} participant — use Organizer Bug Injection above
                      </span>
                    ) : (
                      <select
                        value={selectedRecipientId}
                        onChange={(e) =>
                          handleRecipientChange(sub.sender_participant_id, e.target.value)
                        }
                        className={`w-full px-3 py-2 rounded-xl border text-xs font-medium focus:outline-none bg-[#0e0e11] transition-colors ${
                          isSelf
                            ? 'border-rose-400 text-rose-300 focus:border-rose-600'
                            : selectedRecipientId
                            ? 'border-[#27272e] text-zinc-100 focus:border-[#facc15]'
                            : 'border-amber-300 text-[#facc15] focus:border-amber-500'
                        }`}
                      >
                        <option value="">-- Choose {senderLang.toUpperCase()} Recipient --</option>
                        {eligibleRecipients.map((recip) => {
                          const recipLang = String(recip.language || 'python').toLowerCase();
                          const isSelfOpt = recip.participant_id === sub.sender_participant_id;
                          const isLangMismatch = recipLang !== senderLang;
                          return (
                            <option
                              key={recip.participant_id}
                              value={recip.participant_id}
                              disabled={isSelfOpt || isLangMismatch}
                            >
                              {recip.display_name} ({recip.participant_code}) [{recipLang.toUpperCase()}]
                              {isSelfOpt ? ' [SELF]' : isLangMismatch ? ' [DIFF LANG]' : ''}
                            </option>
                          );
                        })}
                      </select>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0e0e11] text-[11px] font-bold text-zinc-400 uppercase tracking-wider border-b border-[#27272e]">
                <th className="py-3 px-4">Sender Participant</th>
                <th className="py-3 px-4">Code Challenge</th>
                <th className="py-3 px-4 text-center">Language</th>
                <th className="py-3 px-4 text-center w-12">→</th>
                <th className="py-3 px-4">Assigned Same-Language Recipient</th>
                <th className="py-3 px-4 text-center">Mapping Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f1f24] text-sm">
              {submissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-zinc-500 text-xs">
                    No bug introduction submissions received in this round. You can use Organizer Bug Injection above to assign buggy code directly to participants.
                  </td>
                </tr>
              ) : (
                submissions.map((sub) => {
                  const senderLang = String(sub.language || 'python').toLowerCase();
                  const currentMapping = mappings.find(
                    (m) => m.modification_submission_id === sub.modification_submission_id
                  );
                  const selectedRecipientId = currentMapping?.recipient_participant_id || '';
                  const isSelf = selectedRecipientId === sub.sender_participant_id;
                  const sameLangPeers = eligibleRecipients.filter(
                    (r) =>
                      r.participant_id !== sub.sender_participant_id &&
                      String(r.language || 'python').toLowerCase() === senderLang
                  );

                  return (
                    <tr
                      key={sub.modification_submission_id}
                      className={`hover:bg-[#0e0e11] transition-colors ${isSelf ? 'bg-rose-950/30' : ''}`}
                    >
                      <td className="py-3.5 px-4">
                        <div>
                          <span className="font-semibold text-white">{sub.sender_display_name}</span>
                          <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#18181c] text-zinc-300 border border-[#27272e] font-bold ml-2">
                            {sub.sender_participant_code}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="text-xs font-semibold text-zinc-300">{sub.challenge_title}</span>
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25">
                          {senderLang}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-center text-slate-300">
                        <ArrowRight className="w-4 h-4 mx-auto text-[#facc15]" />
                      </td>

                      <td className="py-3.5 px-4">
                        {isPublished ? (
                          sub.recipient_display_name ? (
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white">{sub.recipient_display_name}</span>
                              <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#18181c] text-zinc-300 border border-[#27272e] font-bold">
                                {sub.recipient_participant_code}
                              </span>
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-500 italic">No same-language peer</span>
                          )
                        ) : sameLangPeers.length === 0 ? (
                          <span className="text-xs text-amber-300 font-semibold">
                            No other {senderLang.toUpperCase()} participant — use Organizer Bug Injection above
                          </span>
                        ) : (
                          <select
                            value={selectedRecipientId}
                            onChange={(e) =>
                              handleRecipientChange(sub.sender_participant_id, e.target.value)
                            }
                            className={`w-full max-w-xs px-3 py-1.5 rounded-xl border text-xs font-medium focus:outline-none bg-[#121215] transition-colors ${
                              isSelf
                                ? 'border-rose-400 text-rose-300 focus:border-rose-600'
                                : selectedRecipientId
                                ? 'border-[#27272e] text-zinc-100 focus:border-[#facc15]'
                                : 'border-amber-300 text-[#facc15] focus:border-amber-500'
                            }`}
                          >
                            <option value="">-- Choose {senderLang.toUpperCase()} Recipient --</option>
                            {eligibleRecipients.map((recip) => {
                              const recipLang = String(recip.language || 'python').toLowerCase();
                              const isSelfOpt = recip.participant_id === sub.sender_participant_id;
                              const isLangMismatch = recipLang !== senderLang;
                              return (
                                <option
                                  key={recip.participant_id}
                                  value={recip.participant_id}
                                  disabled={isSelfOpt || isLangMismatch}
                                >
                                  {recip.display_name} ({recip.participant_code}) [{recipLang.toUpperCase()}]
                                  {isSelfOpt ? ' [SELF]' : isLangMismatch ? ' [DIFF LANG]' : ''}
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        {isSelf ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-400 bg-rose-500/15 px-2 py-0.5 rounded-md border border-rose-500/30">
                            <XCircle className="w-3 h-3" /> Self-Assigned
                          </span>
                        ) : selectedRecipientId ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" /> Matched ({senderLang.toUpperCase()})
                          </span>
                        ) : sameLangPeers.length === 0 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-400 bg-[#18181c] px-2 py-0.5 rounded-md border border-[#27272e]">
                            Solo ({senderLang.toUpperCase()})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#facc15] bg-[#facc15]/15 px-2 py-0.5 rounded-md border border-[#facc15]/30">
                            Unassigned
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Organizer Bug Injection Modal */}
      {fallbackModalOpen && fallbackRecipient && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-[#121215] rounded-2xl sm:rounded-3xl border border-[#27272e] shadow-2xl max-w-4xl w-full p-4 sm:p-6 lg:p-8 relative my-4 sm:my-8 max-h-[92vh] overflow-y-auto space-y-4 sm:space-y-5">
            <button
              type="button"
              onClick={() => setFallbackModalOpen(false)}
              className="absolute top-4 right-4 sm:top-5 sm:right-5 p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-[#18181c]"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="pr-8">
              <span className="text-xs font-bold uppercase tracking-wider text-[#facc15] block mb-1">
                Organizer Bug Injection • Round {roundMeta?.round_number || 1}
              </span>
              <h3 className="text-base sm:text-lg font-bold text-white">
                Inject {fbLanguage.toUpperCase()} Buggy Code for {fallbackRecipient.display_name} ({fallbackRecipient.participant_code})
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                This participant has no same-language opponent to swap with. Introduce 1–{maxRoundErrors} intentional errors in {fbLanguage.toUpperCase()} for them to debug.
              </p>
            </div>

            <form onSubmit={handleSaveFallback} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Language
                  </label>
                  <select
                    value={fbLanguage}
                    onChange={(e) => handleFallbackLangChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs font-mono font-bold text-[#facc15] focus:outline-none focus:border-[#facc15]"
                  >
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <option key={l.id} value={l.id}>{l.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Base Challenge ({matchingFallbackBlocks.length} in {fbLanguage.toUpperCase()})
                  </label>
                  <select
                    value={fbBlockId}
                    onChange={(e) => handleFallbackBlockChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-xs text-white focus:outline-none focus:border-[#facc15]"
                  >
                    <option value="">-- Write Custom Standalone Challenge --</option>
                    {matchingFallbackBlocks.map((b) => (
                      <option key={b.id} value={b.id}>{b.title}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1">
                    Round Error Cap Check
                  </label>
                  <div
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                      isFbCountValid
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    <Bug className="w-3.5 h-3.5" />
                    Errors: {fbDiff.errorCount} / {maxRoundErrors} max
                  </div>
                </div>
              </div>

              {!fbBlockId && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-[#0e0e11] border border-[#27272e]">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Challenge Title</label>
                    <input
                      type="text"
                      value={fbTitle}
                      onChange={(e) => setFbTitle(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0a0a0b] border border-[#27272e] text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Sample Input (Optional)</label>
                    <input
                      type="text"
                      value={fbSampleInput}
                      onChange={(e) => setFbSampleInput(e.target.value)}
                      placeholder="e.g. 5"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0a0a0b] border border-[#27272e] text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-zinc-400 mb-1">Expected Output (Optional)</label>
                    <input
                      type="text"
                      value={fbSampleOutput}
                      onChange={(e) => setFbSampleOutput(e.target.value)}
                      placeholder="e.g. 15"
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0a0a0b] border border-[#27272e] text-xs font-mono text-white"
                    />
                  </div>
                </div>
              )}

              <CodeEditor
                value={fbBuggyCode}
                onChange={setFbBuggyCode}
                language={fbLanguage}
                onLanguageChange={handleFallbackLangChange}
                height="280px"
                title={`Introduce Bugs (${fbLanguage.toUpperCase()})`}
                onReset={() => setFbBuggyCode(fbOriginalCode)}
                onRun={() => runCode({ language: fbLanguage, sourceCode: fbBuggyCode, stdin: customInput, codeBlockId: fbBlockId || null, eventId })}
                isRunning={isRunning}
              />

              <OutputPanel
                stdout={execResult?.stdout}
                stderr={execResult?.stderr}
                compileOutput={execResult?.compile_output}
                status={execResult?.status}
                executionTimeMs={execResult?.execution_time_ms}
                engine={execResult?.engine}
                runId={execResult?.run_id}
                customInput={customInput}
                onCustomInputChange={setCustomInput}
                isRunning={isRunning}
                onRun={() => runCode({ language: fbLanguage, sourceCode: fbBuggyCode, stdin: customInput, codeBlockId: fbBlockId || null, eventId })}
              />

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFallbackModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-[#18181c] text-zinc-200 border border-[#27272e] text-xs font-semibold text-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isFbCountValid}
                  className="w-full sm:w-auto px-5 py-2.5 sm:py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold text-xs shadow-md shadow-[#facc15]/15 text-center"
                >
                  Save {fbLanguage.toUpperCase()} Buggy Code for {fallbackRecipient.participant_code}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-2xl sm:rounded-3xl border border-[#27272e] shadow-2xl max-w-md w-full p-5 sm:p-8 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#facc15]/15 text-[#facc15] flex items-center justify-center">
              <Send className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-white">Publish Swaps &amp; Launch Debugging?</h3>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                This will commit all {combinedMappingsForPublish.length} language-matched assignment(s) atomically and start the Debugging timer for Round {roundMeta?.round_number || 1}.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#0e0e11] border border-[#1f1f24] text-xs text-zinc-400 space-y-1">
              <p className="font-semibold text-zinc-100">Guarantees:</p>
              <p>• Every participant receives buggy code strictly in their chosen language.</p>
              <p>• Sender identities remain 100% anonymous.</p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] text-xs font-semibold text-center"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={handlePublish}
                className="w-full sm:w-auto justify-center px-5 py-2.5 sm:py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-xs shadow-md shadow-[#facc15]/15 flex items-center gap-1.5"
              >
                {publishing ? 'Publishing...' : 'Confirm & Publish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
