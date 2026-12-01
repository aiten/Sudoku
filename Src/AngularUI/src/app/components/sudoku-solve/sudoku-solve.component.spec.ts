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

  it('should display the solution count', async () => {
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });
    httpMock.expectOne(r => r.url === '/api/sudoku/solutioncount').flush(42);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(component.solutionCount()).toBe('42');
    expect((fixture.nativeElement as HTMLElement).querySelector('.solution-count')?.textContent)
      .toContain('Solution Count: 42');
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
