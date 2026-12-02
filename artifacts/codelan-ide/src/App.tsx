import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, AlertTriangle, Archive, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpFromLine,
  BookOpen, Braces, Check, ChevronDown, ChevronRight, CircleHelp, Code2, CodeXml,
  ClipboardPaste, Columns2, Copy, Download, File, FileCode2, FilePlus2, FileText, Folder, FolderPlus,
  Database, ImagePlus, Keyboard, Layers3, Lightbulb, ListTree, LoaderCircle, LockKeyhole, Maximize2, Menu, Minimize2, Moon, MoreHorizontal, PanelLeftClose,
  Play, Plus, RefreshCw, Search, Settings2, ShieldCheck, Smartphone, Sparkles, Sun,
  Scissors, Terminal, Trash2, Upload, Wifi, WifiOff, X,
} from "lucide-react";
import { cursorCharLeft, cursorCharRight, isolateHistory, selectAll } from "@codemirror/commands";
import { openSearchPanel } from "@codemirror/search";
import type { EditorView } from "@codemirror/view";
import { CodeEditor, editorRedo, editorUndo } from "@/components/CodeEditor";
import { ChallengesPanel } from "@/components/ChallengesPanel";
import { PreviewPanel } from "@/components/PreviewPanel";
import { SettingsPanel } from "@/components/SettingsPanel";
import { evaluateChallenge, type ChallengeEvaluation } from "@/lib/challenges";
import { formatSource } from "@/lib/format";
import { analyzeChallengeWithGemini, generateChallengeWithGemini } from "@/lib/gemini";
import {
  BUILT_IN_TEMPLATES, CHALLENGES, DEFAULT_SETTINGS, bannerSvg, createProjectFromTemplate,
  type AppSettings, type Challenge, type DeviceSize, type PreviewMode, type Project, type StoredWorkspace,
  type ThemeName,
} from "@/lib/model";
import {
  addFile, addFolder, deleteEntry, duplicateProject, getLanguage, makeTree, renameEntry, renameProject,
  writeFile,
} from "@/lib/project";
import { buildPreviewDocument, choosePreviewFile, findProjectProblems, getUrlQuery } from "@/lib/preview";
import { reportAppError, type RuntimeLog } from "@/lib/runtimeLog";
import { importWorkspaceFile, exportProjectZip, exportWorkspaceBackup, addImageFiles, downloadFile } from "@/lib/exports";
import { loadWorkspace, replaceWorkspace, saveWorkspace } from "@/lib/storage";

type WorkspaceTab = "editor" | "challenges" | "settings";
type ConsoleLevel = "log" | "info" | "warn" | "error" | "system";
interface ConsoleEntry { id: number; level: ConsoleLevel; text: string; time: string; }
type EntryAction = "new-file" | "new-folder" | "rename-file" | "rename-project" | "delete-entry" | "delete-project";
type ModalState =
  | { kind: "projects" }
  | { kind: "entry"; action: EntryAction; target?: string; value: string; projectId?: string }
  | { kind: "banner"; title: string; start: string; end: string }
  | { kind: "import" }
  | { kind: "export" };

interface BeforeInstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const templateTitles: Record<string, string> = {
  basic: "Proyecto básico",
  modular: "Proyecto modular",
  multipage: "Sistema multipágina",
  bootstrap: "Bootstrap 5 offline",
  practice: "Práctica JS y PHP",
};

const dockSymbols = [
  { id: "curly", label: "{}", before: "{", after: "}" },
  { id: "square", label: "[]", before: "[", after: "]" },
  { id: "round", label: "()", before: "(", after: ")" },
  { id: "angle", label: "<>", before: "<", after: ">" },
  { id: "slash", label: "/", before: "/" },
  { id: "backslash", label: "\\", before: "\\" },
  { id: "equals", label: "=", before: "=" },
  { id: "semicolon", label: ";", before: ";" },
  { id: "colon", label: ":", before: ":" },
  { id: "double-quote", label: "\"", before: "\"", after: "\"" },
  { id: "single-quote", label: "'", before: "'", after: "'" },
  { id: "backtick", label: "`", before: "`", after: "`" },
  { id: "dollar", label: "$", before: "$" },
  { id: "ampersand", label: "&", before: "&" },
  { id: "exclamation", label: "!", before: "!" },
  { id: "question", label: "?", before: "?" },
  { id: "arrow", label: "=>", before: "=>" },
  { id: "php-tag", label: "<?php ?>", before: "<?php ", after: " ?>" },
  { id: "tab", label: "Tab", before: "  " },
];

const codeSnippets = [
  { id: "html-section", language: "HTML", label: "Sección", code: "<section>\n  <h2>Título</h2>\n  <p>Contenido</p>\n</section>" },
  { id: "html-link", language: "HTML", label: "Enlace", code: '<a href="#">Texto del enlace</a>' },
  { id: "css-card", language: "CSS", label: "Tarjeta", code: ".tarjeta {\n  padding: 1rem;\n  border-radius: 12px;\n}\n" },
  { id: "css-flex", language: "CSS", label: "Flexbox", code: ".contenedor {\n  display: flex;\n  gap: 1rem;\n  align-items: center;\n}\n" },
  { id: "js-event", language: "JS", label: "Evento clic", code: 'document.querySelector("#boton")?.addEventListener("click", () => {\n  \n});' },
  { id: "php-loop", language: "PHP", label: "Bucle foreach", code: "foreach ($elementos as $elemento) {\n  echo $elemento;\n}\n" },
  { id: "php-post", language: "PHP", label: "Leer POST", code: 'if ($_SERVER["REQUEST_METHOD"] === "POST") {\n  $nombre = $_POST["nombre"] ?? "";\n  echo $nombre;\n}\n' },
];

function createEntryId(): number {
  return Date.now() + Math.floor(Math.random() * 1_000_000);
}

function fileIcon(path: string) {
  const extension = path.split(".").pop()?.toLowerCase();
  if (extension === "css") return <span className="file-extension css">#</span>;
  if (["js", "mjs", "cjs"].includes(extension ?? "")) return <span className="file-extension js">JS</span>;
  if (["html", "htm"].includes(extension ?? "")) return <CodeXml size={14} className="file-extension html" />;
  if (extension === "php") return <span className="file-extension php">PHP</span>;
  if (extension === "md") return <FileText size={14} className="file-extension markdown" />;
  if (["svg", "png", "jpg", "jpeg", "webp", "gif"].includes(extension ?? "")) return <ImagePlus size={14} className="file-extension image" />;
  return <FileCode2 size={14} className="file-extension" />;
}

function starterContent(path: string): string {
  const language = getLanguage(path);
  if (language === "html") return `<!doctype html>\n<html lang="es">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>${path}</title>\n</head>\n<body>\n  <main>\n    <h1>Hola, CodeLan</h1>\n  </main>\n</body>\n</html>\n`;
  if (language === "css") return "/* Estilos del proyecto */\n\n";
  if (language === "javascript") return "// Código JavaScript\n\n";
  if (language === "php") return `<?php\n$mensaje = "Hola, CodeLan";\necho $mensaje;\n?>\n`;
  if (language === "sql") return "-- Consulta SQL\nSELECT * FROM usuarios;\n";
  if (language === "markdown") return "# Nuevo documento\n\nEscribe aquí tus notas.\n";
  return "";
}

function makeConsoleEntry(level: ConsoleLevel, text: string): ConsoleEntry {
  return {
    id: createEntryId(),
    level,
    text: text || (level === "error" ? "Error sin mensaje" : ""),
    time: new Date().toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
  };
}

