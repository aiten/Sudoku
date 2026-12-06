import { Injectable, signal } from '@angular/core';

// keeps the current sudoku while the user switches between views
// held in memory only: reloading the program shows the demo again
@Injectable({
  providedIn: 'root'
})
export class SudokuStateService {

  readonly sudoku = signal<string[]>(
  [
    "1, ,8,5, , ,2,3,4",
    "5, , ,3, ,2,1,7,8",
    " , , ,8, , ,5,6,9",
    "8, , ,6, ,5,7,9,3",
    " , ,5,9, , ,4,8,1",
    "3, , , , ,8,6,5,2",
    "9,8, ,2, ,6,3,1, ",
    " , , , , , ,8, , ",
    " , , ,7,8, ,9, , ",
  ]);

  // cells to check after reading a photo, belongs to the current sudoku
  readonly checkCells = signal<string[]>([]);
}
