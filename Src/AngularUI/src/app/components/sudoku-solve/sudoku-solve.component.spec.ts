import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { SudokuSolveComponent } from './sudoku-solve.component';

describe('SudokuSolveComponent', () => {
  let component: SudokuSolveComponent;
  let fixture: ComponentFixture<SudokuSolveComponent>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SudokuSolveComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(SudokuSolveComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('should create and load solve result and solution count', () => {
    expect(component).toBeTruthy();
    expect(component.sudoku().length).toBe(9);
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });
    httpMock.expectOne(r => r.url === '/api/sudoku/solutioncount').flush(1);
  });

  function takePhoto() {
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });
    httpMock.expectOne(r => r.url === '/api/sudoku/solutioncount').flush(1);
    component.recognize(new Blob(['x']));
    return httpMock.expectOne('/api/sudoku/recognize');
  }

  it('should set the recognized sudoku and name the cells to check', () => {
    const request = takePhoto();
    expect(request.request.method).toBe('POST');
    expect(request.request.body.get('image')).toBeTruthy();

    // 5 twice in the first row: both are removed
    const lines = ['5,3,,,5,,,,', ...Array(8).fill(',,,,,,,,')];
    request.flush({ sudoku: lines, uncertain: [{ row: 1, col: 2 }], isValid: false });
    fixture.detectChanges();

    expect(component.sudoku()[0]).toBe(',3,,,,,,,');
    expect(component.checkCells()).toEqual(['A1', 'E1', 'C2']);
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });
    httpMock.expectOne(r => r.url === '/api/sudoku/solutioncount').flush(1);
  });

  it('should keep the sudoku if the photo contains none', () => {
    const previous = component.sudoku();
    takePhoto().flush('', { status: 422, statusText: 'Unprocessable Entity' });

    expect(component.sudoku()).toBe(previous);
    expect(component.recognizeError()).toBe('No sudoku found in the photo.');
  });

  it('should keep the sudoku if no digit could be read', () => {
    const previous = component.sudoku();
    takePhoto().flush({ sudoku: Array(9).fill(',,,,,,,,'), uncertain: [], isValid: true });

    expect(component.sudoku()).toBe(previous);
    expect(component.recognizeError()).toContain('No digits');
  });

  it('should assign an empty sudoku on new and reload the board', () => {
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });
    httpMock.expectOne(r => r.url === '/api/sudoku/solutioncount').flush(1);

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.toolbar button')!.click();
    fixture.detectChanges();

    const empty = Array(9).fill(' , , , , , , , , ');
    expect(component.sudoku()).toEqual(empty);

    const req = httpMock.expectOne(r => r.url === '/api/sudoku');
    expect(req.request.params.getAll('sudoku')).toEqual(empty);
    req.flush({ field: [] });
    const countReq = httpMock.expectOne(r => r.url === '/api/sudoku/solutioncount');
    expect(countReq.request.params.getAll('sudoku')).toEqual(empty);
    countReq.flush(0);
  });

  const flushReload = () => {
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });
    httpMock.expectOne(r => r.url === '/api/sudoku/solutioncount').flush(1);
  };

  const solveButton = () =>
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.toolbar button')[1];

  it('should assign the solved sudoku on solve', () => {
    flushReload();
    const requested = component.sudoku();

    solveButton().click();
    fixture.detectChanges();
    expect(solveButton().disabled).toBe(true);

    const req = httpMock.expectOne(r => r.url === '/api/sudoku/finish');
    expect(req.request.params.getAll('sudoku')).toEqual(requested);
    const solved = Array(9).fill('1,2,3,4,5,6,7,8,9');
    req.flush({ sudoku: solved, info: [] });
    fixture.detectChanges();

    expect(component.sudoku()).toEqual(solved);
    expect(solveButton().disabled).toBe(false);
    flushReload();
  });

  it('should show an error if the sudoku cannot be solved', () => {
    flushReload();

    solveButton().click();
    httpMock
      .expectOne(r => r.url === '/api/sudoku/finish')
      .flush('fail', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('[role=alert]')?.textContent)
      .toContain('Cannot solve sudoku.');
  });

  it('should ignore the solution if the sudoku has changed meanwhile', () => {
    flushReload();

    solveButton().click();
    const req = httpMock.expectOne(r => r.url === '/api/sudoku/finish');
    component.newSudoku();
    fixture.detectChanges();
    req.flush({ sudoku: Array(9).fill('1,2,3,4,5,6,7,8,9'), info: [] });
    fixture.detectChanges();

    expect(component.sudoku()).toEqual(Array(9).fill(' , , , , , , , , '));
    flushReload();
  });

  it('should display the solution count', async () => {
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });
    httpMock.expectOne(r => r.url === '/api/sudoku/solutioncount').flush(42);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.solutionCount()).toBe('42');
    expect((fixture.nativeElement as HTMLElement).querySelector('.solution-count')?.textContent)
      .toContain('Solution Count: 42');
  });

  it('should display the count of filled digits', () => {
    flushReload();
    const filled = () =>
      (fixture.nativeElement as HTMLElement).querySelector('.counts .filled-count')?.textContent;

    expect(component.filledCount()).toBe(42);
    expect(filled()).toContain('Filled: 42 / 81');

    component.newSudoku();
    fixture.detectChanges();

    expect(filled()).toContain('Filled: 0 / 81');
    flushReload();
  });

  it('should remember the sudoku if the view is left and opened again', () => {
    flushReload();
    component.newSudoku();
    fixture.detectChanges();
    flushReload();
    fixture.destroy();

    fixture = TestBed.createComponent(SudokuSolveComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.sudoku()).toEqual(Array(9).fill(' , , , , , , , , '));
    flushReload();
  });

  it('should display ? if the solution count fails', async () => {
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });
    httpMock
      .expectOne(r => r.url === '/api/sudoku/solutioncount')
      .flush('fail', { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();

    expect(component.solutionCount()).toBe('?');
  });
});
