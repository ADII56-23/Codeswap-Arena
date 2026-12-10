const axios = require('axios');
const config = require('../config/config');
const { runInSandbox } = require('./sandboxRunner');
const { prepareExecutableCode, prepareJavaForJudge0, prepareJavaForWandbox } = require('../utils/codeHarness');

// Default Judge0 CE language mapping
const DEFAULT_LANGUAGE_MAP = {
  python: 71,      // Python (3.8.1)
  python3: 71,
  javascript: 63,  // JavaScript (Node.js 12.14.0)
  node: 63,
  cpp: 54,         // C++ (GCC 9.2.0)
  'c++': 54,
  c: 50,           // C (GCC 9.2.0)
  java: 62         // Java (OpenJDK 13.0.1)
};

let cachedLanguageMap = null;
let cachedWandboxCompilers = null;

// Fetch dynamic language IDs from configured Judge0 instance
async function getLanguageId(language) {
  const normLang = String(language || '').toLowerCase();

  if (cachedLanguageMap && cachedLanguageMap[normLang]) {
    return cachedLanguageMap[normLang];
  }

  if (config.judge0.apiKey) {
    try {
      const response = await axios.get(`${config.judge0.apiUrl}/languages`, {
        headers: {
          'x-rapidapi-key': config.judge0.apiKey,
          'x-rapidapi-host': config.judge0.apiHost
        },
        timeout: 4000
      });

      if (Array.isArray(response.data)) {
        cachedLanguageMap = {};
        for (const item of response.data) {
          const name = item.name.toLowerCase();
          if (name.includes('python (3') && !cachedLanguageMap.python) cachedLanguageMap.python = item.id;
          if (name.includes('javascript') && !cachedLanguageMap.javascript) cachedLanguageMap.javascript = item.id;
          if (name.includes('c++ (gcc') && !cachedLanguageMap.cpp) cachedLanguageMap.cpp = item.id;
          if (name.includes('c (gcc') && !cachedLanguageMap.c) cachedLanguageMap.c = item.id;
          if (name.includes('java (openjdk') && !cachedLanguageMap.java) cachedLanguageMap.java = item.id;
        }
        if (cachedLanguageMap[normLang]) return cachedLanguageMap[normLang];
      }
    } catch (_) {
      console.warn('[Judge0] Unable to fetch remote language IDs, using standard mapping.');
    }
  }

  return DEFAULT_LANGUAGE_MAP[normLang] || 71;
}

async function runViaJudge0Endpoint({ url, headers = {}, language, sourceCode, stdin, timeLimitMs, engineLabel }) {
  const baseUrl = url.replace(/\/$/, '');
  const langId = await getLanguageId(language);
  const finalSourceCode = String(language || '').toLowerCase() === 'java'
    ? prepareJavaForJudge0(sourceCode)
    : sourceCode;
  const submitResponse = await axios.post(
    `${baseUrl}/submissions?base64_encoded=false&wait=true`,
    {
      source_code: finalSourceCode,
      language_id: langId,
      stdin: stdin || '',
      cpu_time_limit: Math.max(2, Math.round(timeLimitMs / 1000)),
    },
    {
      headers: {
        'content-type': 'application/json',
        ...headers,
      },
      timeout: Math.max(timeLimitMs + 8000, 12000),
    }
  );

  let data = submitResponse.data || {};
  // Poll briefly if public Judge0 left the job In Queue (1) or Processing (2)
  if ((data.status?.id === 1 || data.status?.id === 2) && data.token) {
    for (let attempt = 0; attempt < 8; attempt++) {
      await new Promise((r) => setTimeout(r, 700));
      const pollRes = await axios.get(`${baseUrl}/submissions/${data.token}?base64_encoded=false`, {
        headers,
        timeout: 6000,
      });
      data = pollRes.data || data;
      if (data.status?.id && data.status.id > 2) break;
    }
  }

  const infraErrText = `${data.compile_output || ''}\n${data.stderr || ''}\n${data.message || ''}`.toLowerCase();
  if (
    data.status?.id === 1 ||
    data.status?.id === 2 ||
    (data.status?.id && data.status.id >= 13) ||
    infraErrText.includes('oci runtime error') ||
    infraErrText.includes('resource temporarily unavailable')
  ) {
    throw new Error(`Judge0 transient runner failure (${data.status?.description || 'unknown'})`);
  }

  return {
    status: data.status ? data.status.description : 'Unknown',
    stdout: (data.stdout || '').trim(),
    stderr: (data.stderr || '').trim(),
    compile_output: (data.compile_output || '').trim(),
    execution_time_ms: data.time ? Math.round(parseFloat(data.time) * 1000) : 0,
    memory_kb: data.memory || 0,
    judge_used: engineLabel,
  };
}

