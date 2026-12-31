import { createDatabasePool } from '../lib/database.js';
import { getCurrentUtcDate, getOrCreateDailySudokuGame } from '../lib/daily-sudoku.js';

const pool = createDatabasePool(process.env.DATABASE_URL);

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Method not allowed.' });
  }

  if (!pool) {
    return response.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  try {
    const game = await getOrCreateDailySudokuGame(pool, getCurrentUtcDate());
    return response.status(200).json({ game });
  } catch (error) {
    console.error('Unable to load today\'s Sudoku game:', error.message);
    return response.status(500).json({ error: 'Unable to load today\'s Sudoku game.' });
  }
}
