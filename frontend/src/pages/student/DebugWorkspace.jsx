import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { studentApi, executionApi } from '../../services/api';
import CodeEditor from '../../components/CodeEditor';
import OutputPanel from '../../components/OutputPanel';
import Timer from '../../components/Timer';
import Loading from '../../components/Loading';
import {
  ShieldCheck,
  Play,
  Send,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Lock,
  ArrowLeft,
  Sparkles,
  HelpCircle
} from 'lucide-react';

export default function DebugWorkspace() {
  const [taskData, setTaskData] = useState(null);
  const [code, setCode] = useState('');
  const [bugExplanation, setBugExplanation] = useState('');
  const [loading, setLoading] = useState(true);

  // Execution states
  const [customInput, setCustomInput] = useState('');
  const [execResult, setExecResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);

  // Submission states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [evalResult, setEvalResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const navigate = useNavigate();

  useEffect(() => {
    async function loadTask() {
      try {
        const res = await studentApi.getMyTask();
        if (res.success && res.data) {
          setTaskData(res.data);
          const received = res.data.task?.received_buggy_code || '';
          const existing = res.data.existingSubmission?.corrected_code;
          setCode(existing || received);
          if (existing) {
            setSubmitted(true);
            setBugExplanation(res.data.existingSubmission?.bug_explanation || '');
          }
        }
      } catch (err) {
        console.error('Failed to load debug task:', err);
      } finally {
        setLoading(false);
      }
    }
    loadTask();
  }, []);

  const handleRunCode = async () => {
    if (!taskData?.task) return;
    setIsRunning(true);
    setErrorMsg('');

    try {
      const res = await executionApi.runCode({
        language: taskData.task.language,
        source_code: code,
        stdin: customInput,
        code_block_id: taskData.task.code_block_id,
        event_id: taskData.round?.event_id,
      });

      if (res.success && res.data) {
        setExecResult(res.data);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Execution failed.');
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmitDebugSolution = async () => {
    if (!window.confirm('Submit your final debugging solution? Automated hidden tests will evaluate it immediately.')) return;
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = await studentApi.submitDebuggingSolution({
        swap_assignment_id: taskData.task.swap_assignment_id,
        round_id: taskData.round.id,
        code_block_id: taskData.task.code_block_id,
        corrected_code: code,
        bug_explanation: bugExplanation,
        language: taskData.task.language,
      });

      if (res.success && res.data) {
        setSubmitted(true);
        setEvalResult(res.data.evaluation);
        alert('Debugging solution successfully submitted and evaluated!');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Submission failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <Loading message="Entering anonymous debugging arena..." />;
  if (!taskData?.task) {
    return (
      <div className="p-8 text-center max-w-md mx-auto my-12 bg-[#121215] rounded-3xl border border-[#27272e]">
        <ShieldCheck className="w-10 h-10 text-zinc-500 mx-auto mb-3" />
        <h2 className="text-base font-bold text-white">No Debugging Task Available</h2>
        <p className="text-xs text-zinc-400 mt-1 mb-4">{taskData?.message || 'Round is not in Debugging stage.'}</p>
        <Link to="/student/dashboard" className="px-4 py-2 rounded-xl bg-[#121215] text-white border border-[#27272e] text-xs font-semibold">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  const { task, round } = taskData;

  return (
    <div className="p-4 sm:p-6 max-w-[1700px] mx-auto space-y-4">
      {/* Workspace Header Bar */}
      <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <Link
            to="/student/dashboard"
            className="p-2 rounded-xl hover:bg-[#18181c] text-zinc-400 hover:text-white transition-colors shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                {task.language}
              </span>
              <span className="text-xs font-bold text-zinc-500">• Round {round?.round_number} Stage 2 (Repair)</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[#18181c] text-zinc-300 border border-[#27272e] font-semibold">
                Anonymous ID: {task.anonymous_challenge_id}
              </span>
              {task.inserted_errors_count && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#facc15]/15 text-[#facc15] border border-amber-200">
                  {task.inserted_errors_count} Inserted Change(s) to Find
                </span>
              )}
            </div>
            <h1 className="text-lg font-bold text-white mt-0.5">{task.title}</h1>
          </div>
        </div>

        {/* Timer & Submit Controls */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
          <Timer
            initialSeconds={round?.server_remaining_seconds || 0}
            isPaused={Boolean(round?.timer_paused_at)}
            status={round?.status}
          />

          <button
            onClick={handleRunCode}
            disabled={isRunning}
            className="px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] disabled:opacity-50 text-white border border-[#2d2d36] font-semibold text-xs shadow-sm flex items-center gap-1.5 transition-all"
          >
            <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : 'fill-current'}`} />
            {isRunning ? 'Running...' : 'Run Code'}
          </button>

          <button
            onClick={handleSubmitDebugSolution}
            disabled={isSubmitting || submitted}
            className={`px-5 py-2 rounded-xl font-bold text-xs shadow-md flex items-center gap-1.5 transition-all ${
              submitted
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                : 'bg-[#facc15] hover:bg-[#fde047] text-black font-bold shadow-[#facc15]/20'
            }`}
          >
            {submitted ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> Final Fix Submitted
              </>
            ) : isSubmitting ? (
              'Evaluating Tests...'
            ) : (
              <>
                <Send className="w-3.5 h-3.5" /> Submit Debug Solution
              </>
            )}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {evalResult && (
        <div className={`p-4 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-4 ${
          evalResult.isFullyFixed ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-200' : 'bg-[#facc15]/10 border-[#facc15]/30 text-zinc-200'
        }`}>
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>
              {evalResult.isFullyFixed
                ? 'All Tests Passed — 0 Unresolved Errors!'
                : `Submitted (${evalResult.testCasesPassed}/${evalResult.totalTestCases} tests passed • ${evalResult.unresolvedErrorsCount} unresolved error(s))`}
            </span>
          </div>
          <div className="font-mono text-xs flex flex-wrap items-center gap-4">
            <span>Errors Fixed: <strong>{evalResult.correctFixesCount} / {evalResult.totalInsertedErrors}</strong></span>
            <span>Score: <strong className="text-[#facc15]">{evalResult.totalScore ?? evalResult.automatedScore ?? 0} / 100</strong></span>
            {evalResult.hiddenTotalCount > 0 && (
              <span>Hidden: <strong>{evalResult.hiddenPassedCount}/{evalResult.hiddenTotalCount}</strong> ({evalResult.hiddenScore} pts)</span>
            )}
            {evalResult.shownTotalCount > 0 && (
              <span>Shown: <strong>{evalResult.shownPassedCount}/{evalResult.shownTotalCount}</strong> ({evalResult.shownScore} pts)</span>
            )}
            <span>Time Taken: <strong>{Math.floor((evalResult.timeTakenSeconds || 0) / 60)}m {(evalResult.timeTakenSeconds || 0) % 60}s</strong></span>
          </div>
        </div>
      )}

      {/* Main 2-Column Responsive Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Challenge Specs & Instructions (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-4 sm:p-5 shadow-sm space-y-4 lg:max-h-[calc(100vh-16rem)] lg:overflow-y-auto">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block mb-1">
                Debugging Task
              </span>
              <p className="text-xs text-zinc-300 leading-relaxed font-sans bg-emerald-950/30 p-3 rounded-xl border border-emerald-500/25">
                You have received an <strong>anonymously swapped program</strong>. Your peer modified this code to introduce bugs. Analyze the implementation, spot the errors, fix them, and explain the bug below.
              </p>
            </div>

            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Problem Requirements
              </span>
              <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">{task.description}</p>
            </div>

            {task.input_format && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                  Expected Input Format
                </span>
                <p className="text-xs text-zinc-300 whitespace-pre-wrap font-mono bg-[#0e0e11] p-2.5 rounded-lg border border-[#1f1f24]">
                  {task.input_format}
                </p>
              </div>
            )}

            {task.expected_output && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                  Expected Output Format
                </span>
                <p className="text-xs text-zinc-300 whitespace-pre-wrap font-mono bg-[#0e0e11] p-2.5 rounded-lg border border-[#1f1f24]">
                  {task.expected_output}
                </p>
              </div>
            )}

            {/* Public Test Cases Preview */}
            {task.public_test_cases?.length > 0 && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-2">
                  Sample Public Test Cases
                </span>
                <div className="space-y-2">
                  {task.public_test_cases.map((tc, idx) => (
                    <div key={tc.id || idx} className="p-3 rounded-xl bg-[#0e0e11] border border-[#27272e] text-xs font-mono space-y-1">
                      <span className="text-[10px] text-zinc-500 font-sans block font-bold">Sample #{idx + 1}</span>
                      <div className="text-zinc-400">
                        Input: <span className="text-white font-bold">{tc.input_data}</span>
                      </div>
                      <div className="text-zinc-400">
                        Output: <span className="text-emerald-400 font-bold">{tc.expected_output}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Code Editor & Execution Panel & Explanation (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <CodeEditor
            value={code}
            onChange={(val) => !submitted && setCode(val)}
            language={task.language}
            readOnly={submitted}
            height="380px"
            title="Debug Swapped Code Here"
          />

          {/* Bug Explanation Input Box */}
          <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-4 shadow-sm">
            <label className="block text-xs font-bold text-zinc-300 uppercase tracking-wider mb-1">
              Debugging Notes (Optional — Scored 60 pts Hidden Tests + 40 pts Shown Outputs)
            </label>
            <textarea
              rows={3}
              disabled={submitted}
              value={bugExplanation}
              onChange={(e) => setBugExplanation(e.target.value)}
              placeholder="Explain where the bug was located in the received code, what caused it, and how your fix resolves it..."
              className="w-full p-2.5 rounded-xl border border-[#27272e] text-xs font-sans focus:outline-none focus:border-[#facc15] resize-none disabled:bg-[#0e0e11]"
            />
          </div>

          <OutputPanel
            stdout={execResult?.stdout}
            stderr={execResult?.stderr}
            compileOutput={execResult?.compile_output}
            status={execResult?.status}
            executionTimeMs={execResult?.execution_time_ms}
            customInput={customInput}
            onCustomInputChange={setCustomInput}
            isRunning={isRunning}
            onRun={handleRunCode}
          />
        </div>
      </div>
    </div>
  );
}
