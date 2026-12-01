import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ServerInfoDto } from '../models/server-info-dto';
import { SudokuSolveResult } from '../models/sudoku-solve-result';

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

  getSudokuSudokuSolutionCount(sudoku: string[]) {
    return this.http.get<number>(`${this.apiUrl}/sudoku/solutioncount`, {
      params: this.sudokuParams(sudoku)
    });
  }
}
