import React, {lazy, memo, Suspense} from 'react';

const MathFormula = lazy(() => import('./MathFormula'));

// Bare LaTeX is supported for common structured commands in older content.
// Explicit delimiters are preferred when an expression includes other commands.
const group = String.raw`\{(?:[^{}\n]|\{(?:[^{}\n]|\{[^{}\n]*\})*\})*\}`;
const bareCommand = String.raw`\\(?:(?:dfrac|tfrac|frac|binom)${group}${group}|sqrt(?:\[[^\]\n]+\])?${group})`;
const bareScript = String.raw`\b(?:[A-Za-z]|\d+(?:\.\d+)?)(?:[\^_](?:${group}|-?\d+|[A-Za-z]))+(?!\w)`;
const legacyScript = new RegExp(String.raw`${group}|([\^_])(-?\d+)`, 'g');
const formulas = new RegExp(
  String.raw`(?<!\\)(?:\$\$([^$]+)\$\$|\\\[((?:(?!(?<!\\)\\\[)[\s\S])+?)\\\]|\\\(((?:(?!\\\()[\s\S])+?)\\\)|\$(?!\$|\s)((?:\\.|[^$\n])+?)\$(?!\$|\d)|(${bareCommand}|${bareScript}))`,
  'g',
);

// Repair mixed JSON escaping. Preserve row breaks and spacing in environments.
function repairDelimiters(text) {
  const normalized = text.replace(/(?<!\\)\\\\(?=[()[\]])(?!\[[\d.]+(?:pt|em|ex|mm|cm)\])/g, '\\');
  // A provider may leave the opening parenthesis unescaped, including in
  // units like (u=10\,\mathrm{m/s}\). Only infer simple variable equations.
  return normalized.replace(/(?<!\\)\(([A-Za-z](?:[_^]\d+)?\s*=[^()\n]{1,240}?)\\?\)/g,
    (whole, equation) => /[a-z]{3,}/i.test(equation.replace(/\\[a-z]+/gi, ''))
      ? whole : '\\(' + equation + '\\)');
}

function repairCommands(value) {
  // JSON.parse decodes single escapes such as \frac into form feed + rac.
  // Restore recognized commands inside math only, leaving prose untouched.
  value = value.replace(/\f(?=rac\b)/g, '\\f')
    .replace(/\t(?=(?:imes|ext|heta|an|au|o)\b)/g, '\\t')
    .replace(/\x08(?=(?:egin|eta|inom|ar|oxed)\b)/g, '\\b')
    .replace(/\r(?=(?:ight|ho|angle)\b)/g, '\\r')
    .replace(/\n(?=(?:eq|abla|u|otin|leq)\b)/g, '\\n');
  if (/\\begin\s*\{/.test(value)) return value;
  return value.replace(/(?<!\\)\\\\(?=[a-zA-Z,;!])/g, '\\');
}

export const QuestionText = memo(function QuestionText({children}) {
  const text = repairDelimiters(String(children ?? ''));
  const parts = [];
  let end = 0;
  for (const match of text.matchAll(formulas)) {
    const [, dollars, brackets, parentheses, inline, legacy] = match;
    const expression = repairCommands(dollars ?? brackets ?? parentheses ?? inline ??
      legacy?.replace(legacyScript, (token, marker, digits) => marker ? marker + '{' + digits + '}' : token)).trim();
    if (!expression) continue;

    // Some providers put Markdown code ticks immediately around a formula.
    const after = match.index + match[0].length;
    const codeWrapped = match.index > end && text[match.index - 1] === '`' && text[after] === '`';
    parts.push(text.slice(end, match.index - Number(codeWrapped)));
    parts.push(<Suspense key={match.index} fallback={expression}>
      <MathFormula expression={expression} display={dollars != null || brackets != null} />
    </Suspense>);
    end = after + Number(codeWrapped);
  }
  parts.push(text.slice(end));
  return <span className="apex-question-text">{parts}</span>;
});
