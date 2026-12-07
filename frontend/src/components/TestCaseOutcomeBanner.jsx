import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Clock } from 'lucide-react';

/**
 * Displays test-case pass counts (without numeric scores/points) after
 * debugging submission or timer expiration.
 */
export default function TestCaseOutcomeBanner({
  testCasesPassed = 0,
  totalTestCases = 0,
  timeTakenSeconds = null,
  timedOut = false,
}) {
  const passed = Math.max(0, Number(testCasesPassed) || 0);
  const total = Math.max(0, Number(totalTestCases) || 0);

  const allPassed = total > 0 && passed >= total;
  const partialPassed = passed > 0 && passed < total;
  const nonePassed = passed === 0;

  let containerClass = 'bg-[#facc15]/10 border-[#facc15]/35 text-[#fde047]';
  let Icon = AlertTriangle;
  let iconClass = 'text-[#facc15]';
  let headline = 'Partial Progress — Some Test Cases Passed';
  let subtext = `You passed ${passed} out of ${total} test case${total === 1 ? '' : 's'}.`;

  if (allPassed) {
    containerClass = 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200';
    Icon = CheckCircle2;
    iconClass = 'text-emerald-400';
    headline = 'Congrats!! All Test Cases Passed!';
    subtext = `You solved all ${passed} out of ${total} test case${total === 1 ? '' : 's'} correctly.`;
  } else if (nonePassed) {
    containerClass = 'bg-rose-950/40 border-rose-500/40 text-rose-200';
    Icon = XCircle;
    iconClass = 'text-rose-400';
    headline = 'Oh no!! No Test Cases Passed';
    subtext =
      total > 0
        ? `0 out of ${total} test case${total === 1 ? '' : 's'} passed.`
        : 'None of the test cases passed.';
  } else if (partialPassed) {
    containerClass = 'bg-[#facc15]/10 border-[#facc15]/35 text-[#fde047]';
    Icon = AlertTriangle;
    iconClass = 'text-[#facc15]';
    headline = 'Partial Test Cases Passed!';
    subtext = `You passed ${passed} out of ${total} test case${total === 1 ? '' : 's'}.`;
  }

  return (
    <div className={`p-4 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-4 ${containerClass}`}>
      <div className="flex items-start sm:items-center gap-3">
        <Icon className={`w-5 h-5 shrink-0 mt-0.5 sm:mt-0 ${iconClass}`} />
        <div>
          <p className="text-sm font-extrabold tracking-tight">{headline}</p>
          <p className="text-xs opacity-90 mt-0.5">
            {timedOut ? 'Time out!! Submitted — ' : ''}
            {subtext}
          </p>
        </div>
      </div>

      <div className="font-mono text-xs flex flex-wrap items-center gap-3 shrink-0">
        <span className="px-3 py-1 rounded-xl bg-black/30 border border-white/10 font-bold text-white">
          Test Cases Passed: {passed} / {total}
        </span>
        {timeTakenSeconds !== null && timeTakenSeconds > 0 && (
          <span className="inline-flex items-center gap-1 opacity-85">
            <Clock className="w-3.5 h-3.5" />
            {Math.floor(timeTakenSeconds / 60)}m {timeTakenSeconds % 60}s
          </span>
        )}
      </div>
    </div>
  );
}
