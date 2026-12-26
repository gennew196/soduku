"""Generate a 3x3 Sudoku puzzle and save it as a self-contained HTML page."""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path

Grid = list[list[int]]
SIZE = 3


def make_solution(rng: random.Random) -> Grid:
    """Create a randomized 3x3 Latin square."""
    rows = rng.sample(range(SIZE), SIZE)
    columns = rng.sample(range(SIZE), SIZE)
    digits = rng.sample(range(1, SIZE + 1), SIZE)
    return [
        [digits[(row + column) % SIZE] for column in columns]
        for row in rows
    ]


def count_solutions(grid: Grid, limit: int = 2) -> int:
    """Count solutions, stopping once ``limit`` solutions have been found."""
    selected: tuple[int, int] | None = None
    selected_candidates: list[int] = []
    fewest_candidates = SIZE + 1

    for row in range(SIZE):
        for column in range(SIZE):
            if grid[row][column] != 0:
                continue

            used = set(grid[row])
            used.update(grid[other_row][column] for other_row in range(SIZE))
            candidates = [digit for digit in range(1, SIZE + 1) if digit not in used]

            if not candidates:
                return 0
            if len(candidates) < fewest_candidates:
                selected = (row, column)
                selected_candidates = candidates
                fewest_candidates = len(candidates)
                if fewest_candidates == 1:
                    break
        if fewest_candidates == 1:
            break

    if selected is None:
        return 1

    row, column = selected
    solutions = 0
    for digit in selected_candidates:
        grid[row][column] = digit
        solutions += count_solutions(grid, limit - solutions)
        grid[row][column] = 0
        if solutions >= limit:
            break
    return solutions


def make_puzzle(empty_cells: int, rng: random.Random) -> tuple[Grid, Grid]:
    """Create a puzzle with the requested number of blanks and one solution."""
    if not 0 <= empty_cells <= SIZE * SIZE:
        raise ValueError(f"empty_cells must be between 0 and {SIZE * SIZE}")

    solution = make_solution(rng)
    puzzle = [row.copy() for row in solution]
    cells = [(row, column) for row in range(SIZE) for column in range(SIZE)]
    rng.shuffle(cells)
    removed = 0

    for row, column in cells:
        if removed == empty_cells:
            break
        puzzle[row][column] = 0
        if count_solutions(puzzle) == 1:
            removed += 1
        else:
            puzzle[row][column] = solution[row][column]

    if removed != empty_cells:
        raise ValueError(
            f"Could not remove {empty_cells} cells while keeping a unique solution; "
            f"only {removed} cells could be removed. Try a smaller number."
        )
    return puzzle, solution


def render_grid(grid: Grid, label: str, editable: bool = False) -> str:
    """Render a Sudoku grid as an accessible HTML table."""
    rows = []
    for row_index, row in enumerate(grid, start=1):
        cells = []
        for column_index, value in enumerate(row, start=1):
            cell_class = "given" if value else "empty"
            if editable and value == 0:
                value_text = (
                    f'<input class="cell-input" type="text" inputmode="numeric" '
                    f'maxlength="1" pattern="[1-{SIZE}]" autocomplete="off" '
                    f'data-row="{row_index - 1}" data-column="{column_index - 1}" '
                    f'aria-label="Row {row_index}, column {column_index}">'
                )
            else:
                value_text = str(value) if value else ""
            accessible_value = str(value) if value else "empty"
            cells.append(
                f'<td class="{cell_class}" aria-label="Row {row_index}, '
                f'column {column_index}: {accessible_value}">{value_text}</td>'
            )
        rows.append("<tr>" + "".join(cells) + "</tr>")

    return (
        f'<table class="sudoku-grid" aria-label="{label}">'
        "<tbody>"
        + "".join(rows)
        + "</tbody></table>"
    )


