
import { Component, computed, inject, linkedSignal, model, viewChildren } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';

import { SudokuCellComponent } from '../sudoku-cell/sudoku-cell.component';
import { SudokuSolveField } from '../../models/sudoku-solve-field';

import { SudokuSolveResult } from '../../models/sudoku-solve-result';
import { SudokuService } from '../../services/sudoku.service';

@Component({
  selector: 'app-sudoku-board',
  templateUrl: './sudoku-board.component.html',
  styleUrls: ['./sudoku-board.component.css'],
  imports: [SudokuCellComponent]
})
export class SudokuBoardComponent  {

  private sudokuService = inject(SudokuService);

  sudoku = model<string[]>();   // two-way binding: [(sudoku)]

  // reloads automatically whenever sudoku() changes
  private solveResultResource = rxResource({
    params: () => this.sudoku(),
    stream: ({ params }) => this.sudokuService.getSudokuSolveResult(params)
  });

  // keep the previous result while the next one is loading (avoids flicker)
  solveResult = linkedSignal<SudokuSolveResult | undefined, SudokuSolveResult | undefined>({
    source: () => this.solveResultResource.hasValue() ? this.solveResultResource.value() : undefined,
    computation: (result, previous) => result ?? previous?.value
  });

  private cells = viewChildren(SudokuCellComponent);

  // level per cell position of the currently shown explanation
  private highlights = computed(() => {
    // if a cell is listed more than once, the later level in this list wins
    const priority = [2, 5, 3, 4];
    const highlights = new Map<number, number>();

    for (const { row, col, level } of this.cells().flatMap(cell => cell.highlightCells())) {
      const key = row * 9 + col;
      const current = highlights.get(key);
      if (current === undefined || priority.indexOf(level) > priority.indexOf(current)) {
        highlights.set(key, level);
      }
    }
    return highlights;
  });

  getHighlight(row: number, col: number) {
    return this.highlights().get(row * 9 + col);
  }

  getSolveResultField(row: number, col: number) : SudokuSolveField | undefined{
    return this.solveResult()?.field?.find(f => f.row == row && f.col == col);
  }

  onNext(row: number, col: number){
    console.log('onNext', row, col);
    this.sudokuService.getNext(this.sudoku()!,row,col).subscribe({
      next: data=>{
        this.sudoku.set(data);    // also notifies the parent (sudokuChange)
        console.log('done', row, col);
      },
      error: error=>{
        console.error('Error next:', error);
      }
    });

  }

  // the server returns the unchanged sudoku if the number is not allowed
  onSet(row: number, col: number, no: number){
    this.sudokuService.setNo(this.sudoku()!,row,col,no).subscribe({
      next: data=>{
        this.sudoku.set(data);
      },
      error: error=>{
        console.error('Error set:', error);
      }
    });
  }
}
