import express from 'express';
import dotenv from 'dotenv';
dotenv.config();

import { runMigrations } from './db/migrate';

const app = express();
app.use(express.json());


const PORT = process.env.PORT || 3000;

async function main() {
  await runMigrations();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

main().catch(console.error);

export { app }; // for tests