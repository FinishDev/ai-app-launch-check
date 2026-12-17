// report/*.md → report/*.pdf (Edge 또는 Chrome 헤드리스로 인쇄)
import { readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { marked } from "marked";

const reportDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const browsers = [
  process.env.PDF_BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
].filter(Boolean);
const browser = browsers.find((p) => existsSync(p));
if (!browser) throw new Error("Edge/Chrome not found. Set PDF_BROWSER.");

const css = `
  @page { size: A4; margin: 16mm 14mm; }
  body { font-family: "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
         font-size: 10pt; line-height: 1.55; color: #1b1f24; }
  h1 { font-size: 20pt; border-bottom: 3px solid #13294b; padding-bottom: 6px; color: #13294b; }
  h2 { font-size: 14pt; color: #13294b; margin-top: 22px; break-after: avoid; }
  h3 { font-size: 11.5pt; margin-top: 16px; break-after: avoid; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 8.8pt; break-inside: auto; }
  tr { break-inside: avoid; }
  th, td { border: 1px solid #c9d1db; padding: 4px 6px; vertical-align: top; text-align: left; }
  th { background: #eef2f7; }
  code { font-family: Consolas, monospace; font-size: 8.6pt; background: #f3f5f8; padding: 0 3px; }
  pre { background: #f3f5f8; padding: 8px; white-space: pre-wrap; word-break: break-all; }
  pre code { background: none; padding: 0; }
  blockquote { margin: 0; padding: 6px 12px; border-left: 4px solid #2f6fdd; background: #f2f6fd; color: #33404d; }
  hr { border: 0; border-top: 1px solid #dde3ea; margin: 18px 0; }
`;

for (const lang of ["ko", "en"]) {
  const base = join(reportDir, `launch-readiness-report.${lang}`);
  const body = marked.parse(readFileSync(`${base}.md`, "utf8"));
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${lang === "ko" ? "출시 전 진단 리포트 (견본)" : "Launch Readiness Report (Sample)"} — finishdev</title><style>${css}</style></head><body>${body}</body></html>`;
  writeFileSync(`${base}.html`, html);
  execFileSync(browser, [
    "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
    `--print-to-pdf=${base}.pdf`, pathToFileURL(`${base}.html`).href,
  ], { stdio: "ignore" });
  rmSync(`${base}.html`);
  console.log(`wrote ${base}.pdf`);
}
