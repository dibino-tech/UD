# User management — web and desktop

A Persian RTL user-management app built as a pnpm/Turborepo monorepo. The same Next.js UI serves the browser and the Electron desktop shell. NestJS owns authentication, access control, and business rules. In development, the web BFF targets `http://localhost:4000` and can be redirected with `API_INTERNAL_URL`. The API address for a packaged desktop release has not been configured yet.

## Requirements

- Node.js 24.21 or newer in the 24.x line
- pnpm 11
- Docker Compose for the local MongoDB replica set

## Start

1. `pnpm install`
2. Copy `apps/api/.env.example` to `apps/api/.env`; set a strong `JWT_ACCESS_SECRET` and a private seed password.
3. Copy `apps/web/.env.example` to `apps/web/.env.local`.
4. `pnpm db:up`
5. `pnpm db:push`
6. `pnpm db:seed` (builds the API and creates the initial admin account)
7. `pnpm dev`

In development, the Electron shell loads the Next.js dev server. The packaged shell starts the standalone Next.js server with Electron’s Node utility process. The API target is currently configured for development only; set `API_INTERNAL_URL` for the packaged app when its API deployment is decided.
