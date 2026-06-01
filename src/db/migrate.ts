import { pool } from './client';
import fs from 'fs';
import path from 'path';

export async function runMigrations() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
  await pool.query(sql);
  console.log('Migrations complete');
}