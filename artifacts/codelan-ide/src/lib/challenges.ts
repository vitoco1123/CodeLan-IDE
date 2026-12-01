import type { Challenge, Project, ChallengeRule } from "./model";

export interface RuleResult {
  rule: ChallengeRule;
  passed: boolean;
}

export interface ChallengeEvaluation {
  score: number;
  passed: boolean;
  passedCount: number;
  totalCount: number;
  feedback: string[];
  rules: RuleResult[];
  visualSimilarity: number;
}

function collectCode(project: Project, kind: ChallengeRule["kind"]): string {
  const htmlFiles = Object.entries(project.files)
    .filter(([path]) => /\.(?:html?)$/i.test(path))
    .map(([, content]) => content);
  const phpFiles = Object.entries(project.files)
    .filter(([path]) => /\.php$/i.test(path))
    .map(([, content]) => content);
  const markupFiles = [...htmlFiles, ...phpFiles];
  if (kind === "html") return markupFiles.join("\n");
  if (kind === "css") {
    const cssFiles = Object.entries(project.files)
      .filter(([path]) => /\.css$/i.test(path))
      .map(([, content]) => content);
    const inline = markupFiles.flatMap((html) => Array.from(html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi), (match) => match[1]));
    return [...cssFiles, ...inline].join("\n");
  }
  if (kind === "php") {
    return phpFiles.concat(
      htmlFiles.flatMap((html) => Array.from(html.matchAll(/<\?(?:php|=)[\s\S]*?\?>/gi), (match) => match[0])),
    )
      .join("\n");
  }
  const scriptFiles = Object.entries(project.files)
    .filter(([path]) => /\.(?:js|mjs|cjs)$/i.test(path))
    .map(([, content]) => content);
  const inline = markupFiles.flatMap((html) => Array.from(html.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script\s*>/gi), (match) => match[1]));
  return [...scriptFiles, ...inline].join("\n");
}

function referencesExistingLocalImage(project: Project, html: string, htmlPath: string): boolean {
  const imageSources = Array.from(html.matchAll(/<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/gi), (match) => match[2].trim());
  return imageSources.some((source) => {
    if (!source || /^(?:[a-z]+:|\/\/|#|data:|blob:)/i.test(source)) return false;
    const sourcePath = source.split(/[?#]/, 1)[0];
    const parent = htmlPath.includes("/") ? htmlPath.slice(0, htmlPath.lastIndexOf("/") + 1) : "";
    const segments = sourcePath.startsWith("/") ? [] : parent.split("/").filter(Boolean);
    for (const segment of sourcePath.replaceAll("\\", "/").split("/")) {
      if (!segment || segment === ".") continue;
      if (segment === "..") {
        if (!segments.length) return false;
        segments.pop();
      } else {
        segments.push(segment);
      }
    }
    return project.files[segments.join("/")] !== undefined;
  });
}

function visualStyleSimilarity(project: Project, challenge: Challenge): number {
  if (!challenge.expectedCss) return 0;
  const actualCss = collectCode(project, "css");
  const expectedDeclarations = new Map<string, string>();
  const actualDeclarations = new Map<string, string>();
  const declarationPattern = /([a-z-]+)\s*:\s*([^;{}]+)/gi;
  for (const match of challenge.expectedCss.matchAll(declarationPattern)) {
    expectedDeclarations.set(match[1].toLowerCase(), match[2].trim().toLowerCase().replace(/\s+/g, ""));
  }
  for (const match of actualCss.matchAll(declarationPattern)) {
    actualDeclarations.set(match[1].toLowerCase(), match[2].trim().toLowerCase().replace(/\s+/g, ""));
  }
  const targetStyles = [...expectedDeclarations].filter(([property]) =>
    ["color", "background", "background-color", "font-family", "font-size", "font-weight", "display", "gap", "padding", "margin", "border", "border-radius", "box-shadow", "justify-content", "grid-template-columns", "align-items"].includes(property),
  );
  if (!targetStyles.length) return 0;
  let score = 0;
  for (const [property, targetValue] of targetStyles) {
    const value = actualDeclarations.get(property);
    if (!value) continue;
    score += 1;
    if (value === targetValue) score += 1;
    else {
      const targetNumbers: string[] = targetValue.match(/\d+(?:\.\d+)?(?:px|rem|em|%)?/g) ?? [];
      const actualNumbers: string[] = value.match(/\d+(?:\.\d+)?(?:px|rem|em|%)?/g) ?? [];
      if (targetNumbers.some((number) => actualNumbers.includes(number))) score += 0.4;
    }
  }
  return Math.round((score / (targetStyles.length * 2)) * 100);
}

export function evaluateChallenge(project: Project, challenge: Challenge): ChallengeEvaluation {
  const codeByKind: Record<ChallengeRule["kind"], string> = {
    html: collectCode(project, "html"),
    css: collectCode(project, "css"),
    js: collectCode(project, "js"),
    php: collectCode(project, "php"),
  };
  const rules = challenge.rules.map((rule) => {
    let passed = false;
    try {
      const pattern = new RegExp(rule.pattern, "gi");
      const matches = Array.from(codeByKind[rule.kind].matchAll(pattern)).length;
      passed = matches >= (rule.minMatches ?? 1);
      if (rule.requiredFiles?.some((path) => project.files[path] === undefined)) passed = false;
      if (rule.requiredLibraries?.some((library) => !project.libraries.includes(library))) passed = false;
      if (rule.requiresLocalImage) {
        const hasImage = Object.entries(project.files)
          .filter(([path]) => /\.(?:html?|php)$/i.test(path))
          .some(([path, html]) => referencesExistingLocalImage(project, html, path));
        if (!hasImage) passed = false;
      }
    } catch {
      passed = false;
    }
    return { rule, passed };
  });
  const totalWeight = challenge.rules.reduce((sum, rule) => sum + rule.weight, 0) || 1;
  const earnedWeight = rules.reduce((sum, result) => sum + (result.passed ? result.rule.weight : 0), 0);
  const score = Math.round((earnedWeight / totalWeight) * 100);
  const requiredRulesPassed = rules.every(({ rule, passed }) => !rule.requiredForCompletion || passed);
  const passed = score >= 75 && requiredRulesPassed;
  const feedback = rules.filter((item) => !item.passed).map((item) => item.rule.message);
  if (!feedback.length) feedback.push("¡Excelente! Cumpliste todos los criterios del reto.");
  else if (score >= 70) feedback.unshift("Vas muy bien: te faltan algunos detalles concretos.");
  else feedback.unshift("Prueba los criterios sugeridos y vuelve a evaluar cuando quieras.");
  return {
    score,
    passed,
    passedCount: rules.filter((item) => item.passed).length,
    totalCount: rules.length,
    feedback,
    rules,
    visualSimilarity: visualStyleSimilarity(project, challenge),
  };
}

