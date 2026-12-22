import { Pool } from "pg";

const globalForDb = globalThis as unknown as { __pgPool?: Pool };

export const pool = (globalForDb.__pgPool ??= new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("supabase.com")
    ? { rejectUnauthorized: false }
    : undefined,
  max: 10,
}));
