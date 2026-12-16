import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env['DATABASE_URL']?.trim() ||
      process.env['POSTGRES_URL']?.trim() ||
      process.env['SQL_HOST']?.trim(),
  );
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString =
      process.env['DATABASE_URL']?.trim() || process.env['POSTGRES_URL']?.trim();

    if (connectionString) {
      const needsSsl =
        !connectionString.includes('localhost') &&
        !connectionString.includes('127.0.0.1') &&
        !connectionString.includes('sslmode=disable');

      global._postgresPool = new Pool({
        connectionString,
        ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
        max: 10,
        connectionTimeoutMillis: 8000,
      });
    } else {
      global._postgresPool = new Pool({
        host: process.env['SQL_HOST'],
        user: process.env['SQL_USER'],
        password: process.env['SQL_PASSWORD'],
        database: process.env['SQL_DB_NAME'],
        max: 10,
        connectionTimeoutMillis: 8000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
