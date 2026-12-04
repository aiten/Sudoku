import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SudokuCellComponent, TOOLTIP_CLOSE_DELAY, TOOLTIP_OPEN_DELAY } from './sudoku-cell.component';
import { SudokuSolveField } from '../../models/sudoku-solve-field';

describe('SudokuCellComponent', () => {
  let component: SudokuCellComponent;
  let fixture: ComponentFixture<SudokuCellComponent>;

  // the server sends "no": null for empty cells
  const emptyField = (possible: number[]): SudokuSolveField =>
    ({ row: 0, col: 0, no: null, allPossible: [1, 2, 3], possible });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SudokuCellComponent],
    });
    fixture = TestBed.createComponent(SudokuCellComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('row', 4);
    fixture.componentRef.setInput('col', 4);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const boxClasses = () => {
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    return ['box-left', 'box-right', 'box-top', 'box-bottom'].filter(c => host.classList.contains(c));
  };

  it('should have no box border in the middle of a box', () => {
    expect(boxClasses()).toEqual([]);
  });

  it('should have left and top border in the top left corner', () => {
    fixture.componentRef.setInput('row', 0);
    fixture.componentRef.setInput('col', 0);
    expect(boxClasses()).toEqual(['box-left', 'box-top']);
  });

  it('should have right and bottom border at the end of a box', () => {
    fixture.componentRef.setInput('row', 5);
    fixture.componentRef.setInput('col', 8);
    expect(boxClasses()).toEqual(['box-right', 'box-bottom']);
  });

  it('should render an empty cell without field', () => {
    expect(component.text()).toBe('');
    expect(component.cssClass()).toBe('mycell');
  });

  it('should show the number of a filled cell', () => {
    fixture.componentRef.setInput('field', { row: 0, col: 0, no: 5, allPossible: [], possible: [] });
    expect(component.text()).toBe('5');
    expect(component.cssClass()).toBe('mycell haveNo');
  });

  it('should show possible and not possible numbers of an empty cell', () => {
    fixture.componentRef.setInput('field', emptyField([1, 3]));
    expect(component.text()).toBe('1,3 - 2');
    expect(component.cssClass()).toBe('mycell isEmpty');
  });

  it('should treat a missing number like an empty cell', () => {
    fixture.componentRef.setInput('field', { row: 0, col: 0, allPossible: [1, 2, 3], possible: [1, 3] });
    expect(component.text()).toBe('1,3 - 2');
    expect(component.cssClass()).toBe('mycell isEmpty');
  });

  it('should mark a cell with only one possibility', () => {
    fixture.componentRef.setInput('field', emptyField([2]));
    expect(component.cssClass()).toBe('mycell isOnlyOne');
  });

  const rightClick = (target: Element) => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  const element = () => fixture.nativeElement as HTMLElement;
  const popup = () => element().querySelector('.explanation');

  const showExplainedField = () => {
    fixture.componentRef.setInput('field',
      { ...emptyField([1, 3]), notPossibleDetails: [{ text: '2: only in row (B3)', cells: [] }] });
    fixture.detectChanges();
  };

  it('should show the explanation on right click', () => {
    showExplainedField();
    expect(element().classList).toContain('has-explanation');
    expect(popup()).toBeNull();

    const event = rightClick(element().querySelector('button')!);

    expect(event.defaultPrevented).toBe(true);
    expect(popup()!.textContent).toContain('Cell E5');
    expect(popup()!.textContent).toContain('2: only in row (B3)');
  });

  it('should keep the browser menu without explanation', () => {
    fixture.componentRef.setInput('field', emptyField([1, 3]));
    fixture.detectChanges();

    const event = rightClick(element().querySelector('button')!);

    expect(event.defaultPrevented).toBe(false);
    expect(popup()).toBeNull();
    expect(element().classList).not.toContain('has-explanation');
  });

  it.each([
    ['Escape', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))],
    ['click outside', () => document.body.click()],
    ['right click outside', () => rightClick(document.body)],
    ['close button', () => (popup()!.querySelector('.btn-close') as HTMLElement).click()],
    ['new field', () => fixture.componentRef.setInput('field', emptyField([1]))],
  ])('should close the explanation: %s', (_, close) => {
    showExplainedField();
    rightClick(element().querySelector('button')!);
    expect(popup()).not.toBeNull();

    close();
    fixture.detectChanges();

    expect(popup()).toBeNull();
  });

  it('should highlight the cells of the selected explanation while the popup is open', () => {
    const cells = (row: number) => [{ row, col: 0, level: 3 }];
    fixture.componentRef.setInput('field', { ...emptyField([1]), notPossibleDetails: [
      { text: 'first', cells: cells(1) },
      { text: 'second', cells: cells(2) },
    ] });
    fixture.detectChanges();
    expect(component.highlightCells()).toEqual([]);

    rightClick(element().querySelector('button')!);
    expect(component.highlightCells()).toEqual(cells(1));

    (popup()!.querySelectorAll('.explanation-item')[1] as HTMLElement).click();
    expect(component.highlightCells()).toEqual(cells(2));

    component.closeExplanation();
    expect(component.highlightCells()).toEqual([]);
  });

  describe('tooltip', () => {
    const cells = [{ row: 1, col: 0, level: 3 }];

    beforeEach(() => {
      vi.useFakeTimers();
      fixture.componentRef.setInput('field',
        { ...emptyField([1]), notPossibleDetails: [{ text: '2: test', cells }] });
      fixture.detectChanges();
    });

    afterEach(() => vi.useRealTimers());

    const mouse = (type: 'mouseenter' | 'mouseleave', wait: number) => {
      element().dispatchEvent(new MouseEvent(type));
      vi.advanceTimersByTime(wait);
      fixture.detectChanges();
    };
    const item = () => popup()!.querySelector('.explanation-item') as HTMLElement;

    it('should open delayed on hover without highlighting', () => {
      mouse('mouseenter', TOOLTIP_OPEN_DELAY - 1);
      expect(popup()).toBeNull();

      vi.advanceTimersByTime(1);
      fixture.detectChanges();

      expect(item().textContent).toContain('2: test');
      expect(component.highlightCells()).toEqual([]);
    });

    it('should not open if the mouse only passes by', () => {
      mouse('mouseenter', TOOLTIP_OPEN_DELAY - 1);
      mouse('mouseleave', TOOLTIP_OPEN_DELAY);
      expect(popup()).toBeNull();
    });

    it('should close after leaving without selection', () => {
      mouse('mouseenter', TOOLTIP_OPEN_DELAY);
      mouse('mouseleave', TOOLTIP_CLOSE_DELAY);
      expect(popup()).toBeNull();
    });

    it('should stay open after selecting an entry', () => {
      mouse('mouseenter', TOOLTIP_OPEN_DELAY);
      item().click();
      mouse('mouseleave', TOOLTIP_CLOSE_DELAY);

      expect(popup()).not.toBeNull();
      expect(component.highlightCells()).toEqual(cells);
    });

    it('should not open after a click on the cell', () => {
      mouse('mouseenter', 0);
      element().querySelector('button')!.click();
      vi.advanceTimersByTime(TOOLTIP_OPEN_DELAY);
      fixture.detectChanges();
      expect(popup()).toBeNull();
    });
  });

  it('should focus the cell on hover', () => {
    document.body.appendChild(element());
    element().dispatchEvent(new MouseEvent('mouseenter'));
    expect(document.activeElement).toBe(element().querySelector('.mycell'));
    element().remove();
  });

  it('should emit the number of a pressed key', () => {
    const emitted: number[] = [];
    component.set.subscribe(no => emitted.push(no));
    const press = (init: KeyboardEventInit) =>
      element().querySelector('button')!.dispatchEvent(new KeyboardEvent('keydown', init));

    press({ key: '0' });
    press({ key: '7' });
    press({ key: 'a' });
    press({ key: '0', ctrlKey: true });

    expect(emitted).toEqual([0, 7]);
  });

  it('should emit next on click', () => {
    let emitted = false;
    component.next.subscribe(() => (emitted = true));
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    expect(emitted).toBe(true);
  });
});
