import bootstrapCss from "bootstrap/dist/css/bootstrap.min.css?inline";
import bootstrapJs from "bootstrap/dist/js/bootstrap.bundle.min.js?raw";
import animateCss from "animate.css/animate.min.css?inline";
import chartJs from "../../node_modules/chart.js/dist/chart.umd.min.js?raw";
import jszipJs from "jszip/dist/jszip.min.js?raw";

export const BUILT_IN_LIBRARIES: Record<string, { label: string; files: Record<string, string> }> = {
  bootstrap: {
    label: "Bootstrap 5",
    files: {
      "vendor/bootstrap.min.css": bootstrapCss,
      "vendor/bootstrap.bundle.min.js": bootstrapJs,
    },
  },
  animate: {
    label: "Animate.css",
    files: { "vendor/animate.min.css": animateCss },
  },
  chart: {
    label: "Chart.js",
    files: { "vendor/chart.umd.js": chartJs },
  },
  jszip: {
    label: "JSZip",
    files: { "vendor/jszip.min.js": jszipJs },
  },
};

export function getIncludedLibraryFiles(enabled: string[]): Record<string, string> {
  const files: Record<string, string> = {};
  for (const library of enabled) {
    for (const [path, content] of Object.entries(BUILT_IN_LIBRARIES[library]?.files ?? {})) {
      files[path] = content;
    }
  }
  return files;
}
