const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://tikka:tikka@localhost:5432/tikka',
});

module.exports = pool;
