import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { studentApi, executionApi } from '../../services/api';
import { analyzeModifications } from '../../utils/codeDiff';
import CodeEditor from '../../components/CodeEditor';
import OutputPanel from '../../components/OutputPanel';
import Timer from '../../components/Timer';
import Loading from '../../components/Loading';
import {
  Bug,
  Play,
  Send,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Lock,
  ArrowLeft,
  FileCode2,
  BookOpen
} from 'lucide-react';

export default function BugIntroWorkspace() {
  const [taskData, setTaskData] = useState(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);

  // Execution states
  const [customInput, setCustomInput] = useState('');
  const [execResult, setExecResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);

  // Submit states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [switchingLang, setSwitchingLang] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { updatePreferredLanguage } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    async function loadTask() {
      try {
        const res = await studentApi.getMyTask();
        if (res.success && res.data) {
          setTaskData(res.data);
          const orig = res.data.task?.original_code || '';
          const existing = res.data.existingSubmission?.modified_code;
          setCode(existing || orig);
          if (existing) setSubmitted(true);
        }
      } catch (err) {
        console.error('Failed to load bug intro task:', err);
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

  const maxErrors = taskData?.round?.max_errors || taskData?.participantMeta?.max_errors_per_submission || 6;

  const diffStats = useMemo(() => {
    if (!taskData?.task?.original_code) return { errorCount: 0, changedLines: [], totalLines: 0 };
    return analyzeModifications(taskData.task.original_code, code);
  }, [taskData?.task?.original_code, code]);

  const isChangeCountValid = diffStats.errorCount >= 1 && diffStats.errorCount <= maxErrors;

  const handleSubmitModifiedCode = async () => {
    if (!isChangeCountValid) {
      setErrorMsg(
        diffStats.errorCount === 0
          ? 'Please insert at least 1 intentional error/change before submitting.'
          : `You made ${diffStats.errorCount} changes, exceeding the maximum allowed ${maxErrors} intentional errors.`
      );
      return;
    }
    if (!window.confirm(`Submit your modified code with ${diffStats.errorCount}/${maxErrors} intentional error(s)/change(s)?`)) return;
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = await studentApi.submitModifiedCode({
        round_id: taskData.round.id,
        code_block_id: taskData.task.code_block_id,
        modified_code: code,
      });

      if (res.success) {
        setSubmitted(true);
        alert(res.message || 'Buggy code modification successfully submitted!');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Submission failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    if (!submitted && taskData?.task?.original_code) {
      setCode(taskData.task.original_code);
    }
  };

  const handleLanguageChange = async (newLanguage) => {
    const target = String(newLanguage || '').toLowerCase();
    const current = String(taskData?.task?.language || '').toLowerCase();
    if (!target || target === current || submitted || switchingLang) return;

    if (
      taskData?.task?.original_code &&
      code !== taskData.task.original_code &&
      !window.confirm(`Switch language to ${target.toUpperCase()}? Your unsaved edits in ${current.toUpperCase()} will be replaced with the ${target.toUpperCase()} question.`)
    ) {
      return;
    }

    setSwitchingLang(true);
    setErrorMsg('');
    try {
      const res = await studentApi.changeLanguage(target);
      if (res.success && res.data) {
        setTaskData(res.data);
        setCode(res.data.task?.original_code || '');
        setExecResult(null);
        updatePreferredLanguage(target);
      }
    } catch (err) {
      setErrorMsg(err.message || `Failed to switch to ${target.toUpperCase()}.`);
    } finally {
      setSwitchingLang(false);
    }
  };

  if (loading) return <Loading message="Loading code workspace..." />;
  if (!taskData?.task) {
    return (
      <div className="p-8 text-center max-w-md mx-auto my-12 bg-[#121215] rounded-3xl border border-[#27272e]">
        <Bug className="w-10 h-10 text-zinc-500 mx-auto mb-3" />
        <h2 className="text-base font-bold text-white">No Bug Introduction Task Available</h2>
        <p className="text-xs text-zinc-400 mt-1 mb-4">{taskData?.message || 'Round is not in Bug Introduction stage.'}</p>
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
              <span className="text-xs font-mono font-bold uppercase px-2 py-0.5 rounded bg-[#facc15]/15 text-[#facc15] border border-[#facc15]/25">
                {task.language}
              </span>
              {!submitted && !task.is_locked && (taskData.allowed_languages?.length > 0 || taskData.available_languages?.length > 0) && (
                <div className="flex items-center gap-1.5">
                  <label htmlFor="workspace-lang-select" className="text-[11px] font-semibold text-zinc-400">
                    Language:
                  </label>
                  <select
                    id="workspace-lang-select"
                    value={String(task.language || '').toLowerCase()}
                    onChange={(e) => handleLanguageChange(e.target.value)}
                    disabled={switchingLang}
                    className="px-2.5 py-1 rounded-lg border border-[#27272e] bg-[#121215] text-xs font-mono uppercase font-bold text-zinc-300 focus:outline-none focus:border-[#facc15] disabled:opacity-50"
                  >
                    {(taskData.allowed_languages || taskData.available_languages || [task.language]).map((lang) => {
                      const norm = String(lang).toLowerCase();
                      const hasQuestion = !taskData.available_languages || taskData.available_languages.includes(norm);
                      return (
                        <option key={norm} value={norm} disabled={!hasQuestion}>
                          {norm.toUpperCase()}{!hasQuestion ? ' (No question set)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
              <span className="text-xs font-bold text-zinc-500">• Round {round?.round_number} Stage 1</span>
            </div>
            <h1 className="text-lg font-bold text-white mt-0.5">{task.title}</h1>
          </div>
        </div>

        {/* Timer & Submit Controls */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {/* Live Error Cap Pill */}
          <div
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
              diffStats.errorCount > maxErrors
                ? 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                : diffStats.errorCount >= 1
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                : 'bg-[#facc15]/10 border-[#facc15]/30 text-[#facc15]'
            }`}
          >
            <Bug className="w-3.5 h-3.5" />
            <span>Errors Inserted: {diffStats.errorCount} / {maxErrors} max</span>
          </div>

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
            onClick={handleSubmitModifiedCode}
            disabled={isSubmitting || submitted || !isChangeCountValid}
            className={`px-5 py-2 rounded-xl font-bold text-xs shadow-md flex items-center gap-1.5 transition-all disabled:opacity-50 ${
              submitted
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                : 'bg-[#facc15] hover:bg-[#fde047] text-black font-bold shadow-[#facc15]/15'
            }`}
          >
            {submitted ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> Submitted
              </>
            ) : isSubmitting ? (
              'Submitting...'
            ) : (
              <>
                <Send className="w-3.5 h-3.5" /> Submit Buggy Code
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

      {/* Main 2-Column Responsive Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Challenge Specs & Instructions (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#121215] rounded-2xl border border-[#27272e] p-4 sm:p-5 shadow-sm space-y-4 lg:max-h-[calc(100vh-16rem)] lg:overflow-y-auto">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#facc15] block mb-1">
                Your Objective (~{diffStats.totalLines} lines provided)
              </span>
              <div className="text-xs text-zinc-300 leading-relaxed font-sans bg-[#1c1a0e]/70 p-3 rounded-xl border border-[#facc15]/25 space-y-1.5">
                <p>
                  You have received the <strong>complete ready-made program</strong> — teams do not write the base program. Insert <strong>1 to {maxErrors} intentional, reasonable errors</strong> while keeping function signatures and I/O format intact.
                </p>
                {diffStats.errorCount > maxErrors && (
                  <p className="text-rose-400 font-bold">
                    Limit exceeded ({diffStats.errorCount}/{maxErrors}): revert extra edits to submit.
                  </p>
                )}
              </div>
            </div>

            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                Problem Description
              </span>
              <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">{task.description}</p>
            </div>

            {task.input_format && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                  Input Format
                </span>
                <p className="text-xs text-zinc-300 whitespace-pre-wrap font-mono bg-[#0e0e11] p-2.5 rounded-lg border border-[#1f1f24]">
                  {task.input_format}
                </p>
              </div>
            )}

            {task.expected_output && (
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 block mb-1">
                  Expected Output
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
                  Sample Test Cases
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

        {/* Right Column: Code Editor & Execution Panel (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <CodeEditor
            value={code}
            onChange={(val) => !submitted && setCode(val)}
            language={task.language}
            readOnly={submitted}
            height="420px"
            title="Introduce Bugs Here"
            onReset={handleReset}
          />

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
