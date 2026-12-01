export type ThemeName = "dark" | "dracula" | "monokai";
export type PreviewMode = "float" | "split" | "full";
export type DeviceSize = "mobile" | "tablet" | "desktop";
export type ActivityTab = "console" | "problems";

export interface Project {
  id: string;
  name: string;
  files: Record<string, string>;
  folders: string[];
  libraries: string[];
  createdAt: number;
  updatedAt: number;
}

export interface ChallengeRule {
  kind: "html" | "css" | "js" | "php";
  pattern: string;
  weight: number;
  message: string;
  minMatches?: number;
  requiredFiles?: string[];
  requiredLibraries?: string[];
  requiresLocalImage?: boolean;
  requiredForCompletion?: boolean;
}

export interface Challenge {
  id: string;
  title: string;
  category: string;
  difficulty: "Inicial" | "Intermedio";
  prompt: string;
  hints: string[];
  rules: ChallengeRule[];
  expectedHtml: string;
  expectedCss?: string;
  starterFiles: Record<string, string>;
}

export interface AppSettings {
  activeProjectId: string;
  theme: ThemeName;
  fontSize: number;
  autocomplete: boolean;
  sidebarOpen: boolean;
  previewMode: PreviewMode;
  deviceSize: DeviceSize;
  activeChallengeId: string;
  geminiKey: string;
  activePanel: "files" | "challenges" | "settings";
  terminalOpen: boolean;
  activeBottomTab: ActivityTab;
}

export interface StoredWorkspace {
  projects: Project[];
  settings: AppSettings;
  completedChallenges: string[];
  unlockedHints: Record<string, number>;
  challengeScores?: Record<string, number>;
  customChallenges?: Challenge[];
}

export const DEFAULT_SETTINGS: AppSettings = {
  activeProjectId: "",
  theme: "dark",
  fontSize: 14,
  autocomplete: true,
  sidebarOpen: true,
  previewMode: "split",
  deviceSize: "desktop",
  activeChallengeId: "four-panels",
  geminiKey: "",
  activePanel: "files",
  terminalOpen: true,
  activeBottomTab: "console",
};

