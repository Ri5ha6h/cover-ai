# Cover Letter Studio

Cover Letter Studio is a local-first TanStack Start app for generating tailored cover letters from a resume and a pasted job description.

## Sample Screenshot / GIF

Add a product screenshot or short demo GIF here so people can quickly see the workspace before running it locally.

Suggested assets:

- `docs/workspace-overview.png`
- `docs/generate-flow.gif`

Example markdown once you add them:

```md
![Workspace overview](docs/workspace-overview.png)

![Generate flow demo](docs/generate-flow.gif)
```

It supports:

- resume upload as `.txt`, `.pdf`, `.png`, `.jpg`, `.jpeg`, or `.webp`
- local resume parsing and OCR
- job-description analysis with blocker detection
- exactly 5 generated cover letter variants
- variant selection, editing, copy, and download
- local application history backed by SQLite

## Stack

- TanStack Start + React 19
- shadcn UI
- Bun
- SQLite via `better-sqlite3` + Drizzle
- OpenRouter through the AI SDK

## Local Setup

### 1. Prerequisites

- Bun installed
- Node-compatible build environment for native modules like `better-sqlite3` and `sharp`
- An OpenRouter API key

### 2. Clone and install

```bash
git clone <your-fork-or-repo-url>
cd generate-cover-letter
bun install
```

### 3. Configure environment variables

Copy the example env file:

```bash
cp .env.example .env
```

Then set at least:

```env
OPENROUTER_API_KEY=your_openrouter_api_key
```

Optional:

```env
OPENROUTER_MODEL=google/gemini-3.1-flash-lite-preview
```

If `OPENROUTER_MODEL` is omitted, the app defaults to `google/gemini-3.1-flash-lite-preview`.

### 4. Start the app

Standard local dev:

```bash
bun run dev
```

If you use `portless` in your environment, there is also:

```bash
bun run dev:portless
```

`portless` references:

- Docs: https://port1355.dev/
- GitHub: https://github.com/vercel-labs/portless

### 5. Open the app

Vite will print the local URL in the terminal, usually something like:

```txt
http://localhost:5173
```

## Data Storage

The app writes local runtime data to `data/`.

That folder contains things like:

- `data/app.db`
- `data/app.db-wal`
- `data/app.db-shm`
- uploaded resume files under `data/uploads/`

These files should not be committed to Git because they may contain:

- personal resumes
- generated application history
- local SQLite state
- machine-specific WAL/SHM files

This repo now ignores everything inside `data/` except `data/.gitkeep`.

### Should `data/` be pushed to GitHub?

No, not in normal use.

Recommended:

- commit `data/.gitkeep`
- ignore all generated DB and upload files
- keep local test/application data out of the repository

## Common Commands

```bash
bun run dev
bun run build
bun run typecheck
bun run test
```

## Contributing

Small, focused pull requests are the best fit for this repo.

Suggested flow:

1. Fork the repo and create a feature branch.
2. Run `bun install`.
3. Create `.env` from `.env.example`.
4. Make your changes.
5. Run:

```bash
bun run typecheck
bun run test
bun run build
```

Before opening a PR:

- do not commit `.env`
- do not commit anything inside `data/` except `.gitkeep`
- include screenshots or a short GIF for UI changes when possible

## Notes

- The SQLite database is created automatically on first run.
- Resume files and generated application history are stored locally.
- If you change environment variables, restart the dev server.
- On a different OS/architecture, native packages such as `better-sqlite3` and `sharp` should be installed on that machine rather than copied from another build output.

## Troubleshooting

### Database looks empty but the UI still shows data

SQLite runs in WAL mode, so recent changes may be in `data/app.db-wal`, not only in `data/app.db`.

### `OPENROUTER_API_KEY` missing

Make sure `.env` exists and the dev server was restarted after editing it.

### Native module errors

If `better-sqlite3` or `sharp` fail to load, reinstall dependencies on the target machine:

```bash
rm -rf node_modules bun.lock
bun install
```
