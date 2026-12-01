import assert from "node:assert/strict";
import test from "node:test";
import { evaluateChallenge } from "./challenges";
import { CHALLENGES, type Challenge, type Project } from "./model";

function referenceProject(challenge: Challenge): Project {
  const files = { ...challenge.starterFiles, "index.html": challenge.expectedHtml };

  if (challenge.expectedCss) {
    if (challenge.id === "internal-external-css") files["css/estilos.css"] = challenge.expectedCss;
    else files["index.html"] += `<style>${challenge.expectedCss}</style>`;
  }
  if (challenge.id === "multi-page") {
    files["cursos.html"] = "<h1>Cursos</h1>";
    files["contacto.html"] = "<h1>Contacto</h1>";
  }
  if (challenge.id === "bootstrap-card" || challenge.id === "image-banner") {
    files["img/banner.svg"] = "<svg></svg>";
  }
  if (challenge.id === "dom-interaction") {
    files["app.js"] = `document.querySelector("#cambiar").addEventListener("click", () => {
      document.querySelector("#mensaje").textContent = "Listo";
      console.log("Listo");
    });`;
  }
  if (challenge.id === "php-logic") {
    files["index.php"] = `<?php
      $nombres = ['Ana', 'Luis', 'Marta'];
      foreach ($nombres as $nombre) { echo 'Hola ' . $nombre; }
    ?>`;
  }

  return {
    id: `reference-${challenge.id}`,
    name: challenge.title,
    files,
    folders: [],
    libraries: challenge.id === "bootstrap-card" ? ["bootstrap"] : [],
    createdAt: 0,
    updatedAt: 0,
  };
}

test("the offline bank has ten unique challenges with three hints and balanced rubrics", () => {
  assert.equal(CHALLENGES.length, 10);
  assert.equal(new Set(CHALLENGES.map(({ id }) => id)).size, 10);

  for (const challenge of CHALLENGES) {
    assert.equal(challenge.hints.length, 3, `${challenge.id} should have three hints`);
    assert.equal(
      challenge.rules.reduce((sum, rule) => sum + rule.weight, 0),
      100,
      `${challenge.id} rubric should total 100 points`,
    );
    assert.ok(Object.keys(challenge.starterFiles).length > 0, `${challenge.id} should include starter files`);
  }
});

for (const challenge of CHALLENGES) {
  test(`${challenge.title}: starter is incomplete and reference solution passes`, () => {
    const starter: Project = {
      ...referenceProject(challenge),
      files: { ...challenge.starterFiles },
    };
    const starterResult = evaluateChallenge(starter, challenge);
    assert.ok(starterResult.score < 75, `starter unexpectedly scored ${starterResult.score}`);
    assert.equal(starterResult.passed, false);

    const solutionResult = evaluateChallenge(referenceProject(challenge), challenge);
    assert.equal(solutionResult.score, 100, solutionResult.feedback.join("; "));
    assert.equal(solutionResult.passed, true);
  });
}

test("required pages and offline libraries cannot be skipped to pass", () => {
  const multipage = CHALLENGES.find(({ id }) => id === "multi-page")!;
  const brokenNavigation = referenceProject(multipage);
  brokenNavigation.files["index.html"] = brokenNavigation.files["index.html"].replace(
    /<a href="contacto\.html">Contacto<\/a>/,
    "",
  );
  const navigationResult = evaluateChallenge(brokenNavigation, multipage);
  assert.ok(navigationResult.score >= 75, "fixture should exercise the mandatory-rule check above the score threshold");
  assert.equal(navigationResult.passed, false);

  const bootstrap = CHALLENGES.find(({ id }) => id === "bootstrap-card")!;
  const unbundledCard = referenceProject(bootstrap);
  unbundledCard.libraries = [];
  const bootstrapResult = evaluateChallenge(unbundledCard, bootstrap);
  assert.ok(bootstrapResult.score >= 75, "fixture should retain enough points to test the mandatory library rule");
  assert.equal(bootstrapResult.passed, false);
});

test("reference previews keep the practiced forms and controls interactive", () => {
  const byId = (id: string) => CHALLENGES.find((challenge) => challenge.id === id)!;
  assert.match(byId("login-table").expectedHtml, /onsubmit=/i);
  assert.match(byId("dom-interaction").expectedHtml, /addEventListener\s*\(/i);
  assert.match(byId("bootstrap-card").expectedHtml, /onclick=/i);
  assert.match(byId("image-banner").expectedHtml, /onclick=/i);
});

test("the four-panel challenge requires four actual panels, not only matching CSS", () => {
  const challenge = CHALLENGES.find(({ id }) => id === "four-panels")!;
  const project = referenceProject(challenge);
  project.files["index.html"] = `<main><div>Panel uno</div></main><style>${challenge.expectedCss}</style>`;
  const result = evaluateChallenge(project, challenge);
  assert.equal(result.passed, false);
  assert.ok(result.score < 75);
});
