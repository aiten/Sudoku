import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SudokuCellComponent } from './sudoku-cell.component';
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

  it('should emit next on click', () => {
    let emitted = false;
    component.next.subscribe(() => (emitted = true));
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    expect(emitted).toBe(true);
  });
});
