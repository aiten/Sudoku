/*
  This file is part of Sudoku - A library to solve a sudoku.

  Copyright (c) Herbert Aitenbichler

  Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), 
  to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, 
  and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

  The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

  THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, 
  FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, 
  WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE. 
*/

namespace Sudoku.Solve.Abstraction;

using System.Collections.Generic;

public class SudokuSolveField
{
    public int Row { get; set; }
    public int Col { get; set; }

    public int? No { get; set; }

    public IEnumerable<int>? AllPossible { get; set; }
    public IEnumerable<int>? Possible    { get; set; }
    public IEnumerable<string>? NotPossibleExplanation { get; set; }

    /// <summary>
    /// Same explanations as <see cref="NotPossibleExplanation"/>, including the cells which caused the exclusion.
    /// </summary>
    public IEnumerable<SudokuSolveExplanation>? NotPossibleDetails { get; set; }
}

public class SudokuSolveExplanation
{
    public string                                  Text  { get; set; } = default!;
    public IEnumerable<SudokuSolveExplanationCell> Cells { get; set; } = default!;
}

public class SudokuSolveExplanationCell
{
    public int Row { get; set; }
    public int Col { get; set; }

    /// <summary>
    /// Role of the cell in the explanation, see NotPossibleBase.Explain.
    /// </summary>
    public int Level { get; set; }
}