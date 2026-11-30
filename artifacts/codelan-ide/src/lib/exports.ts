import JSZip from "jszip";
import { getIncludedLibraryFiles } from "./bundledLibraries";
import { normalizeProjectPath } from "./project";
import type { Project, StoredWorkspace } from "./model";

const MAX_IMPORT_FILES = 1500;
const MAX_IMPORT_FILE_BYTES = 20 * 1024 * 1024;
const MAX_IMPORT_TOTAL_BYTES = 60 * 1024 * 1024;

function slugify(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "codelan-project";
}

export function downloadFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportProjectZip(project: Project): Promise<void> {
  const zip = new JSZip();
  const files = { ...project.files };
  for (const [path, content] of Object.entries(getIncludedLibraryFiles(project.libraries))) {
    if (!Object.hasOwn(files, path)) files[path] = content;
  }
  for (const [path, content] of Object.entries(files)) {
    zip.file(normalizeProjectPath(path), content);
  }
  zip.file("codelan-project.json", JSON.stringify({
    format: "codelan-project",
    version: 1,
    name: project.name,
    libraries: project.libraries,
    folders: project.folders,
  }, null, 2));
  const blob = await zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
  downloadFile(blob, `${slugify(project.name)}.zip`);
}

export function exportWorkspaceBackup(workspace: StoredWorkspace): void {
  const backup = {
    format: "codelan-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    workspace,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  downloadFile(blob, `codelan-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

function guessImageMime(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  const mime: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    avif: "image/avif",
    svg: "image/svg+xml",
    bmp: "image/bmp",
  };
  return mime[ext ?? ""] ?? "application/octet-stream";
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let start = 0; start < bytes.length; start += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(start, start + chunkSize));
  }
  return btoa(binary);
}

async function readZip(file: File): Promise<Project> {
  const zip = await JSZip.loadAsync(file, { checkCRC32: true });
  let manifest: Record<string, unknown> = {};
  try {
    const manifestText = await zip.file("codelan-project.json")?.async("string");
    if (manifestText) manifest = JSON.parse(manifestText) as Record<string, unknown>;
  } catch {
    manifest = {};
  }
  const entries = Object.entries(zip.files).filter(([, entry]) => !entry.dir && !entry.name.endsWith("codelan-project.json"));
  if (!entries.length) throw new Error("El ZIP no contiene archivos.");
  if (entries.length > MAX_IMPORT_FILES) throw new Error("El ZIP contiene demasiados archivos.");

  const files: Record<string, string> = {};
  const folders = new Set<string>();
  let totalBytes = 0;
  for (const [zipPath, entry] of entries) {
    let path: string;
    try {
      path = normalizeProjectPath(zipPath);
    } catch {
      continue;
    }
    const extension = path.split(".").pop()?.toLowerCase();
    const isImage = ["png", "jpg", "jpeg", "gif", "webp", "avif", "svg", "bmp"].includes(extension ?? "");
    if (isImage) {
      const bytes = await entry.async("arraybuffer");
      totalBytes += bytes.byteLength;
      if (bytes.byteLength > MAX_IMPORT_FILE_BYTES || totalBytes > MAX_IMPORT_TOTAL_BYTES) {
        throw new Error("El ZIP supera el límite seguro de importación.");
      }
      const mime = guessImageMime(path);
      files[path] = mime === "image/svg+xml"
        ? new TextDecoder().decode(bytes)
        : `data:${mime};base64,${arrayBufferToBase64(bytes)}`;
    } else {
      const content = await entry.async("string");
      totalBytes += new TextEncoder().encode(content).byteLength;
      if (totalBytes > MAX_IMPORT_TOTAL_BYTES) throw new Error("El ZIP supera el límite seguro de importación.");
      files[path] = content;
    }
    const parts = path.split("/");
    for (let index = 1; index < parts.length; index += 1) {
      folders.add(parts.slice(0, index).join("/"));
    }
  }
  if (!Object.keys(files).length) throw new Error("No se encontraron archivos utilizables en el ZIP.");
  const rootFile = Object.keys(files).some((path) => !path.includes("/"));
  let projectFiles = files;
  let projectFolders = [...folders];
  if (!rootFile) {
    const firstPart = Object.keys(files)[0].split("/")[0];
    if (Object.keys(files).every((path) => path.startsWith(`${firstPart}/`))) {
      projectFiles = Object.fromEntries(Object.entries(files).map(([path, content]) => [path.slice(firstPart.length + 1), content]));
      projectFolders = projectFolders
        .filter((path) => path.startsWith(`${firstPart}/`))
        .map((path) => path.slice(firstPart.length + 1))
        .filter(Boolean);
    }
  }
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    name: typeof manifest.name === "string" ? manifest.name : file.name.replace(/\.zip$/i, "") || "Proyecto importado",
    files: projectFiles,
    folders: Array.isArray(manifest.folders)
      ? [...new Set([...projectFolders, ...manifest.folders.filter((path): path is string => typeof path === "string")])]
      : projectFolders,
    libraries: Array.isArray(manifest.libraries)
      ? manifest.libraries.filter((library): library is string => typeof library === "string" && ["bootstrap", "animate", "chart", "jszip"].includes(library))
      : [],
    createdAt: now,
    updatedAt: now,
  };
}