def render_html(puzzle: Grid, solution: Grid) -> str:
    """Build a self-contained HTML page for the puzzle and its answer."""
    clue_count = sum(value != 0 for row in puzzle for value in row)
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sudoku Puzzle</title>
  <style>
    :root {{ color-scheme: light; font-family: system-ui, sans-serif; color: #1f2937; }}
    body {{ margin: 0; padding: 2rem 1rem; background: #f3f4f6; }}
    main {{ max-width: 34rem; margin: 0 auto; }}
    h1 {{ margin-bottom: 0.25rem; }}
    .description {{ margin-top: 0; color: #4b5563; }}
    .player-field {{ margin-bottom: 1rem; }}
    .player-field label {{ display: block; margin-bottom: 0.35rem; font-weight: 600; }}
    .player-field input {{ box-sizing: border-box; width: 100%; max-width: 18rem; padding: 0.5rem; border: 1px solid #9ca3af; border-radius: 0.25rem; font: inherit; }}
    #group-rankings {{ margin-top: 1rem; }}
    #group-rankings h2 {{ font-size: 1.1rem; }}
    #group-rankings ol {{ padding-left: 1.5rem; }}
    .sudoku-grid {{ width: min(100%, 18rem); aspect-ratio: 1; border-collapse: collapse; table-layout: fixed; background: white; }}
    .sudoku-grid td {{ border: 1px solid #9ca3af; text-align: center; font-size: clamp(1rem, 5vw, 1.7rem); }}
    .sudoku-grid td:nth-child(3n) {{ border-right: 3px solid #374151; }}
    .sudoku-grid tr:nth-child(3n) td {{ border-bottom: 3px solid #374151; }}
    .sudoku-grid tr:first-child td {{ border-top: 3px solid #374151; }}
    .sudoku-grid td:first-child {{ border-left: 3px solid #374151; }}
    .cell-input {{ width: 100%; height: 100%; box-sizing: border-box; padding: 0; border: 0; background: transparent; color: inherit; text-align: center; font: inherit; }}
    .cell-input:focus-visible {{ outline: 2px solid #2563eb; outline-offset: -3px; }}
    .given {{ font-weight: 700; }}
    #completion-message {{ margin: 1rem 0 0; color: #166534; font-size: 1.15rem; font-weight: 700; }}
    details {{ margin-top: 1.5rem; }}
    summary {{ cursor: pointer; font-weight: 600; }}
    @media print {{
      body {{ padding: 0; background: white; }}
      details {{ display: none; }}
    }}
  </style>
</head>
<body>
  <main>
    <form id="group-form">
      <p id="group-name-display">Group Name:</p>
      <input id="group-name" name="group-name" type="hidden">
      <div class="player-field">
        <label for="player-name">Your name</label>
        <input id="player-name" name="player-name" type="text" autocomplete="name" required>
      </div>
      <button id="add-group-member" type="submit" disabled>Add group member</button>
      <section id="group-rankings" aria-labelledby="ranking-title">
        <h2 id="ranking-title">Fastest in your group</h2>
        <p id="ranking-status" role="status" aria-live="polite">Loading rankings...</p>
        <ol id="ranking-list"></ol>
      </section>
      <p id="group-status" role="status" aria-live="polite"></p>
    </form>
    <h1>3x3 Sudoku</h1>
    <p class="description">Enter 1, 2, or 3 in each empty square. Each number appears once in every row and column. This puzzle has {clue_count} clues.</p>
    <section aria-label="Puzzle">
      {render_grid(puzzle, "Sudoku puzzle", editable=True)}
    </section>
    <p id="completion-message" role="status" aria-live="polite"></p>
    <details>
      <summary>Show solution</summary>
      {render_grid(solution, "Sudoku solution")}
    </details>
  </main>
  <script>
    const groupForm = document.querySelector("#group-form");
    const groupNameInput = document.querySelector("#group-name");
    const groupNameDisplay = document.querySelector("#group-name-display");
    const addGroupMemberButton = document.querySelector("#add-group-member");
    const groupStatus = document.querySelector("#group-status");
    const rankingStatus = document.querySelector("#ranking-status");
    const rankingList = document.querySelector("#ranking-list");
    const completionMessage = document.querySelector("#completion-message");
    const solution = {json.dumps(solution)};
    const urlGroupName = new URLSearchParams(window.location.search).get("group_name")?.trim();
    let startedAt = null;
    let elapsedSeconds = null;
    let playerName = "";
    let groupMemberSaved = false;
    let groupMemberSaveInProgress = false;

    async function loadGroupRankings() {{
      if (!urlGroupName) {{
        rankingStatus.textContent = "Choose a group to see its rankings.";
        return;
      }}

      rankingStatus.textContent = "Loading rankings...";
      rankingList.replaceChildren();
      try {{
        const query = new URLSearchParams({{ group_name: urlGroupName }});
        const response = await fetch(`/api/sudoku-groups?${{query}}`);
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to load group rankings.");

        const rankings = result.rankings.slice(0, 3);
        if (rankings.length === 0) {{
          rankingStatus.textContent = "No completed Sudoku times yet.";
          return;
        }}

        rankingStatus.textContent = "";
        rankings.forEach((entry) => {{
          const item = document.createElement("li");
          const minutes = Math.floor(entry.time_in_secs / 60);
          const seconds = entry.time_in_secs % 60;
          item.textContent = `${{entry.user_name}} — ${{minutes}} min ${{seconds}} secs`;
          rankingList.append(item);
        }});
      }} catch (error) {{
        rankingStatus.textContent = error.message;
      }}
    }}

    async function saveGroupMember() {{
      if (
        !urlGroupName || !playerName || elapsedSeconds === null
        || groupMemberSaved || groupMemberSaveInProgress
      ) return;
      groupMemberSaveInProgress = true;
      groupStatus.textContent = "Saving group information...";

      try {{
        const response = await fetch("/api/sudoku-groups", {{
          method: "POST",
          headers: {{ "Content-Type": "application/json" }},
          body: JSON.stringify({{
            group_name: urlGroupName,
            user_name: playerName,
            time_in_secs: elapsedSeconds,
          }}),
        }});
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to save the group information.");
        groupMemberSaved = true;
        groupStatus.textContent = "Group information and completion time saved.";
        await loadGroupRankings();
      }} catch (error) {{
        groupStatus.textContent = error.message;
      }} finally {{
        groupMemberSaveInProgress = false;
      }}
    }}

    groupNameInput.value = urlGroupName || "";
    groupNameDisplay.textContent = `Group Name: ${{urlGroupName || ""}}`;
    addGroupMemberButton.disabled = !urlGroupName;
    loadGroupRankings();

    groupForm.addEventListener("submit", async (event) => {{
      event.preventDefault();
      if (!urlGroupName) return;
      const formData = new FormData(groupForm);
      playerName = String(formData.get("player-name")).trim();
      if (elapsedSeconds === null) {{
        groupStatus.textContent = "Group information ready. Complete the puzzle to save your time.";
        return;
      }}
      await saveGroupMember();
    }});

    document.querySelectorAll(".cell-input").forEach((input) => {{
      input.addEventListener("input", () => {{
        if (input.value && !/^[1-{SIZE}]$/.test(input.value)) input.value = "";
        if (input.value && startedAt === null) startedAt = Date.now();

        const inputs = Array.from(document.querySelectorAll(".cell-input"));
        const solved = inputs.every((cell) => (
          cell.value !== ""
          && Number(cell.value) === solution[Number(cell.dataset.row)][Number(cell.dataset.column)]
        ));
        if (solved) {{
          elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
          const minutes = Math.floor(elapsedSeconds / 60);
          const seconds = elapsedSeconds % 60;
          completionMessage.textContent = `Congratulations! You completed the puzzle in ${{minutes}} min and ${{seconds}} secs.`;
          inputs.forEach((cell) => {{ cell.disabled = true; }});
          if (playerName) saveGroupMember();
        }}
      }});
    }});
  </script>
</body>
</html>
"""


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate a 3x3 Sudoku puzzle as an HTML file.")
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=Path("sudoku.html"),
        help="HTML file to create (default: sudoku.html)",
    )
    parser.add_argument(
        "--empty-cells",
        type=int,
        choices=range(SIZE * SIZE + 1),
        default=SIZE * SIZE - 6,
        help=f"number of empty cells in the puzzle (default: {SIZE * SIZE - 6}, leaving 6 clues)",
    )
    parser.add_argument("--seed", type=int, help="seed for repeatable puzzle generation")
    args = parser.parse_args()

    try:
        puzzle, solution = make_puzzle(args.empty_cells, random.Random(args.seed))
    except ValueError as error:
        parser.error(str(error))

    args.output.write_text(render_html(puzzle, solution), encoding="utf-8")
    print(f"Created {args.output}")


if __name__ == "__main__":
    main()