import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ServerInfoDto } from '../models/server-info-dto';
import { SudokuSolveResult } from '../models/sudoku-solve-result';
import { SudokuFinishResult } from '../models/sudoku-finish-result';
import { SudokuRecognizeResult } from '../models/sudoku-recognize-result';

@Injectable({
  providedIn: 'root'
})
export class SudokuService {

  // private apiUrl = "https://sudokusolve.azurewebsites.net/api";
  private apiUrl = "/api";
  //private apiUrl = "https://student.cloud.htl-leonding.ac.at/h.aitenbichler/sudokusolveserver/api/";

  private http = inject(HttpClient);

  getServerInfo() {
    return this.http.get<ServerInfoDto>(`${this.apiUrl}/info`);
  }

  // one "sudoku" parameter per row: ?sudoku=row1&sudoku=row2&...
  // HttpParams takes care of the URL encoding
  private sudokuParams(sudoku: string[]) {
    return new HttpParams({ fromObject: { sudoku } });
  }

  getSudokuSolveResult(sudoku: string[]) {
    return this.http.get<SudokuSolveResult>(`${this.apiUrl}/sudoku`, {
      params: this.sudokuParams(sudoku)
    });
  }

  getNext(sudoku: string[], row: number, col: number) {
    return this.http.get<string[]>(`${this.apiUrl}/sudoku/next`, {
      params: this.sudokuParams(sudoku).set('row', row).set('col', col)
    });
  }

  // no: 1-9 sets the number (if allowed), 0 clears the cell
  setNo(sudoku: string[], row: number, col: number, no: number) {
    return this.http.get<string[]>(`${this.apiUrl}/sudoku/set`, {
      params: this.sudokuParams(sudoku).set('row', row).set('col', col).set('no', no)
    });
  }

  // solves the whole sudoku; fails if it cannot be solved
  finish(sudoku: string[]) {
    return this.http.get<SudokuFinishResult>(`${this.apiUrl}/sudoku/finish`, {
      params: this.sudokuParams(sudoku)
    });
  }

  // reads the sudoku from a photo
  recognize(image: Blob) {
    const form = new FormData();
    form.append('image', image, 'sudoku.jpg');
    return this.http.post<SudokuRecognizeResult>(`${this.apiUrl}/sudoku/recognize`, form);
  }

  getSudokuSudokuSolutionCount(sudoku: string[]) {
    return this.http.get<number>(`${this.apiUrl}/sudoku/solutioncount`, {
      params: this.sudokuParams(sudoku)
    });
  }
}
