# CropDoctor AI — Node.js Fastify API Foundation (`services/api-node`)

## Overview
`services/api-node` is a TypeScript + Fastify backend designed to run on **Hostinger Business Web Hosting** alongside `apps/web` and `apps/admin`, matching the existing FastAPI `/api/v1` API contracts.

## Stack
- Node.js 20+ LTS, TypeScript 5.7, Fastify 5
- `@fastify/cors`, `@fastify/rate-limit`, `@fastify/multipart`
- `zod` request validation
- `jose` JWT verification + Supabase `/auth/v1/user` asymmetric fallback
- `@supabase/supabase-js` (user-scoped RLS client)
- `@google/genai` (server-side Gemini Vision adapter)
- `vitest`, `eslint`

## Local Commands
```bash
cd services/api-node
npm install
npm run typecheck
npm run lint
npm test
npm run build
```