async function readJson(file: File): Promise<{ project?: Project; workspace?: StoredWorkspace }> {
  const parsed: unknown = JSON.parse(await file.text());
  if (!parsed || typeof parsed !== "object") throw new Error("El archivo JSON no tiene un formato válido.");
  const object = parsed as Record<string, unknown>;
  if (object.format === "codelan-backup" && object.workspace && typeof object.workspace === "object") {
    const workspace = object.workspace as StoredWorkspace;
    if (!Array.isArray(workspace.projects) || !workspace.settings) throw new Error("El respaldo de CodeLan está incompleto.");
    return { workspace };
  }
  const candidate = object.project && typeof object.project === "object"
    ? object.project as Record<string, unknown>
    : object;
  if (candidate.files && typeof candidate.files === "object" && !Array.isArray(candidate.files)) {
    const sourceFiles = candidate.files as Record<string, unknown>;
    const files: Record<string, string> = {};
    for (const [rawPath, rawContent] of Object.entries(sourceFiles)) {
      const path = normalizeProjectPath(rawPath);
      const content = typeof rawContent === "string"
        ? rawContent
        : rawContent && typeof rawContent === "object" && "content" in rawContent
          ? String((rawContent as { content?: unknown }).content ?? "")
          : "";
      files[path] = content;
    }
    const now = Date.now();
    return {
      project: {
        id: crypto.randomUUID(),
        name: typeof candidate.name === "string" ? candidate.name : file.name.replace(/\.[^.]+$/, ""),
        files,
        folders: Array.isArray(candidate.folders) ? candidate.folders.filter((item): item is string => typeof item === "string") : [],
        libraries: Array.isArray(candidate.libraries) ? candidate.libraries.filter((item): item is string => typeof item === "string") : [],
        createdAt: now,
        updatedAt: now,
      },
    };
  }
  if (/\.(?:html?|css|js|php|sql|md|txt)$/i.test(file.name)) {
    const now = Date.now();
    return {
      project: {
        id: crypto.randomUUID(),
        name: "Archivo importado",
        files: { [normalizeProjectPath(file.name)]: await file.text() },
        folders: [],
        libraries: [],
        createdAt: now,
        updatedAt: now,
      },
    };
  }
  throw new Error("Elige un .zip, un respaldo JSON o un archivo de código.");
}

export async function importWorkspaceFile(file: File): Promise<{ project?: Project; workspace?: StoredWorkspace }> {
  if (file.size > MAX_IMPORT_TOTAL_BYTES) throw new Error("El archivo supera el límite seguro de importación (60 MB).");
  if (/\.zip$/i.test(file.name)) return { project: await readZip(file) };
  return readJson(file);
}

export async function addImageFiles(filesToAdd: FileList | File[], project: Project): Promise<Project> {
  const files = { ...project.files };
  const folders = new Set(project.folders);
  let imported = 0;
  for (const file of Array.from(filesToAdd)) {
    if (!file.type.startsWith("image/")) continue;
    if (file.size > MAX_IMPORT_FILE_BYTES) throw new Error(`${file.name} es mayor de 20 MB.`);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-") || `imagen-${imported + 1}.png`;
    const path = `img/${safeName}`;
    files[path] = `data:${file.type};base64,${arrayBufferToBase64(await file.arrayBuffer())}`;
    folders.add("img");
    imported += 1;
  }
  if (!imported) throw new Error("Selecciona al menos una imagen válida.");
  return { ...project, files, folders: [...folders], updatedAt: Date.now() };
}

