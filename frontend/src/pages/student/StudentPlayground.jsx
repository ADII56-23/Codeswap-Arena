import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import CodeEditor from '../../components/CodeEditor';
import OutputPanel from '../../components/OutputPanel';
import { useCodeExecution } from '../../hooks/useCodeExecution';
import { SUPPORTED_LANGUAGES } from '../../utils/languages';
import { Terminal } from 'lucide-react';

const PLAYGROUND_TEMPLATES = {
  python: `def two_sum(arr, target):\n    seen = {}\n    for i, num in enumerate(arr):\n        diff = target - num\n        if diff in seen:\n            return [seen[diff], i]\n        seen[num] = i\n    return []\n\nprint(two_sum([3, 2, 4], 6))\n`,
  javascript: `function solve(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const diff = target - nums[i];\n    if (seen.has(diff)) return [seen.get(diff), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}\n\nconsole.log(JSON.stringify(solve([3, 2, 4], 6)));\n`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    int a = 12, b = 30;\n    cout << "Sum: " << (a + b) << endl;\n    return 0;\n}\n`,
  java: `public class Solution {\n    public static void main(String[] args) {\n        System.out.println("CodeSwap Playground Ready!");\n    }\n}\n`,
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
  const { customInput, setCustomInput, execResult, setExecResult, isRunning, runCode } = useCodeExecution();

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
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-[#facc15] flex items-center gap-1.5 mb-1">
          <Terminal className="w-3.5 h-3.5" /> Practice Sandbox
        </span>
        <h1 className="text-2xl font-extrabold text-white tracking-tight">Code Playground</h1>
        <p className="text-xs text-zinc-400 mt-1">
          Select a language from the IDE dropdown below, write or edit code, and run it directly in the terminal.
        </p>
      </div>

      <CodeEditor
        value={currentCode}
        onChange={(val) => setCodeByLang((prev) => ({ ...prev, [language]: val }))}
        language={language}
        onLanguageChange={handleLanguageChange}
        languageOptions={SUPPORTED_LANGUAGES}
        height="400px"
        title="Practice IDE"
        onReset={() => setCodeByLang((prev) => ({ ...prev, [language]: PLAYGROUND_TEMPLATES[language] || '' }))}
        onRun={handleRun}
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
        onRun={handleRun}
      />
    </div>
  );
}
