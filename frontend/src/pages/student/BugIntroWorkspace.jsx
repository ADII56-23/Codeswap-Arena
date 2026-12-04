import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { studentApi } from '../../services/api';
import { analyzeModifications } from '../../utils/codeDiff';
import CodeEditor from '../../components/CodeEditor';
import OutputPanel from '../../components/OutputPanel';
import Timer from '../../components/Timer';
import Loading from '../../components/Loading';
import { useContestTimerSync } from '../../hooks/useContestTimerSync';
import { useCodeExecution } from '../../hooks/useCodeExecution';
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
  BookOpen,
  Repeat2
} from 'lucide-react';

export default function BugIntroWorkspace() {
  const [taskData, setTaskData] = useState(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(true);

  const {
    customInput,
    setCustomInput,
    execResult,
    isRunning,
    runCode,
  } = useCodeExecution();

  // Submit states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [timedOutSubmitted, setTimedOutSubmitted] = useState(false);
  const [switchingLang, setSwitchingLang] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const autoSubmitTriggeredRef = useRef(false);
  const latestCodeRef = useRef(code);
  latestCodeRef.current = code;

  const { updatePreferredLanguage } = useAuth();
  const navigate = useNavigate();

  const refreshRoundTimer = async () => {
    try {
      const res = await studentApi.getMyTask();
      if (res.success && res.data) {
        setTaskData((prev) => {
          if (!prev) return res.data;
          const newBlockId = res.data.task?.code_block_id;
          const prevBlockId = prev.task?.code_block_id;
          if (newBlockId && newBlockId !== prevBlockId) {
            const orig = res.data.task?.original_code || '';
            const existing = res.data.existingSubmission?.modified_code;
            setCode(existing || orig);
            setSubmitted(Boolean(existing));
            if (res.data.task?.public_test_cases?.[0]?.input_data) {
              setCustomInput((cur) => cur || res.data.task.public_test_cases[0].input_data);
            }
          }
          return {
            ...prev,
            phase: res.data.phase,
            round: res.data.round,
            task: res.data.task ?? (res.data.phase === 'bug_introduction' || res.data.phase === 'waiting_for_swaps' ? prev.task : null),
            allowed_languages: res.data.allowed_languages || prev.allowed_languages,
            available_languages: res.data.available_languages || prev.available_languages,
            existingSubmission: res.data.existingSubmission ?? prev.existingSubmission,
          };
        });
      }
    } catch (_) {}
  };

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
          if (res.data.task?.public_test_cases?.[0]?.input_data) {
            setCustomInput((cur) => cur || res.data.task.public_test_cases[0].input_data);
          }
        }
      } catch (err) {
        console.error('Failed to load bug intro task:', err);
      } finally {
        setLoading(false);
      }
    }
    loadTask();
  }, []);

  useEffect(() => {
    if (taskData?.phase === 'debugging') {
      navigate('/student/debug', { replace: true });
    }
  }, [taskData?.phase, navigate]);

  useContestTimerSync(taskData?.round?.event_id, (evName, payload) => {
    if ((evName === 'timer_paused' || evName === 'timer_resumed') && payload) {
      setTaskData((prev) =>
        prev?.round && prev.round.id === payload.roundId
          ? {
              ...prev,
              round: {
                ...prev.round,
                server_remaining_seconds: payload.remainingSeconds ?? prev.round.server_remaining_seconds,
                timer_paused_at: evName === 'timer_paused' ? (payload.pausedAt || new Date().toISOString()) : null,
              },
            }
          : prev
      );
    }
    refreshRoundTimer();
  }, Boolean(taskData?.round?.event_id));

  const handleRunCode = async () => {
    if (!taskData?.task) return;
    setErrorMsg('');
    await runCode({
      language: taskData.task.language,
      sourceCode: code,
      stdin: customInput,
      codeBlockId: taskData.task.code_block_id,
      eventId: taskData.round?.event_id,
    });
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

  const handleAutoSubmitOnTimeout = useCallback(async () => {
    if (
      submitted ||
      isSubmitting ||
      autoSubmitTriggeredRef.current ||
      !taskData?.task ||
      !taskData?.round ||
      taskData.phase !== 'bug_introduction' ||
      taskData.round.timer_paused_at
    ) {
      return;
    }

    autoSubmitTriggeredRef.current = true;
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = await studentApi.submitModifiedCode({
        round_id: taskData.round.id,
        code_block_id: taskData.task.code_block_id,
        modified_code: latestCodeRef.current || taskData.task.original_code,
        auto_submitted: true,
      });

      if (res.success) {
        setSubmitted(true);
        setTimedOutSubmitted(true);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Auto-submission on timeout failed.');
    } finally {
      setIsSubmitting(false);
    }
  }, [submitted, isSubmitting, taskData]);

  useEffect(() => {
    if (
      !loading &&
      !submitted &&
      taskData?.phase === 'bug_introduction' &&
      taskData?.round &&
      !taskData.round.timer_paused_at &&
      (taskData.round.server_remaining_seconds ?? 1) <= 0
    ) {
      handleAutoSubmitOnTimeout();
    }
  }, [
    loading,
    submitted,
    taskData?.phase,
    taskData?.round?.timer_paused_at,
    taskData?.round?.server_remaining_seconds,
    handleAutoSubmitOnTimeout,
  ]);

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
    if (taskData?.phase === 'waiting_for_swaps') {
      return (
        <div className="p-8 text-center max-w-md mx-auto my-12 bg-[#121215]/90 backdrop-blur-md rounded-3xl border border-[#facc15]/30 shadow-2xl">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-[#facc15]/15 border border-[#facc15]/30 flex items-center justify-center">
            <Repeat2 className="w-7 h-7 text-[#facc15] animate-spin" />
          </div>
          <h2 className="text-lg font-extrabold text-white">Swapping in Progress...</h2>
          <p className="text-xs text-zinc-400 mt-2 mb-5 leading-relaxed">
            Bug introduction submissions are locked. Your organizer is currently pairing and publishing anonymous code swaps.
          </p>
          <Link to="/student/dashboard" className="inline-block px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-white border border-[#27272e] text-xs font-semibold">
            Return to Dashboard
          </Link>
        </div>
      );
    }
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
  const isSwappingOverlay = Boolean(
    timedOutSubmitted ||
    taskData?.phase === 'waiting_for_swaps' ||
    (round?.status === 'bug_introduction' &&
      !round?.timer_paused_at &&
      (round?.server_remaining_seconds ?? 1) <= 0)
  );

  return (
    <div className="relative p-4 sm:p-6 max-w-[1700px] mx-auto space-y-4">
      {isSwappingOverlay && (
        <div
          className="fixed inset-0 z-40 backdrop-blur-md bg-[#0a0a0b]/65 flex items-center justify-center p-4"
          role="status"
          aria-live="polite"
        >
          <div className="max-w-md w-full bg-[#121215]/95 border border-[#facc15]/35 rounded-3xl p-7 text-center shadow-2xl shadow-black/80 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#facc15]/15 border border-[#facc15]/30 flex items-center justify-center">
              <Repeat2 className="w-7 h-7 text-[#facc15] animate-spin" />
            </div>
            {timedOutSubmitted && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-[#facc15]/40 text-[#fde047] text-[11px] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Time out!! Submitted
              </div>
            )}
            <div className="space-y-1.5">
              <h2 className="text-xl font-extrabold text-white tracking-tight">Swapping in Progress...</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Bug introduction time has ended and submissions are locked. Please wait while the organizer pairs and publishes anonymous code swaps. You will enter the Debugging IDE automatically once swaps go live.
              </p>
            </div>
            <div className="pt-1">
              <Link
                to="/student/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] text-zinc-200 border border-[#2d2d36] text-xs font-semibold transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Return to Dashboard
              </Link>
            </div>
          </div>
        </div>
      )}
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
            onExpire={handleAutoSubmitOnTimeout}
          />

          <button
            onClick={handleRunCode}
            disabled={isRunning || isSwappingOverlay}
            className="px-4 py-2 rounded-xl bg-[#18181c] hover:bg-[#222229] disabled:opacity-50 text-white border border-[#2d2d36] font-semibold text-xs shadow-sm flex items-center gap-1.5 transition-all"
          >
            <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : 'fill-current'}`} />
            {isRunning ? 'Running...' : 'Run Code'}
          </button>

          <button
            onClick={handleSubmitModifiedCode}
            disabled={isSubmitting || submitted || isSwappingOverlay || !isChangeCountValid}
            className={`px-5 py-2 rounded-xl font-bold text-xs shadow-md flex items-center gap-1.5 transition-all disabled:opacity-50 ${
              submitted
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                : 'bg-[#facc15] hover:bg-[#fde047] text-black font-bold shadow-[#facc15]/15'
            }`}
          >
            {submitted ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" /> {timedOutSubmitted ? 'Time out!! Submitted' : 'Submitted'}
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

      {timedOutSubmitted && (
        <div className="p-4 rounded-xl bg-amber-500/15 border border-[#facc15]/40 text-[#fde047] text-xs font-bold flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-[#facc15] shrink-0" />
          <span>Time out!! Submitted — Timer stopped and your current code was automatically submitted.</span>
        </div>
      )}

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
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-zinc-500 font-sans font-bold">Sample #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => setCustomInput(tc.input_data || '')}
                          className="text-[10px] font-sans font-semibold text-[#facc15] hover:underline"
                        >
                          Use Input
                        </button>
                      </div>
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
            onChange={(val) => !submitted && !isSwappingOverlay && setCode(val)}
            language={task.language}
            readOnly={submitted || isSwappingOverlay}
            height="420px"
            title="Introduce Bugs Here"
            onReset={handleReset}
            onRun={isSwappingOverlay ? undefined : handleRunCode}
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
            onRun={handleRunCode}
          />
        </div>
      </div>
    </div>
  );
}
