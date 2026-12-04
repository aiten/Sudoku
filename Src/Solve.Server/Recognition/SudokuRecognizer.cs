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

namespace Sudoku.Solve.Server.Recognition;

using OpenCvSharp;

using Models;

/// <summary>
/// Finds a printed sudoku in a photo and reads its digits.
/// The photo has to be roughly upright (rotation less than 45 degrees).
/// </summary>
public sealed class SudokuRecognizer
{
    private const int    MaxImageSize  = 1600;
    private const int    CellSize      = 100;
    private const int    GridSize      = 9 * CellSize;
    private const int    MaxCandidates = 10;
    private const int    MinGridLines  = 8;    // of 10 in each direction
    private const double MinScore      = 0.5;  // below: not a digit we can read
    private const double SureScore     = 0.8;  // below: report as uncertain

    private readonly DigitClassifier _classifier = new();

    /// <returns>The recognized sudoku or null, if no sudoku grid is found.</returns>
    /// <exception cref="ArgumentException">The data is not a supported image.</exception>
    public SudokuRecognizeResult? Recognize(byte[] image)
    {
        using var gray = Load(image);
        using var grid = FindGrid(gray);

        return grid is null ? null : ReadCells(grid);
    }

    private static Mat Load(byte[] image)
    {
        if (image.Length == 0)
        {
            throw new ArgumentException("The image is empty.");
        }

        var gray = Cv2.ImDecode(image, ImreadModes.Grayscale);
        if (gray.Empty())
        {
            gray.Dispose();
            throw new ArgumentException("Unsupported image format.");
        }

        var scale = (double)MaxImageSize / Math.Max(gray.Rows, gray.Cols);
        if (scale < 1)
        {
            Cv2.Resize(gray, gray, new Size(), scale, scale, InterpolationFlags.Area);
        }

        return gray;
    }

    // dark print on light paper => white on black, independent of uneven lighting
    private static Mat Binarize(Mat gray, int blockSize)
    {
        var binary = new Mat();
        using var blurred = new Mat();
        Cv2.GaussianBlur(gray, blurred, new Size(5, 5), 0);
        Cv2.AdaptiveThreshold(blurred, binary, 255, AdaptiveThresholdTypes.GaussianC, ThresholdTypes.BinaryInv, blockSize, 10);
        return binary;
    }

    // Looks for large quadrilaterals and returns the first one containing a 9x9 grid, rectified to GridSize x GridSize.
    private static Mat? FindGrid(Mat gray)
    {
        using var binary = Binarize(gray, 31);
        using var kernel = Cv2.GetStructuringElement(MorphShapes.Rect, new Size(3, 3));
        Cv2.Dilate(binary, binary, kernel);

        Cv2.FindContours(binary, out Point[][] contours, out _, RetrievalModes.List, ContourApproximationModes.ApproxSimple);

        var minArea = gray.Rows * gray.Cols * 0.05;

        var candidates = contours
            .Select(contour => (Contour: contour, Area: Cv2.ContourArea(contour)))
            .Where(c => c.Area >= minArea)
            .OrderByDescending(c => c.Area)
            .Select(c => Cv2.ApproxPolyDP(c.Contour, 0.02 * Cv2.ArcLength(c.Contour, true), true))
            .Where(polygon => polygon.Length == 4 && Cv2.IsContourConvex(polygon))
            .Take(MaxCandidates);

        foreach (var corners in candidates)
        {
            var grid = Rectify(gray, corners);
            if (HasGridLines(grid))
            {
                return grid;
            }

            grid.Dispose();
        }

        return null;
    }

    private static Mat Rectify(Mat gray, Point[] corners)
    {
        var source = new[]
        {
            corners.MinBy(p => p.X + p.Y), // top left
            corners.MaxBy(p => p.X - p.Y), // top right
            corners.MaxBy(p => p.X + p.Y), // bottom right
            corners.MinBy(p => p.X - p.Y)  // bottom left
        };

        var target = new[]
        {
            new Point2f(0, 0),
            new Point2f(GridSize, 0),
            new Point2f(GridSize, GridSize),
            new Point2f(0, GridSize)
        };

        using var transform = Cv2.GetPerspectiveTransform(source.Select(p => new Point2f(p.X, p.Y)), target);

        var grid = new Mat();
        Cv2.WarpPerspective(gray, grid, transform, new Size(GridSize, GridSize), InterpolationFlags.Linear, BorderTypes.Replicate);
        return grid;
    }

    // keeps only long horizontal or vertical structures
    private static Mat ExtractLines(Mat binary, Size length)
    {
        var lines = new Mat();
        using var kernel = Cv2.GetStructuringElement(MorphShapes.Rect, length);
        Cv2.MorphologyEx(binary, lines, MorphTypes.Open, kernel);
        return lines;
    }

