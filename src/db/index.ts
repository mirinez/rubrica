import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { sql, type ExtractTablesWithRelations } from 'drizzle-orm';
import { drizzle as drizzlePostgres } from 'drizzle-orm/node-postgres';
import { migrate as migratePostgres } from 'drizzle-orm/node-postgres/migrator';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { Pool } from 'pg';
import { seed } from '@/demo/seed';
import * as schema from './schema';

export type Db = PgDatabase<
  PgQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

const options = { schema, casing: 'snake_case' } as const;
const migrations = { migrationsFolder: path.join(process.cwd(), 'drizzle') };

/** PostgreSQL inside the project. Without a folder it lives in memory, as the tests use it. */
export async function createDb(folder?: string): Promise<Db> {
  if (folder) mkdirSync(folder, { recursive: true });
  const db = drizzlePglite(new PGlite(folder), options);
  await migratePglite(db, migrations);
  await seed(db);
  return db;
}

/** A PostgreSQL server, for a public deployment. */
export async function connectDb(url: string): Promise<Db> {
  const pool = new Pool({ connectionString: url, max: 5 });
  // Several servers can start at once. The lock lets only one create the tables and the data.
  const client = await pool.connect();
  try {
    await client.query('select pg_advisory_lock(1)');
    const db = drizzlePostgres(client, options);
    await migratePostgres(db, migrations);
    if (process.env.PUBLIC_DEMO === '1') await deleteOldDemo(db);
    await seed(db);
  } finally {
    await client.query('select pg_advisory_unlock(1)');
    client.release();
  }
  return drizzlePostgres(pool, options);
}

/**
 * The public demo starts again every day, so visitors find it clean and with recent dates. The
 * oldest sample event is created 55 hours in the past, so at 79 hours the data is one day old.
 */
async function deleteOldDemo(db: Db) {
  const { rows } = (await db.execute(sql`
    select 1 from events having min(created_at) < now() - interval '79 hours'
  `)) as unknown as { rows: unknown[] };
  if (rows.length)
    await db.execute(sql`truncate companies, users, invoices, jobs restart identity cascade`);
}

// Next reloads modules in development. The global keeps a single connection.
const shared = globalThis as unknown as { db?: Promise<Db> };

export function getDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  shared.db ??= (url ? connectDb(url) : createDb(path.join(process.cwd(), '.data', 'pg'))).catch(
    (error) => {
      shared.db = undefined;
      throw error;
    },
  );
  return shared.db;
}
