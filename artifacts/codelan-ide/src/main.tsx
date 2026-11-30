import { createRoot } from 'react-dom/client';

import App from './App';
import { ErrorBoundary } from '@/components/error-boundary';
import { reportAppError, type RuntimeLog } from '@/lib/runtimeLog';

import './index.css';

declare global {
  interface Window {
    __CODELAN_ERRORS__?: RuntimeLog[];
  }
}

function recordGlobalError(text: string): void {
  try {
    const log: RuntimeLog = { level: 'error', text };
    const pending = window.__CODELAN_ERRORS__ ?? [];
    pending.push(log);
    window.__CODELAN_ERRORS__ = pending.slice(-100);
    window.dispatchEvent(new CustomEvent<RuntimeLog>('codelan:runtime-error', { detail: log }));
  } catch {
    // Global error reporting must never stop app startup.
  }
}

window.onerror = (message, source, line, column, error) => {
  try {
    const detail = error instanceof Error ? error.message : String(message);
    recordGlobalError(`${detail}${source ? ` · ${source}` : ''}${line ? `:${line}:${column ?? 0}` : ''}`);
  } catch {
    recordGlobalError('Error inesperado en la aplicación.');
  }
  return false;
};

window.addEventListener('unhandledrejection', (event) => {
  recordGlobalError(`Promesa no controlada: ${event.reason instanceof Error ? event.reason.message : String(event.reason)}`);
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}service-worker.js`, {
    scope: import.meta.env.BASE_URL,
  }).catch((error: unknown) => reportAppError('No se pudo registrar el modo sin conexión', error));
}

createRoot(document.getElementById('root')!, {
  // Keeps caught errors off reportError(), which would raise the dev overlay.
  onCaughtError: (error, errorInfo) => {
    reportAppError(`La interfaz recuperó un error${errorInfo.componentStack ? `: ${errorInfo.componentStack}` : ''}`, error);
  },
}).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
