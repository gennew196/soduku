import { createDatabasePool } from '../lib/database.js';
import { createSudokuGroup } from '../lib/sudoku-groups.js';

const pool = createDatabasePool(process.env.DATABASE_URL);

export default async function handler(request, response) {
  if (request.method !== 'POST') {
    response.setHeader('Allow', 'POST');
    return response.status(405).json({ error: 'Method not allowed.' });
  }

  if (!pool) {
    return response.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  const { group_name, user_name } = request.body ?? {};
  if (
    typeof group_name !== 'string' || !group_name.trim()
    || typeof user_name !== 'string' || !user_name.trim()
  ) {
    return response.status(400).json({
      error: 'Group name and user name are required.',
    });
  }

  try {
    await createSudokuGroup(pool, {
      groupName: group_name.trim(),
      userName: user_name.trim(),
    });
    return response.status(201).json({ created: true });
  } catch (error) {
    console.error('Unable to add Sudoku group member:', error.message);
    return response.status(500).json({ error: 'Unable to save the group information.' });
  }
}
