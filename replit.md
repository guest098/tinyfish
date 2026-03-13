# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Application: AI Lead Generation Agent

A full-stack application that uses the TinyFish Web Agent API to automatically find businesses on Google Maps, visit their websites, and submit contact forms to generate leads.

### Features
- Natural language prompt input (e.g. "Find restaurants in Mumbai and contact them about our POS software")
- Real-time agent progress tracking with polling
- Leads table showing Business Name, Website, Phone, Status, Date
- Stats overview (Total Leads, Contacted, Failed)
- CSV export
- Graceful fallback with demo data if TinyFish is unavailable

### Secrets Required
- `TINYFISH_API_KEY` — TinyFish Web Agent API key

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   │   └── src/
│   │       ├── routes/     # health.ts, leads.ts, agent.ts
│   │       └── services/   # tinyfish.ts, agentRunner.ts
│   └── lead-gen/           # React + Vite frontend dashboard
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
│       └── src/schema/
│           └── leads.ts    # Leads table schema
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## API Endpoints

- `GET /api/healthz` — Health check
- `GET /api/leads` — Get all leads
- `GET /api/leads/export` — Download leads as CSV
- `POST /api/start-agent` — Start the lead generation agent (`{ prompt: string }`)
- `GET /api/agent-status/:jobId` — Poll job progress

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API client + Zod schemas

## Database

Schema: `lib/db/src/schema/leads.ts`

Push schema: `pnpm --filter @workspace/db run push`