async function getWandboxCompiler(language) {
  const norm = String(language || '').toLowerCase();
  if (!cachedWandboxCompilers) {
    const res = await axios.get('https://wandbox.org/api/list.json', { timeout: 6000 });
    const list = Array.isArray(res.data) ? res.data : [];
    cachedWandboxCompilers = {};
    for (const item of list) {
      const langName = String(item.language || '').toLowerCase();
      const name = String(item.name || '');
      if (langName === 'python' && !cachedWandboxCompilers.python && name.startsWith('cpython-3')) {
        cachedWandboxCompilers.python = name;
      } else if (langName === 'javascript' && !cachedWandboxCompilers.javascript && name.startsWith('nodejs-')) {
        cachedWandboxCompilers.javascript = name;
      } else if (langName === 'c++' && !cachedWandboxCompilers.cpp && name.startsWith('gcc-')) {
        cachedWandboxCompilers.cpp = name;
      } else if (langName === 'c' && !cachedWandboxCompilers.c && name.startsWith('gcc-')) {
        cachedWandboxCompilers.c = name;
      } else if (langName === 'java' && !cachedWandboxCompilers.java && name.startsWith('openjdk-')) {
        cachedWandboxCompilers.java = name;
      }
    }
  }
  return cachedWandboxCompilers[norm] || null;
}

async function runViaWandbox({ language, sourceCode, stdin }) {
  const compiler = await getWandboxCompiler(language);
  if (!compiler) throw new Error(`No Wandbox compiler found for ${language}`);

  const finalSourceCode = String(language || '').toLowerCase() === 'java'
    ? prepareJavaForWandbox(sourceCode)
    : sourceCode;

  const start = Date.now();
  const res = await axios.post(
    'https://wandbox.org/api/compile.json',
    {
      compiler,
      code: finalSourceCode,
      stdin: stdin || '',
    },
    { timeout: 15000 }
  );
  const data = res.data || {};
  const exitStatus = parseInt(data.status ?? 0, 10);
  const compilerErr = (data.compiler_error || '').trim();
  const programErr = (data.program_error || '').trim();
  const programOut = (data.program_output || '').trim();

  if (compilerErr) {
    return {
      status: 'Compilation Error',
      stdout: '',
      stderr: '',
      compile_output: compilerErr,
      execution_time_ms: Date.now() - start,
      memory_kb: 0,
      judge_used: 'wandbox_public',
    };
  }

  return {
    status: exitStatus === 0 ? 'Accepted' : 'Runtime Error',
    stdout: programOut,
    stderr: programErr,
    compile_output: '',
    execution_time_ms: Date.now() - start,
    memory_kb: 0,
    judge_used: 'wandbox_public',
  };
}

/**
 * Execute code across Python, JavaScript, C, C++, and Java:
 * 1. Configured RapidAPI Judge0 (if JUDGE0_API_KEY is set)
 * 2. Local isolated sandbox runner
 * 3. Public Judge0 CE / Wandbox automatic fallback when a local compiler/runtime is missing or broken
 */
async function executeCode({ language, sourceCode, stdin = '', timeLimitMs = 3000 }) {
  const prepared = prepareExecutableCode({ language, sourceCode, stdin });
  const execSourceCode = prepared.sourceCode;
  const execStdin = prepared.stdin;

  // 1. Configured Judge0 instance (if key provided)
  if (config.judge0.apiKey && config.judge0.apiUrl) {
    try {
      return await runViaJudge0Endpoint({
        url: config.judge0.apiUrl,
        headers: {
          'x-rapidapi-key': config.judge0.apiKey,
          'x-rapidapi-host': config.judge0.apiHost
        },
        language,
        sourceCode: execSourceCode,
        stdin: execStdin,
        timeLimitMs,
        engineLabel: 'judge0'
      });
    } catch (err) {
      console.warn('[Judge0] RapidAPI request failed, falling back to local sandbox runner:', err.message);
    }
  }

  // 2. Local sandbox runner
  const sandboxResult = await runInSandbox({ language, sourceCode: execSourceCode, stdin: execStdin, timeLimitMs });
  if (!sandboxResult.envFailure && sandboxResult.status !== 'Execution Failed') {
    const { envFailure, ...clean } = sandboxResult;
    return {
      ...clean,
      judge_used: 'sandbox_fallback'
    };
  }

  // 3. Public Judge0 CE fallback when local compiler/runtime is broken/missing
  try {
    return await runViaJudge0Endpoint({
      url: process.env.JUDGE0_PUBLIC_URL || 'https://ce.judge0.com',
      language,
      sourceCode: execSourceCode,
      stdin: execStdin,
      timeLimitMs,
      engineLabel: 'judge0_ce_public'
    });
  } catch (ceErr) {
    console.warn('[Judge0 CE Public] Fallback failed:', ceErr.message);
  }

  // 4. Public Wandbox fallback
  try {
    return await runViaWandbox({ language, sourceCode: execSourceCode, stdin: execStdin });
  } catch (wbErr) {
    console.warn('[Wandbox Public] Fallback failed:', wbErr.message);
  }

  const { envFailure, ...clean } = sandboxResult;
  return {
    ...clean,
    judge_used: 'sandbox_fallback'
  };
}

module.exports = {
  executeCode,
  getLanguageId
};
