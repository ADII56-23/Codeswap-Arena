import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { roundApi, evaluationApi } from '../../services/api';
import { pickCurrentRound } from '../../utils/roundLabel';
import CodeEditor from '../../components/CodeEditor';
import OutputPanel from '../../components/OutputPanel';
import Loading from '../../components/Loading';
import { useCodeExecution } from '../../hooks/useCodeExecution';
import {
  Award,
  Edit3,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  X,
  Shield,
  FileText,
  Sliders
} from 'lucide-react';

export default function OrganizerEvaluations() {
  const { id: eventId } = useParams();
  const [rounds, setRounds] = useState([]);
  const [selectedRoundId, setSelectedRoundId] = useState('');
  const [evaluations, setEvaluations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Review modal
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [selectedEval, setSelectedEval] = useState(null);
  const [evalDetails, setEvalDetails] = useState(null);

  // Form states for verification & optional manual adjustment
  const [orgScore, setOrgScore] = useState(0);
  const [correctFixes, setCorrectFixes] = useState(0);
  const [unresolvedErrors, setUnresolvedErrors] = useState(0);
  const [isFullyFixed, setIsFullyFixed] = useState(false);
  const [isQualified, setIsQualified] = useState(false);
  const [comments, setComments] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [evalStatus, setEvalStatus] = useState('completed');
  const [isSaving, setIsSaving] = useState(false);

  const {
    customInput,
    setCustomInput,
    execResult,
    isRunning,
    runCode,
    resetExecution,
  } = useCodeExecution();

  const handleRunEvalCode = async (sourceCode) => {
    if (!evalDetails?.evaluation) return;
    await runCode({
      language: evalDetails.evaluation.language,
      sourceCode: sourceCode || '',
      stdin: customInput,
      codeBlockId: evalDetails.evaluation.code_block_id || null,
      eventId,
    });
  };

  useEffect(() => {
    async function loadRounds() {
      try {
        const res = await roundApi.getRounds(eventId);
        if (res.success && res.data?.rounds) {
          const list = res.data.rounds;
          setRounds(list);
          const defaultRound = pickCurrentRound(list);
          if (defaultRound) setSelectedRoundId(defaultRound.id);
        }
      } catch (err) {
        console.error('Failed to load rounds:', err);
      } finally {
        setLoading(false);
      }
    }
    loadRounds();
  }, [eventId]);

  const fetchEvaluations = async () => {
    if (!selectedRoundId) return;
    try {
      const res = await evaluationApi.getEvaluations(eventId, { round_id: selectedRoundId });
      if (res.success && res.data) {
        setEvaluations(res.data.evaluations || []);
      }
    } catch (err) {
      console.error('Failed to fetch evaluations:', err);
    }
  };

  useEffect(() => {
    fetchEvaluations();
  }, [selectedRoundId]);

  const openReviewModal = async (ev) => {
    try {
      const res = await evaluationApi.getEvaluationDetails(ev.id);
      if (res.success && res.data) {
        setSelectedEval(ev);
        setEvalDetails(res.data);
        setOrgScore(parseFloat(ev.organizer_score ?? 0));
        setCorrectFixes(parseInt(ev.correct_fixes_count || 0, 10));
        setUnresolvedErrors(parseInt(ev.unresolved_errors_count || 0, 10));
        setIsFullyFixed(Boolean(ev.is_fully_fixed));
        setIsQualified(Boolean(ev.is_qualified));
        setComments(ev.organizer_comments || '');
        setAdjustReason(ev.score_adjustment_reason || '');
        setEvalStatus(ev.status || 'completed');
        resetExecution(res.data.testCaseResults?.[0]?.input_data || '');
        setReviewModalOpen(true);
      }
    } catch (err) {
      alert(err.message || 'Failed to load evaluation details.');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEval) return;
    setIsSaving(true);

    try {
      await evaluationApi.reviewEvaluation(selectedEval.id, {
        organizer_score: parseFloat(orgScore) || 0,
        explanation_score: 0,
        correct_fixes_count: parseInt(correctFixes, 10),
        unresolved_errors_count: parseInt(unresolvedErrors, 10),
        is_fully_fixed: Boolean(isFullyFixed),
        is_qualified: Boolean(isQualified),
        organizer_comments: comments,
        score_adjustment_reason: adjustReason || 'Standard review',
        status: evalStatus,
      });
      setReviewModalOpen(false);
      fetchEvaluations();
    } catch (err) {
      alert(err.message || 'Failed to submit review.');
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) return <Loading message="Loading evaluation panel..." />;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Evaluations & Manual Review</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Automatically evaluated by errors fixed, hidden test cases (60 pts), and shown outputs (40 pts)
          </p>
        </div>

        {rounds.length > 1 && (
          <select
            value={selectedRoundId}
            onChange={(e) => setSelectedRoundId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#27272e] text-xs font-bold bg-[#121215] focus:outline-none"
          >
            {rounds.map((r) => (
              <option key={r.id} value={r.id}>
                Round {r.round_number}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Evaluations Table */}
      <div className="bg-[#121215] rounded-2xl border border-[#27272e] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0e0e11] text-[11px] font-bold text-zinc-400 uppercase tracking-wider border-b border-[#27272e]">
                <th className="py-3 px-4">Team / ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4 text-center">Repair Time</th>
                <th className="py-3 px-4 text-center">Fixes / Unresolved</th>
                <th className="py-3 px-4 text-center">Tests</th>
                <th className="py-3 px-4 text-center">Total (100)</th>
                <th className="py-3 px-4 text-center">Qualification</th>
                <th className="py-3 px-4 text-right pr-6">Verify</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f1f24] text-sm">
              {evaluations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-zinc-500 text-xs">
                    No evaluations ready for review in this round.
                  </td>
                </tr>
              ) : (
                evaluations.map((ev) => (
                  <tr key={ev.id} className="hover:bg-[#0e0e11] transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#18181c] text-zinc-300 border border-[#27272e]">
                        {ev.participant_code}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-white">{ev.participant_name}</td>
                    <td className="py-3 px-4 text-center font-mono text-xs font-bold text-zinc-300">
                      {Math.floor((ev.time_taken_seconds || 0) / 60)}m {(ev.time_taken_seconds || 0) % 60}s
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-xs">
                      <span className="font-bold text-emerald-400">{ev.correct_fixes_count || 0} fixed</span>
                      <span className="text-zinc-500 mx-1">•</span>
                      <span className={`font-bold ${(ev.unresolved_errors_count || 0) === 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {ev.unresolved_errors_count || 0} unresolved
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-xs font-bold text-zinc-300">
                      {ev.test_cases_passed}/{ev.total_test_cases}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="font-mono font-extrabold text-base text-[#facc15]">
                        {parseFloat(ev.total_score || 0).toFixed(1)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      {ev.is_qualified ? (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-200">
                          Qualified
                        </span>
                      ) : ev.is_fully_fixed ? (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25 border border-[#facc15]/30">
                          All Fixed
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#facc15]/15 text-[#facc15] border border-amber-200">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right pr-6">
                      <button
                        onClick={() => openReviewModal(ev)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-xs font-semibold shadow-sm transition-all"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Review & Grade
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review & Grading Modal */}
      {reviewModalOpen && evalDetails && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-2xl max-w-5xl w-full p-6 sm:p-8 relative max-h-[92vh] flex flex-col">
            <button
              onClick={() => setReviewModalOpen(false)}
              className="absolute top-5 right-5 p-1 rounded-lg text-zinc-500 hover:text-zinc-400"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-1">
              <Award className="w-5 h-5 text-[#facc15]" />
              <h3 className="text-xl font-bold text-white">
                Evaluation Review: {selectedEval?.participant_name} ({selectedEval?.participant_code})
              </h3>
            </div>
            <p className="text-xs text-zinc-400 mb-4">{evalDetails.evaluation?.challenge_title}</p>

            <form onSubmit={handleReviewSubmit} className="flex-1 overflow-y-auto space-y-5 pr-1">
              {/* Code Comparison (Received Buggy Code vs Corrected Code) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                    Received Buggy Code:
                  </span>
                  <CodeEditor
                    value={evalDetails.evaluation?.received_buggy_code || ''}
                    language={evalDetails.evaluation?.language}
                    readOnly={true}
                    height="240px"
                    title="Received Buggy Code"
                    onRun={() => handleRunEvalCode(evalDetails.evaluation?.received_buggy_code)}
                    isRunning={isRunning}
                  />
                </div>

                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#facc15] block mb-1">
                    Participant's Fixed Code:
                  </span>
                  <CodeEditor
                    value={evalDetails.evaluation?.corrected_code || ''}
                    language={evalDetails.evaluation?.language}
                    readOnly={true}
                    height="240px"
                    title="Submitted Corrected Code"
                    onRun={() => handleRunEvalCode(evalDetails.evaluation?.corrected_code)}
                    isRunning={isRunning}
                  />
                </div>
              </div>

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
                onRun={() => handleRunEvalCode(evalDetails.evaluation?.corrected_code)}
              />

              {/* Bug Explanation */}
              <div className="p-4 rounded-xl bg-[#0e0e11] border border-[#27272e]">
                <span className="text-xs font-bold text-zinc-300 block mb-1">Participant Bug Explanation:</span>
                <p className="text-xs text-zinc-300 leading-relaxed font-sans whitespace-pre-wrap">
                  {evalDetails.evaluation?.bug_explanation || 'No explanation provided.'}
                </p>
              </div>

              {/* Automated Test Case Execution Details */}
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-300 block mb-2">
                  Automated Hidden & Public Test Results:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {evalDetails.testCaseResults?.map((tc, idx) => (
                    <div
                      key={tc.id}
                      className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
                        tc.is_passed
                          ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                          : 'bg-rose-950/40 border-rose-500/30 text-rose-200'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {tc.is_passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                        <div>
                          <span className="font-bold">Test #{idx + 1} {tc.is_hidden ? '(Hidden)' : '(Public)'}</span>
                          {tc.error_message && (
                            <p className="text-[10px] text-rose-400 truncate max-w-[200px]">{tc.error_message}</p>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-bold">
                        {tc.is_passed ? 'PASS' : 'FAIL'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Marks Allocation Inputs */}
              <div className="p-4 rounded-2xl bg-[#1c1a0e]/70 border border-[#facc15]/25 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-200">
                    Automated Score: {parseFloat(selectedEval?.automated_score || 0).toFixed(1)} / 100 pts (60 Hidden + 40 Shown)
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    Optional organizer bonus/adjustment
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Optional Organizer Adjustment (pts)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={40}
                    step={0.5}
                    value={orgScore}
                    onChange={(e) => setOrgScore(e.target.value)}
                    className="w-full max-w-xs px-3 py-2 rounded-xl bg-[#0a0a0b] border border-[#27272e] text-white text-sm font-mono font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#facc15]/20">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">Correct Fixes</label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={correctFixes}
                      onChange={(e) => setCorrectFixes(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-[#27272e] text-xs font-mono font-bold bg-[#121215] text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">Unresolved Errors</label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={unresolvedErrors}
                      onChange={(e) => setUnresolvedErrors(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-xl border border-[#27272e] text-xs font-mono font-bold bg-[#121215] text-white"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-zinc-300 cursor-pointer pt-4">
                    <input
                      type="checkbox"
                      checked={isFullyFixed}
                      onChange={(e) => setIsFullyFixed(e.target.checked)}
                      className="rounded text-[#facc15]"
                    />
                    Fully Fixed
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-emerald-400 cursor-pointer pt-4">
                    <input
                      type="checkbox"
                      checked={isQualified}
                      onChange={(e) => setIsQualified(e.target.checked)}
                      className="rounded text-emerald-400"
                    />
                    Advance Team
                  </label>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Score Adjustment Reason (Mandatory for audit trail if adjusting default scores)
                  </label>
                  <input
                    type="text"
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    placeholder="e.g. Demonstrated exceptional edge-case fix beyond the intended bug"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#facc15]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Organizer Feedback Comments (Visible to student in results)
                  </label>
                  <textarea
                    rows={2}
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder="Good debugging technique! Keep an eye on memory constraints..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs resize-none font-sans"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-[#1f1f24]">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2 rounded-xl bg-[#facc15] hover:bg-[#fde047] text-black font-bold text-xs font-semibold shadow-md shadow-[#facc15]/15"
                >
                  {isSaving ? 'Saving Review...' : 'Commit Scores & Update Total'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
