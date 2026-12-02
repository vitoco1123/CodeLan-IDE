import { useEffect, useRef } from "react";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab, redo, undo } from "@codemirror/commands";
import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { markdown } from "@codemirror/lang-markdown";
import { php } from "@codemirror/lang-php";
import { sql } from "@codemirror/lang-sql";
import { bracketMatching, defaultHighlightStyle, foldGutter, indentOnInput, syntaxHighlighting, HighlightStyle } from "@codemirror/language";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { tags } from "@lezer/highlight";
import { searchKeymap } from "@codemirror/search";
import { EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import type { ThemeName } from "@/lib/model";
import { getLanguage } from "@/lib/project";

export interface CodeEditorProps {
  path: string;
  value: string;
  theme: ThemeName;
  autocompleteEnabled: boolean;
  fontSize: number;
  onChange: (value: string) => void;
  onCursorChange: (line: number, column: number) => void;
  onSave: () => void;
  onRun: () => void;
  onView: (view: EditorView | null) => void;
  onFocusChange?: (focused: boolean) => void;
}

const palette: Record<ThemeName, { background: string; foreground: string; active: string; gutter: string; selection: string; keyword: string; string: string; comment: string; variable: string; number: string; function: string; type: string }> = {
  dark: { background: "#1e1e1e", foreground: "#d4d4d4", active: "#252526", gutter: "#858585", selection: "#264f78", keyword: "#569cd6", string: "#ce9178", comment: "#6a9955", variable: "#9cdcfe", number: "#b5cea8", function: "#dcdcaa", type: "#4ec9b0" },
  dracula: { background: "#282a36", foreground: "#f8f8f2", active: "#343746", gutter: "#8589a5", selection: "#44475a", keyword: "#ff79c6", string: "#f1fa8c", comment: "#6272a4", variable: "#8be9fd", number: "#bd93f9", function: "#50fa7b", type: "#8be9fd" },
  monokai: { background: "#272822", foreground: "#f8f8f2", active: "#30312b", gutter: "#909080", selection: "#49483e", keyword: "#f92672", string: "#e6db74", comment: "#75715e", variable: "#fd971f", number: "#ae81ff", function: "#a6e22e", type: "#66d9ef" },
};

function completionExtensions(enabled: boolean): Extension {
  return enabled
    ? [autocompletion({ activateOnTyping: true, maxRenderedOptions: 16, defaultKeymap: true }), keymap.of(completionKeymap)]
    : [];
}

function makeTheme(name: ThemeName, fontSize: number): Extension {
  const colors = palette[name];
  const theme = EditorView.theme({
    "&": { height: "100%", backgroundColor: colors.background, color: colors.foreground, fontSize: `${fontSize}px` },
    ".cm-scroller": { fontFamily: "'DM Mono', ui-monospace, SFMono-Regular, Consolas, monospace", lineHeight: "1.72", overflow: "auto" },
    ".cm-content": { caretColor: "#55d6b3", padding: "16px 0 42px" },
    ".cm-line": { padding: "0 16px 0 8px" },
    ".cm-gutters": { backgroundColor: colors.background, color: colors.gutter, border: "none", minWidth: "44px" },
    ".cm-activeLineGutter": { backgroundColor: colors.active, color: colors.foreground },
    ".cm-activeLine": { backgroundColor: `${colors.active}88` },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#55d6b3" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: colors.selection },
    ".cm-tooltip": { backgroundColor: colors.active, color: colors.foreground, border: "1px solid #566", borderRadius: "6px" },
    ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: colors.selection },
    ".cm-search": { padding: "8px", backgroundColor: colors.active, color: colors.foreground },
    ".cm-panel input, .cm-panel button": { color: colors.foreground },
    ".cm-foldPlaceholder": { backgroundColor: colors.active, border: "1px solid #526", color: colors.foreground },
  }, { dark: true });
  const highlights = HighlightStyle.define([
    { tag: tags.keyword, color: colors.keyword },
    { tag: [tags.string, tags.special(tags.string)], color: colors.string },
    { tag: tags.comment, color: colors.comment, fontStyle: "italic" },
    { tag: [tags.variableName, tags.definition(tags.variableName)], color: colors.variable },
    { tag: [tags.number, tags.bool, tags.null], color: colors.number },
    { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: colors.function },
    { tag: [tags.typeName, tags.className], color: colors.type },
    { tag: tags.operator, color: colors.keyword },
    { tag: [tags.propertyName, tags.attributeName], color: colors.variable },
  ]);
  return [theme, syntaxHighlighting(highlights)];
}

