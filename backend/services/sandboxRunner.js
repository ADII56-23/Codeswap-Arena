const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { v4: uuidv4 } = require('uuid');
const { stripJavaPackage, findJavaEntryClass } = require('../utils/codeHarness');

/**
 * Checks whether a compiler/runtime failure came from a missing or broken
 * local toolchain rather than user syntax/logic errors.
 */
function isEnvironmentFailure(res) {
  if (!res) return true;
  if (res.spawnError) return true;
  const combined = `${res.stderr || ''}\n${res.stdout || ''}`.toLowerCase();
  return (
    combined.includes('cannot execute the specified program') ||
    combined.includes('illegal system dll relocation') ||
    combined.includes('is not recognized as an internal or external command') ||
    combined.includes('enoent') ||
    combined.includes('no such file or directory') ||
    combined.includes('could not reserve enough space') ||
    combined.includes('unable to create new native thread') ||
    combined.includes('resource temporarily unavailable') ||
    (res.timedOut && !combined.trim())
  );
}

/**
 * Built-in Isolated Sandbox Runner
 * Used when external Judge0 instance is unconfigured or unreachable.
 */
async function runInSandbox({ language, sourceCode, stdin = '', timeLimitMs = 3000 }) {
  const startTime = Date.now();
  const tempDir = path.join(os.tmpdir(), `codeswap_${uuidv4()}`);
  fs.mkdirSync(tempDir, { recursive: true });

  try {
    const normLang = String(language || '').toLowerCase();
    switch (normLang) {
      case 'python':
      case 'python3':
      case 'py': {
        const filePath = path.join(tempDir, 'solution.py');
        fs.writeFileSync(filePath, sourceCode);
        const candidates = os.platform() === 'win32' ? ['python', 'py', 'python3'] : ['python3', 'python'];
        let lastRes = null;
        for (const cmd of candidates) {
          lastRes = await executeSubprocess(cmd, [filePath], stdin, tempDir, timeLimitMs, startTime);
          if (!lastRes.envFailure) return lastRes;
        }
        return lastRes;
      }

      case 'javascript':
      case 'node':
      case 'js': {
        const filePath = path.join(tempDir, 'solution.js');
        fs.writeFileSync(filePath, sourceCode);
        const candidates = ['node', 'nodejs'];
        let lastRes = null;
        for (const cmd of candidates) {
          lastRes = await executeSubprocess(cmd, [filePath], stdin, tempDir, timeLimitMs, startTime);
          if (!lastRes.envFailure) return lastRes;
        }
        return lastRes;
      }

      case 'cpp':
      case 'c++': {
        const srcPath = path.join(tempDir, 'solution.cpp');
        const binPath = path.join(tempDir, os.platform() === 'win32' ? 'solution.exe' : 'solution');
        fs.writeFileSync(srcPath, sourceCode);

        const compileRes = await spawnCommand('g++', ['-O2', '-std=c++17', srcPath, '-o', binPath], tempDir, 10000);
        if (compileRes.exitCode !== 0) {
          if (isEnvironmentFailure(compileRes)) {
            return {
              status: 'Execution Failed',
              envFailure: true,
              stdout: '',
              stderr: (compileRes.stderr || compileRes.stdout || 'C++ compiler (g++) unavailable in local environment.').trim(),
              compile_output: '',
              execution_time_ms: Date.now() - startTime
            };
          }
          return {
            status: 'Compilation Error',
            stdout: '',
            stderr: '',
            compile_output: (compileRes.stderr || compileRes.stdout).trim(),
            execution_time_ms: Date.now() - startTime
          };
        }

        return await executeSubprocess(binPath, [], stdin, tempDir, timeLimitMs, startTime);
      }

      case 'c': {
        const srcPath = path.join(tempDir, 'solution.c');
        const binPath = path.join(tempDir, os.platform() === 'win32' ? 'solution.exe' : 'solution');
        fs.writeFileSync(srcPath, sourceCode);

        const compileRes = await spawnCommand('gcc', ['-O2', srcPath, '-o', binPath], tempDir, 10000);
        if (compileRes.exitCode !== 0) {
          if (isEnvironmentFailure(compileRes)) {
            return {
              status: 'Execution Failed',
              envFailure: true,
              stdout: '',
              stderr: (compileRes.stderr || compileRes.stdout || 'C compiler (gcc) unavailable in local environment.').trim(),
              compile_output: '',
              execution_time_ms: Date.now() - startTime
            };
          }
          return {
            status: 'Compilation Error',
            stdout: '',
            stderr: '',
            compile_output: (compileRes.stderr || compileRes.stdout).trim(),
            execution_time_ms: Date.now() - startTime
          };
        }

        return await executeSubprocess(binPath, [], stdin, tempDir, timeLimitMs, startTime);
      }

      case 'java': {
        const cleanJava = stripJavaPackage(sourceCode);
        const className = findJavaEntryClass(cleanJava);

        const srcPath = path.join(tempDir, `${className}.java`);
        fs.writeFileSync(srcPath, cleanJava);

        const compileRes = await spawnCommand('javac', [srcPath], tempDir, 20000);
        if (compileRes.exitCode !== 0) {
          if (isEnvironmentFailure(compileRes)) {
            return {
              status: 'Execution Failed',
              envFailure: true,
              stdout: '',
              stderr: (compileRes.stderr || compileRes.stdout || 'Java compiler (javac) unavailable or timed out in local environment.').trim(),
              compile_output: '',
              execution_time_ms: Date.now() - startTime
            };
          }
          return {
            status: 'Compilation Error',
            stdout: '',
            stderr: '',
            compile_output: (compileRes.stderr || compileRes.stdout).trim(),
            execution_time_ms: Date.now() - startTime
          };
        }

        return await executeSubprocess('java', ['-Xmx256m', '-cp', tempDir, className], stdin, tempDir, Math.max(timeLimitMs, 8000), startTime);
      }

      default:
        throw new Error(`Unsupported programming language: ${language}`);
    }
  } catch (err) {
    return {
      status: 'Execution Failed',
      envFailure: true,
      stdout: '',
      stderr: err.message,
      compile_output: '',
      execution_time_ms: Date.now() - startTime
    };
  } finally {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch (_) {}
  }
}

