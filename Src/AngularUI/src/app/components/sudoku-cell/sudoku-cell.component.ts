import { Component, computed, input, output } from '@angular/core';
import { SudokuSolveField } from '../../models/sudoku-solve-field';

@Component({
  selector: 'app-sudoku-cell',
  templateUrl: './sudoku-cell.component.html',
  styleUrls: ['./sudoku-cell.component.css'],
  imports: [],
  // the cell knows its position and draws the box borders itself
  host: {
    '[class.box-left]': 'col() === 0',
    '[class.box-right]': 'col() % 3 === 2',
    '[class.box-top]': 'row() === 0',
    '[class.box-bottom]': 'row() % 3 === 2',
  }
})

export class SudokuCellComponent {
  row = input.required<number>();
  col = input.required<number>();
  field = input<SudokuSolveField>();
  next = output();

  text = computed(() => {
    const field = this.field();

    if (field === undefined) {
      return '';
    }

    if (field.no == null) {

      const sub = field.possible;
      const possible = field.possible.join(',');
      const notPossible = field.allPossible.filter(p => !sub.includes(p)).join(',');

      if (notPossible.length === 0) {
        return possible;
      }

      return possible + " - " + notPossible;
    }

    return field.no?.toString() ?? '';
  });

  cssClass = computed(() => {
    const field = this.field();

    if (field === undefined) {
      return 'mycell';
    }

    if (field.no == null) {
      if (field.possible.length === 1) {

        return `mycell isOnlyOne`;
      }
      return `mycell isEmpty`;
    }

    return `mycell haveNo`;
  });
}
