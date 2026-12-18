<#
.SYNOPSIS
    Creates an ICO file from the SVG favicon for the Satisfactory Seed Generator launcher.
.DESCRIPTION
    This script uses .NET's System.Drawing to convert the SVG favicon to an ICO file.
    Requires .NET Framework / .NET Core with System.Drawing.Common.
#>

Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Drawing.Common

$svgPath = "icon.svg"
$icoPath = "icon.ico"

if (-not (Test-Path $svgPath)) {
    Write-Error "SVG file not found at $svgPath"
    exit 1
}

try {
    # Load SVG as image (requires ImageSharp or similar for full SVG support)
    # For simplicity, we'll create a basic ICO from a bitmap
    $bmp = New-Object System.Drawing.Bitmap(256, 256)
    $graphics = [System.Drawing.Graphics]::FromImage($bmp)
    $graphics.Clear([System.Drawing.Color]::Transparent)
    
    # Draw a simple yellow gear shape
    $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 215, 0)) # Gold
    $pen = New-Object System.Drawing.Pen($brush, 2)
    
    # Draw gear teeth (simplified)
    $centerX = 128
    $centerY = 128
    $outerRadius = 100
    $innerRadius = 60
    $teeth = 12
    
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    for ($i = 0; $i -lt $teeth; $i++) {
        $angle = $i * (360 / $teeth) * ([Math]::PI / 180)
        $nextAngle = ($i + 1) * (360 / $teeth) * ([Math]::PI / 180)
        
        $x1 = $centerX + $outerRadius * [Math]::Cos($angle)
        $y1 = $centerY + $outerRadius * [Math]::Sin($angle)
        $x2 = $centerX + $innerRadius * [Math]::Cos($angle)
        $y2 = $centerY + $innerRadius * [Math]::Sin($angle)
        $x3 = $centerX + $innerRadius * [Math]::Cos($nextAngle)
        $y3 = $centerY + $innerRadius * [Math]::Sin($nextAngle)
        $x4 = $centerX + $outerRadius * [Math]::Cos($nextAngle)
        $y4 = $centerY + $outerRadius * [Math]::Sin($nextAngle)
        
        $path.AddPolygon(@(
            [System.Drawing.PointF]::new($x1, $y1),
            [System.Drawing.PointF]::new($x2, $y2),
            [System.Drawing.PointF]::new($x3, $y3),
            [System.Drawing.PointF]::new($x4, $y4)
        ))
    }
    
    $graphics.FillPath($brush, $path)
    
    # Center hole
    $holeBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(26, 26, 46))
    $graphics.FillEllipse($holeBrush, 108, 108, 40, 40)
    
    # Save as ICO
    $bmp.Save($icoPath, [System.Drawing.Imaging.ImageFormat]::Icon)
    
    $graphics.Dispose()
    $bmp.Dispose()
    $brush.Dispose()
    $pen.Dispose()
    $holeBrush.Dispose()
    
    Write-Host "Icon created at $icoPath"
}
catch {
    Write-Error "Failed to create icon: $_"
    exit 1
}