function languageExtension(path: string): Extension {
  switch (getLanguage(path)) {
    case "html":
      return html();
    case "css":
      return css();
    case "javascript":
      return javascript();
    case "php":
      return php();
    case "sql":
      return sql();
    case "markdown":
      return markdown();
    default:
      return syntaxHighlighting(defaultHighlightStyle, { fallback: true });
  }
}

export function CodeEditor({
  path, value, theme, autocompleteEnabled, fontSize, onChange, onCursorChange, onSave, onRun, onView, onFocusChange,
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const themeCompartment = useRef(new Compartment());
  const languageCompartment = useRef(new Compartment());
  const completionCompartment = useRef(new Compartment());
  const callbackRef = useRef({ onChange, onCursorChange, onSave, onRun, onFocusChange });
  callbackRef.current = { onChange, onCursorChange, onSave, onRun, onFocusChange };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let view: EditorView | null = null;
    let focusFrame = 0;
    let disposed = false;
    const handleFocusIn = () => {
      try { callbackRef.current.onFocusChange?.(true); }
      catch (error) { console.error("CodeLan editor focus tracking failed:", error); }
    };
    const handleFocusOut = () => {
      window.cancelAnimationFrame(focusFrame);
      focusFrame = window.requestAnimationFrame(() => {
        if (disposed) return;
        try { callbackRef.current.onFocusChange?.(view?.hasFocus ?? false); }
        catch (error) { console.error("CodeLan editor focus tracking failed:", error); }
      });
    };
    try {
      const state = EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          foldGutter(),
          history(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          languageCompartment.current.of(languageExtension(path)),
          themeCompartment.current.of(makeTheme(theme, fontSize)),
          completionCompartment.current.of(completionExtensions(autocompleteEnabled)),
          keymap.of([
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            ...searchKeymap,
            indentWithTab,
            { key: "Mod-s", run: () => { callbackRef.current.onSave(); return true; } },
            { key: "Mod-Enter", run: () => { callbackRef.current.onRun(); return true; } },
          ]),
          EditorView.updateListener.of((update) => {
            try {
              if (update.docChanged) callbackRef.current.onChange(update.state.doc.toString());
              if (update.selectionSet || update.docChanged) {
                const head = update.state.selection.main.head;
                const line = update.state.doc.lineAt(head);
                callbackRef.current.onCursorChange(line.number, head - line.from + 1);
              }
            } catch (error) {
              console.error("CodeLan editor update failed:", error);
            }
          }),
          EditorView.contentAttributes.of({ "aria-label": `${path} source code` }),
          EditorView.lineWrapping,
        ],
      });
      view = new EditorView({ state, parent: host });
      view.dom.addEventListener("focusin", handleFocusIn);
      view.dom.addEventListener("focusout", handleFocusOut);
      viewRef.current = view;
      onView(view);
    } catch (error) {
      console.error("CodeLan could not start CodeMirror:", error);
      const fallback = document.createElement("div");
      fallback.className = "editor-fallback";
      fallback.textContent = `El editor no pudo iniciarse: ${error instanceof Error ? error.message : String(error)}`;
      host.replaceChildren(fallback);
    }
    return () => {
      disposed = true;
      window.cancelAnimationFrame(focusFrame);
      view?.dom.removeEventListener("focusin", handleFocusIn);
      view?.dom.removeEventListener("focusout", handleFocusOut);
      try {
        view?.destroy();
      } catch (error) {
        console.error("CodeLan editor cleanup failed:", error);
      }
      viewRef.current = null;
      onView(null);
    };
  // The editor is intentionally recreated when the file changes, so each tab gets a clean undo history.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    try {
      if (view.state.doc.toString() !== value) {
        view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
      }
    } catch (error) {
      console.error("CodeLan could not synchronize editor content:", error);
    }
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    try {
      view.dispatch({
        effects: [
          themeCompartment.current.reconfigure(makeTheme(theme, fontSize)),
          languageCompartment.current.reconfigure(languageExtension(path)),
          completionCompartment.current.reconfigure(completionExtensions(autocompleteEnabled)),
        ],
      });
    } catch (error) {
      console.error("CodeLan editor settings could not be applied:", error);
    }
  }, [theme, fontSize, autocompleteEnabled, path]);

  useEffect(() => () => {
    try { viewRef.current?.destroy(); } catch (error) { console.error("CodeLan editor cleanup failed:", error); }
  }, []);

  return <div ref={hostRef} className={`codemirror-host theme-${theme}`} data-testid="input-code-editor" />;
}

export function editorUndo(view: EditorView | null): void {
  try { if (view) undo(view); } catch (error) { console.error("Undo failed:", error); }
}

export function editorRedo(view: EditorView | null): void {
  try { if (view) redo(view); } catch (error) { console.error("Redo failed:", error); }
}
