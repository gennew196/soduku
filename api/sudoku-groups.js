import { createDatabasePool } from '../lib/database.js';
import { createSudokuGroup, getSudokuGroupRankings } from '../lib/sudoku-groups.js';

const pool = createDatabasePool(process.env.DATABASE_URL);

export default async function handler(request, response) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST');
    return response.status(405).json({ error: 'Method not allowed.' });
  }

  if (!pool) {
    return response.status(500).json({ error: 'DATABASE_URL is not configured.' });
  }

  if (request.method === 'GET') {
    const groupName = request.query.group_name;
    if (typeof groupName !== 'string' || !groupName.trim()) {
      return response.status(400).json({ error: 'A group name is required.' });
    }

    try {
      const rankings = await getSudokuGroupRankings(pool, groupName.trim());
      return response.status(200).json({ rankings });
    } catch (error) {
      console.error('Unable to load Sudoku group rankings:', error.message);
      return response.status(500).json({ error: 'Unable to load group rankings.' });
    }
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
}
