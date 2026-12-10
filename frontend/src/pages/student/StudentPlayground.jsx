import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import CodeEditor from '../../components/CodeEditor';
import OutputPanel from '../../components/OutputPanel';
import { useCodeExecution } from '../../hooks/useCodeExecution';
import { SUPPORTED_LANGUAGES } from '../../utils/languages';
import { Terminal, GripHorizontal } from 'lucide-react';

const PLAYGROUND_TEMPLATES = {
  python: `def two_sum(arr, target):\n    seen = {}\n    for i, num in enumerate(arr):\n        diff = target - num\n        if diff in seen:\n            return [seen[diff], i]\n        seen[num] = i\n    return []\n\nprint(two_sum([3, 2, 4], 6))\n`,
  javascript: `function solve(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const diff = target - nums[i];\n    if (seen.has(diff)) return [seen.get(diff), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}\n\nconsole.log(JSON.stringify(solve([3, 2, 4], 6)));\n`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    int a = 12, b = 30;\n    cout << "Sum: " << (a + b) << endl;\n    return 0;\n}\n`,
  java: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("CodeSwap Playground Ready!");\n    }\n}\n`,
  c: `#include <stdio.h>\n\nint main() {\n    printf("CodeSwap C Playground Ready!\\n");\n    return 0;\n}\n`,
};

export default function StudentPlayground() {
  const { user } = useAuth();
  const validIds = SUPPORTED_LANGUAGES.map((l) => l.id);
  const initialLang = validIds.includes(String(user?.preferred_language || '').toLowerCase())
    ? String(user.preferred_language).toLowerCase()
    : 'python';

  const [language, setLanguage] = useState(initialLang);
  const [codeByLang, setCodeByLang] = useState({ ...PLAYGROUND_TEMPLATES });
  const [terminalHeight, setTerminalHeight] = useState(160);
  const [isDraggingTerminal, setIsDraggingTerminal] = useState(false);
  const dragStartRef = useRef({ y: 0, height: 160 });
  const { customInput, setCustomInput, execResult, setExecResult, isRunning, runCode } = useCodeExecution();

  useEffect(() => {
    if (!isDraggingTerminal) return undefined;

    const updateHeight = (clientY) => {
      const deltaY = dragStartRef.current.y - clientY;
      const maxH = typeof window !== 'undefined' ? Math.max(260, Math.round(window.innerHeight * 0.58)) : 420;
      const next = Math.min(maxH, Math.max(96, dragStartRef.current.height + deltaY));
      setTerminalHeight(next);
    };

    const onMouseMove = (e) => updateHeight(e.clientY);
    const onTouchMove = (e) => {
      if (e.touches?.[0]) updateHeight(e.touches[0].clientY);
    };
    const onEnd = () => setIsDraggingTerminal(false);

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onEnd);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [isDraggingTerminal]);

  const startResize = (clientY) => {
    dragStartRef.current = { y: clientY, height: terminalHeight };
    setIsDraggingTerminal(true);
  };

  const currentCode = codeByLang[language] ?? PLAYGROUND_TEMPLATES[language] ?? '';

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    setExecResult(null);
  };

  const handleRun = async () => {
    await runCode({
      language,
      sourceCode: currentCode,
      stdin: customInput,
      eventId: user?.eventId || null,
    });
  };

  return (
    <div
      className={`p-3 sm:p-5 max-w-6xl mx-auto flex flex-col gap-2 lg:h-[calc(100vh-4.25rem)] lg:overflow-hidden ${
        isDraggingTerminal ? 'select-none' : ''
      }`}
    >
      {/* Compact Header (hidden when minimalist mode preferred) */}
      {/* <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 shrink-0 pb-1">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#facc15] flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5" /> Code Playground
          </span>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">Code Playground</h1>
          </div>
        </div>
      </div> */}

      <div className="lg:flex-1 lg:min-h-[180px]">
        <CodeEditor
          value={currentCode}
          onChange={(val) => setCodeByLang((prev) => ({ ...prev, [language]: val }))}
          language={language}
          onLanguageChange={handleLanguageChange}
          languageOptions={SUPPORTED_LANGUAGES}
          fillHeight={true}
          title="Practice IDE"
          onReset={() => setCodeByLang((prev) => ({ ...prev, [language]: PLAYGROUND_TEMPLATES[language] || '' }))}
          onRun={handleRun}
          isRunning={isRunning}
        />
      </div>

      {/* Draggable Vertical Resize Handle */}
      <div
        role="separator"
        aria-orientation="horizontal"
        title="Drag to resize terminal height (double-click to reset)"
        onMouseDown={(e) => {
          e.preventDefault();
          startResize(e.clientY);
        }}
        onTouchStart={(e) => {
          if (e.touches?.[0]) startResize(e.touches[0].clientY);
        }}
        onDoubleClick={() => setTerminalHeight(160)}
        className={`shrink-0 h-3 -my-0.5 flex items-center justify-center cursor-row-resize group rounded-md transition-colors ${
          isDraggingTerminal ? 'bg-[#facc15]/20' : 'hover:bg-[#18181c]'
        }`}
      >
        <div
          className={`flex items-center justify-center w-14 h-2 rounded-full transition-colors ${
            isDraggingTerminal ? 'bg-[#facc15] text-black' : 'bg-[#27272e] group-hover:bg-[#facc15]/70 text-zinc-400 group-hover:text-black'
          }`}
        >
          <GripHorizontal className="w-3.5 h-3.5" />
        </div>
      </div>

      <div className="shrink-0">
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
          onRun={handleRun}
          bodyHeight={terminalHeight}
        />
      </div>
    </div>
  );
}