function App() {
  const [workspace, setWorkspace] = useState<StoredWorkspace | null>(null);
  const workspaceRef = useRef<StoredWorkspace | null>(null);
  workspaceRef.current = workspace;
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("editor");
  const [activeFile, setActiveFile] = useState("index.html");
  const [openFiles, setOpenFiles] = useState<string[]>([]);
  const [dirtyFiles, setDirtyFiles] = useState<Set<string>>(() => new Set());
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set(["img", "css", "js"]));
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [saveStatus, setSaveStatus] = useState<"saving" | "saved" | "error">("saved");
  const [toast, setToast] = useState("");
  const [previewProject, setPreviewProject] = useState<Project | null>(null);
  const [previewPath, setPreviewPath] = useState("index.html");
  const [previewSearch, setPreviewSearch] = useState("");
  const [previewPostData, setPreviewPostData] = useState<Record<string, string>>({});
  const [previewVersion, setPreviewVersion] = useState(0);
  const previewFrameRef = useRef<HTMLIFrameElement | null>(null);
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>([]);
  const [evaluation, setEvaluation] = useState<ChallengeEvaluation | null>(null);
  const [mentorResponse, setMentorResponse] = useState("");
  const [mentorError, setMentorError] = useState("");
  const [mentorBusy, setMentorBusy] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPrompt | null>(null);
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [bottomTab, setBottomTab] = useState<"console" | "problems">("console");
  const [toolboxOpen, setToolboxOpen] = useState(true);
  const [snippetsOpen, setSnippetsOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [editorFocused, setEditorFocused] = useState(false);
  const [mobileViewport, setMobileViewport] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  const [keyboardInset, setKeyboardInset] = useState(0);
  const [editorPosition, setEditorPosition] = useState({ line: 1, column: 1 });
  const [importBusy, setImportBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const editorViewRef = useRef<EditorView | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const project = workspace?.projects.find(({ id }) => id === workspace.settings.activeProjectId) ?? null;
  const challenges = useMemo(
    () => [...CHALLENGES, ...(workspace?.customChallenges ?? [])],
    [workspace?.customChallenges],
  );
  const activeChallenge = challenges.find(({ id }) => id === workspace?.settings.activeChallengeId) ?? challenges[0];
  const tree = useMemo(() => project ? makeTree(project) : [], [project]);
  const visibleTree = useMemo(() => tree.filter((node) => {
    const parts = node.path.split("/");
    return parts.slice(0, -1).every((_, index) => expandedFolders.has(parts.slice(0, index + 1).join("/")));
  }), [tree, expandedFolders]);
  const projectFile = project?.files[activeFile] ?? "";
  const problems = useMemo(() => project ? findProjectProblems(project) : [], [project]);
  const previewDoc = useMemo(() => {
    if (!previewProject) return "<!doctype html><html><body><p>Abre un proyecto para previsualizarlo.</p></body></html>";
    return buildPreviewDocument(previewProject, {
      filePath: previewProject.files[previewPath] !== undefined ? previewPath : choosePreviewFile(previewProject),
      getData: getUrlQuery(previewSearch),
      postData: previewPostData,
    });
  }, [previewProject, previewPath, previewSearch, previewPostData, previewVersion]);

  function commitWorkspace(update: (current: StoredWorkspace) => StoredWorkspace): StoredWorkspace | null {
    const current = workspaceRef.current;
    if (!current) return null;
    const next = update(current);
    workspaceRef.current = next;
    setWorkspace(next);
    return next;
  }

  function appendConsole(level: ConsoleLevel, text: string) {
    setConsoleEntries((current) => [...current, makeConsoleEntry(level, text)].slice(-250));
  }

  function showToast(message: string) {
    setToast(message);
  }

  function queueSave(snapshot: StoredWorkspace): Promise<void> {
    const job = saveQueueRef.current.catch(() => undefined).then(() => saveWorkspace(snapshot));
    saveQueueRef.current = job;
    return job;
  }

  function updateProject(mutator: (current: Project) => Project) {
    const currentProject = project;
    if (!currentProject) return;
    try {
      const nextProject = mutator(currentProject);
      commitWorkspace((current) => ({
        ...current,
        projects: current.projects.map((item) => item.id === nextProject.id ? nextProject : item),
      }));
    } catch (error) {
      reportAppError("No se pudo actualizar el proyecto", error);
      showToast(error instanceof Error ? error.message : "No se pudo actualizar el proyecto.");
    }
  }

  function updateSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    commitWorkspace((current) => ({ ...current, settings: { ...current.settings, [key]: value } }));
  }

  function selectFile(path: string) {
    if (!project?.files[path]) return;
    setActiveFile(path);
    setOpenFiles((current) => current.includes(path) ? current : [...current, path]);
    setActiveTab("editor");
    setMobileSidebarOpen(false);
  }

  function switchProject(projectId: string) {
    const nextProject = workspace?.projects.find(({ id }) => id === projectId);
    if (!nextProject) return;
    updateSetting("activeProjectId", projectId);
    const firstFile = choosePreviewFile(nextProject);
    setActiveFile(firstFile);
    setOpenFiles([firstFile]);
    setPreviewProject(nextProject);
    setPreviewPath(firstFile);
    setPreviewSearch("");
    setPreviewPostData({});
    setPreviewVersion((version) => version + 1);
    setDirtyFiles(new Set());
    setEvaluation(null);
    setMobileSidebarOpen(false);
  }

  function openFile(path: string) {
    if (!project?.files[path]) return;
    setActiveFile(path);
    setOpenFiles((current) => current.includes(path) ? current : [...current, path]);
    setActiveTab("editor");
    setMobileSidebarOpen(false);
  }

  function closeFileTab(path: string) {
    if (dirtyFiles.has(path) && !window.confirm(`«${path}» tiene cambios pendientes. ¿Cerrar esta pestaña? Los cambios ya se guardaron automáticamente en el dispositivo.`)) return;
    const remaining = openFiles.filter((item) => item !== path);
    setOpenFiles(remaining);
    setDirtyFiles((current) => { const next = new Set(current); next.delete(path); return next; });
    if (activeFile === path && remaining.length) setActiveFile(remaining[remaining.length - 1]);
  }

  function changeFileContent(path: string, content: string) {
    updateProject((current) => writeFile(current, path, content));
    setDirtyFiles((current) => new Set(current).add(path));
  }

  function refreshPreview(andSave: boolean) {
    const snapshot = workspaceRef.current;
    const currentProject = snapshot?.projects.find(({ id }) => id === snapshot.settings.activeProjectId);
    if (!snapshot || !currentProject) return;
    setPreviewProject(currentProject);
    const safePath = currentProject.files[previewPath] !== undefined ? previewPath : choosePreviewFile(currentProject);
    setPreviewPath(safePath);
    setPreviewVersion((version) => version + 1);
    appendConsole("system", andSave ? "Proyecto guardado; vista previa actualizada." : "Vista previa ejecutada en un entorno local aislado.");
    if (andSave) {
      setSaveStatus("saving");
      void queueSave(snapshot).then(() => {
        if (workspaceRef.current === snapshot) setSaveStatus("saved");
        setDirtyFiles(new Set());
        showToast("Proyecto guardado en este dispositivo.");
      }).catch((error: unknown) => {
        reportAppError("No se pudo guardar el proyecto", error);
        setSaveStatus("error");
        showToast("No se pudo guardar. Exporta un respaldo para proteger tu trabajo.");
      });
    }
  }

  function saveNow() {
    refreshPreview(true);
  }

  function runCode() {
    refreshPreview(false);
    if (window.matchMedia("(max-width: 767px)").matches) hideMobileKeyboard();
    const snapshot = workspaceRef.current;
    if (snapshot) {
      setSaveStatus("saving");
      void queueSave(snapshot).then(() => {
        if (workspaceRef.current === snapshot) setSaveStatus("saved");
      }).catch((error: unknown) => {
        reportAppError("No se pudo guardar el proyecto", error);
        setSaveStatus("error");
      });
    }
    showToast("Vista previa actualizada.");
  }

  function insertAtCursor(text: string, cursorOffset = text.length) {
    const view = editorViewRef.current;
    if (!view) {
      showToast("Abre un archivo para editarlo.");
      return;
    }
    const selection = view.state.selection.main;
    view.dispatch({
      changes: { from: selection.from, to: selection.to, insert: text },
      selection: { anchor: selection.from + Math.max(0, Math.min(cursorOffset, text.length)) },
      userEvent: "input.type",
      annotations: isolateHistory.of("full"),
    });
    view.focus();
  }

  function undoInEditor() {
    const view = editorViewRef.current;
    editorUndo(view);
    view?.focus();
  }

  function redoInEditor() {
    const view = editorViewRef.current;
    editorRedo(view);
    view?.focus();
  }

  function insertDockSymbol(symbol: (typeof dockSymbols)[number]) {
    const after = symbol.after ?? "";
    insertAtCursor(`${symbol.before}${after}`, symbol.before.length);
  }

  function insertSnippet(snippet: (typeof codeSnippets)[number]) {
    insertAtCursor(snippet.code);
    setSnippetsOpen(false);
  }

  function hideMobileKeyboard() {
    const editor = editorViewRef.current;
    editor?.contentDOM.blur();
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLElement) activeElement.blur();
  }

  async function writeClipboard(text: string) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    const copied = document.execCommand("copy");
    helper.remove();
    if (!copied) throw new Error("El navegador no permitió copiar el texto.");
  }

  function clipboardSelection() {
    const view = editorViewRef.current;
    if (!view) return null;
    const selection = view.state.selection.main;
    if (!selection.empty) return { text: view.state.sliceDoc(selection.from, selection.to), from: selection.from, to: selection.to, state: view.state };
    const line = view.state.doc.lineAt(selection.from);
    return { text: line.text, from: line.from, to: line.to < view.state.doc.length ? line.to + 1 : line.to, state: view.state };
  }

  async function copyFromEditor(remove = false) {
    const view = editorViewRef.current;
    const selected = clipboardSelection();
    if (!view || !selected) return;
    if (!selected.text) {
      showToast("No hay texto para copiar.");
      return;
    }
    try {
      await writeClipboard(selected.text);
      if (remove) {
        if (view.state !== selected.state) {
          showToast("El editor cambió. Vuelve a intentar cortar.");
          return;
        }
        view.dispatch({
          changes: { from: selected.from, to: selected.to, insert: "" },
          selection: { anchor: selected.from },
          userEvent: "delete.cut",
        });
        view.focus();
      }
      showToast(remove ? "Texto cortado." : "Texto copiado.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "No se pudo acceder al portapapeles.");
    }
  }

  async function pasteIntoEditor() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) {
        showToast("El portapapeles está vacío.");
        return;
      }
      insertAtCursor(text);
    } catch {
      const text = window.prompt("El navegador bloqueó el portapapeles. Pega el texto aquí para insertarlo:");
      if (text !== null) insertAtCursor(text);
      else showToast("No se pegó ningún texto.");
    }
  }

  function moveEditorCursor(direction: "left" | "right") {
    const view = editorViewRef.current;
    if (!view) return;
    (direction === "left" ? cursorCharLeft : cursorCharRight)(view);
    view.focus();
  }

  function selectEditorContent() {
    const view = editorViewRef.current;
    if (!view) return;
    selectAll(view);
    view.focus();
  }

  async function formatCurrentFile() {
    if (!project || !activeFile) return;
    try {
      const formatted = await formatSource(activeFile, projectFile);
      if (formatted === projectFile) showToast("El archivo ya está ordenado.");
      else {
        changeFileContent(activeFile, formatted);
        showToast("Código formateado.");
      }
    } catch (error) {
      reportAppError("No se pudo formatear el archivo", error);
      showToast(error instanceof Error ? error.message : "No se pudo formatear el archivo.");
    }
  }

  function showPrompt(action: EntryAction, target?: string, value = "", projectId?: string) {
    setModal({ kind: "entry", action, target, value, projectId });
  }

  function createFromTemplate(templateId: string) {
    const created = createProjectFromTemplate(templateId);
    commitWorkspace((current) => ({
      ...current,
      projects: [...current.projects, created],
      settings: { ...current.settings, activeProjectId: created.id },
    }));
    const firstFile = choosePreviewFile(created);
    setActiveFile(firstFile);
    setOpenFiles([firstFile]);
    setPreviewProject(created);
    setPreviewPath(firstFile);
    setPreviewVersion((version) => version + 1);
    setDirtyFiles(new Set());
    setEvaluation(null);
    setModal(null);
    setActiveTab("editor");
    setMobileSidebarOpen(false);
    showToast(`Se creó «${created.name}».`);
  }

  function duplicateExistingProject(projectId: string) {
    const source = workspace?.projects.find(({ id }) => id === projectId);
    if (!source) return;
    const copy = duplicateProject(source);
    commitWorkspace((current) => ({
      ...current,
      projects: [...current.projects, copy],
      settings: { ...current.settings, activeProjectId: copy.id },
    }));
    const firstFile = choosePreviewFile(copy);
    setActiveFile(firstFile);
    setOpenFiles([firstFile]);
    setPreviewProject(copy);
    setPreviewPath(firstFile);
    setPreviewVersion((version) => version + 1);
    setDirtyFiles(new Set());
    setModal(null);
    showToast(`Se duplicó «${source.name}».`);
  }

  function finishEntryDialog() {
    if (!modal || modal.kind !== "entry") return;
    const value = modal.value.trim();
    try {
      if (modal.action === "rename-project" && modal.projectId && value) {
        const renamed = workspace?.projects.find(({ id }) => id === modal.projectId);
        if (!renamed) throw new Error("No se encontró el proyecto.");
        const next = renameProject(renamed, value);
        commitWorkspace((current) => ({
          ...current,
          projects: current.projects.map((item) => item.id === next.id ? next : item),
        }));
        showToast("Nombre del proyecto actualizado.");
      } else if (modal.action === "new-file" && value) {
        const path = value.includes(".") ? value : `${value}.html`;
        const content = starterContent(path);
        updateProject((current) => addFile(current, path, content));
        for (const folder of path.split("/").slice(0, -1)) setExpandedFolders((current) => new Set(current).add(folder));
        setActiveFile(path);
        setOpenFiles((current) => current.includes(path) ? current : [...current, path]);
        showToast(`Archivo «${path}» añadido.`);
      } else if (modal.action === "new-folder" && value) {
        updateProject((current) => addFolder(current, value));
        setExpandedFolders((current) => new Set(current).add(value));
        showToast(`Carpeta «${value}» creada.`);
      } else if (modal.action === "rename-file" && modal.target && value) {
        let nextPath = value;
        updateProject((current) => {
          const next = renameEntry(current, modal.target!, value);
          const parent = modal.target!.includes("/") ? modal.target!.slice(0, modal.target!.lastIndexOf("/") + 1) : "";
          nextPath = `${parent}${value}`;
          return next;
        });
        setOpenFiles((current) => current.map((path) => path === modal.target ? nextPath : path));
        if (activeFile === modal.target) setActiveFile(nextPath);
        if (previewPath === modal.target) setPreviewPath(nextPath);
        showToast("Nombre actualizado.");
      }
      setModal(null);
    } catch (error) {
      reportAppError("No se pudo completar la acción", error);
      showToast(error instanceof Error ? error.message : "No se pudo completar la acción.");
    }
  }

  function finishDelete() {
    if (!modal || modal.kind !== "entry") return;
    if (modal.action === "delete-entry" && modal.target) {
      const deletingFolder = project?.folders.includes(modal.target) ?? false;
      updateProject((current) => deleteEntry(current, modal.target!));
      const stillExists = (path: string) => project?.files[path] !== undefined && !(modal.target === path || (deletingFolder && path.startsWith(`${modal.target}/`)));
      const remainingTabs = openFiles.filter(stillExists);
      setOpenFiles(remainingTabs);
      const firstFile = Object.keys(project?.files ?? {}).find((path) => stillExists(path) && path !== modal.target);
      setActiveFile(remainingTabs[0] ?? firstFile ?? "index.html");
      setDirtyFiles((current) => new Set([...current].filter(stillExists)));
      showToast("Elemento eliminado del proyecto.");
    }
    if (modal.action === "delete-project" && modal.projectId) {
      const deleted = workspace?.projects.find(({ id }) => id === modal.projectId);
      const remaining = workspace?.projects.filter(({ id }) => id !== modal.projectId) ?? [];
      let newProjectList = remaining;
      if (!newProjectList.length) newProjectList = [createProjectFromTemplate("basic")];
      const activeProjectId = workspace?.settings.activeProjectId === modal.projectId
        ? newProjectList[0].id
        : workspace?.settings.activeProjectId ?? newProjectList[0].id;
      const nextWorkspace = commitWorkspace((current) => ({
        ...current,
        projects: newProjectList,
        settings: { ...current.settings, activeProjectId },
      }));
      const nextProject = nextWorkspace?.projects.find(({ id }) => id === activeProjectId);
      if (nextProject) {
        const firstFile = choosePreviewFile(nextProject);
        setActiveFile(firstFile);
        setOpenFiles([firstFile]);
        setPreviewProject(nextProject);
        setPreviewPath(firstFile);
        setDirtyFiles(new Set());
      }
      showToast(deleted ? `Se eliminó el proyecto «${deleted.name}».` : "Proyecto eliminado.");
    }
    setModal(null);
  }

  function finishBanner() {
    if (!modal || modal.kind !== "banner" || !project) return;
    try {
      const name = "img/banner.svg";
      const svg = bannerSvg(modal.title.trim() || "CodeLan · crea y aprende", modal.start, modal.end);
      const nextFiles = { ...project.files, [name]: svg };
      const nextFolders = [...new Set([...project.folders, "img"])];
      const nextProject = { ...project, files: nextFiles, folders: nextFolders, updatedAt: Date.now() };
      commitWorkspace((current) => ({ ...current, projects: current.projects.map((item) => item.id === project.id ? nextProject : item) }));
      setExpandedFolders((current) => new Set(current).add("img"));
      setModal(null);
      showToast("Banner SVG guardado en img/banner.svg.");
    } catch (error) {
      reportAppError("No se pudo crear el banner", error);
      showToast("No se pudo crear el banner.");
    }
  }

  async function handleImport(file?: File) {
    if (!file) return;
    setImportBusy(true);
    try {
      const imported = await importWorkspaceFile(file);
      if (imported.workspace) {
        const restored = replaceWorkspace(imported.workspace);
        const selected = restored.projects.find(({ id }) => id === restored.settings.activeProjectId) ?? restored.projects[0];
        if (!selected) throw new Error("El respaldo no contiene proyectos.");
        restored.settings.activeProjectId = selected.id;
        workspaceRef.current = restored;
        setWorkspace(restored);
        const firstFile = choosePreviewFile(selected);
        setActiveFile(firstFile);
        setOpenFiles([firstFile]);
        setPreviewProject(selected);
        setPreviewPath(firstFile);
        setPreviewVersion((version) => version + 1);
        setDirtyFiles(new Set());
        showToast("Respaldo completo restaurado.");
      } else if (imported.project) {
        const incoming = imported.project;
        commitWorkspace((current) => ({
          ...current,
          projects: [...current.projects, incoming],
          settings: { ...current.settings, activeProjectId: incoming.id },
        }));
        const firstFile = choosePreviewFile(incoming);
        setActiveFile(firstFile);
        setOpenFiles([firstFile]);
        setPreviewProject(incoming);
        setPreviewPath(firstFile);
        setPreviewVersion((version) => version + 1);
        setDirtyFiles(new Set());
        showToast(`Se importó «${incoming.name}» como proyecto.`);
      }
      setModal(null);
      setActiveTab("editor");
    } catch (error) {
      reportAppError("No se pudo importar el archivo", error);
      showToast(error instanceof Error ? error.message : "No se pudo importar el archivo.");
      appendConsole("error", `Importación: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setImportBusy(false);
      if (importInputRef.current) importInputRef.current.value = "";
    }
  }

  async function handleImageUpload(files?: FileList | File[]) {
    if (!project || !files?.length) return;
    try {
      const updated = await addImageFiles(files, project);
      commitWorkspace((current) => ({ ...current, projects: current.projects.map((item) => item.id === updated.id ? updated : item) }));
      setExpandedFolders((current) => new Set(current).add("img"));
      showToast("Imagen guardada localmente en la carpeta img/.");
    } catch (error) {
      reportAppError("No se pudo guardar la imagen", error);
      showToast(error instanceof Error ? error.message : "No se pudo guardar la imagen.");
    } finally {
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  }

  async function exportZip() {
    if (!project) return;
    setExportBusy(true);
    try {
      await exportProjectZip(project);
      showToast("Proyecto ZIP descargado con su estructura y librerías.");
    } catch (error) {
      reportAppError("No se pudo crear el ZIP", error);
      showToast(error instanceof Error ? error.message : "No se pudo crear el ZIP.");
    } finally {
      setExportBusy(false);
      setModal(null);
    }
  }

  function exportBackup() {
    if (!workspace) return;
    try {
      exportWorkspaceBackup(workspace);
      showToast("Respaldo JSON descargado.");
    } catch (error) {
      reportAppError("No se pudo exportar el respaldo", error);
      showToast("No se pudo exportar el respaldo.");
    }
  }

  function evaluateCurrentChallenge() {
    if (!project || !activeChallenge) return;
    try {
      const result = evaluateChallenge(project, activeChallenge);
      setEvaluation(result);
      const score = result.score;
      commitWorkspace((current) => ({
        ...current,
        challengeScores: { ...current.challengeScores, [activeChallenge.id]: Math.max(current.challengeScores?.[activeChallenge.id] ?? 0, score) },
        completedChallenges: result.passed && !current.completedChallenges.includes(activeChallenge.id)
          ? [...current.completedChallenges, activeChallenge.id]
          : current.completedChallenges,
      }));
      showToast(result.passed ? "Reto superado. Tu avance quedó guardado." : "Evaluación lista. Revisa las sugerencias y vuelve a intentarlo.");
    } catch (error) {
      reportAppError("No se pudo evaluar el reto", error);
      showToast("No se pudo evaluar este reto.");
    }
  }

  function unlockHint() {
    if (!activeChallenge) return;
    commitWorkspace((current) => {
      const currentCount = current.unlockedHints[activeChallenge.id] ?? 0;
      return {
        ...current,
        unlockedHints: {
          ...current.unlockedHints,
          [activeChallenge.id]: Math.min(activeChallenge.hints.length, currentCount + 1),
        },
      };
    });
  }

  function startChallenge() {
    if (!activeChallenge) return;
    const created = createProjectFromTemplate("basic", `Reto · ${activeChallenge.title}`);
    created.files = structuredClone(activeChallenge.starterFiles);
    created.folders = [...new Set(Object.keys(created.files).flatMap((path) => path.split("/").slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join("/"))))];
    created.libraries = activeChallenge.id === "bootstrap-card" ? ["bootstrap"] : [];
    created.updatedAt = Date.now();
    const firstFile = Object.keys(created.files)[0] ?? "index.html";
    commitWorkspace((current) => ({
      ...current,
      projects: [...current.projects, created],
      settings: { ...current.settings, activeProjectId: created.id },
    }));
    setActiveFile(firstFile);
    setOpenFiles([firstFile]);
    setPreviewProject(created);
    setPreviewPath(firstFile);
    setPreviewVersion((version) => version + 1);
    setDirtyFiles(new Set());
    setActiveTab("editor");
    showToast(`Listo: empieza «${activeChallenge.title}» en un proyecto independiente.`);
  }

  async function generateAChallenge() {
    const key = workspaceRef.current?.settings.geminiKey.trim();
    if (!key || !online) return;
    setMentorBusy(true);
    setMentorError("");
    setMentorResponse("");
    try {
      const generated = await generateChallengeWithGemini(key);
      commitWorkspace((current) => ({
        ...current,
        customChallenges: [...(current.customChallenges ?? []), generated],
        settings: { ...current.settings, activeChallengeId: generated.id },
      }));
      setEvaluation(null);
      showToast(`Reto «${generated.title}» guardado en tu banco offline.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setMentorError(message);
      appendConsole("error", `Mentor Gemini: ${message}`);
      reportAppError("El mentor Gemini no pudo generar el reto", error);
    } finally {
      setMentorBusy(false);
    }
  }

  async function analyzeWithMentor() {
    const current = workspaceRef.current;
    const currentProject = current?.projects.find(({ id }) => id === current.settings.activeProjectId);
    const active = [...CHALLENGES, ...(current?.customChallenges ?? [])].find(({ id }) => id === current?.settings.activeChallengeId) ?? CHALLENGES[0];
    const key = current?.settings.geminiKey.trim();
    if (!currentProject || !active || !key || !online) return;
    setMentorBusy(true);
    setMentorError("");
    setMentorResponse("");
    try {
      const response = await analyzeChallengeWithGemini(key, active, currentProject);
      setMentorResponse(response);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setMentorError(message);
      appendConsole("error", `Mentor Gemini: ${message}`);
      reportAppError("El mentor Gemini no pudo analizar el código", error);
    } finally {
      setMentorBusy(false);
    }
  }

  function handlePreviewMessage(event: MessageEvent) {
    if (event.source !== previewFrameRef.current?.contentWindow) return;
    const data = event.data as { source?: string; type?: string; level?: string; text?: string; path?: string; search?: string; method?: string; values?: Record<string, string> } | null;
    if (!data || data.source !== "codelan-preview") return;
    if (data.type === "console") {
      const level = data.level === "warn" ? "warn" : data.level === "error" ? "error" : data.level === "info" ? "info" : "log";
      appendConsole(level, data.text ?? "");
    } else if ((data.type === "navigate" || data.type === "submit") && data.path) {
      const path = data.path.replace(/^\/+/, "");
      if (previewProject?.files[path] === undefined) {
        appendConsole("warn", `La vista previa no encuentra el archivo «${path}».`);
        return;
      }
      setPreviewPath(path);
      setPreviewSearch(data.search ?? "");
      setPreviewPostData(data.type === "submit" && data.method === "post" ? data.values ?? {} : {});
    }
  }

  function toggleLibrary(libraryId: string, enabled: boolean) {
    updateProject((current) => ({
      ...current,
      libraries: enabled
        ? [...new Set([...current.libraries, libraryId])]
        : current.libraries.filter((item) => item !== libraryId),
      updatedAt: Date.now(),
    }));
    setPreviewProject((current) => {
      if (!current || current.id !== project?.id) return current;
      const libraries = enabled
        ? [...new Set([...current.libraries, libraryId])]
        : current.libraries.filter((item) => item !== libraryId);
      return { ...current, libraries };
    });
    showToast(enabled ? "Librería offline activada." : "Librería desactivada.");
  }

  async function installApp() {
    if (!installPrompt) {
      showToast("En Android, abre el menú de Chrome y elige «Instalar aplicación» o «Añadir a pantalla principal».");
      return;
    }
    try {
      await installPrompt.prompt();
      const result = await installPrompt.userChoice;
      setInstallPrompt(null);
      showToast(result.outcome === "accepted" ? "CodeLan se está instalando." : "Puedes instalar CodeLan desde el menú del navegador.");
    } catch (error) {
      reportAppError("No se pudo iniciar la instalación", error);
      showToast("Abre el menú del navegador para instalar CodeLan.");
    }
  }

  function handleGlobalKey(event: KeyboardEvent) {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    if (event.key.toLowerCase() === "s" && !event.defaultPrevented) {
      event.preventDefault();
      saveNow();
    }
    if (event.key === "Enter" && !event.defaultPrevented) {
      event.preventDefault();
      runCode();
    }
  }

  useEffect(() => {
    let live = true;
    loadWorkspace().then((loaded) => {
      if (!live) return;
      const safe = replaceWorkspace(loaded);
      workspaceRef.current = safe;
      setWorkspace(safe);
      const active = safe.projects.find(({ id }) => id === safe.settings.activeProjectId) ?? safe.projects[0];
      if (active) {
        const initialFile = choosePreviewFile(active);
        setActiveFile(initialFile);
        setOpenFiles([initialFile]);
        setPreviewProject(active);
        setPreviewPath(initialFile);
      }
      setConsoleEntries([makeConsoleEntry("system", "CodeLan está listo. Los archivos y la vista previa funcionan en este dispositivo.")]);
    }).catch((error: unknown) => {
      reportAppError("No se pudo abrir el espacio local", error);
      showToast("No se pudo abrir el espacio local. Recarga la aplicación.");
    });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!workspace) return;
    setSaveStatus("saving");
    const snapshot = workspace;
    const timer = window.setTimeout(() => {
      void queueSave(snapshot).then(() => {
        if (workspaceRef.current === snapshot) setSaveStatus("saved");
      }).catch((error: unknown) => {
        reportAppError("El guardado automático falló", error);
        if (workspaceRef.current === snapshot) setSaveStatus("error");
      });
    }, 380);
    return () => window.clearTimeout(timer);
  }, [workspace]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPrompt);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
    };
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    const syncKeyboardInset = () => {
      const keyboardInset = viewport
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
        : 0;
      const inset = keyboardInset >= 100 ? Math.round(keyboardInset) : 0;
      document.documentElement.style.setProperty("--mobile-keyboard-inset", `${inset}px`);
      setKeyboardInset((current) => current === inset ? current : inset);
    };
    syncKeyboardInset();
    window.addEventListener("resize", syncKeyboardInset);
    viewport?.addEventListener("resize", syncKeyboardInset);
    viewport?.addEventListener("scroll", syncKeyboardInset);
    return () => {
      window.removeEventListener("resize", syncKeyboardInset);
      viewport?.removeEventListener("resize", syncKeyboardInset);
      viewport?.removeEventListener("scroll", syncKeyboardInset);
      document.documentElement.style.setProperty("--mobile-keyboard-inset", "0px");
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const updateViewport = () => setMobileViewport(media.matches);
    updateViewport();
    media.addEventListener("change", updateViewport);
    return () => media.removeEventListener("change", updateViewport);
  }, []);

  useEffect(() => {
    const isTypingOnMobile = activeTab === "editor" && mobileViewport && (editorFocused || keyboardInset > 0);
    if (isTypingOnMobile && !toolboxOpen) setToolboxOpen(true);
  }, [activeTab, mobileViewport, editorFocused, keyboardInset, toolboxOpen]);

  useEffect(() => {
    setEditorFocused(false);
  }, [activeTab, activeFile]);

  useEffect(() => {
    const receiveError = (event: Event) => {
      const detail = (event as CustomEvent<RuntimeLog>).detail;
      if (detail?.text) appendConsole(detail.level === "warning" ? "warn" : "error", detail.text);
    };
    window.addEventListener("codelan:runtime-error", receiveError);
    window.addEventListener("keydown", handleGlobalKey);
    const earlyErrors = (window as Window & { __CODELAN_ERRORS__?: RuntimeLog[] }).__CODELAN_ERRORS__ ?? [];
    for (const error of earlyErrors) appendConsole(error.level === "warning" ? "warn" : "error", error.text);
    (window as Window & { __CODELAN_ERRORS__?: RuntimeLog[] }).__CODELAN_ERRORS__ = [];
    return () => {
      window.removeEventListener("codelan:runtime-error", receiveError);
      window.removeEventListener("keydown", handleGlobalKey);
    };
  }, []);

  useEffect(() => {
    const theme = workspace?.settings.theme ?? "dark";
    document.documentElement.classList.toggle("dark", theme !== "dark");
    document.documentElement.dataset.editorTheme = theme;
  }, [workspace?.settings.theme]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!activeChallenge) return;
    setEvaluation(null);
    setMentorResponse("");
    setMentorError("");
  }, [activeChallenge?.id]);

  if (!workspace || !project || !activeChallenge) {
    return <div className="loading-screen" role="status"><span className="brand-mark">cl</span><strong>Abriendo CodeLan IDE…</strong><small>Preparando tu espacio local</small></div>;
  }

  const settings = workspace.settings;
  const isAssistOn = settings.autocomplete;
  const hintCount = workspace.unlockedHints[activeChallenge.id] ?? 0;
  const activeScore = workspace.challengeScores?.[activeChallenge.id];
  const geminiEnabled = Boolean(settings.geminiKey.trim());
  const hasSidebar = settings.sidebarOpen;
  const mobileEditorActive = activeTab === "editor" && mobileViewport && (editorFocused || keyboardInset > 0);
  const rootClass = [
    "app-shell",
    hasSidebar ? "" : "sidebar-collapsed",
    focusMode ? "focus-mode" : "",
    mobileEditorActive ? "mobile-editor-active" : "",
    activeTab === "editor" && toolboxOpen ? "mobile-tools-open" : "",
    activeTab === "editor" && !toolboxOpen ? "mobile-tools-collapsed" : "",
    activeTab === "editor" && snippetsOpen ? "mobile-snippets-open" : "",
  ].filter(Boolean).join(" ");
  const previewIsFloating = settings.previewMode === "float" || settings.previewMode === "full";

  function activeFileName(path: string): string {
    return path.split("/").pop() ?? path;
  }

  function openProjectManager() {
    setModal({ kind: "projects" });
  }

  function openPreviewMode(mode: PreviewMode) {
    updateSetting("previewMode", mode);
  }

  return <div className={rootClass} data-theme={settings.theme} data-testid="app-workspace">
    <header className="topbar">
      <button type="button" className="button icon subtle mobile-sidebar-toggle" aria-label="Mostrar u ocultar archivos" title="Mostrar u ocultar archivos" onClick={() => {
        if (window.matchMedia("(max-width: 700px)").matches) setMobileSidebarOpen((open) => !open);
        else updateSetting("sidebarOpen", !settings.sidebarOpen);
      }} data-testid="button-toggle-sidebar"><Menu size={18} /></button>
      <button type="button" className="brand brand-button" onClick={() => setActiveTab("editor")} data-testid="button-home"><span className="brand-mark">cl</span><span className="brand-word">CodeLan <small>IDE</small></span></button>
      <button type="button" className="project-title" onClick={openProjectManager} title="Cambiar o administrar proyectos" data-testid="button-project-menu"><span className="project-title-name">{project.name}</span><ChevronDown size={14} /></button>
      <span className={`save-indicator save-${saveStatus}`} title={saveStatus === "error" ? "Error al guardar" : saveStatus === "saving" ? "Guardando en este dispositivo" : "Guardado en este dispositivo"} data-testid="status-saved"><i />{saveStatus === "saving" ? "Guardando" : saveStatus === "error" ? "Revisar guardado" : "Guardado"}</span>
      <div className="top-actions">
        <label className="theme-quick-label">
          <span className="visually-hidden">Tema del editor</span>
          <select className="theme-quick-select" value={settings.theme} onChange={(event) => updateSetting("theme", event.target.value as ThemeName)} data-testid="select-theme-quick">
            <option value="dark">Dark+</option><option value="dracula">Dracula</option><option value="monokai">Monokai</option>
          </select>
        </label>
        <button type="button" role="switch" aria-checked={isAssistOn} className={`assist-toggle ${isAssistOn ? "assist-on" : "assist-off"}`} onClick={() => updateSetting("autocomplete", !isAssistOn)} title={isAssistOn ? "Modo asistido activado; pulsar para modo examen" : "Modo examen activado; pulsar para modo asistido"} data-testid="switch-autocomplete-top">
          <span className="assist-light" />{isAssistOn ? "Asistido" : "Examen"}
        </button>
        <button type="button" className="button subtle top-export-button" onClick={() => setModal({ kind: "export" })} title="Exportar proyecto o respaldo" data-testid="button-export"><ArrowDownToLine size={15} /><span>Exportar</span></button>
        <button type="button" className="button subtle top-import-button" onClick={() => setModal({ kind: "import" })} title="Importar proyecto o respaldo" data-testid="button-import"><ArrowUpFromLine size={15} /><span>Importar</span></button>
        <button type="button" className="button primary run-button" onClick={runCode} data-testid="button-run-code"><Play size={14} fill="currentColor" /><span>Ejecutar</span></button>
      </div>
    </header>

    <div className={`workspace${mobileSidebarOpen ? " sidebar-mobile-open" : ""}`}>
      {mobileSidebarOpen && <button type="button" className="sidebar-dismiss" aria-label="Cerrar explorador" onClick={() => setMobileSidebarOpen(false)} data-testid="button-close-mobile-sidebar" />}
      <nav className="rail" aria-label="Herramientas del espacio">
        <button type="button" className={`rail-button ${activeTab === "editor" ? "active" : ""}`} aria-label="Abrir archivos" title="Archivos del proyecto" onClick={() => { setActiveTab("editor"); if (window.matchMedia("(max-width: 700px)").matches) setMobileSidebarOpen(true); }} data-testid="button-open-files"><ListTree size={19} /></button>
        <button type="button" className={`rail-button ${activeTab === "challenges" ? "active" : ""}`} aria-label="Abrir retos" title="Retos offline" onClick={() => setActiveTab("challenges")} data-testid="button-open-challenges"><BookOpen size={19} /></button>
        <button type="button" className={`rail-button ${activeTab === "settings" ? "active" : ""}`} aria-label="Abrir ajustes" title="Ajustes y librerías" onClick={() => setActiveTab("settings")} data-testid="button-open-settings"><Settings2 size={19} /></button>
        <div className="rail-spacer" />
        <span className={`network-indicator ${online ? "online" : "offline"}`} title={online ? "Conectado" : "Sin conexión"}>{online ? <Wifi size={15} /> : <WifiOff size={15} />}</span>
      </nav>

      <aside className={`sidepanel${mobileSidebarOpen ? " mobile-files-visible" : ""}`} aria-label="Explorador de archivos">
        <div className="panel-head">
          <div><span className="eyebrow">Explorador</span><strong className="panel-project-name">{project.name}</strong></div>
          <div className="file-action-group">
            <button type="button" className="button icon subtle" aria-label="Crear archivo" title="Crear archivo" onClick={() => showPrompt("new-file", undefined, "")} data-testid="button-new-file"><FilePlus2 size={16} /></button>
            <button type="button" className="button icon subtle" aria-label="Crear carpeta" title="Crear carpeta" onClick={() => showPrompt("new-folder", undefined, "")} data-testid="button-new-folder"><FolderPlus size={16} /></button>
            <button type="button" className="button icon subtle" aria-label="Crear banner SVG" title="Crear banner SVG" onClick={() => setModal({ kind: "banner", title: "CodeLan · crea y aprende", start: "#5572ee", end: "#13c7a3" })} data-testid="button-generate-banner"><ImagePlus size={16} /></button>
            <button type="button" className="button icon subtle" aria-label="Subir imágenes" title="Importar imágenes a img/" onClick={() => imageInputRef.current?.click()} data-testid="button-upload-images"><Upload size={15} /></button>
          </div>
        </div>
        <div className="explorer-quick-actions">
          <button type="button" onClick={openProjectManager} data-testid="button-manage-projects"><Folder size={13} /> Proyectos <MoreHorizontal size={15} /></button>
          <button type="button" onClick={() => setModal({ kind: "export" })} data-testid="button-export-zip-shortcut"><Download size={13} /> Exportar ZIP</button>
        </div>
        <div className="file-list" role="tree" aria-label="Archivos y carpetas del proyecto">
          {visibleTree.map((node) => {
            const selected = node.kind === "file" && node.path === activeFile;
            const expanded = expandedFolders.has(node.path);
            if (node.kind === "folder") {
              return (
                <button
                  type="button"
                  role="treeitem"
                  aria-expanded={expanded}
                  className="tree-folder tree-row"
                  key={`folder-${node.path}`}
                  style={{ paddingLeft: `${8 + node.depth * 14}px` }}
                  onClick={() => setExpandedFolders((current) => {
                    const next = new Set(current);
                    if (next.has(node.path)) next.delete(node.path);
                    else next.add(node.path);
                    return next;
                  })}
                  data-testid={`tree-folder-${node.path.replaceAll("/", "-")}`}
                >
                  {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  <Folder size={14} className="folder-icon" />
                  <span>{activeFileName(node.path)}</span>
                </button>
              );
            }
            return (
              <button
                type="button"
                role="treeitem"
                aria-selected={selected}
                className={`file-row tree-row ${selected ? "active" : ""}`}
                key={`file-${node.path}`}
                style={{ paddingLeft: `${23 + node.depth * 14}px` }}
                onClick={() => openFile(node.path)}
                data-testid={`file-row-${node.path.replaceAll("/", "-")}`}
              >
                {fileIcon(node.path)}
                <span className="tree-file-name">{activeFileName(node.path)}</span>
                {dirtyFiles.has(node.path) && <i className="unsaved-dot" title="Cambios sin guardar" />}
              </button>
            );
          })}
          {Object.keys(project.files).length === 0 && <div className="empty-files"><File size={16} /><span>No hay archivos todavía.</span><button type="button" onClick={() => showPrompt("new-file", undefined, "index.html")} data-testid="button-empty-new-file">Crear index.html</button></div>}
        </div>
        <div className="file-footer"><ShieldCheck size={14} /><span>Archivos guardados en este dispositivo</span></div>
      </aside>

      <main className="main-area">
        <div className="workspace-tabs" role="tablist" aria-label="Panel de trabajo">
          <button type="button" role="tab" aria-selected={activeTab === "editor"} className={`workspace-tab ${activeTab === "editor" ? "active" : ""}`} onClick={() => setActiveTab("editor")} data-testid="tab-editor"><Code2 size={16} /><span>Editor</span></button>
          <button type="button" role="tab" aria-selected={activeTab === "challenges"} className={`workspace-tab ${activeTab === "challenges" ? "active" : ""}`} onClick={() => { setActiveTab("challenges"); setMobileSidebarOpen(false); }} data-testid="tab-challenges"><BookOpen size={16} /><span>Retos</span><span className="tab-count">{workspace.completedChallenges.length}/{challenges.length}</span></button>
          <button type="button" role="tab" aria-selected={activeTab === "settings"} className={`workspace-tab ${activeTab === "settings" ? "active" : ""}`} onClick={() => { setActiveTab("settings"); setMobileSidebarOpen(false); }} data-testid="tab-settings"><Settings2 size={16} /><span>Ajustes</span></button>
          <div className="tabs-spacer" />
          <span className="project-file-count">{Object.keys(project.files).length} archivos</span>
        </div>

        {activeTab === "editor" && <div className={`editor-layout${settings.previewMode === "split" && !focusMode && !mobileEditorActive ? " editor-with-preview" : ""}`} data-testid="panel-editor">
          <section className="editor-column">
            <div className="file-tabs" role="tablist" aria-label="Archivos abiertos">
              {openFiles.map((path) => <div className={`file-tab ${activeFile === path ? "active" : ""}`} role="presentation" key={path}>
                <button type="button" role="tab" aria-selected={activeFile === path} onClick={() => setActiveFile(path)} data-testid={`tab-file-${path.replaceAll("/", "-")}`}>{fileIcon(path)}<span>{activeFileName(path)}</span>{dirtyFiles.has(path) && <i className="unsaved-dot" title="Cambios sin guardar">•</i>}</button>
                <button type="button" aria-label={`Cerrar ${activeFileName(path)}`} title={`Cerrar ${activeFileName(path)}`} onClick={() => closeFileTab(path)} data-testid={`button-close-file-${path.replaceAll("/", "-")}`}><X size={13} /></button>
              </div>)}
              <div className="file-tabs-spacer" />
              <button type="button" className="button icon subtle file-tab-add" aria-label="Abrir otro archivo" title="Abrir otro archivo" onClick={() => setActiveTab("editor")} data-testid="button-open-another-file"><Plus size={16} /></button>
            </div>
            <div className="code-toolbar">
              <div className="code-toolbar-left"><span className={`language-badge language-${getLanguage(activeFile)}`}>{getLanguage(activeFile).toUpperCase()}</span><span>UTF-8</span><span>LF</span></div>
              <div className="code-toolbar-actions">
                <button type="button" className="button icon subtle" aria-label="Reducir letra" title="Reducir tamaño de letra" onClick={() => updateSetting("fontSize", Math.max(11, settings.fontSize - 1))} data-testid="button-font-decrease">A−</button>
                <button type="button" className="button icon subtle" aria-label="Aumentar letra" title="Aumentar tamaño de letra" onClick={() => updateSetting("fontSize", Math.min(24, settings.fontSize + 1))} data-testid="button-font-increase">A+</button>
                <button type="button" className="button icon subtle" aria-label="Deshacer" title="Deshacer" onClick={() => editorUndo(editorViewRef.current)} data-testid="button-undo"><ArrowLeft size={15} /></button>
                <button type="button" className="button icon subtle" aria-label="Rehacer" title="Rehacer" onClick={() => editorRedo(editorViewRef.current)} data-testid="button-redo"><ArrowRight size={15} /></button>
                <button type="button" className="button icon subtle" aria-label="Buscar y reemplazar" title="Buscar y reemplazar" onClick={() => editorViewRef.current && openSearchPanel(editorViewRef.current)} data-testid="button-search-replace"><Search size={15} /></button>
                <button type="button" className="button icon subtle format-button" aria-label="Formatear código" title="Formatear código" onClick={() => void formatCurrentFile()} data-testid="button-format-code"><Braces size={15} /></button>
                <button type="button" className="button icon subtle save-editor-button" aria-label="Guardar cambios" title="Guardar y actualizar vista previa (Ctrl+S)" onClick={saveNow} data-testid="button-save"><ArrowDownToLine size={15} /></button>
              </div>
            </div>
            <div className="code-workspace" data-testid="editor-source">
              {projectFile !== undefined
                ? <CodeEditor
                  key={activeFile}
                  path={activeFile}
                  value={projectFile}
                  theme={settings.theme}
                  autocompleteEnabled={settings.autocomplete}
                  fontSize={settings.fontSize}
                  onChange={(value) => changeFileContent(activeFile, value)}
                  onCursorChange={(line, column) => setEditorPosition({ line, column })}
                  onSave={saveNow}
                  onRun={runCode}
                  onView={(view) => { editorViewRef.current = view; }}
                  onFocusChange={setEditorFocused}
                />
                : <div className="editor-empty"><Code2 size={25} /><strong>Selecciona un archivo</strong><p>Elige un archivo del explorador o crea uno nuevo.</p><button type="button" className="button primary" onClick={() => showPrompt("new-file", undefined, "")} data-testid="button-editor-new-file"><FilePlus2 size={14} /> Crear archivo</button></div>}
            </div>
            <div className="editor-status">
              <div className="status-group"><span>Ln {editorPosition.line}, Col {editorPosition.column}</span><span>Spaces: 2</span><span>UTF-8</span></div>
              <div className="status-group"><span>{getLanguage(activeFile).toUpperCase()}</span><span className="local-status"><i /> Local · sin servidor</span></div>
            </div>
          </section>
          {settings.previewMode === "split" && !focusMode && !mobileEditorActive && <PreviewPanel
            srcDoc={previewDoc}
            mode="split"
            deviceSize={settings.deviceSize}
            frameKey={previewVersion}
            onModeChange={openPreviewMode}
            onDeviceChange={(size: DeviceSize) => updateSetting("deviceSize", size)}
            onRun={runCode}
            onToggleTerminal={() => setTerminalOpen((open) => !open)}
            onPreviewMessage={handlePreviewMessage}
            frameRef={previewFrameRef}
          />}
        </div>}

        {activeTab === "editor" && terminalOpen && !focusMode && !mobileEditorActive && <section className="bottom-panel" aria-label="Consola y problemas">
          <div className="bottom-panel-head">
            <div className="bottom-panel-tabs" role="tablist">
              <button type="button" role="tab" aria-selected={bottomTab === "console"} className={bottomTab === "console" ? "active" : ""} onClick={() => setBottomTab("console")} data-testid="tab-console"><Terminal size={13} /> Consola <span className="panel-count">{consoleEntries.filter((entry) => entry.level === "error").length || ""}</span></button>
              <button type="button" role="tab" aria-selected={bottomTab === "problems"} className={bottomTab === "problems" ? "active" : ""} onClick={() => setBottomTab("problems")} data-testid="tab-problems"><Activity size={13} /> Problemas <span className="panel-count">{problems.length}</span></button>
            </div>
            <div className="bottom-actions">
              <span>{bottomTab === "console" ? `${consoleEntries.length} mensajes` : `${problems.length} avisos`}</span>
              <button type="button" className="button icon subtle" aria-label="Limpiar panel" title="Limpiar panel" onClick={() => bottomTab === "console" ? setConsoleEntries([]) : showToast("Los problemas se actualizan al editar el código.")} data-testid="button-clear-console"><X size={14} /></button>
              <button type="button" className="button icon subtle" aria-label="Ocultar panel" title="Ocultar consola" onClick={() => setTerminalOpen(false)} data-testid="button-hide-terminal"><ChevronDown size={15} /></button>
            </div>
          </div>
          <div className="bottom-panel-content" data-testid={bottomTab === "console" ? "text-console-output" : "list-problems"}>
            {bottomTab === "console" ? (
              consoleEntries.length ? (
                consoleEntries.map((entry) => (
                  <div className={`console-line console-${entry.level}`} key={entry.id}>
                    <time>{entry.time}</time>
                    <span className="console-badge">{entry.level === "system" ? "IDE" : entry.level.toUpperCase()}</span>
                    <span className="console-text">{entry.text}</span>
                  </div>
                ))
              ) : (
                <div className="console-empty">La consola está limpia. Pulsa Ejecutar y prueba tu proyecto.</div>
              )
            ) : problems.length ? (
              problems.map((problem, index) => (
                <div className={`problem-line problem-${problem.severity}`} key={`${problem.file}-${index}`}>
                  <span>{problem.severity === "error" ? <AlertTriangle size={14} /> : <CircleHelp size={14} />}</span>
                  <strong>{problem.file}</strong>
                  <span>{problem.message}</span>
                </div>
              ))
            ) : (
              <div className="console-empty"><Check size={14} /> No se encontraron problemas básicos en los archivos.</div>
            )}
          </div>
        </section>}

        {activeTab === "challenges" && <ChallengesPanel
          challenges={challenges}
          challenge={activeChallenge}
          project={project}
          completedChallenges={workspace.completedChallenges}
          hintsUnlocked={hintCount}
          previousScore={activeScore}
          evaluation={evaluation}
          geminiEnabled={geminiEnabled}
          online={online}
          mentorBusy={mentorBusy}
          mentorResponse={mentorResponse}
          mentorError={mentorError}
          onSelect={(id) => { updateSetting("activeChallengeId", id); setEvaluation(null); }}
          onUnlockHint={unlockHint}
          onStart={startChallenge}
          onEvaluate={evaluateCurrentChallenge}
          onGenerate={() => void generateAChallenge()}
          onAnalyze={() => void analyzeWithMentor()}
        />}

        {activeTab === "settings" && <SettingsPanel
          settings={settings}
          project={project}
          online={online}
          installReady={Boolean(installPrompt)}
          onSettingChange={updateSetting}
          onSaveKey={() => showToast(settings.geminiKey.trim() ? "Clave guardada localmente en este dispositivo." : "Pega una clave antes de guardarla.")}
          onToggleLibrary={toggleLibrary}
          onBackup={exportBackup}
          onImport={() => setModal({ kind: "import" })}
          onGenerateBanner={() => setModal({ kind: "banner", title: "CodeLan · crea y aprende", start: "#5572ee", end: "#13c7a3" })}
          onInstall={() => void installApp()}
        />}
      </main>
    </div>

    {(settings.previewMode === "float" || settings.previewMode === "full") && !focusMode && !mobileEditorActive && <PreviewPanel
      srcDoc={previewDoc}
      mode={settings.previewMode}
      deviceSize={settings.deviceSize}
      frameKey={previewVersion}
      onModeChange={openPreviewMode}
      onDeviceChange={(size: DeviceSize) => updateSetting("deviceSize", size)}
      onRun={runCode}
      onToggleTerminal={() => setTerminalOpen((open) => !open)}
      onPreviewMessage={handlePreviewMessage}
      frameRef={previewFrameRef}
    />}

    {activeTab === "editor" && <div className={`mobile-dock ${toolboxOpen ? "is-open" : "is-collapsed"}`} aria-label="Barra móvil del editor" data-testid="mobile-symbol-dock">
      {toolboxOpen ? <>
        <div className="dock-head">
          <span className="dock-title"><Keyboard size={15} /> Código móvil</span>
          <div className="dock-utilities">
            <button type="button" className={`dock-utility ${snippetsOpen ? "active" : ""}`} onClick={() => setSnippetsOpen((open) => !open)} aria-label={snippetsOpen ? "Ocultar snippets" : "Mostrar snippets"} aria-expanded={snippetsOpen} title="Snippets HTML, CSS, JS y PHP" data-testid="dock-toggle-snippets"><Braces size={16} /></button>
            <button type="button" className={`dock-utility ${focusMode ? "active" : ""}`} onClick={() => setFocusMode((open) => !open)} aria-label={focusMode ? "Salir del modo enfoque" : "Activar modo enfoque"} title={focusMode ? "Salir del modo enfoque" : "Maximizar el área de código"} data-testid="dock-toggle-focus">{focusMode ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
            <button type="button" className="dock-utility" onClick={hideMobileKeyboard} aria-label="Ocultar teclado del teléfono" title="Ocultar teclado del teléfono" data-testid="dock-hide-keyboard"><Keyboard size={16} /></button>
            <button type="button" className="dock-utility" onClick={() => { setToolboxOpen(false); setSnippetsOpen(false); }} aria-label="Ocultar barra de código" title="Ocultar barra de código" data-testid="dock-collapse"><ChevronDown size={17} /></button>
          </div>
        </div>
        {snippetsOpen && <div className="dock-snippet-menu" aria-label="Snippets breves">
          {codeSnippets.map((snippet) => <button type="button" className="dock-snippet" key={snippet.id} onClick={() => insertSnippet(snippet)} title={`Insertar snippet ${snippet.language}: ${snippet.label}`} data-testid={`dock-snippet-${snippet.id}`}>
            <span>{snippet.language}</span>{snippet.label}
          </button>)}
        </div>}
        <div className="dock-symbols" aria-label="Teclas especiales">
          {dockSymbols.map((symbol) => <button
            type="button"
            className={`dock-key ${symbol.after ? "dock-pair-key" : ""}`}
            key={symbol.id}
            onClick={() => insertDockSymbol(symbol)}
            aria-label={symbol.label === "Tab" ? "Insertar sangría" : symbol.after ? `Insertar par ${symbol.label}` : `Insertar ${symbol.label}`}
            title={symbol.label === "Tab" ? "Insertar sangría" : symbol.after ? `Insertar par ${symbol.label} con cursor centrado` : `Insertar ${symbol.label}`}
            data-testid={`dock-symbol-${symbol.id}`}
          >{symbol.label}</button>)}
        </div>
        <div className="dock-actions" aria-label="Acciones rápidas del editor">
          <button type="button" className="dock-action" onClick={undoInEditor} aria-label="Deshacer" title="Deshacer (Ctrl+Z)" data-testid="dock-undo"><ArrowLeft size={16} /></button>
          <button type="button" className="dock-action" onClick={redoInEditor} aria-label="Rehacer" title="Rehacer (Ctrl+Y)" data-testid="dock-redo"><ArrowRight size={16} /></button>
          <button type="button" className="dock-action" onClick={() => void copyFromEditor(false)} aria-label="Copiar" title="Copiar" data-testid="dock-copy"><Copy size={15} /></button>
          <button type="button" className="dock-action" onClick={() => void copyFromEditor(true)} aria-label="Cortar" title="Cortar" data-testid="dock-cut"><Scissors size={15} /></button>
          <button type="button" className="dock-action" onClick={() => void pasteIntoEditor()} aria-label="Pegar" title="Pegar" data-testid="dock-paste"><ClipboardPaste size={15} /></button>
          <button type="button" className="dock-action dock-action-word" onClick={selectEditorContent} aria-label="Seleccionar todo" title="Seleccionar todo" data-testid="dock-select-all">Todo</button>
          <button type="button" className="dock-action" onClick={() => moveEditorCursor("left")} aria-label="Mover cursor a la izquierda" title="Cursor a la izquierda" data-testid="dock-cursor-left">←</button>
          <button type="button" className="dock-action" onClick={() => moveEditorCursor("right")} aria-label="Mover cursor a la derecha" title="Cursor a la derecha" data-testid="dock-cursor-right">→</button>
          <button type="button" className="dock-action" onClick={() => editorViewRef.current && openSearchPanel(editorViewRef.current)} aria-label="Buscar y reemplazar" title="Buscar y reemplazar" data-testid="dock-search"><Search size={15} /></button>
          <button type="button" className="dock-action" onClick={() => void formatCurrentFile()} aria-label="Formatear código" title="Formatear código" data-testid="dock-format"><Braces size={15} /></button>
          <button type="button" className="dock-action dock-save" onClick={saveNow} aria-label="Guardar y ejecutar" title="Guardar y actualizar vista previa" data-testid="dock-save"><Download size={15} /></button>
        </div>
      </> : <button type="button" className="dock-reopen" onClick={() => setToolboxOpen(true)} aria-label="Mostrar barra de código" title="Mostrar teclas y acciones rápidas" data-testid="dock-expand"><Keyboard size={17} /><span>Teclado</span><ChevronDown size={15} /></button>}
    </div>}

    <input ref={importInputRef} type="file" accept=".zip,.json,.html,.htm,.css,.js,.mjs,.php,.sql,.md,.txt" hidden onChange={(event) => void handleImport(event.target.files?.[0])} data-testid="input-import-file" />
    <input ref={imageInputRef} type="file" accept="image/*" multiple hidden onChange={(event) => void handleImageUpload(event.target.files ?? undefined)} data-testid="input-import-images" />

    {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !importBusy && !exportBusy) setModal(null); }} data-testid="modal-backdrop">
      <section className={`modal${modal.kind === "projects" ? " modal-wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby="modal-title" data-testid={`dialog-${modal.kind}`}>
        <header className="modal-head"><div><h2 id="modal-title">
          {modal.kind === "projects" ? "Tus proyectos" : modal.kind === "import" ? "Importar a CodeLan" : modal.kind === "export" ? "Exportar tu trabajo" : modal.kind === "banner" ? "Generar banner SVG" : modal.action === "new-file" ? "Crear archivo" : modal.action === "new-folder" ? "Crear carpeta" : modal.action === "rename-file" ? "Renombrar elemento" : modal.action === "rename-project" ? "Renombrar proyecto" : modal.action === "delete-entry" ? "Eliminar elemento" : "Eliminar proyecto"}
        </h2><p>{modal.kind === "projects" ? "Cambia de espacio o crea un proyecto independiente." : modal.kind === "import" ? "Trae un proyecto ZIP, un respaldo JSON o un archivo de código." : modal.kind === "export" ? "Descarga un proyecto portable o un respaldo del espacio completo." : modal.kind === "banner" ? "La imagen se guarda como SVG dentro de img/." : "Los cambios se guardan en el almacenamiento local del dispositivo."}</p></div>
          <button type="button" className="button icon subtle modal-close" aria-label="Cerrar diálogo" onClick={() => setModal(null)} disabled={importBusy || exportBusy} data-testid="button-close-dialog"><X size={16} /></button>
        </header>

        {modal.kind === "projects" && <>
          <div className="project-manager-list">
            {workspace.projects.map((item) => <div className={`project-manager-row ${item.id === project.id ? "current" : ""}`} key={item.id}>
              <button type="button" className="project-manager-open" onClick={() => { switchProject(item.id); setModal(null); }} data-testid={`button-select-project-${item.id}`}><span className="project-manager-icon"><Code2 size={16} /></span><span><strong>{item.name}</strong><small>{Object.keys(item.files).length} archivos · {new Date(item.updatedAt).toLocaleDateString("es")}</small></span>{item.id === project.id && <span className="current-tag">Abierto</span>}</button>
              <div className="project-manager-actions">
                <button type="button" className="button icon subtle" title="Renombrar" aria-label={`Renombrar ${item.name}`} onClick={() => showPrompt("rename-project", undefined, item.name, item.id)} data-testid={`button-rename-project-${item.id}`}><MoreHorizontal size={15} /></button>
                <button type="button" className="button icon subtle" title="Duplicar" aria-label={`Duplicar ${item.name}`} onClick={() => duplicateExistingProject(item.id)} data-testid={`button-duplicate-project-${item.id}`}><Copy size={14} /></button>
                <button type="button" className="button icon subtle danger-hover" title="Eliminar" aria-label={`Eliminar ${item.name}`} onClick={() => showPrompt("delete-project", undefined, "", item.id)} data-testid={`button-delete-project-${item.id}`}><Trash2 size={14} /></button>
              </div>
            </div>)}
          </div>
          <div className="template-section">
            <div className="template-heading"><div><span className="eyebrow">Empezar desde cero</span><h3>Plantillas de inicio</h3></div><span>5 plantillas</span></div>
            <div className="template-grid">
              {Object.keys(BUILT_IN_TEMPLATES).map((templateId) => <button type="button" className="template-button" key={templateId} onClick={() => createFromTemplate(templateId)} data-testid={`button-template-${templateId}`}><span className="template-icon">{templateId === "bootstrap" ? <Layers3 size={16} /> : templateId === "practice" ? <Sparkles size={16} /> : templateId === "multipage" ? <Columns2 size={16} /> : templateId === "modular" ? <Folder size={16} /> : <Code2 size={16} />}</span><span><strong>{templateTitles[templateId]}</strong><small>{templateId === "basic" ? "HTML con estilos internos e img/" : templateId === "modular" ? "CSS externo y páginas vinculadas" : templateId === "multipage" ? "Login, registro e inicio" : templateId === "bootstrap" ? "Bootstrap 5 empaquetado localmente" : "DOM interactivo y PHP básico"}</small></span><Plus size={15} /></button>)}
            </div>
          </div>
        </>}

        {modal.kind === "entry" && (modal.action === "delete-entry" || modal.action === "delete-project") && <>
          <div className="confirm-warning"><AlertTriangle size={20} /><p>
            {modal.action === "delete-project"
              ? <>Esto borrará <strong>{workspace.projects.find(({ id }) => id === modal.projectId)?.name}</strong> y todos sus archivos locales. Esta acción no se puede deshacer.</>
              : <>Esto borrará <strong>{modal.target}</strong> del proyecto; si es una carpeta, también eliminará su contenido. Esta acción no se puede deshacer.</>}
          </p></div>
        </>}

        {modal.kind === "entry" && !["delete-entry", "delete-project"].includes(modal.action) && <>
          <label className="modal-label" htmlFor="modal-entry-value">{modal.action === "new-file" ? "Ruta del archivo" : modal.action === "new-folder" ? "Ruta de carpeta" : modal.action === "rename-project" ? "Nombre del proyecto" : "Nuevo nombre"}</label>
          <input id="modal-entry-value" className="modal-input" autoFocus value={modal.value} placeholder={modal.action === "new-file" ? "páginas/acerca.html" : modal.action === "new-folder" ? "css/componentes" : "Mi proyecto"} onChange={(event) => setModal({ ...modal, value: event.target.value })} onKeyDown={(event) => { if (event.key === "Enter") finishEntryDialog(); }} data-testid="input-entry-value" />
          {(modal.action === "new-file" || modal.action === "new-folder") && <small className="modal-help">Puedes escribir rutas como <code>css/estilos.css</code>. Las carpetas intermedias se crean automáticamente.</small>}
        </>}

        {modal.kind === "banner" && <>
          <label className="modal-label" htmlFor="banner-title">Texto del banner</label>
          <input id="banner-title" className="modal-input" value={modal.title} onChange={(event) => setModal({ ...modal, title: event.target.value })} data-testid="input-banner-title" />
          <div className="color-inputs"><label>Color inicial <input type="color" value={modal.start} onChange={(event) => setModal({ ...modal, start: event.target.value })} data-testid="input-banner-start-color" /></label><label>Color final <input type="color" value={modal.end} onChange={(event) => setModal({ ...modal, end: event.target.value })} data-testid="input-banner-end-color" /></label></div>
          <div className="banner-preview"><img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(bannerSvg(modal.title || "CodeLan", modal.start, modal.end))}`} alt="Vista previa del banner" /></div>
        </>}

        {modal.kind === "import" && <>
          <div className="import-options">
            <button type="button" className="import-option" onClick={() => importInputRef.current?.click()} disabled={importBusy} data-testid="button-choose-import-file"><span><Archive size={18} /></span><strong>Proyecto ZIP</strong><small>Conserva archivos y carpetas.</small></button>
            <button type="button" className="import-option" onClick={() => importInputRef.current?.click()} disabled={importBusy} data-testid="button-choose-import-backup"><span><Database size={18} /></span><strong>Respaldo JSON</strong><small>Restaura todos tus proyectos.</small></button>
            <button type="button" className="import-option" onClick={() => importInputRef.current?.click()} disabled={importBusy} data-testid="button-choose-source-file"><span><FileCode2 size={18} /></span><strong>Un archivo de código</strong><small>HTML, CSS, JS, PHP, SQL o Markdown.</small></button>
          </div>
          {importBusy && <div className="busy-row"><LoaderCircle size={16} className="spin" /> Leyendo el archivo…</div>}
          <p className="privacy-note"><ShieldCheck size={14} /><span>El ZIP se añade como un proyecto separado. Un respaldo JSON restaura los proyectos locales guardados. No se suben archivos a un servidor.</span></p>
        </>}

        {modal.kind === "export" && <>
          <div className="export-options">
            <div className="export-choice">
              <span className="export-choice-icon"><Archive size={18} /></span><div><strong>Proyecto actual · ZIP</strong><small>{Object.keys(project.files).length} archivos, carpetas y librerías offline.</small></div>
              <button type="button" className="button primary" disabled={exportBusy} onClick={() => void exportZip()} data-testid="button-export-project-zip">{exportBusy ? <LoaderCircle className="spin" size={14} /> : <Download size={14} />} Descargar ZIP</button>
            </div>
            <div className="export-choice">
              <span className="export-choice-icon"><Database size={18} /></span><div><strong>Espacio completo · JSON</strong><small>Proyectos, retos, avances y ajustes locales.</small></div>
              <button type="button" className="button" onClick={() => { exportBackup(); setModal(null); }} data-testid="button-export-workspace-json"><Download size={14} /> Descargar JSON</button>
            </div>
          </div>
          <p className="export-warning"><LockKeyhole size={13} /> El respaldo JSON puede incluir la clave de Gemini guardada en Ajustes. El ZIP solo contiene archivos del proyecto.</p>
        </>}

        <footer className="modal-actions">
          <button type="button" className="button" onClick={() => setModal(null)} disabled={importBusy || exportBusy} data-testid="button-cancel-dialog">Cerrar</button>
          {modal.kind === "entry" && (modal.action === "delete-entry" || modal.action === "delete-project")
            ? <button type="button" className="button danger-button" onClick={finishDelete} data-testid="button-confirm-delete"><Trash2 size={14} /> Eliminar</button>
            : modal.kind === "entry"
              ? <button type="button" className="button primary" onClick={finishEntryDialog} data-testid="button-confirm-entry"><Check size={14} /> Guardar</button>
              : modal.kind === "banner"
                ? <button type="button" className="button primary" onClick={finishBanner} data-testid="button-confirm-banner"><ImagePlus size={14} /> Guardar banner</button>
                : null}
        </footer>
      </section>
    </div>}

    {toast && <div className="toast-note" role="status" data-testid="status-toast">{toast}</div>}
  </div>;
}

export default App;

