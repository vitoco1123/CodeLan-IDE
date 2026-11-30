export interface RuntimeLog {
  level: "error" | "warning";
  text: string;
  file?: string;
}

declare global {
  interface Window {
    __CODELAN_LOG_READY__?: boolean;
    __CODELAN_ERRORS__?: RuntimeLog[];
  }
}

export function reportAppError(context: string, error: unknown): void {
  const detail: RuntimeLog = {
    level: "error",
    text: `${context}: ${error instanceof Error ? error.message : String(error)}`,
  };
  try {
    console.error("CodeLan", detail.text, error);
  } catch {
    // The internal event is still useful when a console polyfill has failed.
  }
  try {
    if (!window.__CODELAN_LOG_READY__) {
      const pending = window.__CODELAN_ERRORS__ ?? [];
      pending.push(detail);
      window.__CODELAN_ERRORS__ = pending.slice(-100);
    }
    window.dispatchEvent(new CustomEvent<RuntimeLog>("codelan:runtime-error", { detail }));
  } catch {
    // Error reporting must not interfere with the workspace.
  }
}

