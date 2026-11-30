import { createProjectFromTemplate, type Project } from "./model";

export function normalizeProjectPath(rawPath: string): string {
  const parts = rawPath.replaceAll("\\", "/").replace(/^\/+/, "").split("/");
  const normalized = parts.filter((part) => part && part !== ".").join("/");
  if (!normalized || parts.some((part) => part === "..") || normalized.includes("\0")) {
    throw new Error("La ruta del archivo no es válida.");
  }
  return normalized;
}

function withUpdatedTime(project: Project, changes: Partial<Project>): Project {
  return { ...project, ...changes, updatedAt: Date.now() };
}

export function addFile(project: Project, rawPath: string, content = ""): Project {
  const path = normalizeProjectPath(rawPath);
  if (Object.hasOwn(project.files, path)) throw new Error("Ya existe un archivo con ese nombre.");
  const parentFolders = path.split("/").slice(0, -1).map((_, index, parts) => parts.slice(0, index + 1).join("/"));
  return withUpdatedTime(project, {
    files: { ...project.files, [path]: content },
    folders: [...new Set([...project.folders, ...parentFolders])],
  });
}

export function addFolder(project: Project, rawPath: string): Project {
  const path = normalizeProjectPath(rawPath);
  if (project.folders.includes(path) || Object.hasOwn(project.files, path)) {
    throw new Error("Ya existe una carpeta o archivo con ese nombre.");
  }
  const parts = path.split("/");
  const ancestors = parts.map((_, index) => parts.slice(0, index + 1).join("/"));
  return withUpdatedTime(project, { folders: [...new Set([...project.folders, ...ancestors])] });
}

export function writeFile(project: Project, rawPath: string, content: string): Project {
  const path = normalizeProjectPath(rawPath);
  if (!Object.hasOwn(project.files, path)) return addFile(project, path, content);
  return withUpdatedTime(project, { files: { ...project.files, [path]: content } });
}

export function renameEntry(project: Project, rawPath: string, rawNewName: string): Project {
  const path = normalizeProjectPath(rawPath);
  const newName = rawNewName.trim().replaceAll("\\", "/").replace(/^\/+|\/+$/g, "");
  if (!newName || newName.includes("/")) throw new Error("Usa un nombre sin barras.");
  const isFolder = project.folders.includes(path);
  if (!isFolder && !Object.hasOwn(project.files, path)) throw new Error("No se encontró el elemento.");
  const parent = path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) : "";
  const target = normalizeProjectPath(`${parent}${newName}`);
  if (Object.hasOwn(project.files, target) || project.folders.includes(target)) {
    throw new Error("Ya existe un elemento con ese nombre.");
  }

  const files: Record<string, string> = {};
  for (const [filePath, content] of Object.entries(project.files)) {
    if (isFolder && (filePath === path || filePath.startsWith(`${path}/`))) {
      files[`${target}${filePath.slice(path.length)}`] = content;
    } else if (!isFolder && filePath === path) {
      files[target] = content;
    } else {
      files[filePath] = content;
    }
  }
  const folders = project.folders.map((folderPath) =>
    isFolder && (folderPath === path || folderPath.startsWith(`${path}/`))
      ? `${target}${folderPath.slice(path.length)}`
      : folderPath,
  );
  if (isFolder && !folders.includes(target)) folders.push(target);
  return withUpdatedTime(project, { files, folders });
}

export function deleteEntry(project: Project, rawPath: string): Project {
  const path = normalizeProjectPath(rawPath);
  const isFolder = project.folders.includes(path);
  const files = { ...project.files };
  let removed = false;
  for (const filePath of Object.keys(files)) {
    if (filePath === path || (isFolder && filePath.startsWith(`${path}/`))) {
      delete files[filePath];
      removed = true;
    }
  }
  const folders = project.folders.filter((folderPath) => {
    const keep = folderPath !== path && !(isFolder && folderPath.startsWith(`${path}/`));
    if (!keep) removed = true;
    return keep;
  });
  if (!removed) throw new Error("No se encontró el elemento para eliminar.");
  if (!Object.keys(files).length) files["index.html"] = "<!doctype html><html><body></body></html>";
  return withUpdatedTime(project, { files, folders });
}

export function renameProject(project: Project, name: string): Project {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("El proyecto necesita un nombre.");
  return withUpdatedTime(project, { name: trimmed });
}

export function duplicateProject(project: Project, name = `${project.name} (copia)`): Project {
  const copy = createProjectFromTemplate("basic", name);
  return {
    ...copy,
    files: structuredClone(project.files),
    folders: [...project.folders],
    libraries: [...project.libraries],
  };
}

export function getFileName(path: string): string {
  return path.split("/").pop() || path;
}

export function getLanguage(path: string): string {
  const ext = getFileName(path).split(".").pop()?.toLowerCase();
  switch (ext) {
    case "html":
    case "htm":
      return "html";
    case "css":
      return "css";
    case "js":
    case "mjs":
    case "cjs":
      return "javascript";
    case "php":
      return "php";
    case "sql":
      return "sql";
    case "md":
    case "markdown":
      return "markdown";
    default:
      return "plaintext";
  }
}

export function makeTree(project: Project): Array<{ path: string; name: string; kind: "file" | "folder"; depth: number }> {
  const allFolders = new Set(project.folders);
  for (const filePath of Object.keys(project.files)) {
    const parts = filePath.split("/");
    parts.slice(0, -1).forEach((_, index) => allFolders.add(parts.slice(0, index + 1).join("/")));
  }
  const nodes = [
    ...[...allFolders].map((path) => ({ path, name: getFileName(path), kind: "folder" as const })),
    ...Object.keys(project.files).map((path) => ({ path, name: getFileName(path), kind: "file" as const })),
  ];
  return nodes
    .sort((a, b) => {
      const aParts = a.path.split("/");
      const bParts = b.path.split("/");
      const parentComparison = aParts.slice(0, -1).join("/").localeCompare(bParts.slice(0, -1).join("/"));
      if (parentComparison !== 0) return parentComparison;
      if (a.kind !== b.kind) return a.kind === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name);
    })
    .map((node) => ({ ...node, depth: node.path.split("/").length - 1 }));
}

