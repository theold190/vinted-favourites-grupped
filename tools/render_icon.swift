import AppKit

let outputDirectory = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let sizes = [16, 32, 48, 128]
try FileManager.default.createDirectory(at: outputDirectory, withIntermediateDirectories: true)

for size in sizes {
    guard let bitmap = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: size,
        pixelsHigh: size,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    ), let graphics = NSGraphicsContext(bitmapImageRep: bitmap) else {
        fatalError("Could not create icon bitmap at size \(size)")
    }

    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = graphics
    graphics.imageInterpolation = .high
    graphics.shouldAntialias = true

    let scale = CGFloat(size) / 128
    graphics.cgContext.scaleBy(x: scale, y: scale)
    let tile = NSBezierPath(roundedRect: NSRect(x: 0, y: 0, width: 128, height: 128), xRadius: 28, yRadius: 28)
    NSColor(calibratedRed: 0.18, green: 0.40, blue: 0.31, alpha: 1).setFill()
    tile.fill()

    let vMark = NSBezierPath()
    vMark.lineWidth = 12
    vMark.lineCapStyle = .round
    vMark.lineJoinStyle = .round
    vMark.move(to: NSPoint(x: 31, y: 94))
    vMark.line(to: NSPoint(x: 59, y: 37))
    vMark.line(to: NSPoint(x: 84, y: 82))
    NSColor(calibratedRed: 0.98, green: 0.97, blue: 0.92, alpha: 1).setStroke()
    vMark.stroke()

    let heart = NSBezierPath()
    heart.move(to: NSPoint(x: 93, y: 32))
    heart.curve(to: NSPoint(x: 70, y: 63), controlPoint1: NSPoint(x: 70, y: 44), controlPoint2: NSPoint(x: 70, y: 54))
    heart.curve(to: NSPoint(x: 93, y: 67), controlPoint1: NSPoint(x: 70, y: 76), controlPoint2: NSPoint(x: 86, y: 67))
    heart.curve(to: NSPoint(x: 116, y: 63), controlPoint1: NSPoint(x: 100, y: 67), controlPoint2: NSPoint(x: 116, y: 76))
    heart.curve(to: NSPoint(x: 93, y: 32), controlPoint1: NSPoint(x: 116, y: 54), controlPoint2: NSPoint(x: 116, y: 44))
    heart.close()
    NSColor(calibratedRed: 0.94, green: 0.39, blue: 0.32, alpha: 1).setFill()
    heart.fill()

    NSGraphicsContext.restoreGraphicsState()

    bitmap.size = NSSize(width: size, height: size)
    guard let png = bitmap.representation(using: .png, properties: [:]) else {
        fatalError("Could not encode icon PNG at size \(size)")
    }
    let output = outputDirectory.appendingPathComponent("icon\(size).png")
    try png.write(to: output)
}