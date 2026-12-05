const useNeon =
  process.env.DATABASE_URL && process.env.DATABASE_URL.includes('neon.tech');

if (useNeon) {
  // Neon over HTTP/WebSocket: nothing is shared between Worker requests
  const { neon, Pool } = require('@neondatabase/serverless');

  module.exports = {
    // Normal queries: stateless HTTP call
    async query(text, params) {
      const sql = neon(process.env.DATABASE_URL, { fullResults: true });
      return sql.query(text, params);
    },

    // Transactions (BEGIN/COMMIT): fresh pool per call, closed on release
    async connect() {
      const pool = new Pool({ connectionString: process.env.DATABASE_URL });
      const client = await pool.connect();
      const release = client.release.bind(client);
      client.release = () => {
        release();
        pool.end().catch(() => {});
      };
      return client;
    },

    // Scripts that call pool.end() keep working
    async end() {},
    on() {},
  };
} else {
  // Local Docker/Postgres fallback (unchanged from your current setup)
  const { Pool } = require('pg');

  const connectionString =
    process.env.DATABASE_URL ||
    `postgresql://${process.env.POSTGRES_USER}:${process.env.POSTGRES_PASSWORD}@localhost:5432/${process.env.POSTGRES_DB}`;

  const pool = new Pool({
    connectionString,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    max: 10,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    query_timeout: 15000,
  });

  pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error:', err.message);
  });

  module.exports = pool;
}