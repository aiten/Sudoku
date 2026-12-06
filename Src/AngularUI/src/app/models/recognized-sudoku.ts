import { SudokuRecognizeResult } from './sudoku-recognize-result';

/**
 * Prepares the recognized sudoku for the board: the server rejects a sudoku which breaks the rules,
 * so digits which are twice in a row, column or block are removed (both, we don't know which one is wrong).
 * check: names (like "A1") of the removed and the uncertain cells.
 */
export function prepareRecognized(result: SudokuRecognizeResult) {
  const values = result.sudoku.map(line => line.split(',').map(value => value.trim()));

  const sameUnit = (r1: number, c1: number, r2: number, c2: number) =>
    r1 === r2 || c1 === c2 ||
    (Math.floor(r1 / 3) === Math.floor(r2 / 3) && Math.floor(c1 / 3) === Math.floor(c2 / 3));

  const cells = Array.from({ length: 81 }, (_, i) => ({ row: Math.floor(i / 9), col: i % 9 }));

  const conflicts = cells.filter(a => values[a.row][a.col] !== '' && cells.some(b =>
    (a.row !== b.row || a.col !== b.col) &&
    values[a.row][a.col] === values[b.row][b.col] &&
    sameUnit(a.row, a.col, b.row, b.col)));

  conflicts.forEach(({ row, col }) => values[row][col] = '');

  const keys = new Set([...result.uncertain, ...conflicts].map(({ row, col }) => row * 9 + col));
  const check = [...keys]
    .sort((a, b) => a - b)
    .map(key => `${'ABCDEFGHI'[key % 9]}${Math.floor(key / 9) + 1}`);

  return {
    sudoku: values.map(line => line.join(',')),
    empty: values.every(line => line.every(value => value === '')),
    check
  };
}
