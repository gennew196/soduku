import pg from 'pg';
import { updateSudokuGroup } from '../lib/sudoku-groups.js';

const { Pool } = pg;
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

export default async function handler(request, response) {
  if (request.method !== 'PUT') {
    response.setHeader('Allow', 'PUT');
    return response.status(405).json({ error: 'Method not allowed.' });
  }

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
    return response.status(200).json({ updated: true });
  } catch (error) {
    console.error('Unable to update Sudoku group:', error.message);
    return response.status(500).json({ error: 'Unable to update the Sudoku group.' });
  }
}
