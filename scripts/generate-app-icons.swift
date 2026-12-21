import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

let size = 1024
let outDir = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
  .appendingPathComponent("assets/app-icons", isDirectory: true)

try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

func color(_ hex: UInt32, alpha: CGFloat = 1.0) -> CGColor {
  let r = CGFloat((hex >> 16) & 0xFF) / 255.0
  let g = CGFloat((hex >> 8) & 0xFF) / 255.0
  let b = CGFloat(hex & 0xFF) / 255.0
  return CGColor(colorSpace: CGColorSpaceCreateDeviceRGB(), components: [r, g, b, alpha])!
}

func drawGradient(ctx: CGContext, start: UInt32, end: UInt32) {
  let cs = CGColorSpaceCreateDeviceRGB()
  let grad = CGGradient(colorsSpace: cs, colors: [color(start), color(end)] as CFArray, locations: [0.0, 1.0])!
  ctx.drawLinearGradient(
    grad,
    start: CGPoint(x: 0, y: CGFloat(size)),
    end: CGPoint(x: CGFloat(size), y: 0),
    options: [.drawsBeforeStartLocation, .drawsAfterEndLocation]
  )
}

func drawHouse(ctx: CGContext, fg: UInt32, accent: UInt32) {
  let strokeW: CGFloat = 58
  ctx.setLineCap(.round)
  ctx.setLineJoin(.round)

  // House body + gable roof (y increases upward in CoreGraphics)
  let house = CGMutablePath()
  house.move(to: CGPoint(x: 256, y: 242))
  house.addLine(to: CGPoint(x: 256, y: 545))
  house.addQuadCurve(to: CGPoint(x: 274, y: 583), control: CGPoint(x: 256, y: 568))
  house.addLine(to: CGPoint(x: 493, y: 760))
  house.addQuadCurve(to: CGPoint(x: 531, y: 760), control: CGPoint(x: 512, y: 775))
  house.addLine(to: CGPoint(x: 750, y: 583))
  house.addQuadCurve(to: CGPoint(x: 768, y: 545), control: CGPoint(x: 768, y: 568))
  house.addLine(to: CGPoint(x: 768, y: 242))
  house.addQuadCurve(to: CGPoint(x: 722, y: 198), control: CGPoint(x: 768, y: 198))
  house.addLine(to: CGPoint(x: 302, y: 198))
  house.addQuadCurve(to: CGPoint(x: 256, y: 242), control: CGPoint(x: 256, y: 198))
  house.closeSubpath()

  ctx.addPath(house)
  ctx.setStrokeColor(color(fg))
  ctx.setLineWidth(strokeW)
  ctx.strokePath()

  // Door arch in accent color
  let door = CGMutablePath()
  door.move(to: CGPoint(x: 422, y: 198))
  door.addLine(to: CGPoint(x: 422, y: 424))
  door.addQuadCurve(to: CGPoint(x: 454, y: 456), control: CGPoint(x: 422, y: 456))
  door.addLine(to: CGPoint(x: 570, y: 456))
  door.addQuadCurve(to: CGPoint(x: 602, y: 424), control: CGPoint(x: 602, y: 456))
  door.addLine(to: CGPoint(x: 602, y: 198))

  ctx.addPath(door)
  ctx.setStrokeColor(color(accent))
  ctx.setLineWidth(strokeW)
  ctx.strokePath()
}

