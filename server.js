import 'dotenv/config';
import express from 'express';
import pg from 'pg';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { updateSudokuGroup } from './lib/sudoku-groups.js';

const { Pool } = pg;
const app = express();
const port = Number(process.env.PORT) || 3001;
const projectDirectory = path.dirname(fileURLToPath(import.meta.url));
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

app.use(express.json());

app.get('/api/today-quote', async (_request, response) => {
  if (!pool) {
    return response.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT quote FROM quotes_list WHERE send_date = CURRENT_DATE LIMIT 1',
    );
    return response.json({ quote: rows[0]?.quote ?? null });
  } catch (error) {
    console.error('Unable to load today\'s quote:', error.message);
    return response.status(500).json({ error: 'Unable to load today\'s quote.' });
  }
});

app.put('/api/sudoku-groups', async (request, response) => {
  if (!pool) {
    return response.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  const { id, group_name, user_name } = request.body ?? {};
  if (
    typeof id !== 'string' || !id.trim()
    || typeof group_name !== 'string' || !group_name.trim()
    || typeof user_name !== 'string' || !user_name.trim()
  ) {
    return response.status(400).json({
      error: 'Group ID, group name, and user name are required.',
    });
  }

  try {
    const updated = await updateSudokuGroup(pool, {
      id: id.trim(),
      groupName: group_name.trim(),
      userName: user_name.trim(),
    });
    if (!updated) {
      return response.status(404).json({ error: 'No Sudoku group was found with that ID.' });
    }
    return response.json({ updated: true });
  } catch (error) {
    console.error('Unable to update Sudoku group:', error.message);
    return response.status(500).json({ error: 'Unable to update the Sudoku group.' });
  }
});

if (process.env.NODE_ENV === 'production') {
  const buildDirectory = path.join(projectDirectory, 'dist');
  app.use(express.static(buildDirectory));
  app.get('*', (_request, response) => {
    response.sendFile(path.join(buildDirectory, 'index.html'));
  });
}

app.listen(port, () => {
  console.log(`Quotes server listening on http://localhost:${port}`);
});