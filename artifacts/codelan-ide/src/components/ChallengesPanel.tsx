import { useMemo, useRef, useState, useEffect } from "react";
import { Check, ChevronLeft, ChevronRight, CircleHelp, Code2, ExternalLink, Lightbulb, LoaderCircle, Sparkles, Target } from "lucide-react";
import type { Challenge, Project } from "@/lib/model";
import type { ChallengeEvaluation } from "@/lib/challenges";
import { buildPreviewDocument } from "@/lib/preview";
import { bannerSvg } from "@/lib/model";
import { ReferencePreview } from "./PreviewPanel";

export interface ChallengesPanelProps {
  challenges: Challenge[];
  challenge: Challenge;
  project: Project;
  completedChallenges: string[];
  hintsUnlocked: number;
  previousScore?: number;
  evaluation: ChallengeEvaluation | null;
  geminiEnabled: boolean;
  online: boolean;
  mentorBusy: boolean;
  mentorResponse: string;
  mentorError: string;
  onSelect: (id: string) => void;
  onUnlockHint: () => void;
  onStart: () => void;
  onEvaluate: () => void;
  onGenerate: () => void;
  onAnalyze: () => void;
}

function makeReferenceProject(challenge: Challenge): Project {
  let html = challenge.expectedHtml;
  const files: Record<string, string> = {};
  if (challenge.id === "internal-external-css") {
    files["css/estilos.css"] = challenge.expectedCss ?? "";
  } else if (!html.includes("<html")) {
    html = `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">${challenge.expectedCss ? `<style>${challenge.expectedCss}</style>` : ""}</head><body>${html}</body></html>`;
  }
  files["index.html"] = html;
  if (challenge.id === "multi-page") {
    files["cursos.html"] = `<!doctype html><html lang="es"><head><meta charset="UTF-8"><title>Cursos</title></head><body><h1>Cursos</h1><p>Una página adicional dentro de la referencia.</p><a href="index.html">Volver a Inicio</a></body></html>`;
    files["contacto.html"] = `<!doctype html><html lang="es"><head><meta charset="UTF-8"><title>Contacto</title></head><body><h1>Contacto</h1><p>Esta página demuestra los enlaces multipágina.</p><a href="index.html">Volver a Inicio</a></body></html>`;
  }
  if (challenge.id === "image-banner" || challenge.id === "bootstrap-card") {
    files["img/banner.svg"] = bannerSvg("CodeLan · crea y aprende", "#5572ee", "#13c7a3");
  }
  const folders = [...new Set(Object.keys(files).flatMap((path) => path.includes("/") ? [path.slice(0, path.lastIndexOf("/"))] : []))];
  return {
    id: `reference-${challenge.id}`,
    name: "Vista de referencia",
    files,
    folders,
    libraries: challenge.id === "bootstrap-card" ? ["bootstrap"] : [],
    createdAt: 0,
    updatedAt: 0,
  };
}

