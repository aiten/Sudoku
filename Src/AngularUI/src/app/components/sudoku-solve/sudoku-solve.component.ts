
import { Component, computed, inject, linkedSignal, signal }from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { SudokuBoardComponent } from '../sudoku-board/sudoku-board.component';
import { CameraButtonComponent } from '../camera-button/camera-button.component';
import { SudokuService } from '../../services/sudoku.service';
import { prepareRecognized } from '../../models/recognized-sudoku';

@Component({
  selector: 'app-sudoku-solve',
  templateUrl: './sudoku-solve.component.html',
  styleUrls: ['./sudoku-solve.component.css'],
  imports: [SudokuBoardComponent, CameraButtonComponent]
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

  // number of cells which already contain a digit
  filledCount = computed(() =>
    this.sudoku()
      .flatMap(line => line.split(','))
      .filter(value => value.trim() !== '')
      .length);

  finishing = signal(false);

  // cleared automatically when the sudoku changes
  finishError = linkedSignal({
    source: this.sudoku,
    computation: () => ''
  });

  // let the server solve the sudoku
  finish() {
    const requested = this.sudoku();
    this.finishing.set(true);
    this.finishError.set('');

    // the answer is outdated if the sudoku has been changed in the meantime
    this.sudokuService.finish(requested).subscribe({
      next: result => {
        this.finishing.set(false);
        if (this.sudoku() === requested) {
          this.sudoku.set(result.sudoku);
        }
      },
      error: () => {
        this.finishing.set(false);
        if (this.sudoku() === requested) {
          this.finishError.set('Cannot solve sudoku.');
        }
      }
    });
  }

  recognizing = signal(false);
  // stays visible while the user corrects the cells
  recognizeError = signal('');
  checkCells = signal<string[]>([]);

  // let the server read the sudoku from a photo
  recognize(photo: Blob) {
    const previous = this.sudoku();
    this.recognizing.set(true);
    this.clearRecognizeMessages();

    this.sudokuService.recognize(photo).subscribe({
      next: result => {
        this.recognizing.set(false);
        // don't overwrite changes made while waiting
        if (this.sudoku() !== previous) {
          return;
        }
        const recognized = prepareRecognized(result);
        if (recognized.empty) {
          this.recognizeError.set('No digits could be read.');
          return;
        }
        this.sudoku.set(recognized.sudoku);
        this.checkCells.set(recognized.check);
      },
      error: (error: HttpErrorResponse) => {
        this.recognizing.set(false);
        const messages: Record<number, string> = {
          400: 'This image format is not supported.',
          413: 'The image is too large.',
          422: 'No sudoku found in the photo.'
        };
        this.recognizeError.set(messages[error.status] ?? 'The photo could not be processed.');
      }
    });
  }

  private clearRecognizeMessages() {
    this.recognizeError.set('');
    this.checkCells.set([]);
  }

  // assign a new (empty) sudoku: board and solution count reload automatically
  newSudoku() {
    this.clearRecognizeMessages();
    this.sudoku.set(Array(9).fill(' , , , , , , , , '));
  }
}
