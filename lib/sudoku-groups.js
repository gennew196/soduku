export async function createSudokuGroup(pool, { groupName, userName }) {
  await pool.query(
    'INSERT INTO sudoku_groups (group_name, user_name) VALUES ($1, $2)',
    [groupName, userName],
  );
}