function spawnCommand(command, args, cwd, timeoutMs) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const finish = (payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(payload);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      try { child?.kill('SIGKILL'); } catch (_) {}
      finish({ exitCode: 1, stdout, stderr, timedOut: true, spawnError: false });
    }, timeoutMs);

    let child;
    try {
      child = spawn(command, args, { cwd, windowsHide: true });
    } catch (syncErr) {
      return finish({ exitCode: 1, stdout: '', stderr: syncErr.message, timedOut: false, spawnError: true });
    }

    child.stdout.on('data', (d) => {
      if (stdout.length < 50000) stdout += d.toString();
    });

    child.stderr.on('data', (d) => {
      if (stderr.length < 50000) stderr += d.toString();
    });

    child.on('error', (err) => {
      finish({ exitCode: 1, stdout: '', stderr: err.message, timedOut: false, spawnError: true });
    });

    child.on('close', (code) => {
      finish({ exitCode: code ?? 1, stdout, stderr, timedOut, spawnError: false });
    });
  });
}

function executeSubprocess(command, args, stdin, cwd, timeoutMs, startTime) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const finish = (payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(payload);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      try { child?.kill('SIGKILL'); } catch (_) {}
    }, timeoutMs);

    let child;
    try {
      child = spawn(command, args, { cwd, windowsHide: true });
    } catch (syncErr) {
      return finish({
        status: 'Execution Failed',
        envFailure: true,
        stdout: '',
        stderr: `Environment execution error: ${syncErr.message}`,
        compile_output: '',
        execution_time_ms: Date.now() - startTime
      });
    }

    child.stdin.on('error', () => {});
    if (stdin !== undefined && stdin !== null && String(stdin).length > 0) {
      const normalizedStdin = String(stdin).endsWith('\n') ? String(stdin) : `${stdin}\n`;
      child.stdin.write(normalizedStdin);
    }
    child.stdin.end();

    child.stdout.on('data', (data) => {
      if (stdout.length < 50000) {
        stdout += data.toString();
      }
    });

    child.stderr.on('data', (data) => {
      if (stderr.length < 50000) {
        stderr += data.toString();
      }
    });

    child.on('close', (code) => {
      const executionTime = Date.now() - startTime;

      if (timedOut) {
        return finish({
          status: 'Time Limit Exceeded',
          stdout: stdout.trim(),
          stderr: 'Execution timed out.',
          compile_output: '',
          execution_time_ms: executionTime
        });
      }

      const rawCombined = `${stderr}\n${stdout}`.toLowerCase();
      if (
        code !== 0 &&
        (rawCombined.includes('illegal system dll relocation') ||
          rawCombined.includes('cannot execute the specified program') ||
          rawCombined.includes('is not recognized'))
      ) {
        return finish({
          status: 'Execution Failed',
          envFailure: true,
          stdout: '',
          stderr: stderr.trim() || `Environment execution failed for ${command}`,
          compile_output: '',
          execution_time_ms: executionTime
        });
      }

      if (code !== 0) {
        return finish({
          status: 'Runtime Error',
          stdout: stdout.trim(),
          stderr: stderr.trim() || `Process exited with code ${code}`,
          compile_output: '',
          execution_time_ms: executionTime
        });
      }

      finish({
        status: 'Accepted',
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        compile_output: '',
        execution_time_ms: executionTime
      });
    });

    child.on('error', (err) => {
      finish({
        status: 'Execution Failed',
        envFailure: true,
        stdout: '',
        stderr: `Environment execution error: ${err.message}. (Ensure runtime for ${command} is installed or Judge0 fallback is reachable)`,
        compile_output: '',
        execution_time_ms: Date.now() - startTime
      });
    });
  });
}

module.exports = {
  runInSandbox
};
