namespace Sudoku.Test;

using System;
using System.IO;

using FluentAssertions;

using OpenCvSharp;

using Sudoku.Solve.Server.Recognition;

using Xunit;

public class SudokuRecognizerTest
{
    private static readonly string[] Expected =
    {
        "5,3,,,7,,,,",
        "6,,,1,9,5,,,",
        ",9,8,,,,,6,",
        "8,,,,6,,,,3",
        "4,,,8,,3,,,1",
        "7,,,,2,,,,6",
        ",6,,,,,2,8,",
        ",,,4,1,9,,,5",
        ",,,,8,,,7,9"
    };

    private static readonly SudokuRecognizer Recognizer = new();

    [Theory]
    [InlineData("Arial")]
    [InlineData("TimesNewRoman")]
    [InlineData("Verdana")]
    [InlineData("SegoeUI")]
    [InlineData("Calibri")]
    // fonts which are not part of the reference digits
    [InlineData("TrebuchetMS")]
    [InlineData("Bahnschrift")]
    [InlineData("Candara")]
    [InlineData("PalatinoLinotype")]
    [InlineData("Corbel")]
    [InlineData("Constantia")]
    [InlineData("BookmanOldStyle")]
    // coloured cells with light digits
    [InlineData("GreenCells")]
    [InlineData("AppBoard")]
    public void RecognizeFlatImageTest(string font)
    {
        var result = Recognizer.Recognize(File.ReadAllBytes(FileName(font)));

        result.Should().NotBeNull();
        result!.Sudoku.Should().Equal(Expected);
        result.IsValid.Should().BeTrue();
    }

    [Theory]
    [InlineData("Arial")]
    [InlineData("TimesNewRoman")]
    [InlineData("TrebuchetMS")]
    [InlineData("Candara")]
    public void RecognizePhotoLikeImageTest(string font)
    {
        var result = Recognizer.Recognize(SimulatePhoto(FileName(font)));

        result.Should().NotBeNull();
        result!.Sudoku.Should().Equal(Expected);
    }

    [Theory]
    [InlineData("Arial")]
    [InlineData("Candara")]
    [InlineData("GreenCells")]
    public void RecognizeDarkModeTest(string name)
    {
        using var page = Cv2.ImRead(FileName(name), ImreadModes.Grayscale);
        Cv2.BitwiseNot(page, page);

        var result = Recognizer.Recognize(page.ToBytes(".png"));

        result.Should().NotBeNull();
        result!.Sudoku.Should().Equal(Expected);
    }

    [Theory]
    [InlineData("Arial", RotateFlags.Rotate90Clockwise)]
    [InlineData("Arial", RotateFlags.Rotate180)]
    [InlineData("Arial", RotateFlags.Rotate90Counterclockwise)]
    [InlineData("TrebuchetMS", RotateFlags.Rotate180)]
    [InlineData("TimesNewRoman", RotateFlags.Rotate90Clockwise)]
    [InlineData("AppBoard", RotateFlags.Rotate90Counterclockwise)]
    public void RecognizeRotatedImageTest(string name, RotateFlags rotation)
    {
        using var page    = Cv2.ImRead(FileName(name), ImreadModes.Grayscale);
        using var rotated = new Mat();
        Cv2.Rotate(page, rotated, rotation);

        var result = Recognizer.Recognize(rotated.ToBytes(".png"));

        result.Should().NotBeNull();
        result!.Sudoku.Should().Equal(Expected);
    }

    [Theory]
    [InlineData(30)]
    [InlineData(45)]
    [InlineData(135)]
    [InlineData(250)]
    public void RecognizeTiltedImageTest(double angle)
    {
        using var page     = Cv2.ImRead(FileName("Arial"), ImreadModes.Grayscale);
        using var rotation = Cv2.GetRotationMatrix2D(new Point2f(600, 600), angle, 1);
        using var large    = new Mat();
        Cv2.CopyMakeBorder(page, large, 150, 150, 200, 200, BorderTypes.Constant, Scalar.All(255));
        using var rotated = new Mat();
        Cv2.WarpAffine(large, rotated, rotation, new Size(1200, 1200), InterpolationFlags.Linear, BorderTypes.Constant, Scalar.All(255));

        var result = Recognizer.Recognize(rotated.ToBytes(".png"));

        result.Should().NotBeNull();
        result!.Sudoku.Should().Equal(Expected);
    }

    [Fact]
    public void NoSudokuFoundTest()
    {
        using var image = new Mat(600, 800, MatType.CV_8UC1, Scalar.All(255));
        Cv2.Rectangle(image, new Rect(100, 100, 500, 400), Scalar.All(0), 5);

        Recognizer.Recognize(image.ToBytes(".png")).Should().BeNull();
    }

    // light lines are only accepted on a dark background
    [Fact]
    public void NoOuterBorderTest()
    {
        using var page = Cv2.ImRead(FileName("Arial"), ImreadModes.Grayscale);

        // erase the outer lines of the grid (40..760 x 120..840)
        Cv2.Rectangle(page, new Rect(40, 120, 721, 721), Scalar.All(255), 8);

        Recognizer.Recognize(page.ToBytes(".png")).Should().BeNull();
    }

    [Fact]
    public void NoImageTest()
    {
        var recognize = () => Recognizer.Recognize(new byte[] { 1, 2, 3 });

        recognize.Should().Throw<ArgumentException>();
    }

    private static string FileName(string font) => Path.Combine("TestSamples", "Images", $"{font}.png");

    // perspective distortion and rotation on a dark table, uneven light, blur, noise and jpeg compression
    private static byte[] SimulatePhoto(string fileName)
    {
        using var page = Cv2.ImRead(fileName, ImreadModes.Grayscale);

        var source = new[] { new Point2f(0, 0), new Point2f(800, 0), new Point2f(800, 900), new Point2f(0, 900) };
        var target = new[] { new Point2f(210, 130), new Point2f(990, 190), new Point2f(930, 1110), new Point2f(130, 1010) };

        using var transform = Cv2.GetPerspectiveTransform(source, target);
        using var photo     = new Mat();
        Cv2.WarpPerspective(page, photo, transform, new Size(1200, 1250), InterpolationFlags.Linear, BorderTypes.Constant, Scalar.All(70));

        for (var col = 0; col < photo.Cols; col++)
        {
            using var column = photo.Col(col);
            column.ConvertTo(column, -1, 0.5 + 0.5 * col / photo.Cols);
        }

        Cv2.GaussianBlur(photo, photo, new Size(3, 3), 0);

        var random = new Random(4711);
        for (var row = 0; row < photo.Rows; row++)
        {
            for (var col = 0; col < photo.Cols; col++)
            {
                photo.Set(row, col, (byte)Math.Clamp(photo.At<byte>(row, col) + random.Next(-10, 11), 0, 255));
            }
        }

        return photo.ToBytes(".jpg");
    }
}
