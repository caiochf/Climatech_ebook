import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, "..");
const contentDir = path.join(root, "content");
const distDir = path.join(root, "dist");

const escapeHtml = (value) => value
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;");

const slugify = (value) => value
  .toLowerCase()
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "");

function parseFrontMatter(source, filename) {
  const match = source.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) throw new Error(`${filename}: missing YAML-style front matter`);
  const meta = {};
  for (const line of match[1].split("\n")) {
    const index = line.indexOf(":");
    if (index === -1) continue;
    const key = line.slice(0, index).trim();
    let value = line.slice(index + 1).trim();
    value = value.replace(/^['"]|['"]$/g, "");
    meta[key] = value;
  }
  if (!meta.title || !meta.order) throw new Error(`${filename}: title and order are required`);
  return { meta, body: match[2].trim() };
}

function renderInline(source) {
  const tokens = [];
  let value = source.replace(/`([^`]+)`/g, (_, code) => {
    const token = `@@TOKEN${tokens.length}@@`;
    tokens.push(`<code>${escapeHtml(code)}</code>`);
    return token;
  });
  value = escapeHtml(value);
  value = value.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  value = value.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  value = value.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  value = value.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  value = value.replace(/@@TOKEN(\d+)@@/g, (_, index) => tokens[Number(index)]);
  return value;
}

function isSpecial(line, next = "") {
  return /^(#{1,4})\s+/.test(line) || /^```/.test(line) || /^>\s?/.test(line)
    || /^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line) || /^---+$/.test(line)
    || (line.includes("|") && /^\s*\|?\s*:?-+/.test(next));
}

function renderMarkdown(markdown) {
  const lines = markdown.replaceAll("\r\n", "\n").split("\n");
  const output = [];
  const headings = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trimEnd();
    const trimmed = line.trim();
    if (!trimmed) { index += 1; continue; }

    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim();
      const code = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("```")) code.push(lines[index++]);
      index += 1;
      output.push(`<pre><code class="language-${escapeHtml(language)}">${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }

    const heading = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].replace(/\*\*/g, "").trim();
      const id = slugify(text);
      if (level === 2 || level === 3) headings.push({ level, text, id });
      output.push(`<h${level} id="${id}">${renderInline(heading[2])}<a class="heading-anchor" href="#${id}" aria-label="Link to this section">#</a></h${level}>`);
      index += 1;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      output.push("<hr>");
      index += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quote = [];
      while (index < lines.length && lines[index].trim().startsWith(">")) {
        quote.push(lines[index].trim().replace(/^>\s?/, ""));
        index += 1;
      }
      const joined = quote.join(" ");
      const kind = /Example|Worked example/i.test(joined) ? " example" : /Study prompt|Try it|Practice/i.test(joined) ? " practice" : "";
      output.push(`<blockquote class="callout${kind}"><p>${renderInline(joined)}</p></blockquote>`);
      continue;
    }

    const unordered = trimmed.match(/^[-*]\s+(.+)$/);
    const ordered = trimmed.match(/^\d+\.\s+(.+)$/);
    if (unordered || ordered) {
      const tag = unordered ? "ul" : "ol";
      const items = [];
      const pattern = unordered ? /^[-*]\s+(.+)$/ : /^\d+\.\s+(.+)$/;
      while (index < lines.length) {
        const match = lines[index].trim().match(pattern);
        if (!match) break;
        items.push(`<li>${renderInline(match[1])}</li>`);
        index += 1;
      }
      output.push(`<${tag}>${items.join("")}</${tag}>`);
      continue;
    }

    if (trimmed.includes("|") && index + 1 < lines.length && /^\s*\|?\s*:?-+/.test(lines[index + 1])) {
      const splitRow = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
      const headers = splitRow(trimmed);
      index += 2;
      const rows = [];
      while (index < lines.length && lines[index].includes("|") && lines[index].trim()) {
        rows.push(splitRow(lines[index]));
        index += 1;
      }
      output.push(`<div class="table-wrap"><table><thead><tr>${headers.map((cell) => `<th>${renderInline(cell)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }

    const paragraph = [trimmed];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isSpecial(lines[index].trim(), lines[index + 1]?.trim() || "")) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    output.push(`<p>${renderInline(paragraph.join(" "))}</p>`);
  }
  return { html: output.join("\n"), headings };
}

