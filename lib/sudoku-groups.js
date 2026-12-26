export async function createSudokuGroup(pool, { groupName, userName, timeInSecs }) {
  await pool.query(
    'INSERT INTO sudoku_groups (group_name, user_name, time_in_secs) VALUES ($1, $2, $3)',
    [groupName, userName, timeInSecs],
  );
}
