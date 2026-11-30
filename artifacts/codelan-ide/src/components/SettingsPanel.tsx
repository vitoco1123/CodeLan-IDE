import { useState } from "react";
import { Box, Check, Code2, Database, Download, ImagePlus, KeyRound, Keyboard, Layers3, LockKeyhole, ShieldCheck, Smartphone, Wifi, WifiOff } from "lucide-react";
import type { AppSettings, Project, ThemeName } from "@/lib/model";

interface SettingsPanelProps {
  settings: AppSettings;
  project: Project;
  online: boolean;
  installReady: boolean;
  onSettingChange: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  onSaveKey: () => void;
  onToggleLibrary: (library: string, enabled: boolean) => void;
  onBackup: () => void;
  onImport: () => void;
  onGenerateBanner: () => void;
  onInstall: () => void;
}

const libraries = [
  { id: "bootstrap", name: "Bootstrap 5", detail: "Componentes y estilos adaptables", files: "CSS + JavaScript offline" },
  { id: "animate", name: "Animate.css", detail: "Animaciones CSS preparadas", files: "Hoja de estilos local" },
  { id: "chart", name: "Chart.js", detail: "Gráficos en el navegador", files: "Paquete local" },
  { id: "jszip", name: "JSZip", detail: "Crear y leer archivos ZIP", files: "Paquete local" },
];

