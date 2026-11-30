import { getIncludedLibraryFiles } from "./bundledLibraries";
import type { Project } from "./model";
import { compilePhpTemplate } from "./php";

export interface PreviewOptions {
  filePath: string;
  getData?: Record<string, string>;
  postData?: Record<string, string>;
}

function normalizeVirtualPath(raw: string): string | null {
  const parts: string[] = [];
  for (const segment of raw.replaceAll("\\", "/").split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      if (!parts.length) return null;
      parts.pop();
    } else {
      parts.push(segment);
    }
  }
  return parts.join("/");
}

function resolveRelative(fromPath: string, assetPath: string): string | null {
  if (/^(?:[a-z]+:|\/\/|#|data:|blob:)/i.test(assetPath)) return null;
  const [pathname] = assetPath.split(/[?#]/, 1);
  const parent = fromPath.includes("/") ? fromPath.slice(0, fromPath.lastIndexOf("/") + 1) : "";
  return normalizeVirtualPath(assetPath.startsWith("/") ? assetPath : `${parent}${pathname}`);
}

function fileContents(project: Project, path: string): string | undefined {
  return project.files[path] ?? getIncludedLibraryFiles(project.libraries)[path];
}

function imageUrl(contents: string, path: string): string {
  if (contents.startsWith("data:")) return contents;
  if (/\.svg$/i.test(path) || contents.trimStart().startsWith("<svg")) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(contents)}`;
  }
  const extension = path.split(".").pop()?.toLowerCase();
  const mime: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    avif: "image/avif",
    bmp: "image/bmp",
    ico: "image/x-icon",
  };
  const mimeType = mime[extension ?? ""] ?? "application/octet-stream";
  return `data:${mimeType};base64,${contents}`;
}

function rewriteLocalCss(css: string, cssPath: string, project: Project, seen = new Set<string>()): string {
  if (seen.has(cssPath)) return "";
  seen.add(cssPath);
  let rewritten = css.replace(
    /@import\s+(?:url\(\s*)?(['"])([^'"]+)\1\s*\)?\s*;/gi,
    (whole, _quote: string, assetPath: string) => {
      const resolved = resolveRelative(cssPath, assetPath);
      const imported = resolved ? fileContents(project, resolved) : undefined;
      return imported === undefined ? whole : rewriteLocalCss(imported, resolved!, project, seen);
    },
  );
  rewritten = rewritten.replace(
    /url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi,
    (whole, _quote: string, assetPath: string) => {
      const resolved = resolveRelative(cssPath, assetPath);
      const content = resolved ? fileContents(project, resolved) : undefined;
      if (content === undefined || !/\.(?:svg|png|jpe?g|gif|webp|avif|bmp|ico)$/i.test(resolved!)) return whole;
      return `url("${imageUrl(content, resolved!)}")`;
    },
  );
  return rewritten.replace(/<\/style/gi, "<\\/style");
}

function escapeScript(script: string): string {
  return script.replace(/<\/script/gi, "<\\/script");
}

function addToHead(document: string, addition: string): string {
  if (/<head\b[^>]*>/i.test(document)) {
    return document.replace(/<head\b[^>]*>/i, (head) => `${head}${addition}`);
  }
  if (/<html\b[^>]*>/i.test(document)) {
    return document.replace(/<html\b[^>]*>/i, (html) => `${html}<head>${addition}</head>`);
  }
  return `<!doctype html><html lang="es"><head>${addition}</head><body>${document}</body></html>`;
}

function addBeforeBodyEnd(document: string, addition: string): string {
  return /<\/body>/i.test(document)
    ? document.replace(/<\/body>/i, `${addition}</body>`)
    : `${document}${addition}`;
}

function serializeForScript(value: unknown): string {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}

export function choosePreviewFile(project: Project): string {
  return ["index.html", "index.php"].find((path) => project.files[path] !== undefined)
    ?? Object.keys(project.files).find((path) => /\.(?:html?|php)$/i.test(path))
    ?? Object.keys(project.files)[0]
    ?? "index.html";
}

export function buildPreviewDocument(project: Project, options: PreviewOptions): string {
  const filePath = project.files[options.filePath] === undefined ? choosePreviewFile(project) : options.filePath;
  const original = fileContents(project, filePath) ?? "<main><h1>Archivo vacío</h1></main>";
  const base = `<base href="https://codelan.local/${filePath.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}">`;
  const runTime = `<script>
    window.__CODELAN_POST__ = ${serializeForScript(options.postData ?? {})};
    window.__CODELAN_GET__ = ${serializeForScript(options.getData ?? {})};
    (() => {
      const send = (level, values) => {
        const text = values.map((value) => {
          if (typeof value === "string") return value;
          try { return JSON.stringify(value); } catch { return String(value); }
        }).join(" ");
        window.parent.postMessage({ source: "codelan-preview", type: "console", level, text }, "*");
      };
      for (const level of ["log", "info", "warn", "error", "debug"]) {
        const original = console[level].bind(console);
        console[level] = (...args) => { original(...args); send(level, args); };
      }
      window.addEventListener("error", (event) => send("error", [event.message, event.filename, event.lineno].filter(Boolean)));
      window.addEventListener("unhandledrejection", (event) => send("error", ["Promise rejection", event.reason?.message || event.reason]));
      window.addEventListener("click", (event) => {
        const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
        if (!anchor || anchor.hasAttribute("download") || anchor.target === "_blank") return;
        const href = anchor.getAttribute("href") || "";
        if (!href || href.startsWith("#") || /^(?:[a-z]+:|\\/\\/)/i.test(href)) return;
        const target = new URL(href, document.baseURI);
        if (target.origin !== "https://codelan.local") return;
        event.preventDefault();
        window.parent.postMessage({ source: "codelan-preview", type: "navigate", path: decodeURIComponent(target.pathname.slice(1)), search: target.search }, "*");
      });
      window.addEventListener("submit", (event) => {
        const form = event.target;
        if (!(form instanceof HTMLFormElement)) return;
        const action = new URL(form.getAttribute("action") || location.href, document.baseURI);
        if (action.origin !== "https://codelan.local") return;
        event.preventDefault();
        const values = Object.fromEntries(Array.from(new FormData(form).entries()).map(([key, value]) => [key, String(value)]));
        const method = (form.method || "get").toLowerCase();
        if (method === "get") {
          for (const [key, value] of Object.entries(values)) action.searchParams.set(key, value);
        }
        window.parent.postMessage({
          source: "codelan-preview", type: "submit", method,
          path: decodeURIComponent(action.pathname.slice(1)), search: action.search,
          values,
        }, "*");
      });
    })();
  </script>`;

  const libraryFiles = getIncludedLibraryFiles(project.libraries);
  let html = original;
  if (!/<html\b/i.test(html)) html = `<!doctype html><html lang="es"><head></head><body>${html}</body></html>`;
  if (!/<head\b/i.test(html)) html = html.replace(/<html\b[^>]*>/i, (tag) => `${tag}<head></head>`);

  html = html.replace(
    /<link\b([^>]*?)rel\s*=\s*(['"])stylesheet\2([^>]*?)>/gi,
    (whole, before: string, _quote: string, after: string) => {
      const hrefMatch = `${before} ${after}`.match(/\bhref\s*=\s*(['"])(.*?)\1/i);
      const href = hrefMatch?.[2];
      if (!href) return whole;
      const resolved = resolveRelative(filePath, href);
      const content = resolved ? fileContents(project, resolved) : undefined;
      if (content === undefined) return whole;
      return `<style data-codelan-file="${resolved}">${rewriteLocalCss(content, resolved!, project)}</style>`;
    },
  );

  html = html.replace(
    /<script\b([^>]*?)\bsrc\s*=\s*(['"])(.*?)\2([^>]*)>\s*<\/script\s*>/gi,
    (whole, before: string, _quote: string, source: string) => {
      const resolved = resolveRelative(filePath, source);
      const content = resolved ? fileContents(project, resolved) : undefined;
      if (content === undefined) return whole;
      const attributes = `${before}`.replace(/\s+defer\b|\s+async\b/gi, "");
      return `<script${attributes}>${escapeScript(content)}</script>`;
    },
  );

  html = html.replace(
    /<(?:img|source|video|audio|input|image)\b([^>]*?)\bsrc\s*=\s*(['"])(.*?)\2([^>]*)>/gi,
    (whole, before: string, _quote: string, source: string, after: string) => {
      const resolved = resolveRelative(filePath, source);
      const content = resolved ? fileContents(project, resolved) : undefined;
      if (content === undefined) return whole;
      return whole.replace(`${source}`, imageUrl(content, resolved!));
    },
  );

  if (/\bphp\b/i.test(filePath) || /<\?(?:php|=)/i.test(html)) html = compilePhpTemplate(html);

  const injectedCss: string[] = [];
  if (project.libraries.includes("bootstrap")) injectedCss.push(libraryFiles["vendor/bootstrap.min.css"] ?? "");
  if (project.libraries.includes("animate")) injectedCss.push(libraryFiles["vendor/animate.min.css"] ?? "");
  const styleTag = injectedCss.filter(Boolean).map((css) => `<style>${css.replace(/<\/style/gi, "<\\/style")}</style>`).join("");
  const bundledScripts = ["bootstrap", "chart", "jszip"]
    .map((library) => {
      const file = library === "bootstrap" ? "vendor/bootstrap.bundle.min.js" : library === "chart" ? "vendor/chart.umd.js" : "vendor/jszip.min.js";
      return project.libraries.includes(library) && libraryFiles[file] ? `<script>${escapeScript(libraryFiles[file])}</script>` : "";
    })
    .join("");

  html = addToHead(html, `${base}${styleTag}`);
  html = addToHead(html, runTime);
  html = addToHead(html, bundledScripts);
  return html;
}

export interface RuntimeProblem {
  severity: "error" | "warning";
  file: string;
  message: string;
}

export function findProjectProblems(project: Project): RuntimeProblem[] {
  const problems: RuntimeProblem[] = [];
  for (const [filePath, content] of Object.entries(project.files)) {
    if (/\.(?:html?|php)$/i.test(filePath)) {
      const openTags: string[] = [];
      const voidTags = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
      const tokens = content.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "").replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "");
      for (const match of tokens.matchAll(/<\/?([a-z][\w-]*)\b[^>]*>/gi)) {
        const tag = match[1].toLowerCase();
        const token = match[0];
        if (token.startsWith("</")) {
          const position = openTags.lastIndexOf(tag);
          if (position >= 0) openTags.splice(position, 1);
        } else if (!voidTags.has(tag) && !/\/>$/.test(token)) {
          openTags.push(tag);
        }
      }
      if (openTags.length) problems.push({ severity: "warning", file: filePath, message: `Revisa etiquetas HTML sin cerrar: ${[...new Set(openTags)].slice(0, 4).join(", ")}.` });
      for (const match of content.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
        const target = resolveRelative(filePath, match[1]);
        if (target && !fileContents(project, target) && !/^(?:https?:|mailto:|tel:|#|data:)/i.test(match[1])) {
          problems.push({ severity: "warning", file: filePath, message: `No se encuentra el recurso local «${match[1]}».` });
        }
      }
    }
    if (/\.css$/i.test(filePath)) {
      const opens = (content.match(/\{/g) ?? []).length;
      const closes = (content.match(/\}/g) ?? []).length;
      if (opens !== closes) problems.push({ severity: "error", file: filePath, message: "Las llaves CSS no están equilibradas." });
    }
    if (/\.(?:js|mjs|cjs)$/i.test(filePath)) {
      try {
        new Function(content);
      } catch (error) {
        problems.push({ severity: "error", file: filePath, message: error instanceof Error ? error.message : String(error) });
      }
    }
    if (/\.php$/i.test(filePath)) {
      try {
        new Function(`window.__CODELAN_POST__={};window.__CODELAN_GET__={};${compilePhpTemplate(content).replace(/<[^>]*>/g, "")}`);
      } catch (error) {
        problems.push({ severity: "warning", file: filePath, message: `Revisa la sintaxis PHP: ${error instanceof Error ? error.message : String(error)}` });
      }
    }
  }
  return problems;
}

export function getUrlQuery(search: string): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(search).entries());
}

