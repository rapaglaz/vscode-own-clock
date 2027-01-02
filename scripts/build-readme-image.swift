// Builds images/readme-hero.png: the README image with the tooltip and the status bar in a dark and
// a light theme, composed from the raw screenshots in images/ (2x, Dark Modern and Light Modern).
// The output is committed. Run it again after new screenshots on macOS: pnpm build:readme-image
// The background is transparent, so that the cards fit the light and the dark page theme.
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

/// Top-left background color and the center of the pixels that differ from it.
func analyze(_ image: CGImage) -> (background: CGColor, center: CGPoint) {
  let w = image.width, h = image.height
  var pixels = [UInt8](repeating: 0, count: w * h * 4)
  let ctx = CGContext(
    data: &pixels, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
    space: CGColorSpace(name: CGColorSpace.sRGB)!,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  ctx.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
  // Row 0 of the buffer is the top row of the image.
  let bg = Array(pixels[0..<3])
  var minX = w, maxX = 0, minY = h, maxY = 0
  for y in 0..<h {
    for x in 0..<w {
      let i = (y * w + x) * 4
      guard (0..<3).contains(where: { abs(Int(pixels[i + $0]) - Int(bg[$0])) > 40 }) else {
        continue
      }
      minX = min(minX, x)
      maxX = max(maxX, x)
      minY = min(minY, y)
      maxY = max(maxY, y)
    }
  }
  return (
    rgb(CGFloat(bg[0]), CGFloat(bg[1]), CGFloat(bg[2])),
    CGPoint(x: CGFloat(minX + maxX) / 2, y: CGFloat(minY + maxY) / 2)
  )
}

struct Panel {
  let title: String
  let tooltip: CGImage
  let bar: CGImage
  let border: CGColor
  let shadow: CGColor
}

let scale: CGFloat = 2
let panels = [
  Panel(
    title: "Dark theme, built-in icon",
    tooltip: load("screenshot-tooltip-dark.png"), bar: load("screenshot-hero-status-bar-dark.png"),
    border: rgb(255, 255, 255, 0.14), shadow: rgb(0, 0, 0, 0.45)),
  Panel(
    title: "Light theme, custom icon",
    tooltip: load("screenshot-tooltip-light.png"), bar: load("screenshot-hero-status-bar-light.png"),
    border: rgb(20, 30, 60, 0.12), shadow: rgb(40, 50, 90, 0.25)),
]

// The padding leaves space for the shadows of the cards.
let padding: CGFloat = 24 * scale
// Readable on a white and on a dark page.
let captionColor = rgb(118, 128, 146)
let captionHeight: CGFloat = 34 * scale
let cardGap: CGFloat = 14 * scale
let barHeight: CGFloat = 36 * scale
let radius: CGFloat = 8 * scale

let cardWidth = CGFloat(panels.flatMap { [$0.tooltip.width, $0.bar.width] }.max()!)
let tooltipHeight = CGFloat(panels.map { $0.tooltip.height }.max()!)
let panelSize = CGSize(
  width: cardWidth + 2 * padding,
  height: padding + captionHeight + tooltipHeight + cardGap + barHeight + padding)
let width = CGFloat(panels.count) * panelSize.width
let legendHeight: CGFloat = 32 * scale
let height = panelSize.height + legendHeight

let space = CGColorSpace(name: CGColorSpace.sRGB)!
let ctx = CGContext(
  data: nil, width: Int(width), height: Int(height), bitsPerComponent: 8, bytesPerRow: 0,
  space: space, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
// Work in top-left coordinates, like the layout above.
ctx.translateBy(x: 0, y: height)
ctx.scaleBy(x: 1, y: -1)

// A bitmap context without own memory is not guaranteed to start empty.
ctx.clear(CGRect(x: 0, y: 0, width: width, height: height))

func textLine(_ text: String, font type: CTFontUIFontType, size: CGFloat) -> CTLine {
  let font = CTFontCreateUIFontForLanguage(type, size * scale, nil)!
  let attributes: [NSAttributedString.Key: Any] = [
    NSAttributedString.Key(kCTFontAttributeName as String): font,
    NSAttributedString.Key(kCTForegroundColorAttributeName as String): captionColor,
  ]
  return CTLineCreateWithAttributedString(
    NSAttributedString(string: text, attributes: attributes))
}

/// Draws a line of text with its baseline at the given point.
func drawText(_ line: CTLine, at point: CGPoint) {
  ctx.saveGState()
  // CoreText draws with a bottom-left origin, so flip back for the text only.
  ctx.textMatrix = CGAffineTransform(scaleX: 1, y: -1)
  ctx.textPosition = point
  CTLineDraw(line, ctx)
  ctx.restoreGState()
}

func caption(_ text: String, at point: CGPoint) {
  drawText(
    textLine(text, font: .emphasizedSystem, size: 15),
    at: CGPoint(x: point.x, y: point.y + 15 * scale))
}

/// Explains the dots of the tooltip in one centered line.
func workHoursLegend(baseline: CGFloat) {
  let title = textLine("Work hours 09:00-17:00", font: .emphasizedSystem, size: 13)
  let inHours = textLine("Within work hours", font: .system, size: 13)
  let outside = textLine("Outside work hours", font: .system, size: 13)
  func lineWidth(_ line: CTLine) -> CGFloat {
    CGFloat(CTLineGetTypographicBounds(line, nil, nil, nil))
  }
  let dot: CGFloat = 10 * scale
  let dotGap: CGFloat = 7 * scale
  let itemGap: CGFloat = 20 * scale
  let total = [title, inHours, outside].map(lineWidth).reduce(0, +) + 2 * (itemGap + dot + dotGap)

  var x = ((width - total) / 2).rounded()
  drawText(title, at: CGPoint(x: x, y: baseline))
  x += lineWidth(title)
  for (line, isFilled) in [(inHours, true), (outside, false)] {
    x += itemGap
    // The center of the dot is at half of the cap height.
    let circle = CGRect(x: x, y: baseline - 4.6 * scale - dot / 2, width: dot, height: dot)
    if isFilled {
      ctx.setFillColor(rgb(76, 165, 80))
      ctx.fillEllipse(in: circle)
    } else {
      ctx.setStrokeColor(captionColor)
      ctx.setLineWidth(1 * scale)
      ctx.strokeEllipse(in: circle.insetBy(dx: scale / 2, dy: scale / 2))
    }
    x += dot + dotGap
    drawText(line, at: CGPoint(x: x, y: baseline))
    x += lineWidth(line)
  }
}

/// Draws a card with shadow, rounded corners and a hairline border, then its content.
func card(_ rect: CGRect, fill: CGColor, panel: Panel, draw: () -> Void) {
  let path = CGPath(roundedRect: rect, cornerWidth: radius, cornerHeight: radius, transform: nil)
  ctx.saveGState()
  ctx.setShadow(offset: CGSize(width: 0, height: -6 * scale), blur: 20 * scale,
    color: panel.shadow)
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
  ctx.setStrokeColor(panel.border)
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

for (index, panel) in panels.enumerated() {
  let x = CGFloat(index) * panelSize.width + padding
  var y = padding
  caption(panel.title, at: CGPoint(x: x, y: y))
  y += captionHeight

  // The tooltip is above the status bar, as in VS Code.
  let tooltipRect = CGRect(
    x: x, y: y, width: cardWidth, height: CGFloat(panel.tooltip.height))
  card(tooltipRect, fill: analyze(panel.tooltip).background, panel: panel) {
    drawImage(panel.tooltip, at: tooltipRect.origin)
  }
  y += tooltipHeight + cardGap

  let barRect = CGRect(x: x, y: y, width: cardWidth, height: barHeight)
  let bar = analyze(panel.bar)
  card(barRect, fill: bar.background, panel: panel) {
    // Center the visible content, because the raw crop has different margins on each side.
    // Whole pixels keep the text sharp.
    drawImage(
      panel.bar,
      at: CGPoint(
        x: (barRect.midX - bar.center.x).rounded(), y: (barRect.midY - bar.center.y).rounded()))
  }
}

workHoursLegend(baseline: panelSize.height + 12 * scale)

let image = ctx.makeImage()!
// No palette reduction: a palette has only binary alpha, which makes shadows and corners jagged.
let destination = CGImageDestinationCreateWithURL(
  output as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(
  destination, image,
  [kCGImagePropertyDPIWidth: 144, kCGImagePropertyDPIHeight: 144] as CFDictionary)
guard CGImageDestinationFinalize(destination) else { fatalError("Cannot write \(output.path)") }
print("\(Int(width))x\(Int(height)) -> \(output.path)")
