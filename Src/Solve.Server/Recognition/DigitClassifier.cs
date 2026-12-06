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

/// <summary>
/// Classifies a printed digit by comparing it with reference images of common fonts.
/// </summary>
internal sealed class DigitClassifier
{
    private const int Size        = 32;
    private const int DigitHeight = 28;

    // DigitTemplates.png: one column per digit 1..9, one row per font
    private const int TemplateCell = 64;

    private readonly List<(int Digit, float[] Features)> _templates = new();

    public DigitClassifier()
    {
        using var stream = typeof(DigitClassifier).Assembly.GetManifestResourceStream("DigitTemplates.png")
                           ?? throw new InvalidOperationException("Digit templates are missing.");
        using var buffer = new MemoryStream();
        stream.CopyTo(buffer);

        using var sheet  = Cv2.ImDecode(buffer.ToArray(), ImreadModes.Grayscale);
        using var binary = new Mat();
        Cv2.Threshold(sheet, binary, 128, 255, ThresholdTypes.BinaryInv);

        for (var y = 0; y + TemplateCell <= binary.Rows; y += TemplateCell)
        {
            for (var digit = 1; digit <= 9; digit++)
            {
                using var cell = new Mat(binary, new Rect((digit - 1) * TemplateCell, y, TemplateCell, TemplateCell));
                using var glyph = new Mat(cell, Cv2.BoundingRect(cell));
                _templates.Add((digit, Features(glyph)));
            }
        }
    }

    /// <param name="glyph">White digit on black background, cropped to its bounding box.</param>
    /// <returns>The best matching digit and its similarity (-1..1).</returns>
    public (int Digit, double Score) Classify(Mat glyph)
    {
        var features = Features(glyph);
        var best     = (Digit: 0, Score: -1.0);

        foreach (var (digit, template) in _templates)
        {
            double score = 0;
            for (var i = 0; i < features.Length; i++)
            {
                score += features[i] * template[i];
            }

            if (score > best.Score)
            {
                best = (digit, score);
            }
        }

        return best;
    }

    // Scales the digit into a square (keeping its aspect ratio) and normalizes it to zero mean and unit length,
    // so that the dot product of two feature vectors is their correlation.
    private static float[] Features(Mat glyph)
    {
        var scale  = Math.Min((double)DigitHeight / glyph.Rows, (double)DigitHeight / glyph.Cols);
        var width  = Math.Max(1, (int)Math.Round(glyph.Cols * scale));
        var height = Math.Max(1, (int)Math.Round(glyph.Rows * scale));

        using var resized = new Mat();
        Cv2.Resize(glyph, resized, new Size(width, height), 0, 0, InterpolationFlags.Area);

        using var square = new Mat(Size, Size, MatType.CV_8UC1, Scalar.All(0));
        using (var target = new Mat(square, new Rect((Size - width) / 2, (Size - height) / 2, width, height)))
        {
            resized.CopyTo(target);
        }

        // a slight blur makes the comparison tolerant against small differences in stroke position
        Cv2.GaussianBlur(square, square, new Size(3, 3), 0);

        var features = new float[Size * Size];
        for (var row = 0; row < Size; row++)
        {
            for (var col = 0; col < Size; col++)
            {
                features[row * Size + col] = square.At<byte>(row, col);
            }
        }

        var mean = features.Average();
        for (var i = 0; i < features.Length; i++)
        {
            features[i] -= mean;
        }

        var length = (float)Math.Sqrt(features.Sum(f => f * f));
        if (length > 0)
        {
            for (var i = 0; i < features.Length; i++)
            {
                features[i] /= length;
            }
        }

        return features;
    }
}
