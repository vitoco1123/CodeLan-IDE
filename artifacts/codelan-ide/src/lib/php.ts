function replaceOutsideStrings(source: string, transform: (text: string) => string): string {
  return source.replace(
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|([^"'`]+)/g,
    (part, quoted: string | undefined, plain: string | undefined) =>
      quoted ?? transform(plain ?? part),
  );
}

function phpExpression(expression: string): string {
  let result = replaceOutsideStrings(expression, (plain) => plain
    .replace(/\$_POST\b/g, "window.__CODELAN_POST__")
    .replace(/\$_GET\b/g, "window.__CODELAN_GET__")
    .replace(/\$_REQUEST\b/g, "Object.assign({}, window.__CODELAN_GET__, window.__CODELAN_POST__)")
    .replace(/\$([a-zA-Z_]\w*)/g, "$1")
    .replace(/\bcount\s*\(\s*([a-zA-Z_$][\w$]*)\s*\)/g, "$1.length")
    .replace(/\bstrval\s*\(/g, "String(")
    .replace(/\bintval\s*\(/g, "Number(")
    .replace(/\btrue\b/gi, "true")
    .replace(/\bfalse\b/gi, "false")
    .replace(/\bnull\b/gi, "null")
    .replace(/(?<![\d.])\s+\.\s+(?![\d.])/g, " + ")
  );

  result = result.replace(/(['"][^'"]+['"]|\b[a-zA-Z_]\w*)\s*=>/g, "[$1]:");
  return result;
}

export function transpilePhp(source: string): string {
  let code = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/^\s*#.*$/gm, "")
    .replace(/\barray\s*\(([^()]*)\)/g, "[$1]")
    .replace(/\bforeach\s*\(\s*\$([a-zA-Z_]\w*)\s+as\s+\$([a-zA-Z_]\w*)\s*=>\s*\$([a-zA-Z_]\w*)\s*\)\s*(?:\{)?/g, "for (const [$2, $3] of Object.entries($1)) {")
    .replace(/\bforeach\s*\(\s*\$([a-zA-Z_]\w*)\s+as\s+\$([a-zA-Z_]\w*)\s*\)\s*(?:\{)?/g, "for (const $2 of $1) {")
    .replace(/\)\s*:\s*/g, ") { ")
    .replace(/\belse\s*:/g, "} else {")
    .replace(/\bendif\s*;/g, "}")
    .replace(/\bendforeach\s*;/g, "}")
    .replace(/\bendfor\s*;/g, "}")
    .replace(/\bendwhile\s*;/g, "}");

  code = replaceOutsideStrings(code, (plain) => plain
    .replace(/\$_POST\b/g, "window.__CODELAN_POST__")
    .replace(/\$_GET\b/g, "window.__CODELAN_GET__")
    .replace(/\$_REQUEST\b/g, "Object.assign({}, window.__CODELAN_GET__, window.__CODELAN_POST__)")
    .replace(/\$([a-zA-Z_]\w*)/g, "$1")
    .replace(/\bcount\s*\(\s*([a-zA-Z_$][\w$]*)\s*\)/g, "$1.length")
    .replace(/(?<![\d.])\s+\.\s+(?![\d.])/g, " + ")
    .replace(/\btrue\b/gi, "true")
    .replace(/\bfalse\b/gi, "false")
    .replace(/\bnull\b/gi, "null")
  );

  code = code
    .replace(/\[((?:[^\[\]]|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')*=>[^\[\]]*)\]/g, "{$1}")
    .replace(/(['"][^'"]+['"]|\b[a-zA-Z_]\w*)\s*=>/g, "$1:")
    .replace(/\becho\s+([^;\n]+);?/g, (_statement, value: string) => `document.write(String(${phpExpression(value.trim())}));`)
    .replace(/;\s*\}/g, "; }");
  return code;
}

export function compilePhpTemplate(source: string): string {
  return source.replace(/<\?=(.*?)\?>/gs, (_whole, expression: string) => {
    const code = `document.write(String(${phpExpression(expression.trim())}));`;
    return `<script>(()=>{try{(new Function(${JSON.stringify(code)}))()}catch(error){console.error("PHP:",error.message)}})()<\/script>`;
  }).replace(/<\?php([\s\S]*?)\?>/gi, (_whole, phpCode: string) => {
    const code = transpilePhp(phpCode);
    return `<script>(()=>{try{(new Function(${JSON.stringify(code)}))()}catch(error){console.error("PHP:",error.message)}})()<\/script>`;
  });
}

