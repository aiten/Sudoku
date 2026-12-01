
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { SudokuBoardComponent } from '../sudoku-board/sudoku-board.component';
import { SudokuService } from '../../services/sudoku.service';

@Component({
  selector: 'app-sudoku-solve',
  templateUrl: './sudoku-solve.component.html',
  styleUrls: ['./sudoku-solve.component.css'],
  imports: [SudokuBoardComponent]
})
export class SudokuSolveComponent {

  private sudokuService = inject(SudokuService);

  sudoku = signal<string[]>(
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

  // reloads automatically whenever sudoku() changes (also when changed by the board)
  private solutionCountResource = rxResource({
    params: () => this.sudoku(),
    stream: ({ params }) => this.sudokuService.getSudokuSudokuSolutionCount(params)
  });

  solutionCount = computed(() => {
    if (this.solutionCountResource.error()) {
      return '?';
    }
    return this.solutionCountResource.hasValue() ? `${this.solutionCountResource.value()}` : '';
  });

  // assign a new (empty) sudoku: board and solution count reload automatically
  newSudoku() {
    this.sudoku.set(Array(9).fill(' , , , , , , , , '));
  }
}
