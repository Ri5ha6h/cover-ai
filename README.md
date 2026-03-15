# Cover Letter Studio

Cover Letter Studio is a TanStack Start app for generating tailored cover letters from a resume and a pasted job description.

It now uses:

- WorkOS AuthKit for authentication
- Convex for user data, application history, and resume file storage
- Oxlint + oxfmt for linting and formatting
- OpenRouter through the AI SDK for generation

## Sample Screens

![Workspace overview](docs/workspace-overview.png)

![Generate flow demo](docs/generate-flow.png)

## Features

- resume upload as `.txt`, `.pdf`, `.png`, `.jpg`, `.jpeg`, or `.webp`
- authenticated per-user workspaces
- resume parsing and OCR
- blocker detection against job requirements
- exactly 5 generated cover letter variants
- variant selection, editing, copy, and download
- saved resumes and application history in Convex

## Stack

- TanStack Start + React 19
- shadcn UI
- Bun
- Convex
- WorkOS AuthKit
- OpenRouter through the AI SDK

## Setup

### 1. Install dependencies

```bash
bun install
```

### 2. Configure environment variables

Copy the example env file:

```bash
cp .env.example .env
```

Required values:

```env
VITE_CONVEX_URL=https://your-deployment.convex.cloud
CONVEX_URL=https://your-deployment.convex.cloud
VITE_WORKOS_CLIENT_ID=client_xxxxxxxxxxxxx
WORKOS_CLIENT_ID=client_xxxxxxxxxxxxx
VITE_WORKOS_REDIRECT_URI=http://localhost:5173
OPENROUTER_API_KEY=your_openrouter_api_key
```

Optional:

```env
VITE_WORKOS_API_HOSTNAME=https://api.workos.com
WORKOS_ISSUER=https://api.workos.com
OPENROUTER_MODEL=google/gemini-3.1-flash-lite-preview
```

### 3. Configure Convex

Run Convex in a separate terminal:

```bash
bun run convex:dev
```

The first run will link or create your Convex project and generate the local Convex metadata it needs.

### 4. Configure WorkOS AuthKit

In WorkOS:

1. Create an AuthKit application.
2. Add `http://localhost:5173` to allowed origins.
3. Add your redirect URI, for example `http://localhost:5173`.
4. Copy the client ID into `VITE_WORKOS_CLIENT_ID` and `WORKOS_CLIENT_ID`.

References:

- https://workos.com/docs/authkit/client-only
- https://docs.convex.dev/auth/authkit/add-to-app

### 5. Start the app

```bash
bun run dev
```

If you use `portless`:

```bash
bun run dev:portless
```

## Commands

```bash
bun run dev
bun run convex:dev
bun run lint
bun run format
bun run typecheck
bun run test
bun run build
```

## Notes

- Resume files are stored in Convex file storage.
- Resume metadata, parsed text, generated variants, and applications are stored in Convex documents.
- OCR/PDF parsing and OpenRouter generation still run in the app server layer.
- If you change environment variables, restart both the Vite dev server and `convex dev`.
