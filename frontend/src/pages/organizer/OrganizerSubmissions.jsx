import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { roundApi, evaluationApi } from '../../services/api';
import { pickCurrentRound } from '../../utils/roundLabel';
import CodeEditor from '../../components/CodeEditor';
import OutputPanel from '../../components/OutputPanel';
import Loading from '../../components/Loading';
import { useCodeExecution } from '../../hooks/useCodeExecution';
import { FileCheck2, Eye, CheckCircle2, Clock, X, Code2 } from 'lucide-react';

export default function OrganizerSubmissions() {
  const { id: eventId } = useParams();
  const [rounds, setRounds] = useState([]);
  const [selectedRoundId, setSelectedRoundId] = useState('');
  const [evaluations, setEvaluations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Preview modal
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewData, setPreviewData] = useState(null);

  const {
    customInput,
    setCustomInput,
    execResult,
    isRunning,
    runCode,
    resetExecution,
  } = useCodeExecution();

  const handleRunPreviewCode = async () => {
    if (!previewData?.evaluation) return;
    await runCode({
      language: previewData.evaluation.language,
      sourceCode: previewData.evaluation.corrected_code || '',
      stdin: customInput,
      codeBlockId: previewData.evaluation.code_block_id || null,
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

  const openPreview = async (evalId) => {
    try {
      const res = await evaluationApi.getEvaluationDetails(evalId);
      if (res.success && res.data) {
        setPreviewData(res.data);
        resetExecution(res.data.testCaseResults?.[0]?.input_data || '');
        setPreviewModalOpen(true);
      }
    } catch (err) {
      alert(err.message || 'Failed to load submission preview.');
    }
  };

  if (loading) return <Loading message="Loading submissions monitor..." />;

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Submissions Monitor</h1>
          <p className="text-xs text-zinc-400 mt-1">
            Real-time feed of participant debugging solutions and automated test pass rates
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

      {/* Submissions Table */}
      <div className="bg-[#121215] rounded-2xl border border-[#27272e] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0e0e11] text-[11px] font-bold text-zinc-400 uppercase tracking-wider border-b border-[#27272e]">
                <th className="py-3 px-4">Participant Code</th>
                <th className="py-3 px-4">Debugger Name</th>
                <th className="py-3 px-4">Challenge</th>
                <th className="py-3 px-4 text-center">Language</th>
                <th className="py-3 px-4 text-center">Automated Score</th>
                <th className="py-3 px-4 text-center">Tests Passed</th>
                <th className="py-3 px-4 text-right pr-6">Inspect Code</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f1f24] text-sm">
              {evaluations.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-zinc-500 text-xs">
                    No debugging submissions recorded in this round yet.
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
                    <td className="py-3 px-4 text-xs text-zinc-400 font-medium">{ev.challenge_title}</td>
                    <td className="py-3 px-4 text-center">
                      <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25">
                        {ev.language}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-[#facc15]">
                      {parseFloat(ev.automated_score || 0).toFixed(1)} / 60
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        {ev.test_cases_passed} / {ev.total_test_cases} Passed
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right pr-6">
                      <button
                        onClick={() => openPreview(ev.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#27272e] text-xs font-semibold transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" /> View Code
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Code Inspection Modal */}
      {previewModalOpen && previewData && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#121215] rounded-3xl border border-[#27272e] shadow-2xl max-w-4xl w-full p-6 sm:p-8 relative max-h-[90vh] flex flex-col">
            <button
              onClick={() => setPreviewModalOpen(false)}
              className="absolute top-5 right-5 p-1 rounded-lg text-zinc-500 hover:text-zinc-400"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-white mb-1">
              Submission Review: {previewData.evaluation?.participant_name} ({previewData.evaluation?.participant_code})
            </h3>
            <p className="text-xs text-zinc-400 mb-4">{previewData.evaluation?.challenge_title}</p>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              {/* Corrected Code */}
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-300 block mb-1">
                  Corrected Code Submitted:
                </span>
                <CodeEditor
                  value={previewData.evaluation?.corrected_code || ''}
                  language={previewData.evaluation?.language}
                  readOnly={true}
                  height="260px"
                  title="Corrected Solution"
                  onRun={handleRunPreviewCode}
                  isRunning={isRunning}
                />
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
                onRun={handleRunPreviewCode}
              />

              {/* Bug Explanation */}
              {previewData.evaluation?.bug_explanation && (
                <div className="p-4 rounded-xl bg-[#0e0e11] border border-[#27272e]">
                  <span className="text-xs font-bold text-zinc-300 block mb-1">Participant Bug Explanation:</span>
                  <p className="text-xs text-zinc-400 leading-relaxed font-sans whitespace-pre-wrap">
                    {previewData.evaluation.bug_explanation}
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-4 border-t border-[#1f1f24]">
              <button
                onClick={() => setPreviewModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-[#121215] text-white border border-[#27272e] text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
