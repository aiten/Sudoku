import { Component, DestroyRef, ElementRef, computed, inject, input, linkedSignal, output } from '@angular/core';
import { SudokuSolveExplanation, SudokuSolveExplanationCell, SudokuSolveField } from '../../models/sudoku-solve-field';

// delays of the tooltip in ms: opening, so that it does not pop up while the mouse only passes by;
// closing, so that the mouse can leave it for a moment
export const TOOLTIP_OPEN_DELAY = 400;
export const TOOLTIP_CLOSE_DELAY = 300;
export const LONG_PRESS_DELAY = 500;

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
    // tooltip: the popup is a child of the host, so moving into it does not leave the cell
    '(mouseenter)': 'onMouseEnter()',
    '(mouseleave)': 'onMouseLeave()',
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
  set = output<number>();   // key 0-9 pressed: 0 clears the cell

  private element = inject<ElementRef<HTMLElement>>(ElementRef);

  // why numbers are excluded (only for empty cells)
  explanations = computed<SudokuSolveExplanation[]>(() => {
    const field = this.field();

    if (field === undefined || field.no != null) {
      return [];
    }

    return field.notPossibleDetails ?? [];
  });

  // closes automatically when the field changes
  showExplanation = linkedSignal({
    source: this.field,
    computation: () => false
  });

  // index of the explanation whose cells are highlighted
  selected = linkedSignal<boolean, number | undefined>({
    source: this.showExplanation,
    computation: () => undefined
  });

  // a pinned popup stays open when the mouse leaves the cell
  private pinned = linkedSignal({
    source: this.showExplanation,
    computation: () => false
  });

  // cells to highlight by the board: only while the popup is open
  highlightCells = computed<SudokuSolveExplanationCell[]>(() => {
    const selected = this.selected();
    return this.showExplanation() && selected !== undefined
      ? this.explanations()[selected]?.cells ?? []
      : [];
  });

  private hoverTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearHoverTimer());
  }

  onMouseEnter() {
    // hovering focuses the cell, so that a number can be typed without changing it by a click
    this.element.nativeElement.querySelector<HTMLElement>('.mycell')?.focus({ preventScroll: true });
    this.clearHoverTimer();
    if (this.explanations().length > 0 && !this.showExplanation()) {
      this.hoverTimer = setTimeout(() => this.showExplanation.set(true), TOOLTIP_OPEN_DELAY);
    }
  }

  onMouseLeave() {
    this.clearHoverTimer();
    if (this.showExplanation() && !this.pinned()) {
      this.hoverTimer = setTimeout(() => this.closeExplanation(), TOOLTIP_CLOSE_DELAY);
    }
  }

  private clearHoverTimer() {
    clearTimeout(this.hoverTimer);
  }

  select(index: number) {
    this.selected.set(index);
    this.pinned.set(true);
  }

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
    this.pinned.set(true);   // a moved popup shall stay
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
    this.clearHoverTimer();
    this.cancelLongPress();
    this.showExplanation.set(true);
    this.select(0);
  }

  // touch devices (iPad) have no hover and no reliable context menu: a long press shows the explanation
  private longPressTimer?: ReturnType<typeof setTimeout>;
  private longPressed = false;

  onPointerDown(event: PointerEvent) {
    this.cancelLongPress();
    this.longPressed = false;
    if (event.pointerType === 'mouse' || this.explanations().length === 0) {
      return;
    }
    this.longPressTimer = setTimeout(() => {
      this.longPressed = true;
      this.showExplanation.set(true);
      this.select(0);
    }, LONG_PRESS_DELAY);
  }

  cancelLongPress() {
    clearTimeout(this.longPressTimer);
  }

  onClick() {
    this.cancelLongPress();
    if (this.longPressed) {
      this.longPressed = false;   // the release of a long press is not a click
      return;
    }
    this.closeExplanation();
    this.next.emit();
  }

  onKeyDown(event: KeyboardEvent) {
    // keep browser shortcuts like Ctrl+0
    if (event.ctrlKey || event.altKey || event.metaKey || !/^[0-9]$/.test(event.key)) {
      return;
    }
    event.preventDefault();
    this.closeExplanation();
    this.set.emit(Number(event.key));
  }

  closeExplanation() {
    this.clearHoverTimer();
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
