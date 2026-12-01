import { Component, ElementRef, computed, inject, input, linkedSignal, output } from '@angular/core';
import { SudokuSolveExplanation, SudokuSolveExplanationCell, SudokuSolveField } from '../../models/sudoku-solve-field';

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
    '[class.has-explanation]': 'explanations().length > 0',
    '[class.explaining]': 'showExplanation()',
    '[attr.data-highlight]': 'highlight() ?? null',
    // close the explanation popup on clicks outside of this cell and on Escape
    '(document:click)': 'closeIfOutside($event)',
    '(document:contextmenu)': 'closeIfOutside($event)',
    '(document:keydown.escape)': 'closeExplanation()',
  }
})

export class SudokuCellComponent {
  row = input.required<number>();
  col = input.required<number>();
  field = input<SudokuSolveField>();
  highlight = input<number>();   // level, if this cell is part of the shown explanation
  next = output();

  private element = inject<ElementRef<HTMLElement>>(ElementRef);

  // why numbers are excluded (only for empty cells)
  explanations = computed<SudokuSolveExplanation[]>(() => {
    const field = this.field();

    if (field === undefined || field.no != null) {
      return [];
    }

    // older servers only send the texts: nothing to highlight
    return field.notPossibleDetails
      ?? field.notPossibleExplanation?.map(text => ({ text, cells: [] }))
      ?? [];
  });

  // closes automatically when the field changes
  showExplanation = linkedSignal({
    source: this.field,
    computation: () => false
  });

  // index of the explanation whose cells are highlighted
  selected = linkedSignal({
    source: this.field,
    computation: () => 0
  });

  // cells to highlight by the board: only while the popup is open
  highlightCells = computed<SudokuSolveExplanationCell[]>(() =>
    this.showExplanation() ? this.explanations()[this.selected()]?.cells ?? [] : []
  );

  // the popup can be moved, in case it covers highlighted cells
  offset = linkedSignal({
    source: this.showExplanation,
    computation: () => ({ x: 0, y: 0 })
  });

  private dragStart?: { x: number; y: number };

  onDragStart(event: PointerEvent) {
    if ((event.target as HTMLElement).closest('button')) {
      return;   // the close button is not a drag handle
    }
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    this.dragStart = { x: event.clientX - this.offset().x, y: event.clientY - this.offset().y };
  }

  onDragMove(event: PointerEvent) {
    if (this.dragStart) {
      this.offset.set({ x: event.clientX - this.dragStart.x, y: event.clientY - this.dragStart.y });
    }
  }

  onDragEnd() {
    this.dragStart = undefined;
  }

  // right click (or context menu key): show the explanation instead of the browser menu
  onContextMenu(event: Event) {
    if (this.explanations().length === 0) {
      return;   // nothing to explain: keep the browser menu
    }
    event.preventDefault();
    this.selected.set(0);
    this.showExplanation.set(true);
  }

  onClick() {
    this.closeExplanation();
    this.next.emit();
  }

  closeExplanation() {
    this.showExplanation.set(false);
  }

  closeIfOutside(event: Event) {
    if (!this.element.nativeElement.contains(event.target as Node)) {
      this.closeExplanation();
    }
  }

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
