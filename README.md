# Climate Founders Fieldbook

A self-contained, modular English-language ebook derived from the Climate
Founders Track presentations. This directory can be used as the root of its own
GitHub repository; no file outside it is required to build or publish the site.

## Build locally

No dependencies are required beyond Node.js 18 or newer.

```bash
cd ebook
npm run build
npm run check
python -m http.server 8000 --directory dist
```

Open `http://localhost:8000`.

## Add a new class or chapter

1. Copy one file in `content/` and give it the next numeric filename, such as `10-carbon-markets.md`.
2. Update the front matter (`title`, `subtitle`, `order`, `estimated`, and `source`).
3. Write the lesson in Markdown. Prefer explanatory paragraphs, then add lists or tables only when they improve scanning.
4. Run `npm run build && npm run check`.

Navigation, previous/next links, chapter cards, the table of contents and search index are generated automatically. The generated `dist/` directory is the only directory that needs to be hosted.

## GitHub Pages

Create a dedicated GitHub repository using this directory as its root:

```bash
cd ebook
git init
git add .
git commit -m "Add Climate Founders Fieldbook"
git branch -M main
git remote add origin https://github.com/YOUR_USER/climate-founders-fieldbook.git
git push -u origin main
```

Then open **Settings → Pages → Build and deployment** in that repository and
select **GitHub Actions** as the source. The workflow in
`.github/workflows/pages.yml` builds `dist/`, checks internal links and deploys
the result. It also runs automatically after changes to the content, assets,
scripts or package configuration.

The expected project URL is:

```text
https://YOUR_USER.github.io/climate-founders-fieldbook/
```

If this directory is committed only as a subdirectory of a larger repository,
GitHub will not discover its nested workflow. For independent publication,
make `ebook/` the repository root as shown above.

## Content conventions

- `##` headings become the chapter table of contents.
- A blockquote beginning with **Example** or **Worked example** becomes an example callout.
- A blockquote beginning with **Study prompt**, **Try it**, or **Practice** becomes a practice callout.
- External links open in a new tab; local links stay in the ebook.
- Keep claims labelled as expected, estimated or measured, and date any time-sensitive statistic.

The `dist/` output is intentionally included so the ebook can also be opened or
hosted without the build tool.
