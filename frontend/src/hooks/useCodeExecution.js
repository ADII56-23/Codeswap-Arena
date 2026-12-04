import { useState, useCallback } from 'react';
import { executionApi } from '../services/api';

/**
 * Shared hook to run code against `/api/code/run` and surface both stdout and
 * compiler/runtime/network errors directly inside the OutputPanel terminal.
 */
export function useCodeExecution(initialInput = '') {
  const [customInput, setCustomInput] = useState(initialInput);
  const [execResult, setExecResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);

  const runCode = useCallback(
    async ({ language, sourceCode, stdin, codeBlockId = null, eventId = null }) => {
      setIsRunning(true);
      try {
        const res = await executionApi.runCode({
          language: language || 'python',
          source_code: sourceCode || '',
          stdin: stdin !== undefined ? stdin : customInput,
          code_block_id: codeBlockId,
          event_id: eventId,
        });

        if (res?.success && res.data) {
          setExecResult(res.data);
          return res.data;
        }

        const fallback = {
          run_id: `err-${Date.now()}`,
          status: 'Execution Failed',
          stdout: '',
          stderr: res?.message || 'Execution failed without output.',
          compile_output: '',
          execution_time_ms: 0,
        };
        setExecResult(fallback);
        return fallback;
      } catch (err) {
        const failureResult = {
          run_id: `err-${Date.now()}`,
          status: 'Execution Failed',
          stdout: '',
          stderr: err?.message || 'Execution request failed.',
          compile_output: '',
          execution_time_ms: 0,
        };
        setExecResult(failureResult);
        return failureResult;
      } finally {
        setIsRunning(false);
      }
    },
    [customInput]
  );

  const resetExecution = useCallback((nextInput = '') => {
    setExecResult(null);
    setCustomInput(nextInput);
    setIsRunning(false);
  }, []);

  return {
    customInput,
    setCustomInput,
    execResult,
    setExecResult,
    isRunning,
    runCode,
    resetExecution,
  };
}