function stripMarkdown(value) {
  return value
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[#>*_`|\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const sourceFiles = fs.readdirSync(contentDir).filter((file) => file.endsWith(".md")).sort();
const chapters = sourceFiles.map((filename) => {
  const parsed = parseFrontMatter(fs.readFileSync(path.join(contentDir, filename), "utf8"), filename);
  const slug = filename.replace(/^\d+-/, "").replace(/\.md$/, "");
  const rendered = renderMarkdown(parsed.body);
  return { ...parsed, ...rendered, slug, filename, order: Number(parsed.meta.order) };
}).sort((a, b) => a.order - b.order);

const studyChapters = chapters.filter((chapter) => chapter.order > 0);

function navigation(activeSlug, prefix) {
  return studyChapters.map((chapter) => `
    <a class="nav-link${chapter.slug === activeSlug ? " active" : ""}" href="${prefix}chapters/${chapter.slug}.html">
      <span class="nav-order">${String(chapter.order).padStart(2, "0")}</span>
      <span>${escapeHtml(chapter.meta.title)}</span>
    </a>`).join("");
}

function pageShell({ chapter, body, prefix, isHome = false, cards = "" }) {
  const title = isHome ? "Climate Founders Fieldbook" : `${chapter.meta.title} · Climate Founders Fieldbook`;
  const description = chapter.meta.subtitle || "A practical study guide for climate venture founders.";
  const toc = chapter.headings
    .filter((heading) => heading.level === 2)
    .map((heading) => `<a href="#${heading.id}">${escapeHtml(heading.text)}</a>`)
    .join("");
  const currentIndex = studyChapters.findIndex((item) => item.slug === chapter.slug);
  const previous = currentIndex > 0 ? studyChapters[currentIndex - 1] : null;
  const next = currentIndex >= 0 && currentIndex < studyChapters.length - 1 ? studyChapters[currentIndex + 1] : null;
  const pager = isHome ? "" : `<nav class="chapter-pager" aria-label="Chapter navigation">
    ${previous ? `<a href="${previous.slug}.html"><small>Previous chapter</small><span>${escapeHtml(previous.meta.title)}</span></a>` : "<span></span>"}
    ${next ? `<a class="next" href="${next.slug}.html"><small>Next chapter</small><span>${escapeHtml(next.meta.title)}</span></a>` : `<a class="next" href="../index.html#study-plan"><small>Finish</small><span>Return to the study plan</span></a>`}
  </nav>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="theme-color" content="#063d3b">
  <title>${escapeHtml(title)}</title>
  <link rel="icon" href="${prefix}assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${prefix}assets/styles.css">
</head>
<body data-page="${isHome ? "home" : "chapter"}" data-search-root="${prefix}">
  <div class="reading-progress" aria-hidden="true"><span></span></div>
  <a class="skip-link" href="#main-content">Skip to content</a>
  <header class="topbar">
    <a class="brand" href="${prefix}index.html" aria-label="Climate Founders Fieldbook home">
      <span class="brand-mark" aria-hidden="true">CF</span>
      <span><strong>Climate Founders</strong><small>Fieldbook</small></span>
    </a>
    <div class="top-actions">
      <button class="icon-button" type="button" data-search-open aria-label="Search the fieldbook"><span aria-hidden="true">⌕</span><span class="button-label">Search</span><kbd>/</kbd></button>
      <button class="icon-button theme-toggle" type="button" data-theme-toggle aria-label="Switch color theme"><span aria-hidden="true">◐</span><span class="button-label">Theme</span></button>
      <button class="menu-button" type="button" data-menu-toggle aria-expanded="false" aria-controls="sidebar">Contents</button>
    </div>
  </header>
  <div class="site-grid">
    <aside class="sidebar" id="sidebar">
      <div class="sidebar-label">Study guide</div>
      <nav aria-label="All chapters">${navigation(chapter.slug, prefix)}</nav>
      <div class="sidebar-note"><strong>Built to grow.</strong><br>Add one Markdown file, run the build, and the navigation and search update automatically.</div>
    </aside>
    <main id="main-content" class="main-content">
      ${isHome ? `<section class="hero">
        <div class="hero-copy">
          <p class="eyebrow">A practical climate venture ebook</p>
          <h1>Turn a climate problem into a venture you can test, measure and improve.</h1>
          <p class="hero-lede">An English-language fieldbook distilled from the Climate Founders Track classes, with concise explanations, worked examples, study prompts and source links.</p>
          <div class="hero-actions"><a class="primary-button" href="chapters/choose-a-climate-problem.html">Start chapter one</a><a class="secondary-button" href="#chapters">Browse chapters</a></div>
          <dl class="hero-stats"><div><dt>${studyChapters.length}</dt><dd>modular chapters</dd></div><div><dt>10</dt><dd>climate action areas</dd></div><div><dt>1</dt><dd>venture learning loop</dd></div></dl>
        </div>
        <div class="hero-visual" aria-label="The venture learning loop">
          <div class="orbit orbit-one"></div><div class="orbit orbit-two"></div>
          <div class="loop-card loop-problem"><span>01</span><strong>Problem</strong><small>Observe reality</small></div>
          <div class="loop-card loop-model"><span>02</span><strong>Model</strong><small>Create value</small></div>
          <div class="loop-card loop-test"><span>03</span><strong>Test</strong><small>Reduce risk</small></div>
          <div class="loop-card loop-impact"><span>04</span><strong>Impact</strong><small>Prove change</small></div>
          <div class="loop-core">Learn<br><span>& adapt</span></div>
        </div>
      </section>
      <article class="article home-article">${body}</article>
      <section class="chapter-grid-section" id="chapters"><div class="section-heading"><p class="eyebrow">The curriculum</p><h2>Chapters</h2><p>Read in order for a complete venture-building path, or jump to the topic you need now.</p></div><div class="chapter-grid">${cards}</div></section>` : `<article class="article chapter-article">
        <header class="chapter-header"><p class="eyebrow">${escapeHtml(chapter.meta.eyebrow || `Chapter ${chapter.order}`)}</p><h1>${escapeHtml(chapter.meta.title)}</h1><p class="chapter-subtitle">${escapeHtml(chapter.meta.subtitle || "")}</p><div class="chapter-meta"><span>${escapeHtml(chapter.meta.estimated || "15 min read")}</span><span>${escapeHtml(chapter.meta.source || "Class materials")}</span></div></header>
        <div class="article-layout"><div class="article-body">${body}${pager}</div><aside class="page-toc"><span>On this page</span>${toc}</aside></div>
      </article>`}
    </main>
  </div>
  <dialog class="search-dialog" data-search-dialog>
    <form method="dialog" class="search-header"><label for="search-input">Search the fieldbook</label><button aria-label="Close search">Close</button></form>
    <input id="search-input" data-search-input type="search" placeholder="Try “baseline”, “MVP” or “water security”" autocomplete="off">
    <div class="search-hint">Press <kbd>Enter</kbd> to open the first result. Press <kbd>Esc</kbd> to close.</div>
    <div class="search-results" data-search-results></div>
  </dialog>
  <footer class="site-footer"><p>Climate Founders Fieldbook · Adapted for study from the presentations in <code>Classes/</code>.</p><p>Educational material. Validate technical, legal and financial decisions with qualified specialists.</p></footer>
  <script src="${prefix}assets/app.js" defer></script>
</body>
</html>`;
}

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(path.join(distDir, "chapters"), { recursive: true });
fs.cpSync(path.join(root, "assets"), path.join(distDir, "assets"), { recursive: true });

const home = chapters.find((chapter) => chapter.order === 0);
if (!home) throw new Error("A chapter with order: 0 is required for the home page");
const cards = studyChapters.map((chapter) => `<a class="chapter-card" href="chapters/${chapter.slug}.html"><span class="card-number">${String(chapter.order).padStart(2, "0")}</span><div><h3>${escapeHtml(chapter.meta.title)}</h3><p>${escapeHtml(chapter.meta.subtitle || "")}</p><small>${escapeHtml(chapter.meta.estimated || "15 min read")}</small></div></a>`).join("");
fs.writeFileSync(path.join(distDir, "index.html"), pageShell({ chapter: home, body: home.html, prefix: "", isHome: true, cards }));

for (const chapter of studyChapters) {
  fs.writeFileSync(path.join(distDir, "chapters", `${chapter.slug}.html`), pageShell({ chapter, body: chapter.html, prefix: "../" }));
}

const searchIndex = studyChapters.map((chapter) => ({
  title: chapter.meta.title,
  subtitle: chapter.meta.subtitle,
  href: `chapters/${chapter.slug}.html`,
  text: stripMarkdown(chapter.body).slice(0, 12000)
}));
fs.writeFileSync(path.join(distDir, "search-index.json"), JSON.stringify(searchIndex));
fs.writeFileSync(path.join(distDir, ".nojekyll"), "");
console.log(`Built ${studyChapters.length} chapters in ${path.relative(process.cwd(), distDir)}`);
