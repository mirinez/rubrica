import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle, type PgliteDatabase } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { seed } from '@/demo/seed';
import * as schema from './schema';

export type Db = PgliteDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** Without a folder the database lives in memory, which is what the tests use. */
export async function createDb(folder?: string): Promise<Db> {
  if (folder) mkdirSync(folder, { recursive: true });
  const db = drizzle(new PGlite(folder), { schema, casing: 'snake_case' });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle') });
  await seed(db);
  return db;
}

// Next reloads modules in development. The global keeps a single connection.
const shared = globalThis as unknown as { db?: Promise<Db> };

export function getDb(): Promise<Db> {
  shared.db ??= createDb(path.join(process.cwd(), '.data', 'pg')).catch((error) => {
    shared.db = undefined;
    throw error;
  });
  return shared.db;
}
