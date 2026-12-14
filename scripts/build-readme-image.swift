// Builds images/readme-hero.png: the README image with the three status bar variants and the
// tooltip, composed from the raw screenshots in images/ (2x, dark theme).
// The output is committed. Run it again after new screenshots on macOS: pnpm build:readme-image
// The script then reduces the image to 256 colors with ffmpeg, which keeps it near 130 KB.
import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
let dir = URL(fileURLWithPath: args[1])
let output = URL(fileURLWithPath: args[2])

func load(_ name: String) -> CGImage {
  let url = dir.appendingPathComponent(name)
  guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
    let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
  else { fatalError("Cannot read \(url.path)") }
  return image
}

func rgb(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat, _ a: CGFloat = 1) -> CGColor {
  CGColor(srgbRed: r / 255, green: g / 255, blue: b / 255, alpha: a)
}

/// Vertical center of the rows that differ from the top-left background pixel.
func contentCenter(_ image: CGImage) -> CGFloat {
  let w = image.width, h = image.height
  var pixels = [UInt8](repeating: 0, count: w * h * 4)
  let ctx = CGContext(
    data: &pixels, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
    space: CGColorSpace(name: CGColorSpace.sRGB)!,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
  // Row 0 of the buffer is the top row of the image.
  let bg = Array(pixels[0..<3])
  var first = -1, last = -1
  for y in 0..<h {
    var differs = false
    for x in 0..<w where !differs {
      let i = (y * w + x) * 4
      for c in 0..<3 where abs(Int(pixels[i + c]) - Int(bg[c])) > 40 { differs = true }
    }
    if differs {
      if first < 0 { first = y }
      last = y
    }
  }
  return CGFloat(first + last) / 2
}

let scale: CGFloat = 2
let bars: [(String, String)] = [
  ("screenshot-clock.png", "Clock"),
  ("screenshot-clock-icon.png", "With icon"),
  ("screenshot-time-zones.png", "With time zones"),
]
let rawTooltip = load("screenshot-clock-calendar.png")
// The bottom rows hold the arrow of the hover, which points to nothing in the composition.
let tooltip = rawTooltip.cropping(
  to: CGRect(x: 0, y: 0, width: rawTooltip.width, height: rawTooltip.height - 8))!
let barImages = bars.map { load($0.0) }

let margin: CGFloat = 40 * scale
let gap: CGFloat = 28 * scale
let barHeight: CGFloat = 36 * scale
let barPadding: CGFloat = 10 * scale
let captionHeight: CGFloat = 22 * scale
let captionGap: CGFloat = 8 * scale
let radius: CGFloat = 8 * scale
let statusBarColor = rgb(36, 39, 45)

let barsWidth = barImages.map { CGFloat($0.width) + 2 * barPadding }.max()!
let barsHeight = CGFloat(bars.count) * (captionHeight + captionGap + barHeight)
  + CGFloat(bars.count - 1) * gap
let tooltipSize = CGSize(width: tooltip.width, height: tooltip.height)
let tooltipCaption = captionHeight + captionGap
let contentHeight = max(barsHeight, tooltipSize.height + tooltipCaption)
let width = margin + barsWidth + margin + tooltipSize.width + margin
let height = margin + contentHeight + margin

let space = CGColorSpace(name: CGColorSpace.sRGB)!
let ctx = CGContext(
  data: nil, width: Int(width), height: Int(height), bitsPerComponent: 8, bytesPerRow: 0,
  space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
// Work in top-left coordinates, like the layout above.
ctx.translateBy(x: 0, y: height)
ctx.scaleBy(x: 1, y: -1)

// Background: a vertical gradient. Equal rows keep the PNG small.
let background = CGGradient(
  colorsSpace: space, colors: [rgb(23, 26, 33), rgb(34, 40, 54)] as CFArray,
  locations: [0, 1])!
ctx.drawLinearGradient(
  background, start: .zero, end: CGPoint(x: 0, y: height), options: [])


func caption(_ text: String, at point: CGPoint) {
  let font = CTFontCreateUIFontForLanguage(.system, 13 * scale, nil)!
  let attributes: [NSAttributedString.Key: Any] = [
    NSAttributedString.Key(kCTFontAttributeName as String): font,
    NSAttributedString.Key(kCTForegroundColorAttributeName as String): rgb(150, 160, 178),
  ]
  let line = CTLineCreateWithAttributedString(
    NSAttributedString(string: text, attributes: attributes))
  ctx.saveGState()
  // CoreText draws with a bottom-left origin, so flip back for the text only.
  ctx.textMatrix = CGAffineTransform(scaleX: 1, y: -1)
  ctx.textPosition = CGPoint(x: point.x, y: point.y + 15 * scale)
  CTLineDraw(line, ctx)
  ctx.restoreGState()
}

/// Draws a card with shadow, rounded corners and a hairline border, then its content.
func card(_ rect: CGRect, fill: CGColor, draw: () -> Void) {
  let path = CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
  ctx.saveGState()
  ctx.setShadow(offset: CGSize(width: 0, height: 10 * scale), blur: 28 * scale,
    color: rgb(0, 0, 0, 0.55))
  ctx.addPath(path)
  ctx.setFillColor(fill)
  ctx.fillPath()
  ctx.restoreGState()
  ctx.saveGState()
  ctx.addPath(path)
  ctx.clip()
  draw()
  ctx.restoreGState()
  ctx.addPath(path)
  ctx.setStrokeColor(rgb(255, 255, 255, 0.08))
  ctx.setLineWidth(1 * scale)
  ctx.strokePath()
}

/// Draws an image with its top-left corner at the given point in the flipped context.
func drawImage(_ image: CGImage, at point: CGPoint) {
  let rect = CGRect(x: point.x, y: point.y, width: CGFloat(image.width), height: CGFloat(image.height))
  ctx.saveGState()
  ctx.translateBy(x: rect.minX, y: rect.maxY)
  ctx.scaleBy(x: 1, y: -1)
  ctx.draw(image, in: CGRect(origin: .zero, size: rect.size))
  ctx.restoreGState()
}

// Left column: the three status bar variants, vertically centered.
var y = margin + (contentHeight - barsHeight) / 2
for (index, image) in barImages.enumerated() {
  caption(bars[index].1, at: CGPoint(x: margin, y: y))
  y += captionHeight + captionGap
  let rect = CGRect(
    x: margin, y: y, width: CGFloat(image.width) + 2 * barPadding, height: barHeight)
  card(rect, fill: statusBarColor) {
    // Align the centers of the text lines, because the raw crops have different margins.
    let top = rect.midY - contentCenter(image)
    drawImage(image, at: CGPoint(x: rect.minX + barPadding, y: top))
  }
  y += barHeight + gap
}

// Right column: the tooltip with calendar and time zone comparison.
let tooltipTop = margin + (contentHeight - tooltipSize.height - tooltipCaption) / 2
let tooltipX = margin + barsWidth + margin
caption("Tooltip with calendar and time zones", at: CGPoint(x: tooltipX, y: tooltipTop))
let tooltipRect = CGRect(
  origin: CGPoint(x: tooltipX, y: tooltipTop + tooltipCaption), size: tooltipSize)
card(tooltipRect, fill: statusBarColor) {
  drawImage(tooltip, at: tooltipRect.origin)
}

let image = ctx.makeImage()!
let raw = FileManager.default.temporaryDirectory.appendingPathComponent("readme-hero-raw.png")
let destination = CGImageDestinationCreateWithURL(
  raw as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(
  destination, image,
  [kCGImagePropertyDPIWidth: 144, kCGImagePropertyDPIHeight: 144] as CFDictionary)
guard CGImageDestinationFinalize(destination) else { fatalError("Cannot write \(raw.path)") }

// A palette of 256 colors without dithering keeps text and gradient clean at a quarter of the size.
let ffmpeg = Process()
ffmpeg.executableURL = URL(fileURLWithPath: "/usr/bin/env")
ffmpeg.arguments = [
  "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", raw.path,
  "-vf", "split[a][b];[a]palettegen=max_colors=256:stats_mode=full[p];[b][p]paletteuse=dither=none",
  "-pred", "mixed", output.path,
]
try ffmpeg.run()
ffmpeg.waitUntilExit()
guard ffmpeg.terminationStatus == 0 else { fatalError("ffmpeg failed for \(output.path)") }
try? FileManager.default.removeItem(at: raw)
print("\(Int(width))x\(Int(height)) -> \(output.path)")
