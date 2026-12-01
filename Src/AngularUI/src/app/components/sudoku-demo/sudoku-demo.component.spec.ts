import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { SudokuDemoComponent } from './sudoku-demo.component';

describe('SudokuDemoComponent', () => {
  let component: SudokuDemoComponent;
  let fixture: ComponentFixture<SudokuDemoComponent>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SudokuDemoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(SudokuDemoComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => httpMock.verify());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render all demos collapsed', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('h4').length).toBe(component.sudokus.length);
    expect(el.querySelectorAll('app-sudoku-board').length).toBe(0);
  });

  it('should show a board when a demo is expanded', () => {
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(el.querySelectorAll('app-sudoku-board').length).toBe(1);
    httpMock.expectOne(r => r.url === '/api/sudoku').flush({ field: [] });
  });
});
