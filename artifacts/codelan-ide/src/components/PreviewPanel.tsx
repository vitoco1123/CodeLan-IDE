import { useEffect, useRef, useState } from "react";
import type { PointerEvent, RefObject } from "react";
import { createPortal } from "react-dom";
import { Columns2, Expand, Grip, Minimize2, Monitor, Smartphone, Tablet, X } from "lucide-react";
import type { DeviceSize, PreviewMode } from "@/lib/model";

const devices: Record<DeviceSize, { label: string; icon: typeof Smartphone }> = {
  mobile: { label: "Móvil", icon: Smartphone },
  tablet: { label: "Tablet", icon: Tablet },
  desktop: { label: "Escritorio", icon: Monitor },
};

export interface PreviewPanelProps {
  srcDoc: string;
  mode: PreviewMode;
  deviceSize: DeviceSize;
  frameKey: number;
  onModeChange: (mode: PreviewMode) => void;
  onDeviceChange: (size: DeviceSize) => void;
  onRun: () => void;
  onToggleTerminal: () => void;
  onPreviewMessage: (event: MessageEvent) => void;
  frameRef: RefObject<HTMLIFrameElement | null>;
}

export function PreviewPanel({
  srcDoc, mode, deviceSize, frameKey, onModeChange, onDeviceChange, onRun,
  onToggleTerminal, onPreviewMessage, frameRef,
}: PreviewPanelProps) {
  const dragOrigin = useRef<{ x: number; y: number; left: number; top: number; id: number } | null>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const DeviceIcon = devices[deviceSize].icon;

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source === frameRef.current?.contentWindow) onPreviewMessage(event);
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [frameRef, onPreviewMessage]);

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button,select")) return;
    const bounds = event.currentTarget.closest(".preview-column")?.getBoundingClientRect();
    if (!bounds) return;
    dragOrigin.current = { x: event.clientX, y: event.clientY, left: bounds.left, top: bounds.top, id: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const origin = dragOrigin.current;
    if (!origin || origin.id !== event.pointerId) return;
    const column = event.currentTarget.closest(".preview-column");
    const width = column?.getBoundingClientRect().width ?? 420;
    const height = column?.getBoundingClientRect().height ?? 580;
    setPosition({
      left: Math.max(8, Math.min(window.innerWidth - width - 8, origin.left + event.clientX - origin.x)),
      top: Math.max(8, Math.min(window.innerHeight - height - 8, origin.top + event.clientY - origin.y)),
    });
  };
  const endDrag = () => { dragOrigin.current = null; };

  const panel = <section
    className={`preview-column preview-mode-${mode}${mode === "full" ? " preview-mode-full" : ""}`}
    style={mode === "float" && position ? { left: position.left, top: position.top, right: "auto", bottom: "auto" } : undefined}
    aria-label="Vista previa del proyecto"
    data-testid="panel-preview"
  >
    <div className={`preview-head${mode === "float" ? " preview-drag-handle" : ""}`} onPointerDown={mode === "float" ? startDrag : undefined} onPointerMove={mode === "float" ? moveDrag : undefined} onPointerUp={mode === "float" ? endDrag : undefined} onPointerCancel={mode === "float" ? endDrag : undefined}>
      <span className="preview-title"><DeviceIcon size={15} /> Vista previa <span className="preview-live"><i /> Local</span>{mode === "float" && <Grip size={15} className="drag-icon" />}</span>
      <div className="preview-tools">
        <label className="visually-hidden" htmlFor="preview-device">Tamaño de vista previa</label>
        <select id="preview-device" className="preview-device-select" value={deviceSize} onChange={(event) => onDeviceChange(event.target.value as DeviceSize)} data-testid="select-preview-device">
          {Object.entries(devices).map(([key, device]) => <option key={key} value={key}>{device.label}</option>)}
        </select>
        <button type="button" className={`button icon subtle mode-control ${mode === "split" ? "selected" : ""}`} title="Vista dividida" aria-label="Vista dividida" onClick={() => onModeChange("split")} data-testid="button-preview-split"><Columns2 size={15} /></button>
        <button type="button" className={`button icon subtle mode-control ${mode === "float" ? "selected" : ""}`} title="Vista flotante" aria-label="Vista flotante" onClick={() => { setPosition(null); onModeChange("float"); }} data-testid="button-preview-float"><Grip size={15} /></button>
        <button type="button" className={`button icon subtle mode-control ${mode === "full" ? "selected" : ""}`} title={mode === "full" ? "Salir de pantalla completa" : "Pantalla completa"} aria-label={mode === "full" ? "Salir de pantalla completa" : "Pantalla completa"} onClick={() => onModeChange(mode === "full" ? "split" : "full")} data-testid="button-preview-full"><Expand size={15} /></button>
        <button type="button" className="button icon subtle" title="Ejecutar de nuevo" aria-label="Ejecutar de nuevo" onClick={onRun} data-testid="button-refresh-preview"><Monitor size={15} /></button>
        <button type="button" className="button icon subtle" title="Mostrar u ocultar consola" aria-label="Mostrar u ocultar consola" onClick={onToggleTerminal} data-testid="button-preview-console"><Minimize2 size={15} /></button>
        {mode === "full" && <button type="button" className="button icon subtle" title="Cerrar pantalla completa" aria-label="Cerrar pantalla completa" onClick={() => onModeChange("split")} data-testid="button-close-preview-full"><X size={15} /></button>}
      </div>
    </div>
    <div className={`preview-stage preview-stage-${deviceSize}`}>
      <div className={`device-frame device-frame-${deviceSize}`}>
        <iframe
          key={frameKey}
          ref={frameRef}
          title="Vista previa aislada del proyecto"
          className="preview-frame"
          srcDoc={srcDoc}
          sandbox="allow-scripts allow-forms"
          onLoad={() => undefined}
          onError={() => undefined}
          data-testid="iframe-preview"
        />
      </div>
    </div>
  </section>;

  if (typeof document !== "undefined" && (mode === "float" || mode === "full")) {
    return createPortal(panel, document.body);
  }
  return panel;
}

export function ReferencePreview({
  srcDoc, title = "Vista objetivo del reto", frameRef,
}: { srcDoc: string; title?: string; frameRef: RefObject<HTMLIFrameElement | null> }) {
  return <iframe
    ref={frameRef}
    title={title}
    className="reference-frame"
    srcDoc={srcDoc}
    sandbox="allow-scripts allow-forms"
    onLoad={() => undefined}
    data-testid="iframe-reference"
    onError={() => undefined}
  />;
}

