export async function updateSudokuGroup(pool, { id, groupName, userName }) {
  const { rowCount } = await pool.query(
    'UPDATE soduku_groups SET group_name = $1, user_name = $2 WHERE id = $3',
    [groupName, userName, id],
  );
  return rowCount > 0;
}
