import { defineConfig } from "drizzle-kit";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL, ensure the database is provisioned");
}

// Extract database path from DATABASE_URL (file:./jesus_ia.db)
const dbPath = process.env.DATABASE_URL.replace('file:', '');

export default defineConfig({
  out: "./migrations",
  schema: "./shared/schema-sqlite.ts",
  dialect: "sqlite",
  dbCredentials: {
    url: dbPath,
  },
});