export async function createSudokuGroup(pool, { groupName, userName, timeInSecs }) {
  await pool.query(
    'INSERT INTO sudoku_groups (group_name, user_name, time_in_secs) VALUES ($1, $2, $3)',
    [groupName, userName, timeInSecs],
  );
}

export async function getSudokuGroupRankings(pool, groupName) {
  const { rows } = await pool.query(
    `SELECT user_name, MIN(time_in_secs) AS time_in_secs
     FROM sudoku_groups
    WHERE group_name = $1 AND time_in_secs > 0
     GROUP BY user_name
     ORDER BY MIN(time_in_secs), user_name
     LIMIT 3`,
    [groupName],
  );
  return rows;
}