export function SettingsPanel({
  settings, project, online, installReady, onSettingChange, onSaveKey, onToggleLibrary,
  onBackup, onImport, onGenerateBanner, onInstall,
}: SettingsPanelProps) {
  const [showKey, setShowKey] = useState(false);
  const set = onSettingChange;

  return <section className="settings-layout" aria-labelledby="settings-title" data-testid="panel-settings">
    <header className="settings-page-heading">
      <div className="section-eyebrow"><Code2 size={14} /> Preferencias del espacio</div>
      <h1 id="settings-title">Ajustes</h1>
      <p>CodeLan guarda tus proyectos y preferencias en este dispositivo.</p>
    </header>

    <div className="settings-grid">
      <article className="setting-card">
        <div className="setting-card-heading"><span className="settings-icon"><Code2 size={16} /></span><div><h2>Editor</h2><p>Adapta el código a tu forma de practicar.</p></div></div>
        <div className="setting-row">
          <div><div className="setting-label">Tema del editor</div><div className="setting-description">Dark+, Dracula o Monokai</div></div>
          <select className="select-field" value={settings.theme} onChange={(event) => set("theme", event.target.value as ThemeName)} data-testid="select-theme">
            <option value="dark">Dark+</option><option value="dracula">Dracula</option><option value="monokai">Monokai</option>
          </select>
        </div>
        <div className="setting-row">
          <div><div className="setting-label">Tamaño de letra</div><div className="setting-description">{settings.fontSize}px · ajustable desde el editor</div></div>
          <div className="font-controls"><button type="button" className="button" onClick={() => set("fontSize", Math.max(11, settings.fontSize - 1))} aria-label="Reducir tamaño de letra" data-testid="button-font-decrease">A−</button><button type="button" className="button" onClick={() => set("fontSize", Math.min(24, settings.fontSize + 1))} aria-label="Aumentar tamaño de letra" data-testid="button-font-increase">A+</button></div>
        </div>
        <div className="setting-row">
          <div><div className="setting-label">Modo asistido</div><div className="setting-description">El modo examen desactiva las sugerencias.</div></div>
          <button type="button" role="switch" aria-checked={settings.autocomplete} className={`switch ${settings.autocomplete ? "on" : ""}`} onClick={() => set("autocomplete", !settings.autocomplete)} aria-label="Alternar modo asistido y examen" data-testid="switch-autocomplete" />
        </div>
        <div className="setting-row">
          <div><div className="setting-label">Panel lateral</div><div className="setting-description">Muestra u oculta el explorador de proyectos.</div></div>
          <button type="button" role="switch" aria-checked={settings.sidebarOpen} className={`switch ${settings.sidebarOpen ? "on" : ""}`} onClick={() => set("sidebarOpen", !settings.sidebarOpen)} aria-label="Alternar el panel lateral" data-testid="switch-sidebar" />
        </div>
      </article>

      <article className="setting-card mentor-settings">
        <div className="setting-card-heading"><span className="settings-icon settings-key"><KeyRound size={16} /></span><div><h2>Mentor Gemini</h2><p>Opcional · tu propia clave, en tu dispositivo.</p></div><span className={`connection-pill ${online ? "connected" : "disconnected"}`}>{online ? <Wifi size={12} /> : <WifiOff size={12} />}{online ? "Con internet" : "Sin conexión"}</span></div>
        <label className="setting-label" htmlFor="gemini-key">Clave de Google Gemini</label>
        <div className="key-input-row"><input id="gemini-key" className="field key-field" type={showKey ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="Pega aquí tu clave" value={settings.geminiKey} onChange={(event) => set("geminiKey", event.target.value)} data-testid="input-gemini-key" /><button type="button" className="button" onClick={() => setShowKey((current) => !current)} data-testid="button-toggle-key">{showKey ? "Ocultar" : "Mostrar"}</button><button type="button" className="button primary" onClick={onSaveKey} data-testid="button-save-gemini"><Check size={13} /> Guardar</button></div>
        <div className="privacy-note"><LockKeyhole size={14} /><span>La clave se guarda localmente. Cuando pides ayuda, el navegador la envía directamente a Google por HTTPS; CodeLan no la recibe. Si exportas un respaldo completo, el JSON puede contener la clave guardada.</span></div>
        {settings.geminiKey.trim() && <button type="button" className="button button-remove-key" onClick={() => { set("geminiKey", ""); onSettingChange("geminiKey", ""); }} data-testid="button-remove-gemini-key">Eliminar clave de este dispositivo</button>}
      </article>

      <article className="setting-card library-settings">
        <div className="setting-card-heading"><span className="settings-icon"><Layers3 size={16} /></span><div><h2>Librerías offline</h2><p>Incluye estos recursos locales en el proyecto actual.</p></div></div>
        <div className="library-list">
          {libraries.map((library) => {
            const checked = project.libraries.includes(library.id);
            return <label className="library-row" key={library.id} data-testid={`library-${library.id}`}>
              <span className={`library-check ${checked ? "checked" : ""}`}>{checked && <Check size={12} />}</span>
              <span className="library-copy"><strong>{library.name}</strong><small>{library.detail} · {library.files}</small></span>
              <input type="checkbox" className="visually-hidden" checked={checked} onChange={(event) => onToggleLibrary(library.id, event.target.checked)} aria-label={`Activar ${library.name}`} />
            </label>;
          })}
        </div>
      </article>

      <article className="setting-card device-settings">
        <div className="setting-card-heading"><span className="settings-icon"><Smartphone size={16} /></span><div><h2>Instalación y datos</h2><p>PWA, respaldos y recursos locales.</p></div></div>
        <div className="setting-row">
          <div><div className="setting-label">CodeLan como aplicación</div><div className="setting-description">{installReady ? "Chrome puede instalarla en este dispositivo." : "En Android: abre el menú de Chrome y elige «Instalar aplicación» o «Añadir a pantalla principal»."}</div></div>
          <button type="button" className="button primary" onClick={onInstall} data-testid="button-install-pwa"><Download size={14} /> Instalar</button>
        </div>
        <div className="setting-row">
          <div><div className="setting-label">Respaldo completo</div><div className="setting-description">Proyectos, archivos, retos y configuración.</div></div>
          <div className="backup-actions"><button type="button" className="button" onClick={onImport} data-testid="button-import-backup"><Database size={13} /> Importar</button><button type="button" className="button" onClick={onBackup} data-testid="button-export-backup"><Download size={13} /> Exportar JSON</button></div>
        </div>
        <div className="setting-row">
          <div><div className="setting-label">Generador de banners SVG</div><div className="setting-description">Crea imágenes locales personalizadas en img/.</div></div>
          <button type="button" className="button" onClick={onGenerateBanner} data-testid="button-generate-banner"><ImagePlus size={14} /> Crear banner</button>
        </div>
        <div className="storage-note"><ShieldCheck size={14} /> <span><strong>Guardado local:</strong> {project.name} se conserva en este navegador y funciona sin conexión.</span></div>
      </article>

      <article className="setting-card shortcut-settings">
        <div className="setting-card-heading"><span className="settings-icon"><Keyboard size={16} /></span><div><h2>Atajos</h2><p>Funcionan cuando el editor está activo.</p></div></div>
        <div className="shortcut-list">
          <div><kbd>Ctrl / ⌘</kbd><kbd>S</kbd><span>Guardar y actualizar la vista previa</span></div>
          <div><kbd>Ctrl / ⌘</kbd><kbd>Enter</kbd><span>Ejecutar el proyecto</span></div>
          <div><kbd>Ctrl / ⌘</kbd><kbd>F</kbd><span>Buscar en el archivo</span></div>
          <div><kbd>Ctrl / ⌘</kbd><kbd>Z</kbd><span>Deshacer el último cambio</span></div>
        </div>
      </article>
    </div>
  </section>;
}

