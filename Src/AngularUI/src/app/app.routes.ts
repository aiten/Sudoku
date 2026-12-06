import { Routes } from '@angular/router';
import { ServerInfoComponent } from './components/server-info/server-info.component';
import { SudokuSolveComponent } from './components/sudoku-solve/sudoku-solve.component';
import { SudokuDemoComponent } from './components/sudoku-demo/sudoku-demo.component';

export const routes: Routes = [
  {path: 'demo', component: SudokuDemoComponent},
  {path: 'solve', component: SudokuSolveComponent},
  {path: 'serverinfo', component: ServerInfoComponent},
  {path: '', redirectTo: '/solve', pathMatch: 'full'}
];