func drawMonogram(ctx: CGContext, fg: UInt32, accent: UInt32) {
  ctx.setLineCap(.round)
  ctx.setLineJoin(.round)

  // Geometric roof chevron above the G
  let roof = CGMutablePath()
  roof.move(to: CGPoint(x: 266, y: 632))
  roof.addLine(to: CGPoint(x: 512, y: 810))
  roof.addLine(to: CGPoint(x: 758, y: 632))
  ctx.addPath(roof)
  ctx.setStrokeColor(color(accent))
  ctx.setLineWidth(60)
  ctx.strokePath()

  // Bold circular G monogram centered beneath roof
  let center = CGPoint(x: 512, y: 416)
  let radius: CGFloat = 198
  let gPath = CGMutablePath()
  gPath.addArc(
    center: center,
    radius: radius,
    startAngle: CGFloat.pi * 0.18,
    endAngle: CGFloat.pi * 1.96,
    clockwise: false
  )
  ctx.addPath(gPath)
  ctx.setStrokeColor(color(fg))
  ctx.setLineWidth(68)
  ctx.strokePath()

  // Horizontal crossbar of G
  let bar = CGMutablePath()
  bar.move(to: CGPoint(x: 526, y: 416))
  bar.addLine(to: CGPoint(x: 706, y: 416))
  ctx.addPath(bar)
  ctx.setStrokeColor(color(fg))
  ctx.setLineWidth(68)
  ctx.strokePath()
}

func drawKey(ctx: CGContext, fg: UInt32, accent: UInt32) {
  ctx.setLineCap(.round)
  ctx.setLineJoin(.round)

  // Key bow (top circle)
  let bowCenter = CGPoint(x: 512, y: 650)
  let bowRadius: CGFloat = 158
  ctx.addEllipse(in: CGRect(
    x: bowCenter.x - bowRadius,
    y: bowCenter.y - bowRadius,
    width: bowRadius * 2,
    height: bowRadius * 2
  ))
  ctx.setStrokeColor(color(fg))
  ctx.setLineWidth(58)
  ctx.strokePath()

  // Tiny roof emblem inside bow
  let innerRoof = CGMutablePath()
  innerRoof.move(to: CGPoint(x: 446, y: 642))
  innerRoof.addLine(to: CGPoint(x: 512, y: 696))
  innerRoof.addLine(to: CGPoint(x: 578, y: 642))
  ctx.addPath(innerRoof)
  ctx.setStrokeColor(color(accent))
  ctx.setLineWidth(40)
  ctx.strokePath()

  // Shaft
  let shaft = CGMutablePath()
  shaft.move(to: CGPoint(x: 512, y: 492))
  shaft.addLine(to: CGPoint(x: 512, y: 204))
  ctx.addPath(shaft)
  ctx.setStrokeColor(color(fg))
  ctx.setLineWidth(58)
  ctx.strokePath()

  // Two key teeth
  let teeth = CGMutablePath()
  teeth.move(to: CGPoint(x: 512, y: 298))
  teeth.addLine(to: CGPoint(x: 642, y: 298))
  teeth.move(to: CGPoint(x: 512, y: 204))
  teeth.addLine(to: CGPoint(x: 616, y: 204))
  ctx.addPath(teeth)
  ctx.setStrokeColor(color(accent))
  ctx.setLineWidth(54)
  ctx.strokePath()
}

func drawShield(ctx: CGContext, fg: UInt32, accent: UInt32) {
  ctx.setLineCap(.round)
  ctx.setLineJoin(.round)

  // Shield outline
  let shield = CGMutablePath()
  shield.move(to: CGPoint(x: 512, y: 822))
  shield.addLine(to: CGPoint(x: 760, y: 726))
  shield.addLine(to: CGPoint(x: 760, y: 490))
  shield.addCurve(
    to: CGPoint(x: 512, y: 196),
    control1: CGPoint(x: 760, y: 334),
    control2: CGPoint(x: 640, y: 244)
  )
  shield.addCurve(
    to: CGPoint(x: 264, y: 490),
    control1: CGPoint(x: 384, y: 244),
    control2: CGPoint(x: 264, y: 334)
  )
  shield.addLine(to: CGPoint(x: 264, y: 726))
  shield.closeSubpath()

  ctx.addPath(shield)
  ctx.setFillColor(color(fg, alpha: 0.14))
  ctx.fillPath()

  ctx.addPath(shield)
  ctx.setStrokeColor(color(fg))
  ctx.setLineWidth(56)
  ctx.strokePath()

  // Compact house mark inside shield
  let home = CGMutablePath()
  home.move(to: CGPoint(x: 392, y: 398))
  home.addLine(to: CGPoint(x: 392, y: 528))
  home.addLine(to: CGPoint(x: 512, y: 632))
  home.addLine(to: CGPoint(x: 632, y: 528))
  home.addLine(to: CGPoint(x: 632, y: 398))
  home.closeSubpath()
  ctx.addPath(home)
  ctx.setStrokeColor(color(accent))
  ctx.setLineWidth(44)
  ctx.strokePath()

  // Center door bar
  let door = CGMutablePath()
  door.move(to: CGPoint(x: 512, y: 398))
  door.addLine(to: CGPoint(x: 512, y: 486))
  ctx.addPath(door)
  ctx.setStrokeColor(color(fg))
  ctx.setLineWidth(48)
  ctx.strokePath()
}

