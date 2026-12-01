import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { SudokuBoardComponent } from './sudoku-board.component';

describe('SudokuBoardComponent', () => {
  let component: SudokuBoardComponent;
  let fixture: ComponentFixture<SudokuBoardComponent>;
  let httpMock: HttpTestingController;

  const sudoku: string[] = Array(9).fill(' , , , , , , , , ');

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SudokuBoardComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(SudokuBoardComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('should render 81 cells', () => {
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('app-sudoku-cell').length).toBe(81);
  });

  it('should load the solve result but no solution count', () => {
    fixture.componentRef.setInput('sudoku', sudoku);
    fixture.detectChanges();

    const req = httpMock.expectOne(r => r.url === '/api/sudoku');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.getAll('sudoku')).toEqual(sudoku);
    expect(req.request.urlWithParams).toContain('?sudoku=%20,%20,');
    req.flush({ field: [{ row: 0, col: 0, no: 7, allPossible: [], possible: [] }] });
    httpMock.expectNone(r => r.url === '/api/sudoku/solutioncount');
  });

  it('should find the field of the solve result', async () => {
    fixture.componentRef.setInput('sudoku', sudoku);
    fixture.detectChanges();
    httpMock
      .expectOne(r => r.url === '/api/sudoku')
      .flush({ field: [{ row: 2, col: 3, no: 7, allPossible: [], possible: [] }] });
    await fixture.whenStable();

    expect(component.getSolveResultField(2, 3)?.no).toBe(7);
    expect(component.getSolveResultField(0, 0)).toBeUndefined();
  });

  it('should update the sudoku on next', async () => {
    fixture.componentRef.setInput('sudoku', sudoku);
    fixture.detectChanges();
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });

    const changed = ['1, , , , , , , , ', ...sudoku.slice(1)];
    component.onNext(0, 0);
    const req = httpMock.expectOne(r => r.url === '/api/sudoku/next');
    expect(req.request.params.getAll('sudoku')).toEqual(sudoku);
    expect(req.request.params.get('row')).toBe('0');
    expect(req.request.params.get('col')).toBe('0');
    req.flush(changed);

    expect(component.sudoku()).toEqual(changed);

    // the changed sudoku triggers a reload of the solve result
    fixture.detectChanges();
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });
    await fixture.whenStable();
  });
});
