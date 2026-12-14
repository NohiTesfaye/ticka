const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://tikka:[REDACTED_DB_PASSWORD]@localhost:5432/tikka',
});

module.exports = pool;
