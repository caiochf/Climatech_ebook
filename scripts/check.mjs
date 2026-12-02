import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const htmlFiles = [path.join(dist, "index.html"), ...fs.readdirSync(path.join(dist, "chapters")).map((file) => path.join(dist, "chapters", file))];
const errors = [];

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const target = match[1];
    if (/^(https?:|#|mailto:)/.test(target)) continue;
    const cleanTarget = target.split("#")[0];
    if (!cleanTarget) continue;
    const resolved = path.resolve(path.dirname(file), cleanTarget);
    if (!fs.existsSync(resolved)) errors.push(`${path.relative(root, file)} -> ${target}`);
  }
  if (!html.includes("<main") || !html.includes("<title>")) errors.push(`${path.relative(root, file)} is missing core page structure`);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`Checked ${htmlFiles.length} HTML pages; all local links resolve.`);
