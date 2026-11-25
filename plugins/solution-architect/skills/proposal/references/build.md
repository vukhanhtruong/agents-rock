# Build tools — install once, outside the repo

`derive.mjs` and `validate.mjs` need only Node ≥ 20. `render.mjs` builds the
page, the Word file and the PDF, and needs:

- **npm packages, pinned**, in a folder outside the repo:

  ```
  mkdir -p ~/proposal-tool && cd ~/proposal-tool && npm init -y >/dev/null
  npm install --save-exact marked@18.1.1 docx@9.5.1 puppeteer-core@24.43.1 mermaid@11.12.0 lucide-static@0.460.0 aws-icons@3.3.0
  export PROPOSAL_TOOL_DIR=~/proposal-tool
  ```

  `render.mjs` checks every version and names any that is missing or
  different; `--tool-dir <dir>` overrides the variable. Mermaid is loaded from
  this folder, so nothing is bundled into the repo.
- **Google Chrome** at `/usr/bin/google-chrome`, or set `CHROME`. Headless
  Chrome draws the figures and measures their labels.
- **LibreOffice** (`soffice`) and **poppler** (`pdftotext`) on PATH. The PDF is
  printed from the Word file, so footnotes sit at the page foot; the build
  checks the PDF and converts again when LibreOffice writes a damaged one.

| Package | Used for |
| --- | --- |
| marked | proposal.md to HTML and Word blocks |
| docx | the Word file, with real footnotes |
| puppeteer-core | headless Chrome: figures, PNGs, overlap check |
| mermaid | flow and sequence figures |
| lucide-static | neutral service icons (ISC licence) |
| aws-icons | the official AWS Architecture Icons, for clients on AWS |

Fonts (Roboto, Libre Baskerville) and the logo come from the repo:
`scripts/ces-brand/fonts/` and `logo/`.
