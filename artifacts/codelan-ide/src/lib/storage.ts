import { createProjectFromTemplate, DEFAULT_SETTINGS, type StoredWorkspace } from "./model";

const DATABASE_NAME = "codelan-ide-local";
const DATABASE_VERSION = 1;
const STORE_NAME = "workspace";
const WORKSPACE_KEY = "primary";
const FALLBACK_KEY = "codelan-workspace-v1";

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        try {
          const database = request.result;
          if (!database.objectStoreNames.contains(STORE_NAME)) {
            database.createObjectStore(STORE_NAME);
          }
        } catch (error) {
          reject(error);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Could not open local storage"));
      request.onblocked = () => reject(new Error("Local database is busy in another tab"));
    } catch (error) {
      reject(error);
    }
  });
}

function createInitialWorkspace(): StoredWorkspace {
  const project = createProjectFromTemplate("basic");
  return {
    projects: [project],
    settings: { ...DEFAULT_SETTINGS, activeProjectId: project.id },
    completedChallenges: [],
    unlockedHints: {},
  };
}

export async function loadWorkspace(): Promise<StoredWorkspace> {
  try {
    if (typeof indexedDB !== "undefined") {
      const database = await openDatabase();
      try {
        const transaction = database.transaction(STORE_NAME, "readonly");
        const stored = await requestResult(transaction.objectStore(STORE_NAME).get(WORKSPACE_KEY));
        if (stored && typeof stored === "object") return stored as StoredWorkspace;
      } finally {
        database.close();
      }
    }
  } catch (error) {
    console.warn("CodeLan: IndexedDB is unavailable; using localStorage.", error);
  }

  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (raw) return JSON.parse(raw) as StoredWorkspace;
  } catch (error) {
    console.warn("CodeLan: could not read the local backup.", error);
  }

  return createInitialWorkspace();
}

export async function saveWorkspace(workspace: StoredWorkspace): Promise<void> {
  let saved = false;
  try {
    if (typeof indexedDB !== "undefined") {
      const database = await openDatabase();
      try {
        const transaction = database.transaction(STORE_NAME, "readwrite");
        transaction.objectStore(STORE_NAME).put(workspace, WORKSPACE_KEY);
        await new Promise<void>((resolve, reject) => {
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error ?? new Error("Could not save workspace"));
          transaction.onabort = () => reject(transaction.error ?? new Error("Workspace save was cancelled"));
        });
        saved = true;
      } finally {
        database.close();
      }
    }
  } catch (error) {
    console.warn("CodeLan: IndexedDB save failed; trying localStorage.", error);
  }

  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(workspace));
    saved = true;
  } catch (error) {
    console.error("CodeLan: could not save locally. Export a backup to protect your work.", error);
  }
  if (!saved) throw new Error("No se pudo guardar en este dispositivo.");
}

export function replaceWorkspace(next: StoredWorkspace): StoredWorkspace {
  const projectIds = new Set(next.projects.map((project) => project.id));
  const activeProjectId = projectIds.has(next.settings.activeProjectId)
    ? next.settings.activeProjectId
    : next.projects[0]?.id ?? "";
  return {
    projects: next.projects,
    settings: { ...DEFAULT_SETTINGS, ...next.settings, activeProjectId },
    completedChallenges: next.completedChallenges ?? [],
    unlockedHints: next.unlockedHints ?? {},
    challengeScores: next.challengeScores ?? {},
    customChallenges: next.customChallenges ?? [],
  };
}

