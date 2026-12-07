/**
 * Automatically wraps function-only Python / JavaScript submissions with a runner
 * harness when the test case / custom input is a function-call expression
 * (e.g. `two_sum([3, 2, 4], 6)`), while leaving full stdin programs untouched.
 */
function prepareExecutableCode({ language, sourceCode = '', stdin = '' }) {
  const normLang = String(language || '').toLowerCase();
  const code = String(sourceCode || '');
  const rawStdin = String(stdin || '').trim();

  if (!code.trim() || !rawStdin) {
    return { sourceCode: code, stdin };
  }

  const callMatch = rawStdin.match(/^([A-Za-z_]\w*)\s*\(([\s\S]*)\)\s*;?$/);
  if (!callMatch) {
    return { sourceCode: code, stdin };
  }

  const fnName = callMatch[1];

  if (normLang === 'python' || normLang === 'python3' || normLang === 'py') {
    const definesFn = new RegExp(`^\\s*(?:async\\s+)?def\\s+${fnName}\\s*\\(`, 'm').test(code);
    const hasTopLevelDriver =
      /if\s+__name__\s*==\s*['"]__main__['"]/.test(code) ||
      /^\s*print\s*\(/m.test(code.replace(/^def\s+[\s\S]*?(?=\n\S|\s*$)/gm, '')) ||
      /\binput\s*\(/.test(code) ||
      /\bsys\.stdin\b/.test(code);

    if (definesFn && !hasTopLevelDriver) {
      const callExpr = rawStdin.replace(/;+$/, '');
      const wrappedCode =
        `${code}\n\nif __name__ == '__main__':\n` +
        `    import io as __cs_io, contextlib as __cs_cl\n` +
        `    __cs_buf = __cs_io.StringIO()\n` +
        `    with __cs_cl.redirect_stdout(__cs_buf):\n` +
        `        __cs_res = ${callExpr}\n` +
        `    __cs_out = __cs_buf.getvalue()\n` +
        `    if __cs_out:\n` +
        `        print(__cs_out, end='')\n` +
        `    else:\n` +
        `        print(__cs_res)\n`;

      return { sourceCode: wrappedCode, stdin: '' };
    }
  }

  if (normLang === 'javascript' || normLang === 'node' || normLang === 'js') {
    const definesFn = new RegExp(`(?:function\\s+${fnName}\\s*\\(|(?:const|let|var)\\s+${fnName}\\s*=)`).test(code);
    const usesStdin =
      /\bprocess\.stdin\b/.test(code) ||
      /\breadFileSync\s*\(\s*0\b/.test(code) ||
      /\breadline\b/.test(code) ||
      /^\s*console\.log\s*\(/m.test(code);

    if (definesFn && !usesStdin) {
      const callExpr = rawStdin.replace(/;+$/, '');
      const wrappedCode =
        `${code}\n\n;(() => {\n` +
        `  const __cs_res = ${callExpr};\n` +
        `  if (__cs_res !== undefined) {\n` +
        `    console.log(typeof __cs_res === 'object' ? JSON.stringify(__cs_res) : __cs_res);\n` +
        `  } else {\n` +
        `    console.log('undefined');\n` +
        `  }\n` +
        `})();\n`;

      return { sourceCode: wrappedCode, stdin: '' };
    }
  }

  return { sourceCode: code, stdin };
}

/**
 * Normalizes Java submissions for Judge0-compatible runners that compile
 * every file as `Main.java` and invoke `java Main`. Preserves existing
 * line numbers and class references (e.g., `public class Solution`).
 */
function prepareJavaForJudge0(sourceCode) {
  const code = String(sourceCode || '');
  const hasPublicMain = /\bpublic\s+(?:final\s+|abstract\s+)?class\s+Main\b/.test(code);
  const hasMainClass = /\bclass\s+Main\b/.test(code);
  if (hasPublicMain || hasMainClass) {
    return code;
  }

  // Only remove `public` from the outer top-level class declaration if not `Main`
  let normalized = code.replace(
    /\bpublic\s+((?:final\s+|abstract\s+)?class\s+(?!Main\b)[A-Za-z_]\w*)/,
    '$1'
  );

  const mainClassMatch = normalized.match(/\bclass\s+([A-Za-z_]\w*)[\s\S]*?\bstatic\s+void\s+main\b/);
  if (mainClassMatch && mainClassMatch[1] !== 'Main') {
    const entryClass = mainClassMatch[1];
    normalized += `\n\npublic class Main {\n    public static void main(String[] args) throws Exception {\n        ${entryClass}.main(args);\n    }\n}\n`;
  }

  return normalized;
}

/**
 * Normalizes Java submissions for Wandbox (`prog.java`), which rejects
 * `public class <Name>` when `<Name>` != `prog`.
 */
function prepareJavaForWandbox(sourceCode) {
  return String(sourceCode || '').replace(
    /\bpublic\s+((?:final\s+|abstract\s+)?class\s+[A-Za-z_]\w*)/,
    '$1'
  );
}

module.exports = {
  prepareExecutableCode,
  prepareJavaForJudge0,
  prepareJavaForWandbox,
};
