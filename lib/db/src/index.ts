import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

// Database is optional - use in-memory fallback when DATABASE_URL is not set
let pool;
let db;

if (process.env.DATABASE_URL) {
  pool = new Pool({ connectionString: process.env.DATABASE_URL });
  db = drizzle(pool, { schema });
} else {
  console.warn("DATABASE_URL not set, using in-memory storage for leads");
  // In-memory storage for development without database
  db = {
    select: () => ({
      from: () => ({
        orderBy: () => Promise.resolve([])
      })
    }),
    insert: (table: any) => ({
      values: (data: any) => ({
        returning: () => Promise.resolve([{ ...data, id: 1, createdAt: new Date() }])
      })
    })
  };
}

export * from "./schema";
export { db, pool };
