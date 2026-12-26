import pg from 'pg';

const { Pool } = pg;
const legacySslModes = new Set(['prefer', 'require', 'verify-ca']);

export function createDatabasePool(connectionString) {
  if (!connectionString) return null;

  const connectionUrl = new URL(connectionString);
  const sslMode = connectionUrl.searchParams.get('sslmode')?.toLowerCase();
  if (legacySslModes.has(sslMode)) {
    connectionUrl.searchParams.set('sslmode', 'verify-full');
  }

  return new Pool({ connectionString: connectionUrl.toString() });
}