    private static bool HasGridLines(Mat grid)
    {
        using var binary     = Binarize(grid, 51);
        using var horizontal = ExtractLines(binary, new Size(CellSize / 2, 1));
        using var vertical   = ExtractLines(binary, new Size(1, CellSize / 2));

        return CountLines(horizontal, true) >= MinGridLines && CountLines(vertical, false) >= MinGridLines;
    }

    // counts how many of the 10 expected line positions are covered
    private static int CountLines(Mat lines, bool horizontal)
    {
        const int Tolerance = CellSize / 8;

        var count = 0;
        for (var i = 0; i <= 9; i++)
        {
            var from = Math.Max(0, i * CellSize - Tolerance);
            var to   = Math.Min(GridSize, i * CellSize + Tolerance);

            var       band     = horizontal ? new Rect(0, from, GridSize, to - from) : new Rect(from, 0, to - from, GridSize);
            using var region   = new Mat(lines, band);
            var       coverage = (double)Cv2.CountNonZero(region) / GridSize;

            if (coverage >= 0.5)
            {
                count++;
            }
        }

        return count;
    }

    private SudokuRecognizeResult ReadCells(Mat grid)
    {
        using var binary = Binarize(grid, 51);

        // remove the grid lines, digits are much shorter than 80% of a cell
        using (var horizontal = ExtractLines(binary, new Size(CellSize * 4 / 5, 1)))
        using (var vertical = ExtractLines(binary, new Size(1, CellSize * 4 / 5)))
        {
            Cv2.Subtract(binary, horizontal, binary);
            Cv2.Subtract(binary, vertical,   binary);
        }

        var values    = new int[9, 9];
        var uncertain = new List<SudokuRecognizeCell>();

        for (var row = 0; row < 9; row++)
        {
            for (var col = 0; col < 9; col++)
            {
                using var cell  = new Mat(binary, new Rect(col * CellSize, row * CellSize, CellSize, CellSize));
                using var glyph = FindGlyph(cell);

                if (glyph is null)
                {
                    continue;
                }

                var (digit, score) = _classifier.Classify(glyph);

                if (score >= MinScore)
                {
                    values[row, col] = digit;
                }

                if (score < SureScore)
                {
                    uncertain.Add(new SudokuRecognizeCell { Row = row, Col = col });
                }
            }
        }

        return new SudokuRecognizeResult
        {
            Sudoku    = ToLines(values),
            Uncertain = uncertain,
            IsValid   = IsValid(values)
        };
    }

    // The digit is the largest blob near the center of the cell with the height of a digit.
    // Smaller blobs are noise or pencil marks.
    private static Mat? FindGlyph(Mat cell)
    {
        using var labels    = new Mat();
        using var stats     = new Mat();
        using var centroids = new Mat();

        var count = Cv2.ConnectedComponentsWithStats(cell, labels, stats, centroids);

        var  bestArea  = 0;
        var  bestLabel = 0;
        Rect bestRect  = default;

        for (var label = 1; label < count; label++)
        {
            var rect = new Rect(
                stats.At<int>(label, (int)ConnectedComponentsTypes.Left),
                stats.At<int>(label, (int)ConnectedComponentsTypes.Top),
                stats.At<int>(label, (int)ConnectedComponentsTypes.Width),
                stats.At<int>(label, (int)ConnectedComponentsTypes.Height));
            var area    = stats.At<int>(label, (int)ConnectedComponentsTypes.Area);
            var centerX = rect.X + rect.Width / 2;
            var centerY = rect.Y + rect.Height / 2;

            var isDigit = rect.Height >= CellSize * 0.25 && rect.Height <= CellSize * 0.9 &&
                          rect.Width >= CellSize * 0.07 && rect.Width <= CellSize * 0.75 &&
                          centerX > CellSize * 0.2 && centerX < CellSize * 0.8 &&
                          centerY > CellSize * 0.2 && centerY < CellSize * 0.8;

            if (isDigit && area > bestArea)
            {
                bestArea  = area;
                bestLabel = label;
                bestRect  = rect;
            }
        }

        if (bestLabel == 0)
        {
            return null;
        }

        using var region = new Mat(labels, bestRect);
        var       glyph  = new Mat();
        Cv2.InRange(region, new Scalar(bestLabel), new Scalar(bestLabel), glyph);
        return glyph;
    }

    // same format as used by the other endpoints: 9 lines with 9 comma separated values
    private static string[] ToLines(int[,] values)
    {
        return Enumerable.Range(0, 9)
            .Select(row => string.Join(',', Enumerable.Range(0, 9).Select(col => values[row, col] == 0 ? string.Empty : values[row, col].ToString())))
            .ToArray();
    }

    private static bool IsValid(int[,] values)
    {
        var sudoku = new Solve.Sudoku();

        for (var row = 0; row < 9; row++)
        {
            for (var col = 0; col < 9; col++)
            {
                if (!sudoku.Set(row, col, values[row, col]))
                {
                    return false;
                }
            }
        }

        return true;
    }
}
