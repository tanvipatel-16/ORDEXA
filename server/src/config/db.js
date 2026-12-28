// Database connection — one Prisma client for the whole server.
// DATABASE_URL comes from the environment only, so the same code runs on
// Render Postgres, Neon, or any Postgres: just change the env var (see
// docs/DATABASE_MIGRATION.md). For external databases the URL must carry
// ?sslmode=require (Neon includes it in the string it gives you).
// Only errors are logged — never queries, which would print user data.
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ log: ['error'] });
module.exports = prisma;
