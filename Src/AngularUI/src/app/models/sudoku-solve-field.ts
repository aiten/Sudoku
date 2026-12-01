export interface SudokuSolveField {
    row: number;
    col: number;

    no?: number | null;   // server sends null for empty cells

    allPossible: number[];
    possible: number[];
    notPossibleExplanation?: string[];
}