func renderIcon(name: String, gradStart: UInt32, gradEnd: UInt32, draw: (CGContext) -> Void) throws {
  let cs = CGColorSpaceCreateDeviceRGB()
  guard let ctx = CGContext(
    data: nil,
    width: size,
    height: size,
    bitsPerComponent: 8,
    bytesPerRow: size * 4,
    space: cs,
    bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
  ) else {
    fatalError("Failed to create CGContext for \(name)")
  }
  drawGradient(ctx: ctx, start: gradStart, end: gradEnd)
  draw(ctx)

  guard let image = ctx.makeImage() else {
    fatalError("Failed to create CGImage for \(name)")
  }
  let url = outDir.appendingPathComponent("\(name).png")
  guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else {
    fatalError("Failed to create image destination for \(name)")
  }
  CGImageDestinationAddImage(dest, image, nil)
  if !CGImageDestinationFinalize(dest) {
    fatalError("Failed to finalize PNG for \(name)")
  }
  print("Generated \(url.path)")
}

try renderIcon(name: "royal_home", gradStart: 0x1D4ED8, gradEnd: 0x2563EB) { ctx in
  drawHouse(ctx: ctx, fg: 0xFFFFFF, accent: 0xBFDBFE)
}
try renderIcon(name: "obsidian_home", gradStart: 0x111827, gradEnd: 0x1F2937) { ctx in
  drawHouse(ctx: ctx, fg: 0xF9FAFB, accent: 0xFBBF24)
}
try renderIcon(name: "minimal_light", gradStart: 0xF8FAFC, gradEnd: 0xECFDF5) { ctx in
  drawHouse(ctx: ctx, fg: 0x059669, accent: 0x047857)
}
try renderIcon(name: "emerald_monogram", gradStart: 0x047857, gradEnd: 0x0D9488) { ctx in
  drawMonogram(ctx: ctx, fg: 0xFFFFFF, accent: 0xA7F3D0)
}
try renderIcon(name: "ocean_monogram", gradStart: 0x0369A1, gradEnd: 0x0EA5E9) { ctx in
  drawMonogram(ctx: ctx, fg: 0xFFFFFF, accent: 0xBAE6FD)
}
try renderIcon(name: "berry_monogram", gradStart: 0x9F1239, gradEnd: 0xE11D48) { ctx in
  drawMonogram(ctx: ctx, fg: 0xFFFFFF, accent: 0xFECDD3)
}
try renderIcon(name: "sunrise_key", gradStart: 0x9A3412, gradEnd: 0xEA580C) { ctx in
  drawKey(ctx: ctx, fg: 0xFFFFFF, accent: 0xFED7AA)
}
try renderIcon(name: "violet_key", gradStart: 0x5B21B6, gradEnd: 0x7C3AED) { ctx in
  drawKey(ctx: ctx, fg: 0xFFFFFF, accent: 0xDDD6FE)
}
try renderIcon(name: "gold_shield", gradStart: 0x0F172A, gradEnd: 0x1E293B) { ctx in
  drawShield(ctx: ctx, fg: 0xF59E0B, accent: 0xFEF3C7)
}
