import assert from 'node:assert/strict';
import test from 'node:test';
import {
  countSudokuSolutions,
  generateDailySudokuPuzzle,
  getOrCreateDailySudokuGame,
} from '../lib/daily-sudoku.js';

test('daily Sudoku generation creates a unique puzzle with six clues', () => {
  for (let attempt = 0; attempt < 100; attempt++) {
    const { puzzle, solution } = generateDailySudokuPuzzle();
    assert.equal(puzzle.flat().filter((value) => value === 0).length, 3);
    for (let row = 0; row < 3; row++) {
      assert.equal(new Set(solution[row]).size, 3);
      assert.equal(new Set(solution.map((values) => values[row])).size, 3);
      for (let column = 0; column < 3; column++) {
        assert.ok(puzzle[row][column] === 0 || puzzle[row][column] === solution[row][column]);
      }
    }
    assert.equal(countSudokuSolutions(puzzle), 1);
  }
});

test('daily game creation reuses the date and retains only the latest 60 games', async () => {
  const storedGames = [];
  let nextGameNumber = 1;
  const client = {
    async query(query, parameters = []) {
      const sql = query.replace(/\s+/g, ' ').trim();
      if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [] };
      if (sql.startsWith('SELECT pg_advisory_xact_lock')) return { rows: [] };
      if (sql.includes('WHERE game_date = $1')) {
        return { rows: storedGames.filter((game) => game.game_date === parameters[0]) };
      }
      if (sql.includes('ORDER BY game_date DESC') && sql.includes('LIMIT 1')) {
        return { rows: [...storedGames].sort((left, right) => right.game_date.localeCompare(left.game_date)).slice(0, 1) };
      }
      if (sql.startsWith('INSERT INTO daily_sudoku_games')) {
        const game = {
          game_number: String(nextGameNumber++),
          game_date: parameters[0],
          puzzle: JSON.parse(parameters[1]),
          solution: JSON.parse(parameters[2]),
        };
        storedGames.push(game);
        return { rows: [game] };
      }
      if (sql.startsWith('DELETE FROM daily_sudoku_games')) {
        const retainedDates = new Set(
          [...storedGames]
            .sort((left, right) => right.game_date.localeCompare(left.game_date))
            .slice(0, 60)
            .map((game) => game.game_date),
        );
        for (let index = storedGames.length - 1; index >= 0; index--) {
          if (!retainedDates.has(storedGames[index].game_date)) storedGames.splice(index, 1);
        }
        return { rows: [] };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
    release() {},
  };
  const pool = { connect: async () => client };

  const firstGame = await getOrCreateDailySudokuGame(pool, '2026-12-01');
  const repeatedGame = await getOrCreateDailySudokuGame(pool, '2026-12-01');
  assert.equal(firstGame.game_number, '1');
  assert.equal(repeatedGame.game_number, '1');
  assert.equal(storedGames.length, 1);

  for (let day = 2; day <= 61; day++) {
    const date = new Date(Date.UTC(2026, 11, day)).toISOString().slice(0, 10);
    const game = await getOrCreateDailySudokuGame(pool, date);
    assert.equal(game.game_number, String(day));
    assert.equal(game.game_date, date);
    assert.notDeepEqual(game.puzzle, storedGames.at(-2).puzzle);
  }
  assert.equal(storedGames.length, 60);
  assert.equal(storedGames[0].game_date, '2026-12-02');
  assert.equal(storedGames.at(-1).game_date, '2027-01-30');
});
