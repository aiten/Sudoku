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
/// Finds a printed or displayed sudoku in a photo and reads its digits.
/// The digits may be darker or lighter than their cell, the photo may be rotated.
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
    private const int    CellMargin    = CellSize / 10; // ignored at each side of a cell: grid lines
    private const int    MinContrast   = 35;   // gray levels between a digit and its background
    private const double MaxAspect     = 1.25; // cells up to this width/height ratio count as square

    // a rotated sudoku must match clearly better than the upright one
    private const double RotationBonus = 0.02;

    private readonly DigitClassifier _classifier = new();

    /// <returns>The recognized sudoku or null, if no sudoku grid is found.</returns>
    /// <exception cref="ArgumentException">The data is not a supported image.</exception>
    public SudokuRecognizeResult? Recognize(byte[] image)
    {
        using var gray = Load(image);
        var       grid = FindGrid(gray);

        if (grid is null)
        {
            return null;
        }

        using (grid.Image)
        {
            return ReadGrid(grid);
        }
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

    // the rectified (square) grid and the aspect of its cells in the photo
    private sealed record Grid(Mat Image, double Aspect);

    private enum Lines
    {
        Dark,  // darker than the background, e.g. print on paper
        Light  // lighter than the background, e.g. dark mode
    }

    // lines (and digits) => white on black, independent of uneven lighting
    private static Mat Binarize(Mat gray, int blockSize, Lines lines)
    {
        using var blurred = new Mat();
        Cv2.GaussianBlur(gray, blurred, new Size(5, 5), 0);

        var binary = new Mat();
        Cv2.AdaptiveThreshold(blurred, binary, 255, AdaptiveThresholdTypes.GaussianC,
            lines == Lines.Light ? ThresholdTypes.Binary : ThresholdTypes.BinaryInv, blockSize, lines == Lines.Light ? -10 : 10);
        return binary;
    }

    // Looks for large quadrilaterals and returns the first one containing a 9x9 grid, rectified to GridSize x GridSize.
    private static Grid? FindGrid(Mat gray)
    {
        return FindGrid(gray, Lines.Dark) ?? FindGrid(gray, Lines.Light);
    }

    private static Grid? FindGrid(Mat gray, Lines lines)
    {
        using var binary = Binarize(gray, 31, lines);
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
            // on light paper the bright edges beside dark lines must not count as lines
            if ((lines == Lines.Dark || IsDark(grid)) && HasGridLines(grid, lines))
            {
                return new Grid(grid, Aspect(corners));
            }

            grid.Dispose();
        }

        return null;
    }

    // clockwise around the center, starting with the corner next to the top left of the image
    private static Point[] SortCorners(Point[] corners)
    {
        var centerX = corners.Average(p => p.X);
        var centerY = corners.Average(p => p.Y);

        var clockwise = corners.OrderBy(p => Math.Atan2(p.Y - centerY, p.X - centerX)).ToList();
        var first     = clockwise.IndexOf(clockwise.MinBy(p => p.X + p.Y));
        return Enumerable.Range(0, 4).Select(i => clockwise[(first + i) % 4]).ToArray();
    }

    // Width / height of the cells. Only clearly non square cells (e.g. a wide window on a screen) are
    // reported: smaller differences come from the perspective, which is already corrected by Rectify.
    private static double Aspect(Point[] corners)
    {
        var c      = SortCorners(corners);
        var width  = c[0].DistanceTo(c[1]) + c[3].DistanceTo(c[2]);
        var height = c[0].DistanceTo(c[3]) + c[1].DistanceTo(c[2]);
        var aspect = width / height;

        return aspect > MaxAspect || aspect < 1 / MaxAspect ? aspect : 1;
    }

    private static Mat Rectify(Mat gray, Point[] corners)
    {
        var source = SortCorners(corners);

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

    // most of the pixels are darker than medium gray
    private static bool IsDark(Mat grid)
    {
        using var bright = new Mat();
        Cv2.Threshold(grid, bright, 128, 255, ThresholdTypes.Binary);
        return Cv2.CountNonZero(bright) < grid.Rows * grid.Cols / 2;
    }

    private static bool HasGridLines(Mat grid, Lines lines)
    {
        using var binary     = Binarize(grid, 51, lines);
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

    // The top left corner of the grid in the image is not necessarily the top left corner of the sudoku:
    // read all four rotations and take the one where the digits match best.
    private SudokuRecognizeResult ReadGrid(Grid grid)
    {
        var best = ReadCells(grid.Image, grid.Aspect);

        foreach (var rotation in new[] { RotateFlags.Rotate90Clockwise, RotateFlags.Rotate180, RotateFlags.Rotate90Counterclockwise })
        {
            using var rotated = new Mat();
            Cv2.Rotate(grid.Image, rotated, rotation);

            // a quarter turn exchanges width and height
            var reading = ReadCells(rotated, rotation == RotateFlags.Rotate180 ? grid.Aspect : 1 / grid.Aspect);
            if (reading.Score > best.Score + RotationBonus)
            {
                best = reading;
            }
        }

        return new SudokuRecognizeResult
        {
            Sudoku    = ToLines(best.Values),
            Uncertain = best.Uncertain,
            IsValid   = IsValid(best.Values)
        };
    }

    // Score: average similarity of all found digits
    private (int[,] Values, List<SudokuRecognizeCell> Uncertain, double Score) ReadCells(Mat grid, double aspect)
    {
        var values    = new int[9, 9];
        var uncertain = new List<SudokuRecognizeCell>();
        var scores    = new List<double>();

        for (var row = 0; row < 9; row++)
        {
            for (var col = 0; col < 9; col++)
            {
                using var cell  = new Mat(grid, new Rect(col * CellSize, row * CellSize, CellSize, CellSize));
                using var glyph = FindGlyph(cell, aspect);

                if (glyph is null)
                {
                    continue;
                }

                // restore the proportions of the digit, which got lost by making the cells square
                if (aspect != 1)
                {
                    Cv2.Resize(glyph, glyph, new Size(), Math.Max(1, aspect), Math.Max(1, 1 / aspect), InterpolationFlags.Linear);
                }

                var (digit, score) = _classifier.Classify(glyph);
                scores.Add(score);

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

        return (values, uncertain, scores.Count == 0 ? 0 : scores.Average());
    }

    // Separates the cell into digit (white) and background (black), whichever of both is darker.
    // Returns null for a cell without enough contrast to contain a digit.
    private static Mat? BinarizeCell(Mat cell)
    {
        using var inner   = new Mat(cell, new Rect(CellMargin, CellMargin, CellSize - 2 * CellMargin, CellSize - 2 * CellMargin));
        using var blurred = new Mat();
        Cv2.GaussianBlur(inner, blurred, new Size(3, 3), 0);

        var binary = new Mat();
        Cv2.Threshold(blurred, binary, 0, 255, ThresholdTypes.Binary | ThresholdTypes.Otsu);

        using var inverted = new Mat();
        Cv2.BitwiseNot(binary, inverted);

        var contrast = Cv2.Mean(blurred, binary).Val0 - Cv2.Mean(blurred, inverted).Val0;
        if (contrast < MinContrast)
        {
            binary.Dispose();
            return null;
        }

        // the digit covers less area than the background
        if (Cv2.CountNonZero(binary) > binary.Rows * binary.Cols / 2)
        {
            inverted.CopyTo(binary);
        }

        return binary;
    }

    // The digit is the largest blob near the center of the cell with the height of a digit.
    // Smaller blobs are noise or pencil marks.
    private static Mat? FindGlyph(Mat cell, double aspect)
    {
        using var binary = BinarizeCell(cell);
        if (binary is null)
        {
            return null;
        }

        using var labels    = new Mat();
        using var stats     = new Mat();
        using var centroids = new Mat();

        var count = Cv2.ConnectedComponentsWithStats(binary, labels, stats, centroids);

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
            var centerX = CellMargin + rect.X + rect.Width / 2;
            var centerY = CellMargin + rect.Y + rect.Height / 2;

            var isDigit = rect.Height >= CellSize * 0.25 && rect.Height <= CellSize * 0.9 &&
                          rect.Width >= CellSize * 0.07 / Math.Max(1, aspect) && rect.Width <= CellSize * 0.75 &&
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
