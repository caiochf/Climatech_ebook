# Climate Founders Fieldbook

A modular English-language ebook derived from the presentations in `../Classes/`.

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

The repository workflow in `.github/workflows/ebook-pages.yml` builds this folder and deploys `ebook/dist`. In the GitHub repository settings, choose **GitHub Actions** as the Pages source, then run the workflow or push to the default branch.

## Content conventions

- `##` headings become the chapter table of contents.
- A blockquote beginning with **Example** or **Worked example** becomes an example callout.
- A blockquote beginning with **Study prompt**, **Try it**, or **Practice** becomes a practice callout.
- External links open in a new tab; local links stay in the ebook.
- Keep claims labelled as expected, estimated or measured, and date any time-sensitive statistic.

The `dist/` output is intentionally committed so the ebook can also be opened or hosted without the build tool.
