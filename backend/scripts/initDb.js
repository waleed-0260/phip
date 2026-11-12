require('dotenv').config();

const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

async function main() {
  const initDir = path.join(__dirname, '..', 'init');
  const files = fs
    .readdirSync(initDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  try {
    for (const file of files) {
      const schema = fs.readFileSync(path.join(initDir, file), 'utf8');
      await pool.query(schema);
      console.log(`Applied ${file}`);
    }
    console.log('Database schema applied successfully.');
  } catch (err) {
    console.error('Failed to apply schema:', err.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
