import {memo} from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export default memo(function MathFormula({expression, display}) {
  const className = display ? 'apex-formula display' : 'apex-formula';
  let markup;
  try {
    markup = katex.renderToString(expression, {
      displayMode: display,
      output: 'htmlAndMathml',
      trust: false,
      throwOnError: true,
      maxExpand: 500,
      maxSize: 12,
    });
  } catch {
    return <span className={className}>{expression}</span>;
  }

  // Only KaTeX-generated markup is inserted. Invalid input renders as text.
  return <span className={className} dangerouslySetInnerHTML={{__html: markup}} />;
});
