
import { Component, signal } from '@angular/core';
import { SudokuBoardComponent } from '../sudoku-board/sudoku-board.component';

@Component({
  selector: 'app-sudoku-demo',
  templateUrl: './sudoku-demo.component.html',
  styleUrls: ['./sudoku-demo.component.css'],
  imports: [SudokuBoardComponent]
})
export class SudokuDemoComponent {

  sudokus = demoSudokus.map(s => ({ ...s, expanded: signal(false) }));
}

const demoSudokus: { title: string, content: string[] }[] = [
    {
      title: "Test1NotPossible",
      content: [
        "1, , , , , , , , ",
        " , , ,1, , , , , ",
        " , , , , , , ,2, ",
        " , , , , , , , , ",
        " , , , , , ,1, , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
      ]
    },
    {
      title: "Test1Singleton",
      content: [
        "1, , , , , , , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
        " ,1, , , , , , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
        " , ,2, , , , , , ",
        " , , , , , ,1, , ",
        " , , , , , , , , ",
      ]
    },
    {
      title: "Test2KreuzendeLinien1b1",
      content: [
        "1, , , , , , , , ",
        " , , ,1, , , , , ",
        " , , , , , , ,2, ",
        " , , , , , , , , ",
        " , , , , , ,1, , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
      ]
    },
    {
      title: "Test2KreuzendeLinien2b1",
      content: [
        "1, , , , , , , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
        " ,1, , , , , , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
        " , ,2, , , , , , ",
        " , , , , , ,1, , ",
        " , , , , , , , , ",
      ]
    },
    {
      title: "Test1Singleton",
      content: [
        "1, , , , , , , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
        " ,1, , , , , , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
        " , ,2, , , , , , ",
        " , , , , , ,1, , ",
        " , , , , , , , , ",
      ]
    },
    {
      title: "Test2KreuzendeLinien3b1",
      content: [
        "1, , , , , ,2, , ",
        "2, , , , , , , , ",
        " , , , , ,1, , , ",
        " , , , ,2, , , , ",
        " , , , , , , , , ",
        " , , , ,1, , , , ",
        " , , , , ,2, , , ",
        " , , , , , , , , ",
        " , , , , , , , , ",
      ]
    },
    {
      title: "Test3ParalleleLinienb1",
      content: [
        "1, , , , , , , , ",
        " , , ,1, , , , , ",
        " , , , , , ,2,3, ",
        " , , , , , , , , ",
        " ,1, , , , , , , ",
        " , , , , , , , , ",
        " , ,2, , , , , , ",
        " , ,3, , , , , , ",
        " , , , , , , , , ",
      ]
    },
];
