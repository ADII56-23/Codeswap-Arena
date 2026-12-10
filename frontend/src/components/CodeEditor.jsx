import React, { useState, useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { Copy, Check, RotateCcw, Code, ZoomIn, ZoomOut, Play } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../utils/languages';

const LANGUAGE_MAP = {
  python: 'python',
  javascript: 'javascript',
  cpp: 'cpp',
  c: 'c',
  java: 'java',
};

export default function CodeEditor({
  value = '',
  onChange,
  language = 'python',
  onLanguageChange,
  languageOptions = SUPPORTED_LANGUAGES,
  languageDisabled = false,
  readOnly = false,
  height = '500px',
  fillHeight = false,
  onReset,
  onRun,
  isRunning = false,
  title = 'Code Workspace',
}) {
  const [copied, setCopied] = useState(false);
  const [fontSize, setFontSize] = useState(14);
  const monacoRef = useRef(null);
  const editorRef = useRef(null);

  const monacoLang = LANGUAGE_MAP[language.toLowerCase()] || 'plaintext';

  const handleEditorMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    monaco.editor.remeasureFonts();

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        monaco.editor.remeasureFonts();
        editor.layout();
      });
    }
  };

  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.remeasureFonts();
      editorRef.current?.layout();
    }
  }, [fontSize]);

  const handleCopy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex flex-col rounded-xl overflow-hidden border border-[#27272e] bg-[#121215] shadow-xl ${fillHeight ? 'lg:h-full lg:min-h-0' : ''}`}>
      {/* Editor Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[#0e0e11] border-b border-[#1f1f24] text-zinc-300">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Code className="w-4 h-4 text-[#facc15] shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-zinc-100 truncate">{title}</span>
          {onLanguageChange ? (
            <select
              aria-label="Programming Language"
              value={String(language || 'python').toLowerCase()}
              disabled={languageDisabled}
              onChange={(e) => onLanguageChange(e.target.value)}
              className="text-[11px] sm:text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-[#18181c] text-[#facc15] border border-[#27272e] focus:outline-none focus:border-[#facc15] disabled:opacity-50 cursor-pointer shrink-0"
            >
              {languageOptions.map((opt) => (
                <option key={opt.id} value={opt.id} disabled={Boolean(opt.disabled)}>
                  {opt.label}{opt.suffix || ''}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-[11px] sm:text-xs uppercase font-mono px-2 py-0.5 rounded-full bg-[#18181c] text-[#facc15] border border-[#27272e] shrink-0">
              {language}
            </span>
          )}
          {readOnly && (
            <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-amber-400 border border-slate-700 shrink-0">
              Read Only
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {/* Font scale buttons */}
          <button
            type="button"
            onClick={() => setFontSize((f) => Math.max(11, f - 1))}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-750 transition-colors"
            title="Decrease Font"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-mono text-slate-400 w-5 text-center">{fontSize}</span>
          <button
            type="button"
            onClick={() => setFontSize((f) => Math.min(22, f + 1))}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-750 transition-colors"
            title="Increase Font"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <div className="w-[1px] h-4 bg-slate-700 mx-1"></div>

          {onRun && (
            <button
              type="button"
              onClick={onRun}
              disabled={isRunning}
              className="px-2.5 py-1 rounded-lg bg-[#facc15] hover:bg-[#fde047] disabled:opacity-50 text-black font-bold transition-colors flex items-center gap-1 text-xs shadow-sm"
              title="Run Code in Terminal"
            >
              <Play className={`w-3 h-3 ${isRunning ? 'animate-spin' : 'fill-current'}`} />
              <span>{isRunning ? 'Running...' : 'Run'}</span>
            </button>
          )}

          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-750 transition-colors flex items-center gap-1 text-xs"
              title="Reset Code"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-750 transition-colors flex items-center gap-1 text-xs"
            title="Copy Code"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {/* Monaco Container */}
      <div className={`w-full relative ${fillHeight ? 'h-[280px] sm:h-[320px] lg:h-auto lg:flex-1 lg:min-h-[140px]' : ''}`}>
        <Editor
          height={fillHeight ? '100%' : height}
          language={monacoLang}
          value={value}
          onMount={handleEditorMount}
          onChange={(val) => onChange && onChange(val ?? '')}
          theme="vs-dark"
          options={{
            readOnly,
            fontSize,
            fontFamily: "'JetBrains Mono', 'Consolas', 'Courier New', monospace",
            fontLigatures: false,
            disableMonospaceOptimizations: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            scrollBeyondLastColumn: 5,
            automaticLayout: true,
            tabSize: 4,
            lineNumbers: 'on',
            renderLineHighlight: 'all',
            bracketPairColorization: { enabled: true },
            padding: { top: 12, bottom: 12 },
          }}
        />
      </div>
    </div>
  );
}
