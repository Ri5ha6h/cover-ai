# Cover Letter Studio

Cover Letter Studio is a TanStack Start app for generating tailored cover letters from a resume and a pasted job description.

It uses:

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
- Bun for dependency management
- pnpm for running project scripts
- Convex
- WorkOS AuthKit
- OpenRouter through the AI SDK

## Setup

### 1. Install dependencies

```bash
bun install
```

Use Bun for dependency changes too:

```bash
bun add <package>
bun remove <package>
bun update
```

Do not run `pnpm install`, `npm install`, or `yarn install` in this project. The `bun.lock` file is the only dependency lockfile.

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
VITE_WORKOS_REDIRECT_URI=http://localhost:5173/callback
OPENROUTER_API_KEY=your_openrouter_api_key
```

Optional:

```env
VITE_WORKOS_API_HOSTNAME=https://api.workos.com
WORKOS_ISSUER=https://api.workos.com
OPENROUTER_MODEL=google/gemini-3.1-flash-lite-preview
```

Notes:

- `VITE_CONVEX_URL` is used by the browser.
- `CONVEX_URL` is used by the server-side workflow layer.
- `WORKOS_CLIENT_ID` is required by `convex/auth.config.ts`.
- The app is pinned to `http://localhost:5173` in dev. If that port is busy, `pnpm run dev` will fail instead of silently switching ports.

### 3. Configure Convex

Run Convex in a separate terminal:

```bash
pnpm run convex:dev
```

The first run will link or create your Convex project and generate the local Convex metadata it needs.

Whenever you change:

- `convex/auth.config.ts`
- `convex/schema.ts`
- Convex functions under `convex/`

restart `pnpm run convex:dev`.

### 4. Configure WorkOS AuthKit

In WorkOS:

1. Create an AuthKit application.
2. Add `http://localhost:5173` to allowed origins.
3. Add `http://localhost:5173/callback` as an allowed redirect URI.
4. Copy the client ID into `VITE_WORKOS_CLIENT_ID` and `WORKOS_CLIENT_ID`.
5. Optionally set the App Homepage URL to `http://localhost:5173`.

The app now passes an explicit `returnTo` on logout, so the homepage setting is optional for local development, but it is still a good default to configure in WorkOS.

References:

- https://workos.com/docs/authkit/client-only
- https://docs.convex.dev/auth/authkit/add-to-app

### 5. Start the app

Start Convex:

```bash
pnpm run convex:dev
```

In another terminal, start the app:

```bash
pnpm run dev
```

Then open:

```txt
http://localhost:5173
```

If you use `portless`:

```bash
pnpm run dev:portless
```

If you do that, update your WorkOS allowed origin and redirect URI to the actual portless URL. Do not keep `localhost:5173/callback` in WorkOS unless the app is really running there.

## Commands

```bash
pnpm run dev
pnpm run dev:portless
pnpm run convex:dev
pnpm run lint
pnpm run lint:fix
pnpm run format
pnpm run format:check
pnpm run typecheck
pnpm run test
pnpm run build
```

## Architecture Notes

- Resume files are stored in Convex file storage.
- Resume metadata, parsed text, generated variants, and applications are stored in Convex documents.
- OCR/PDF parsing and OpenRouter generation still run in the app server layer.
- Auth is handled client-side with WorkOS AuthKit, while Convex validates the WorkOS JWTs in `convex/auth.config.ts`.
- The app syncs the signed-in WorkOS user into the Convex `users` table on login.

## Troubleshooting

### Stuck on "Loading your workspace"

Usually means WorkOS login succeeded but Convex auth did not.

Check:

- `WORKOS_CLIENT_ID` matches the same WorkOS app as `VITE_WORKOS_CLIENT_ID`
- `pnpm run convex:dev` was restarted after changing `convex/auth.config.ts`
- the Convex deployment URL in `CONVEX_URL` / `VITE_CONVEX_URL` is correct

### Redirect returns to `localhost` but the browser says connection refused

Your WorkOS redirect URI and the actual dev server URL do not match.

For normal local dev, use:

```txt
http://localhost:5173/callback
```

If you are using `portless`, use the real portless callback URL instead.

### Email is `null` in the Convex `users` table

The app now falls back to the WorkOS client user profile when syncing the Convex user record. Sign out and sign back in after pulling the latest changes.

### Logout shows a WorkOS homepage error

The app now passes an explicit logout `returnTo`, so local logout should return to the app root. If you still see the WorkOS homepage error, restart the dev server and verify you are running the latest code.

## Notes

- If you change environment variables, restart both the Vite dev server and `convex dev`.
- Build output includes native dependencies like `sharp`, so production runtime OS/architecture must match the build target or rebuild there.