const basicHtml = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Mi primera página</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 0; padding: 32px; background: #f5f7fb; color: #1f2937; }
    main { max-width: 720px; margin: 0 auto; }
    h1 { color: #4568dc; }
    .card { padding: 24px; background: white; border-radius: 16px; box-shadow: 0 8px 28px #1f29371a; }
  </style>
</head>
<body>
  <main>
    <div class="card">
      <h1>¡Hola, CodeLan!</h1>
      <p>Edita este archivo y pulsa <strong>Ejecutar</strong> para ver el resultado.</p>
      <img src="img/banner.svg" alt="Banner de práctica" width="100%">
    </div>
  </main>
</body>
</html>`;

const modularHtml = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Proyecto modular</title>
  <link rel="stylesheet" href="css/estilos.css">
</head>
<body>
  <main class="contenedor">
    <section class="tarjeta">
      <img src="img/banner.svg" alt="Banner del proyecto">
      <h1>Diseño por componentes</h1>
      <p>HTML y CSS viven en archivos separados.</p>
      <a class="boton" href="acerca.html">Conoce el proyecto</a>
    </section>
  </main>
</body>
</html>`;

const stylesCss = `:root { font-family: system-ui, sans-serif; color: #172033; background: #f4f7ff; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; }
.contenedor { max-width: 760px; margin: 48px auto; padding: 20px; }
.tarjeta { overflow: hidden; border-radius: 18px; background: #fff; box-shadow: 0 14px 38px #25345b20; }
.tarjeta img { width: 100%; display: block; }
.tarjeta h1, .tarjeta p { margin: 18px 24px; }
.boton { display: inline-block; margin: 4px 24px 24px; padding: 12px 18px; border-radius: 9px; background: #526bea; color: white; text-decoration: none; }`;

const multipageLogin = `<!doctype html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Iniciar sesión</title><link rel="stylesheet" href="css/estilos.css"></head>
<body><main class="contenedor"><h1>Inicia sesión</h1><table><tr><td><label for="correo">Correo</label></td><td><input id="correo" type="email" placeholder="tu@correo.com"></td></tr><tr><td><label for="clave">Contraseña</label></td><td><input id="clave" type="password"></td></tr><tr><td colspan="2"><button onclick="alert('¡Formulario listo para conectar!')">Entrar</button></td></tr></table><p>¿No tienes cuenta? <a href="registro.html">Regístrate</a></p></main></body></html>`;

const multipageRegister = `<!doctype html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Crear cuenta</title><link rel="stylesheet" href="css/estilos.css"></head>
<body><main class="contenedor"><h1>Crea tu cuenta</h1><p>Completa el formulario de práctica.</p><label>Nombre <input placeholder="Tu nombre"></label><br><br><label>Correo <input type="email"></label><br><br><label>Contraseña <input type="password"></label><br><br><button onclick="alert('¡Registro de práctica completado!')">Crear cuenta</button><p>¿Ya tienes cuenta? <a href="login.html">Inicia sesión</a></p></main></body></html>`;

const multipageHome = `<!doctype html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Inicio</title><link rel="stylesheet" href="css/estilos.css"></head>
<body><main class="contenedor"><h1>Bienvenido a tu espacio</h1><p>Tu proyecto multipágina está conectado.</p><nav><a href="login.html">Iniciar sesión</a> · <a href="registro.html">Crear cuenta</a></nav><img src="img/banner.svg" alt="Banner" width="100%"></main></body></html>`;

const jsPractice = `<!doctype html>
<html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Práctica JS y PHP</title><link rel="stylesheet" href="css/estilos.css"></head>
<body><main class="contenedor"><h1>Laboratorio interactivo</h1><p id="saludo">Pulsa el botón para probar el DOM.</p><button id="cambiar">Cambiar mensaje</button><h2>PHP simulado</h2><p><?php $nombre = "CodeLan"; echo "Hola, " . $nombre . "!"; ?></p><script src="js/app.js"></script></main></body></html>`;

export const BUILT_IN_TEMPLATES: Record<string, Omit<Project, "id" | "createdAt" | "updatedAt">> = {
  basic: {
    name: "Proyecto básico",
    files: { "index.html": basicHtml, "img/banner.svg": bannerSvg("Mi primer proyecto", "#5572ee", "#13c7a3") },
    folders: ["img"],
    libraries: [],
  },
  modular: {
    name: "Proyecto modular",
    files: {
      "index.html": modularHtml,
      "acerca.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Acerca</title><link rel="stylesheet" href="css/estilos.css"></head><body><main class="contenedor"><section class="tarjeta"><h1>Sobre el proyecto</h1><p>Esta página también reutiliza la hoja de estilos.</p><a class="boton" href="index.html">Volver</a></section></main></body></html>`,
      "css/estilos.css": stylesCss,
      "img/banner.svg": bannerSvg("HTML + CSS", "#5572ee", "#13c7a3"),
    },
    folders: ["css", "img"],
    libraries: [],
  },
  multipage: {
    name: "Sistema multipágina",
    files: { "index.html": multipageHome, "login.html": multipageLogin, "registro.html": multipageRegister, "css/estilos.css": stylesCss, "img/banner.svg": bannerSvg("Tu espacio web", "#8458ee", "#ff8f62") },
    folders: ["css", "img"],
    libraries: [],
  },
  bootstrap: {
    name: "Bootstrap 5 offline",
    files: {
      "index.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Bootstrap sin conexión</title></head><body><main class="container py-5"><div class="row justify-content-center"><div class="col-md-8"><div class="card shadow border-0"><div class="card-body p-5"><span class="badge text-bg-success mb-3">Bootstrap 5 · offline</span><h1 class="display-5 fw-bold">Una base para crear</h1><p class="lead">Este proyecto carga Bootstrap desde el paquete local, sin CDN.</p><button class="btn btn-primary" onclick="console.log('Bootstrap funciona sin conexión')">Probar botón</button></div></div></div></div></main></body></html>`,
    },
    folders: [],
    libraries: ["bootstrap"],
  },
  practice: {
    name: "Práctica JS y PHP",
    files: { "index.html": jsPractice, "css/estilos.css": stylesCss, "js/app.js": `document.querySelector("#cambiar")?.addEventListener("click", () => { document.querySelector("#saludo").textContent = "¡JavaScript modificó el DOM!"; console.log("Botón interactivo"); });` },
    folders: ["css", "js"],
    libraries: [],
  },
};

export const CHALLENGES: Challenge[] = [
  {
    id: "four-panels", title: "Cuatro paneles", category: "HTML + CSS", difficulty: "Inicial",
    prompt: "Crea cuatro paneles iguales en una cuadrícula 2 × 2, con fondo lavanda, espacio entre ellos y un título en cada uno.",
    hints: ["Usa cuatro elementos <div> dentro de un contenedor.", "CSS Grid puede colocar dos columnas con `grid-template-columns: repeat(2, 1fr)`.", "Añade `gap`, un color de fondo y `padding` para reproducir el aspecto."],
    rules: [
      { kind: "html", pattern: "<div\\b", minMatches: 4, requiredForCompletion: true, weight: 25, message: "Añade los cuatro elementos div de los paneles." },
      { kind: "html", pattern: "Panel", minMatches: 4, requiredForCompletion: true, weight: 15, message: "Cada uno de los cuatro paneles necesita un título visible." },
      { kind: "css", pattern: "grid-template-columns\\s*:\\s*repeat\\(\\s*2\\s*,\\s*1fr\\s*\\)", weight: 25, message: "Define dos columnas iguales con CSS Grid." },
      { kind: "css", pattern: "gap\\s*:", weight: 15, message: "Añade separación entre paneles usando gap." },
      { kind: "css", pattern: "background(-color)?\\s*:", weight: 10, message: "Aplica un color de fondo a los paneles." },
      { kind: "css", pattern: "padding\\s*:", weight: 10, message: "Da espacio interior a los paneles." },
    ],
    expectedHtml: `<main class="grid"><div>Panel uno</div><div>Panel dos</div><div>Panel tres</div><div>Panel cuatro</div></main>`,
    expectedCss: `body{margin:0;padding:32px;background:#f5f3ff;font-family:system-ui}.grid{max-width:640px;margin:auto;display:grid;grid-template-columns:repeat(2,1fr);gap:16px}.grid div{min-height:120px;padding:20px;background:#c4b5fd;border-radius:14px;color:#312e81;font-weight:700}`,
    starterFiles: { "index.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cuatro paneles</title><style>/* Escribe aquí tus estilos */</style></head><body><main class="grid"><!-- Crea tus cuatro paneles --></main></body></html>` },
  },
  {
    id: "flexbox", title: "Alinea con Flexbox", category: "CSS", difficulty: "Inicial",
    prompt: "Arma una barra con tres elementos alineados en una sola fila y distribuidos con el mismo espacio entre sí.",
    hints: ["Coloca los elementos dentro de un único contenedor.", "Usa `display: flex` en el contenedor.", "Prueba `justify-content: space-between` y `align-items: center`."],
    rules: [
      { kind: "html", pattern: "<(?:a|span|li)\\b", minMatches: 3, requiredForCompletion: true, weight: 20, message: "Incluye tres elementos dentro de la barra." },
      { kind: "html", pattern: "Inicio", weight: 15, message: "Incluye el elemento Inicio." },
      { kind: "html", pattern: "Cursos", weight: 15, message: "Incluye el elemento Cursos." },
      { kind: "html", pattern: "Perfil", weight: 15, message: "Incluye el elemento Perfil." },
      { kind: "css", pattern: "display\\s*:\\s*flex", requiredForCompletion: true, weight: 20, message: "Activa Flexbox en el contenedor." },
      { kind: "css", pattern: "space-between", requiredForCompletion: true, weight: 15, message: "Distribuye los elementos con espacio entre ellos." },
    ],
    expectedHtml: `<nav class="nav"><span>Inicio</span><span>Cursos</span><span>Perfil</span></nav>`,
    expectedCss: `body{font-family:system-ui;background:#f0fdfa;padding:30px}.nav{display:flex;justify-content:space-between;align-items:center;padding:22px 28px;background:white;border-radius:14px;color:#0f766e;font-weight:700}`,
    starterFiles: { "index.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Flexbox</title><style>/* Prueba Flexbox aquí */</style></head><body><nav class="nav"><span>Inicio</span><span>Cursos</span><span>Perfil</span></nav></body></html>` },
  },
  {
    id: "css-grid", title: "Cuadrícula de cursos", category: "CSS Grid", difficulty: "Intermedio",
    prompt: "Muestra tres tarjetas de cursos en una cuadrícula adaptable; cada tarjeta lleva un título y una breve descripción.",
    hints: ["Crea tres tarjetas dentro de un contenedor común.", "Activa `display: grid` en ese contenedor.", "Combina `repeat(auto-fit, minmax(...))` con `gap` para que la cuadrícula se adapte."],
    rules: [
      { kind: "html", pattern: "<article\\b|class=[\"'][^\"']*card", minMatches: 3, requiredForCompletion: true, weight: 20, message: "Crea tres tarjetas o bloques semánticos para los cursos." },
      { kind: "html", pattern: "HTML", weight: 15, message: "Incluye el curso de HTML." },
      { kind: "html", pattern: "CSS", weight: 15, message: "Incluye el curso de CSS." },
      { kind: "html", pattern: "JavaScript", weight: 15, message: "Incluye el curso de JavaScript." },
      { kind: "css", pattern: "display\\s*:\\s*grid", requiredForCompletion: true, weight: 15, message: "Configura CSS Grid en el contenedor." },
      { kind: "css", pattern: "gap\\s*:", weight: 10, message: "Añade espacio entre tarjetas." },
      { kind: "css", pattern: "minmax|auto-fit|auto-fill", weight: 10, message: "Haz que las columnas se adapten al ancho disponible." },
    ],
    expectedHtml: `<main class="grid"><article><h2>HTML</h2><p>La estructura de la web.</p></article><article><h2>CSS</h2><p>Estilos y composición visual.</p></article><article><h2>JavaScript</h2><p>Interacciones y comportamiento.</p></article></main>`,
    expectedCss: `body{font-family:system-ui;background:#eef2ff;padding:28px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:18px;max-width:840px;margin:auto}article{padding:24px;background:white;border:1px solid #dbe3ff;border-radius:16px;box-shadow:0 8px 20px #27325c12}h2{color:#4658c8}`,
    starterFiles: { "index.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Cursos</title><style>/* Crea una cuadrícula adaptable */</style></head><body><main class="grid"><!-- Añade tres tarjetas aquí --></main></body></html>` },
  },
  {
    id: "login-table", title: "Formulario en tabla", category: "HTML", difficulty: "Inicial",
    prompt: "Diseña un formulario de inicio de sesión ordenado con una tabla que alinee las etiquetas, el correo, la contraseña y el botón.",
    hints: ["Usa <form> para agrupar los campos.", "Una tabla con filas y celdas alinea las etiquetas junto a sus controles.", "No olvides que cada etiqueta debe estar vinculada al id de su campo."],
    rules: [
      { kind: "html", pattern: "<table", requiredForCompletion: true, weight: 25, message: "Utiliza una tabla para ordenar el formulario." },
      { kind: "html", pattern: "<form", requiredForCompletion: true, weight: 20, message: "Agrupa los controles en un formulario." },
      { kind: "html", pattern: "type=[\"']email", requiredForCompletion: true, weight: 15, message: "Incluye un campo de correo electrónico." },
      { kind: "html", pattern: "type=[\"']password", requiredForCompletion: true, weight: 15, message: "Incluye un campo de contraseña." },
      { kind: "html", pattern: "submit|Entrar|Iniciar sesión", weight: 15, message: "Añade una acción visible para iniciar sesión." },
      { kind: "html", pattern: "<label\\b", minMatches: 2, weight: 10, message: "Asocia una etiqueta accesible con cada campo." },
    ],
    expectedHtml: `<section class="box"><h1>Bienvenido de nuevo</h1><p>Ingresa a tu cuenta</p><form onsubmit="event.preventDefault();event.stopPropagation();document.querySelector('#login-status').textContent='Datos recibidos';"><table><tr><td><label>Correo</label></td><td><input type="email" placeholder="nombre@correo.com"></td></tr><tr><td><label>Contraseña</label></td><td><input type="password" placeholder="••••••••"></td></tr><tr><td colspan="2"><button type="submit">Iniciar sesión</button></td></tr></table></form><p id="login-status" aria-live="polite"></p></section>`,
    expectedCss: `body{font:16px system-ui;background:#edf3ff;padding:32px}.box{max-width:520px;margin:40px auto;background:white;padding:36px;border-radius:18px;box-shadow:0 12px 35px #33558c20}input{padding:12px;border:1px solid #cbd5e1;border-radius:8px}td{padding:8px}button{margin-top:12px;padding:12px 20px;background:#365bd6;color:white;border:0;border-radius:9px}`,
    starterFiles: { "index.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Formulario de acceso</title><style>/* Diseña tu formulario aquí */</style></head><body><!-- Crea un formulario con una tabla --></body></html>` },
  },
  {
    id: "multi-page", title: "Navegación multipágina", category: "HTML", difficulty: "Inicial",
    prompt: "Construye una navegación con enlaces a tres archivos reales del proyecto: Inicio, Cursos y Contacto.",
    hints: ["Crea cada página HTML como un archivo separado.", "Los href relativos deben coincidir exactamente con los nombres de tus archivos.", "Prueba los enlaces en la vista previa para comprobar la navegación multipágina."],
    rules: [
      { kind: "html", pattern: "<nav", requiredForCompletion: true, weight: 20, message: "Usa una región de navegación." },
      { kind: "html", pattern: "href=[\"'](?:\\./)?index\\.html", requiredFiles: ["index.html"], requiredForCompletion: true, weight: 20, message: "Incluye un enlace funcional a index.html." },
      { kind: "html", pattern: "href=[\"'](?:\\./)?cursos\\.html", requiredFiles: ["cursos.html"], requiredForCompletion: true, weight: 20, message: "Incluye un enlace a cursos.html y crea esa página." },
      { kind: "html", pattern: "href=[\"'](?:\\./)?contacto\\.html", requiredFiles: ["contacto.html"], requiredForCompletion: true, weight: 20, message: "Incluye un enlace a contacto.html y crea esa página." },
      { kind: "html", pattern: "<main", weight: 10, message: "Agrupa el contenido principal dentro de main." },
      { kind: "html", pattern: "Inicio", weight: 10, message: "El menú debe mostrar Inicio." },
    ],
    expectedHtml: `<header class="header"><strong>Mi sitio</strong><nav><a href="index.html">Inicio</a><a href="cursos.html">Cursos</a><a href="contacto.html">Contacto</a></nav></header><main><h1>Bienvenido</h1><p>Explora el contenido de cada sección.</p></main>`,
    expectedCss: `body{margin:0;font-family:system-ui;color:#172033}.header{padding:18px 7%;display:flex;align-items:center;justify-content:space-between;background:#202944;color:white}.header nav{display:flex;gap:24px}.header a{color:#b8c8ff;text-decoration:none}main{padding:60px 8%;background:#f4f6fc;min-height:60vh}`,
    starterFiles: { "index.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mi sitio</title><style>/* Estiliza tu navegación */</style></head><body><!-- Añade los enlaces a tus páginas --></body></html>`, "cursos.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><title>Cursos</title></head><body><h1>Cursos</h1></body></html>`, "contacto.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><title>Contacto</title></head><body><h1>Contacto</h1></body></html>` },
  },
  {
    id: "bootstrap-card", title: "Tarjeta Bootstrap", category: "Bootstrap 5", difficulty: "Inicial",
    prompt: "Crea una tarjeta de perfil con nombre, descripción, imagen y un botón usando clases de Bootstrap 5, disponible sin conexión.",
    hints: ["Activa Bootstrap 5 en el panel de bibliotecas del proyecto.", "Combina las clases `card`, `card-body` y `btn`.", "Usa `container`, `shadow` y utilidades de espaciado para completar la presentación."],
    rules: [
      { kind: "html", pattern: "class=[\"'][^\"']*card", requiredLibraries: ["bootstrap"], requiredForCompletion: true, weight: 25, message: "Activa Bootstrap y aplica la clase card." },
      { kind: "html", pattern: "card-body", requiredForCompletion: true, weight: 20, message: "Organiza el contenido en card-body." },
      { kind: "html", pattern: "class=[\"'][^\"']*btn", requiredForCompletion: true, weight: 20, message: "Usa el estilo btn de Bootstrap en el botón." },
      { kind: "html", pattern: "<img", weight: 15, message: "Incluye una imagen en el perfil." },
      { kind: "html", pattern: "perfil|desarrollador|estudiante", weight: 10, message: "Incluye una descripción del perfil." },
      { kind: "html", pattern: "container", weight: 10, message: "Usa un contenedor para limitar el contenido." },
    ],
    expectedHtml: `<div class="container py-5"><article class="card mx-auto shadow" style="max-width:420px"><img src="img/banner.svg" class="card-img-top" alt="Perfil"><div class="card-body"><h2 class="card-title">Alex Rivera</h2><p class="card-text">Estudiante y futuro desarrollador web.</p><button class="btn btn-primary" type="button" onclick="this.textContent='¡Gracias, Alex!'">Ver proyectos</button></div></article></div>`,
    starterFiles: { "index.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Perfil</title></head><body><!-- Crea una tarjeta de perfil con Bootstrap --></body></html>` },
  },
  {
    id: "dom-interaction", title: "Interacción con el DOM", category: "JavaScript", difficulty: "Intermedio",
    prompt: "Crea un botón que cambie un mensaje en pantalla al pulsarlo y muestre una respuesta clara en la consola.",
    hints: ["Asigna un id al mensaje y otro al botón.", "Usa `document.querySelector` para seleccionar ambos elementos.", "Conecta un evento `click` con `addEventListener` y actualiza `textContent`."],
    rules: [
      { kind: "html", pattern: "<button", requiredForCompletion: true, weight: 15, message: "Añade un botón interactivo." },
      { kind: "html", pattern: "id=[\"'][^\"']+", weight: 15, message: "Asigna un id a los elementos que actualizarás." },
      { kind: "js", pattern: "addEventListener\\s*\\(", requiredForCompletion: true, weight: 25, message: "Escucha el evento click con addEventListener." },
      { kind: "js", pattern: "textContent|innerHTML", requiredForCompletion: true, weight: 20, message: "Cambia el contenido de un elemento del DOM." },
      { kind: "js", pattern: "console\\.log", weight: 15, message: "Registra una confirmación en la consola." },
      { kind: "js", pattern: "querySelector|getElementById", weight: 10, message: "Selecciona los elementos desde el DOM." },
    ],
    expectedHtml: `<section class="box"><h1>Saludo interactivo</h1><p id="mensaje">El mensaje cambiará al pulsar el botón.</p><button id="cambiar">Cambiar mensaje</button></section><script>document.querySelector("#cambiar")?.addEventListener("click",()=>{document.querySelector("#mensaje").textContent="¡El DOM respondió al clic!";console.log("Interacción de referencia");});</script>`,
    expectedCss: `body{font-family:system-ui;background:#ecfeff;padding:36px}.box{max-width:600px;margin:30px auto;padding:32px;background:white;border-radius:18px;box-shadow:0 12px 30px #0e749020}button{padding:12px 18px;background:#0e7490;color:white;border:0;border-radius:9px;cursor:pointer}`,
    starterFiles: { "index.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DOM</title><style>body{font-family:system-ui;padding:32px}</style></head><body><!-- Añade mensaje y botón --><script>// Escribe aquí la interacción</script></body></html>` },
  },
  {
    id: "php-logic", title: "Lógica básica en PHP", category: "PHP", difficulty: "Inicial",
    prompt: "Practica variables PHP: crea un arreglo de nombres, recórrelo y muestra un saludo para cada persona.",
    hints: ["Declara el arreglo con una variable como `$nombres = [...]`.", "Empieza con `foreach ($nombres as $nombre)`.", "Usa `echo` para combinar texto con cada nombre."],
    rules: [
      { kind: "php", pattern: "\\$[a-zA-Z_][\\w]*\\s*=", requiredForCompletion: true, weight: 25, message: "Declara una variable de PHP." },
      { kind: "php", pattern: "\\[[^\\]]+,", requiredForCompletion: true, weight: 15, message: "Crea un arreglo con varios valores." },
      { kind: "php", pattern: "foreach\\s*\\(", requiredForCompletion: true, weight: 25, message: "Recorre el arreglo con foreach." },
      { kind: "php", pattern: "echo\\s+", requiredForCompletion: true, weight: 25, message: "Imprime cada saludo con echo, incluso si está dentro del bucle." },
      { kind: "php", pattern: "Ana|Luis|Marta|CodeLan", weight: 10, message: "Prueba el saludo con nombres de ejemplo." },
    ],
    expectedHtml: `<section class="box"><h1>Saludos</h1><ul><li>¡Hola, Ana!</li><li>¡Hola, Luis!</li><li>¡Hola, Marta!</li></ul></section>`,
    expectedCss: `body{font:17px system-ui;background:#f0fdf4;padding:32px}.box{max-width:520px;margin:30px auto;background:white;padding:28px;border-radius:16px;border-left:6px solid #22a867;box-shadow:0 12px 30px #164e3520}h1{color:#166534}`,
    starterFiles: { "index.php": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PHP básico</title><style>/* Estilos para los saludos */</style></head><body><main class="box"><h1>Saludos</h1><?php\n// Declara el arreglo y saluda a cada persona\n?></main></body></html>` },
  },
  {
    id: "internal-external-css", title: "CSS interno y externo", category: "HTML + CSS", difficulty: "Inicial",
    prompt: "Construye una ficha de presentación: utiliza una hoja CSS externa para el diseño base y un estilo interno para el título.",
    hints: ["Guarda el diseño general en css/estilos.css.", "Enlaza el archivo con una etiqueta <link> en el head.", "Añade un bloque <style> interno para personalizar el color o subrayado del h1."],
    rules: [
      { kind: "html", pattern: "<link[^>]+\\.css", requiredFiles: ["css/estilos.css"], requiredForCompletion: true, weight: 25, message: "Enlaza y crea una hoja de estilos externa." },
      { kind: "html", pattern: "<style", requiredForCompletion: true, weight: 20, message: "Añade una regla CSS interna." },
      { kind: "html", pattern: "<h1", weight: 15, message: "Incluye un título principal." },
      { kind: "css", pattern: "background(-color)?\\s*:", weight: 15, message: "Aplica un color de fondo." },
      { kind: "css", pattern: "border-radius\\s*:", weight: 15, message: "Redondea las esquinas de la ficha." },
      { kind: "css", pattern: "padding\\s*:", weight: 10, message: "Añade espacio interior a la ficha." },
    ],
    expectedHtml: `<link rel="stylesheet" href="css/estilos.css"><style>h1{color:#6b4ce6;text-decoration:underline;text-decoration-color:#bdabff}</style><main class="ficha"><h1>Mi perfil</h1><p>Aprendiendo a crear experiencias web.</p></main>`,
    expectedCss: `body{font-family:system-ui;background:#f5f3ff;padding:32px}.ficha{max-width:620px;margin:30px auto;padding:30px;background:white;border-radius:18px;box-shadow:0 12px 34px #48319018}`,
    starterFiles: { "index.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mi perfil</title><link rel="stylesheet" href="css/estilos.css"><style>/* Un estilo interno para el título */</style></head><body><main class="ficha"><h1>Mi perfil</h1><p>Aprendiendo a crear experiencias web.</p></main></body></html>`, "css/estilos.css": `/* Estilos externos de la ficha */` },
  },
  {
    id: "image-banner", title: "Banner personalizable", category: "HTML + CSS", difficulty: "Intermedio",
    prompt: "Crea una portada con una imagen local, un título superpuesto o cercano y un botón de llamada a la acción.",
    hints: ["Guarda el banner dentro de img/ o usa el generador SVG del explorador.", "Añade un <img> con texto alternativo descriptivo.", "Combina la imagen con un título y un botón accesible."],
    rules: [
      { kind: "html", pattern: "<img\\b[^>]*\\bsrc\\s*=[\"']img/", requiresLocalImage: true, requiredForCompletion: true, weight: 30, message: "Carga desde img/ una imagen que exista en el proyecto." },
      { kind: "html", pattern: "<h1", requiredForCompletion: true, weight: 20, message: "Añade un título principal a la portada." },
      { kind: "html", pattern: "<button|class=[\"'][^\"']*btn", requiredForCompletion: true, weight: 20, message: "Incluye una llamada a la acción." },
      { kind: "html", pattern: "alt=[\"'][^\"']+", weight: 15, message: "Describe la imagen con un texto alternativo." },
      { kind: "css", pattern: "display\\s*:\\s*(flex|grid)", weight: 15, message: "Usa Flexbox o Grid para colocar el contenido." },
    ],
    expectedHtml: `<section class="hero"><img src="img/banner.svg" alt="Banner creativo"><div><p class="eyebrow">APRENDE · CREA · COMPARTE</p><h1>Tu próxima idea empieza aquí</h1><button onclick="this.textContent='¡Vamos!'">Explorar</button></div></section>`,
    expectedCss: `body{font-family:system-ui;background:#121735;padding:28px}.hero{display:grid;gap:16px;max-width:840px;margin:30px auto;background:#202a58;border-radius:20px;overflow:hidden;color:white}.hero img{width:100%;display:block}.hero div{padding:26px}.eyebrow{color:#68e0cb;letter-spacing:.16em;font-size:12px}h1{font-size:clamp(28px,5vw,46px);margin:10px 0 18px}button{padding:12px 20px;border:0;border-radius:9px;background:#65dfc5;color:#132044;font-weight:700}`,
    starterFiles: { "index.html": `<!doctype html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Banner</title><style>/* Diseña una portada visual */</style></head><body><!-- Añade una imagen local, un título y un botón --></body></html>` },
  },
];

export function bannerSvg(title: string, start = "#5572ee", end = "#13c7a3"): string {
  const safeTitle = title.replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char] ?? char);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 360" role="img" aria-label="${safeTitle}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${start}"/><stop offset="1" stop-color="${end}"/></linearGradient></defs><rect width="1200" height="360" rx="30" fill="url(#g)"/><circle cx="1040" cy="80" r="190" fill="#fff" opacity=".09"/><circle cx="890" cy="330" r="120" fill="#fff" opacity=".08"/><text x="72" y="190" fill="#fff" font-family="Arial,sans-serif" font-size="58" font-weight="700">${safeTitle}</text><text x="76" y="247" fill="#fff" opacity=".86" font-family="Arial,sans-serif" font-size="26">CodeLan IDE · aprende creando</text></svg>`;
}

export function createProjectFromTemplate(templateId = "basic", name?: string): Project {
  const template = BUILT_IN_TEMPLATES[templateId] ?? BUILT_IN_TEMPLATES.basic;
  const now = Date.now();
  return {
    ...structuredClone(template),
    id: crypto.randomUUID(),
    name: name ?? template.name,
    createdAt: now,
    updatedAt: now,
  };
}

