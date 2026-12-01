export interface SudokuSolveField {
    row: number;
    col: number;

    no?: number | null;   // server sends null for empty cells

    allPossible: number[];
    possible: number[];
    notPossibleExplanation?: string[];
    notPossibleDetails?: SudokuSolveExplanation[];   // missing on older servers
}

export interface SudokuSolveExplanation {
    text: string;
    cells: SudokuSolveExplanationCell[];
}

export interface SudokuSolveExplanationCell {
    row: number;
    col: number;
    level: number;   // role of the cell, see NotPossibleBase.Explain on the server
}
