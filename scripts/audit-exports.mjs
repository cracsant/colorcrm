import fs from "node:fs";
import path from "node:path";

function walk(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".test.ts")) acc.push(full);
  }
  return acc;
}

const files = walk("src");
const contents = new Map(files.map((file) => [file, fs.readFileSync(file, "utf8")]));

const exportRe = /export (?:async )?(?:function|const|class|type|interface) (\w+)/g;
const exported = [];
for (const [file, source] of contents) {
  let match;
  while ((match = exportRe.exec(source))) exported.push({ name: match[1], file });
}

const unused = [];
for (const { name, file } of exported) {
  // Страницы, manifest, middleware и route-хендлеры вызываются фреймворком — их не проверяем.
  if (file.includes("app/") && /(page|layout|route|error|not-found|manifest)\.tsx?$/.test(file)) continue;
  if (file.endsWith("instrumentation.ts") || file.endsWith("middleware.ts")) continue;

  const re = new RegExp(`(^|[^\\w$])${name}([^\\w$]|$)`);
  let used = false;
  for (const [other, source] of contents) {
    if (other === file) continue;
    if (re.test(source)) {
      used = true;
      break;
    }
  }
  if (!used) unused.push(`${file} :: ${name}`);
}

console.log(unused.length ? unused.join("\n") : "none");
