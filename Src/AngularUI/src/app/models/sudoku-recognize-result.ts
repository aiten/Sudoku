export class SudokuRecognizeResult {
    sudoku!: string[];                              // same format as the other requests, empty fields are ''
    uncertain!: { row: number; col: number }[];     // cells the user should check
    isValid!: boolean;                              // false: the digits break the sudoku rules
}
