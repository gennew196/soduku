const SIZE = 3;
const EMPTY_CELLS = 3;
const RETENTION_DAYS = 60;
const DAILY_GAME_LOCK_ID = 57200423;

function shuffle(values) {
  for (let index = values.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
  }
  return values;
}

function makeSolution() {
  const rows = shuffle([0, 1, 2]);
  const columns = shuffle([0, 1, 2]);
  const digits = shuffle([1, 2, 3]);
  return rows.map((row) => columns.map((column) => digits[(row + column) % SIZE]));
}

export function countSudokuSolutions(grid, limit = 2) {
  let selected = null;
  let selectedCandidates = [];
  let fewestCandidates = SIZE + 1;

  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) {
      if (grid[row][column] !== 0) continue;

      const used = new Set(grid[row]);
      for (let otherRow = 0; otherRow < SIZE; otherRow++) {
        used.add(grid[otherRow][column]);
      }
      const candidates = [1, 2, 3].filter((digit) => !used.has(digit));
      if (candidates.length === 0) return 0;
      if (candidates.length < fewestCandidates) {
        selected = [row, column];
        selectedCandidates = candidates;
        fewestCandidates = candidates.length;
        if (fewestCandidates === 1) break;
      }
    }
    if (fewestCandidates === 1) break;
  }

  if (selected === null) return 1;
  const [row, column] = selected;
  let solutions = 0;
  for (const digit of selectedCandidates) {
    grid[row][column] = digit;
    solutions += countSudokuSolutions(grid, limit - solutions);
    grid[row][column] = 0;
    if (solutions >= limit) break;
  }
  return solutions;
}

export function generateDailySudokuPuzzle() {
  const solution = makeSolution();
  const puzzle = solution.map((row) => [...row]);
  const cells = [];
  for (let row = 0; row < SIZE; row++) {
    for (let column = 0; column < SIZE; column++) cells.push([row, column]);
  }
  shuffle(cells);
  let removed = 0;

  for (const [row, column] of cells) {
    if (removed === EMPTY_CELLS) break;
    puzzle[row][column] = 0;
    if (countSudokuSolutions(puzzle) === 1) {
      removed++;
    } else {
      puzzle[row][column] = solution[row][column];
    }
  }

  if (removed !== EMPTY_CELLS) {
    throw new Error(`Could not create a unique puzzle with ${EMPTY_CELLS} empty cells.`);
  }
  return { puzzle, solution };
}

export async function getOrCreateDailySudokuGame(pool, gameDate) {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    await client.query('BEGIN');
    transactionStarted = true;
    await client.query('SELECT pg_advisory_xact_lock($1)', [DAILY_GAME_LOCK_ID]);

    const existing = await client.query(
      `SELECT game_number, game_date::text AS game_date, puzzle, solution
       FROM daily_sudoku_games
       WHERE game_date = $1`,
      [gameDate],
    );

    let game = existing.rows[0];
    if (!game) {
      const latest = await client.query(
        `SELECT puzzle
         FROM daily_sudoku_games
         ORDER BY game_date DESC
         LIMIT 1`,
      );
      let generated = null;
      for (let attempt = 0; attempt < 20; attempt++) {
        const candidate = generateDailySudokuPuzzle();
        if (JSON.stringify(candidate.puzzle) !== JSON.stringify(latest.rows[0]?.puzzle)) {
          generated = candidate;
          break;
        }
      }
      if (!generated) throw new Error('Could not generate a new daily Sudoku puzzle.');

      const inserted = await client.query(
        `INSERT INTO daily_sudoku_games (game_date, puzzle, solution)
         VALUES ($1, $2::jsonb, $3::jsonb)
         RETURNING game_number, game_date::text AS game_date, puzzle, solution`,
        [gameDate, JSON.stringify(generated.puzzle), JSON.stringify(generated.solution)],
      );
      game = inserted.rows[0];
      if (!game) throw new Error('The daily Sudoku game was not returned after insertion.');
    }

    await client.query(
      `DELETE FROM daily_sudoku_games
       WHERE game_number NOT IN (
         SELECT game_number
         FROM daily_sudoku_games
         ORDER BY game_date DESC
         LIMIT ${RETENTION_DAYS}
       )`,
    );
    await client.query('COMMIT');
    transactionStarted = false;
    return game;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Unable to roll back daily Sudoku transaction:', rollbackError.message);
      }
    }
    throw error;
  } finally {
    client.release();
  }
}

export function getCurrentUtcDate() {
  return new Date().toISOString().slice(0, 10);
}
