# Engineering rules

- Keep `packages/contracts` as the sole source of HTTP payload schemas and inferred types.
- Keep business rules in NestJS services; keep Prisma access inside repositories.
- Parse untrusted network and environment data from `unknown` with Zod.
- Never use explicit `any`, `@ts-nocheck`, or `@ts-ignore`; keep strict TypeScript enabled.
- Electron renderer code has no Node integration. Expose only narrow, validated preload APIs.
- The desktop app uses the Next.js web UI and the central API; do not add local database behavior without an explicit architecture decision.
- Never commit secrets. Validate required environment variables at startup.
