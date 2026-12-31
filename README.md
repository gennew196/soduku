# Sudoku Puzzle

The app's home page displays the generated Sudoku puzzle.

## Setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to your Neon connection string.
3. Start the app with `npm run dev` and open the Vite URL shown in the terminal.

The connection string is read only by the Express server and must not use a `VITE_` prefix. Legacy PostgreSQL SSL modes (`prefer`, `require`, and `verify-ca`) are normalized to `verify-full` to preserve the current full certificate and hostname verification behavior. The server queries `quotes_list` for a row whose `send_date` equals PostgreSQL's `CURRENT_DATE`. If more than one row matches, the app displays one of them.

Run `npm run build` to create a production build. `npm start` serves that build and the API from the same server.

## Deploying to Vercel

Vercel serves the Vite build as a static site and deploys the files in `api/` as serverless functions. Add `DATABASE_URL` to the Vercel project's Environment Variables for each environment you use, then redeploy. The variable must be the Neon connection string and must not use a `VITE_` prefix.

## Update Sudoku group details

Before deploying, run [`migrations/001_rename_sudoku_groups.sql`](./migrations/001_rename_sudoku_groups.sql) once against the Neon database. Set a group with a URL query parameter such as `?group_name=Chess%20Club` to show the group name, user-name form, and the group's three fastest users. Without a group name in the URL, the page shows the puzzle, its daily game number and date, the “More?” button, and the congratulatory completion message. Group times are saved to `sudoku_groups` with the elapsed time in seconds in `time_in_secs`. `DATABASE_URL` must be configured on the server.

## Daily Sudoku games

Run [`migrations/002_create_daily_sudoku_games.sql`](./migrations/002_create_daily_sudoku_games.sql) once against the Neon database. The first visitor each UTC day creates a puzzle shared by all visitors. It is stored with a sequential game number, its UTC generation date, and its puzzle and solution; only the latest six daily games are retained. The “More?” button creates an additional puzzle for the current visit; it is not part of the daily archive.

## Generate a 3x3 Sudoku puzzle

Run `python src/sudoku.py` to create a 3x3 Sudoku in `sudoku.html` in the current directory. The app's home page embeds that file, and the production build includes both pages. The puzzle page has editable squares and a “More?” button to generate another puzzle with the same number of blanks. Enter 1, 2, or 3 into the blank squares so each number appears once in every row and column. Once all entries are correct, the page displays a congratulatory message and the time taken from the first entry. Regenerate an existing HTML file with this command to include the latest behavior. The puzzle has six clues by default. Use `--output` to choose another file, `--empty-cells` to set the number of blanks (default: 3), or `--seed` to generate a repeatable puzzle.