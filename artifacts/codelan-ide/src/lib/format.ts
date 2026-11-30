import * as prettier from "prettier/standalone";
import babel from "prettier/plugins/babel";
import estree from "prettier/plugins/estree";
import html from "prettier/plugins/html";
import markdown from "prettier/plugins/markdown";
import postcss from "prettier/plugins/postcss";
import { format as formatSql } from "sql-formatter";
import { getLanguage } from "./project";

function formatPhpLike(source: string): string {
  let depth = 0;
  return source
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return "";
      if (/^(?:\}|<\/|endif;|endforeach;|endfor;|endwhile;|else\b)/i.test(trimmed)) {
        depth = Math.max(0, depth - 1);
      }
      const formatted = `${"  ".repeat(depth)}${trimmed}`;
      const opens = (trimmed.match(/[{<]/g) ?? []).length;
      const closes = (trimmed.match(/[}>]/g) ?? []).length;
      depth = Math.max(0, depth + opens - closes);
      if (/^(?:else\b|elseif\b)/i.test(trimmed)) depth += 1;
      return formatted;
    })
    .join("\n");
}

export async function formatSource(path: string, source: string): Promise<string> {
  const language = getLanguage(path);
  if (language === "sql") return formatSql(source, { language: "sql", tabWidth: 2 });
  if (language === "php") return formatPhpLike(source);
  const parser = language === "html" ? "html"
    : language === "css" ? "css"
      : language === "javascript" ? "babel"
        : language === "markdown" ? "markdown"
          : null;
  if (!parser) return source;
  const plugins = language === "html" ? [html]
    : language === "css" ? [postcss]
      : language === "javascript" ? [babel, estree]
        : [markdown];
  return prettier.format(source, {
    parser,
    plugins,
    tabWidth: 2,
    singleQuote: true,
    semi: true,
    printWidth: 90,
  });
}

