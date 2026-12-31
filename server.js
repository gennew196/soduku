import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabasePool } from './lib/database.js';
import { getCurrentUtcDate, getOrCreateDailySudokuGame } from './lib/daily-sudoku.js';
import { createSudokuGroup, getSudokuGroupRankings } from './lib/sudoku-groups.js';

const app = express();
const port = Number(process.env.PORT) || 3001;
const projectDirectory = path.dirname(fileURLToPath(import.meta.url));
const pool = createDatabasePool(process.env.DATABASE_URL);

app.use(express.json());

app.get('/api/daily-sudoku', async (_request, response) => {
  if (!pool) {
    return response.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  try {
    const game = await getOrCreateDailySudokuGame(pool, getCurrentUtcDate());
    return response.json({ game });
  } catch (error) {
    console.error('Unable to load today\'s Sudoku game:', error.message);
    return response.status(500).json({ error: 'Unable to load today\'s Sudoku game.' });
  }
});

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

app.get('/api/sudoku-groups', async (request, response) => {
  if (!pool) {
    return response.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  const groupName = request.query.group_name;
  if (typeof groupName !== 'string' || !groupName.trim()) {
    return response.status(400).json({ error: 'A group name is required.' });
  }

  try {
    const rankings = await getSudokuGroupRankings(pool, groupName.trim());
    return response.json({ rankings });
  } catch (error) {
    console.error('Unable to load Sudoku group rankings:', error.message);
    return response.status(500).json({ error: 'Unable to load group rankings.' });
  }
});

app.post('/api/sudoku-groups', async (request, response) => {
  if (!pool) {
    return response.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  const { group_name, user_name, time_in_secs } = request.body ?? {};
  if (
    typeof group_name !== 'string' || !group_name.trim()
    || typeof user_name !== 'string' || !user_name.trim()
    || !Number.isInteger(time_in_secs) || time_in_secs < 0
  ) {
    return response.status(400).json({
      error: 'Group name, user name, and a valid completion time are required.',
    });
  }

  try {
    await createSudokuGroup(pool, {
      groupName: group_name.trim(),
      userName: user_name.trim(),
      timeInSecs: time_in_secs,
    });
    return response.status(201).json({ created: true });
  } catch (error) {
    console.error('Unable to add Sudoku group member:', error.message);
    return response.status(500).json({ error: 'Unable to save the group information.' });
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