export function ChallengesPanel({
  challenges, challenge, project, completedChallenges, hintsUnlocked, previousScore,
  evaluation, geminiEnabled, online, mentorBusy, mentorResponse, mentorError,
  onSelect, onUnlockHint, onStart, onEvaluate, onGenerate, onAnalyze,
}: ChallengesPanelProps) {
  const referenceFrameRef = useRef<HTMLIFrameElement>(null);
  const [referencePath, setReferencePath] = useState("index.html");
  const [referenceSearch, setReferenceSearch] = useState("");
  const [referencePostData, setReferencePostData] = useState<Record<string, string>>({});
  const referenceProject = useMemo(() => makeReferenceProject(challenge), [challenge]);
  const referenceSrcDoc = useMemo(() => buildPreviewDocument(referenceProject, {
    filePath: referenceProject.files[referencePath] ? referencePath : "index.html",
    getData: Object.fromEntries(new URLSearchParams(referenceSearch).entries()),
    postData: referencePostData,
  }), [referenceProject, referencePath, referenceSearch, referencePostData]);
  const completionPercent = Math.round((completedChallenges.length / Math.max(challenges.length, 1)) * 100);

  useEffect(() => {
    setReferencePath("index.html");
    setReferenceSearch("");
    setReferencePostData({});
  }, [challenge.id]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== referenceFrameRef.current?.contentWindow || event.data?.source !== "codelan-preview") return;
      const data = event.data as { type?: string; path?: string; search?: string; method?: string; values?: Record<string, string> };
      if (data.type === "navigate" && data.path && referenceProject.files[data.path]) {
        setReferencePath(data.path);
        setReferenceSearch(data.search ?? "");
        setReferencePostData({});
      }
      if (data.type === "submit" && data.path && referenceProject.files[data.path]) {
        setReferencePath(data.path);
        setReferenceSearch(data.search ?? "");
        setReferencePostData(data.method === "post" ? data.values ?? {} : {});
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [referenceProject]);

  const challengePosition = Math.max(0, challenges.findIndex(({ id }) => id === challenge.id));
  const unlockedCount = Math.min(challenge.hints.length, Math.max(0, hintsUnlocked));

  return <section className="challenges-layout" aria-labelledby="challenge-title" data-testid="panel-challenges">
    <div className="challenges-heading">
      <div>
        <div className="section-eyebrow"><Target size={13} /> Práctica guiada</div>
        <h1 id="challenge-title">Retos de código</h1>
        <p>Diez prácticas offline con pistas, una vista objetivo y evaluación automática.</p>
      </div>
      <div className="challenge-progress" data-testid="status-challenge-progress">
        <strong>{completedChallenges.length}<span> / {challenges.length}</span></strong>
        <span>completados</span>
        <div className="progress-track"><i style={{ width: `${completionPercent}%` }} /></div>
      </div>
    </div>

    <div className="challenge-select-row">
      <button type="button" className="button icon challenge-stepper" aria-label="Reto anterior" onClick={() => onSelect(challenges[(challengePosition + challenges.length - 1) % challenges.length].id)} data-testid="button-previous-challenge"><ChevronLeft size={17} /></button>
      <label className="visually-hidden" htmlFor="challenge-select">Elige un reto</label>
      <select id="challenge-select" className="challenge-select" value={challenge.id} onChange={(event) => onSelect(event.target.value)} data-testid="select-challenge">
        {challenges.map((item, index) => <option key={item.id} value={item.id}>{String(index + 1).padStart(2, "0")} · {item.title}{item.id.startsWith("gemini-") ? " · Mentor" : ""}</option>)}
      </select>
      <button type="button" className="button icon challenge-stepper" aria-label="Reto siguiente" onClick={() => onSelect(challenges[(challengePosition + 1) % challenges.length].id)} data-testid="button-next-challenge"><ChevronRight size={17} /></button>
      {completedChallenges.includes(challenge.id) && <span className="challenge-completed"><Check size={14} /> Superado</span>}
    </div>

    <div className="challenge-workbench">
      <article className="challenge-instructions">
        <div className="challenge-kicker">
          <span>{challenge.category}</span>
          <span className={`difficulty-pill difficulty-${challenge.difficulty === "Inicial" ? "easy" : "medium"}`}>{challenge.difficulty}</span>
          {challenge.id.startsWith("gemini-") && <span className="ai-pill"><Sparkles size={11} /> Mentor IA</span>}
        </div>
        <h2>{challenge.title}</h2>
        <p className="challenge-prompt">{challenge.prompt}</p>
        {evaluation && <div className={`evaluation-card ${evaluation.score >= 80 ? "evaluation-good" : ""}`} data-testid="card-challenge-score">
          <div className="evaluation-score"><strong>{evaluation.score}%</strong><span>coincidencia funcional</span></div>
          <div className="evaluation-score visual-score"><strong>{evaluation.visualSimilarity}%</strong><span>similitud de estilos</span></div>
          <p>Evaluación local basada en patrones y propiedades CSS; no es una comparación píxel a píxel.</p>
          <div className="evaluation-feedback">
            {evaluation.feedback.slice(0, 4).map((feedback, index) => <div key={`${challenge.id}-feedback-${index}`}><span>{index === 0 && evaluation.score >= 80 ? <Check size={13} /> : <CircleHelp size={13} />}</span>{feedback}</div>)}
          </div>
        </div>}
        {!evaluation && previousScore !== undefined && <p className="previous-score">Mejor puntuación guardada: <strong>{previousScore}%</strong></p>}

        <div className="hint-section">
          <div className="hint-title"><Lightbulb size={15} /> Pistas progresivas <span>{unlockedCount}/{challenge.hints.length}</span></div>
          {challenge.hints.map((hint, index) => <div className={`hint-row ${index < unlockedCount ? "hint-open" : "hint-locked"}`} key={`${challenge.id}-hint-${index}`}>
            <span className="hint-index">{index < unlockedCount ? <Check size={12} /> : index + 1}</span>
            <span>{index < unlockedCount ? hint : "Pista bloqueada: prueba resolverla antes de desbloquearla."}</span>
          </div>)}
          <button type="button" className="button hint-unlock" onClick={onUnlockHint} disabled={unlockedCount >= challenge.hints.length} data-testid="button-unlock-hint">
            <Lightbulb size={14} /> {unlockedCount >= challenge.hints.length ? "Todas las pistas desbloqueadas" : `Desbloquear pista ${unlockedCount + 1}`}
          </button>
        </div>

        <div className="challenge-actions">
          <button type="button" className="button primary" onClick={onStart} data-testid="button-start-challenge"><Code2 size={14} /> Abrir reto en un proyecto nuevo</button>
          <button type="button" className="button" onClick={onEvaluate} data-testid="button-evaluate-challenge"><Check size={14} /> Evaluar mi código</button>
        </div>
        <div className="mentor-card">
          <div className="mentor-title"><Sparkles size={15} /> Mentor Gemini <span>{geminiEnabled && online ? "Disponible" : "Opcional"}</span></div>
          <p>{!geminiEnabled ? "Añade tu clave en Ajustes para generar prácticas y recibir recomendaciones con IA." : !online ? "Sin conexión: los retos y el evaluador offline siguen disponibles." : "Tu clave se envía directamente a Google solo cuando pides ayuda. CodeLan nunca recibe la clave."}</p>
          <div className="mentor-buttons">
            <button type="button" className="button" onClick={onGenerate} disabled={!geminiEnabled || !online || mentorBusy} data-testid="button-generate-challenge"><Sparkles size={13} /> Generar reto</button>
            <button type="button" className="button" onClick={onAnalyze} disabled={!geminiEnabled || !online || mentorBusy} data-testid="button-analyze-code">{mentorBusy ? <LoaderCircle size={13} className="spin" /> : <Target size={13} />} Analizar mi código</button>
          </div>
          {mentorError && <div className="mentor-message mentor-error" role="alert">{mentorError}</div>}
          {mentorResponse && <div className="mentor-message" data-testid="text-mentor-response">{mentorResponse}</div>}
        </div>
      </article>

      <aside className="reference-card" aria-label="Vista esperada">
        <div className="reference-heading">
          <div><span className="reference-icon"><Target size={14} /></span><div><strong>Vista objetivo</strong><small>La solución permanece oculta</small></div></div>
          <button type="button" className="button icon subtle reference-refresh" title="Restablecer vista objetivo" aria-label="Restablecer vista objetivo" onClick={() => { setReferencePath("index.html"); setReferenceSearch(""); setReferencePostData({}); }} data-testid="button-reset-reference"><ExternalLink size={14} /></button>
        </div>
        <div className="reference-stage">
          <ReferencePreview srcDoc={referenceSrcDoc} frameRef={referenceFrameRef} />
        </div>
        <div className="reference-note"><CircleHelp size={13} /> Pasa el cursor y prueba los enlaces o botones. El código de referencia no aparece en el editor.</div>
      </aside>
    </div>
  </section>;
}

