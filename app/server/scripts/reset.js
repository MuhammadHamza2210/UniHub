// Deletes the SQLite database and recreates it with fresh demo data.
// Stop the server first: Windows cannot delete a database file that is open.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dbPath = process.env.DB_PATH || path.join(serverDir, 'data', 'unihub.db');

for (const file of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`, `${dbPath}-journal`]) {
  try {
    fs.rmSync(file, { force: true });
  } catch (err) {
    console.error(`Could not delete ${file}: ${err.message}`);
    console.error('Is the server still running? Stop it and run "npm run reset" again.');
    process.exit(1);
  }
}

// Importing db.js creates the schema and seeds the empty database.
const { db } = await import('../src/db.js');
db.close();
console.log('Database reset. Demo accounts (password demo1234): student@bukc.demo, organiser@bukc.demo, admin@bukc.demo');
