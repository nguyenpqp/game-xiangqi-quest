// Renders a title wordmark PNG: yellow letters, a brown outline and a drop shadow, trimmed to the ink.
// macOS only (CoreText); no ImageMagick needed. Fails when the font lacks a glyph of the text, so a Vietnamese
// mark never falls back to a system font. Usage (from the game folder, see README "Title art by language"):
//   swift scripts/render-wordmark.swift <font.ttf> <text> <out.png>
import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count == 4 else {
	FileHandle.standardError.write("usage: render-wordmark.swift <font.ttf> <text> <out.png>\n".data(using: .utf8)!)
	exit(2)
}
let (fontPath, text, outPath) = (args[1], args[2], args[3])

let pointSize: CGFloat = 96
let outline: CGFloat = 12 // stroke width in px, half of it outside the letters
let shadowDrop: CGFloat = 6
let margin: CGFloat = 4

func fail(_ message: String) -> Never {
	FileHandle.standardError.write("render-wordmark: \(message)\n".data(using: .utf8)!)
	exit(1)
}

func rgb(_ hex: UInt32) -> CGColor {
	CGColor(
		srgbRed: CGFloat((hex >> 16) & 0xff) / 255, green: CGFloat((hex >> 8) & 0xff) / 255,
		blue: CGFloat(hex & 0xff) / 255, alpha: 1)
}

guard
	let descriptors = CTFontManagerCreateFontDescriptorsFromURL(URL(fileURLWithPath: fontPath) as CFURL)
		as? [CTFontDescriptor],
	let descriptor = descriptors.first
else { fail("cannot read font \(fontPath)") }
let font = CTFontCreateWithFontDescriptor(descriptor, pointSize, nil)

// Every character must come from this font: CoreText would otherwise borrow a system font for it.
let utf16 = Array(text.precomposedStringWithCanonicalMapping.utf16)
var glyphs = [CGGlyph](repeating: 0, count: utf16.count)
if !CTFontGetGlyphsForCharacters(font, utf16, &glyphs, utf16.count) {
	fail("\(fontPath) lacks a glyph of \"\(text)\"")
}

func line(fill: CGColor, stroke: CGColor?) -> CTLine {
	var attributes: [NSAttributedString.Key: Any] = [
		NSAttributedString.Key(kCTFontAttributeName as String): font,
		NSAttributedString.Key(kCTForegroundColorAttributeName as String): fill,
	]
	if let stroke {
		attributes[NSAttributedString.Key(kCTStrokeColorAttributeName as String)] = stroke
		// Percent of the point size; negative strokes and fills.
		attributes[NSAttributedString.Key(kCTStrokeWidthAttributeName as String)] = -outline / pointSize * 100
	}
	return CTLineCreateWithAttributedString(
		NSAttributedString(string: text.precomposedStringWithCanonicalMapping, attributes: attributes))
}

let shadow = line(fill: rgb(0x4a2500), stroke: rgb(0x4a2500))
let border = line(fill: rgb(0x7a3e00), stroke: rgb(0x7a3e00))
let face = line(fill: rgb(0xffd166), stroke: nil)

let ink = CTLineGetImageBounds(border, nil)
let pad = outline / 2 + margin
let width = Int((ink.width + 2 * pad).rounded(.up))
let height = Int((ink.height + 2 * pad + shadowDrop).rounded(.up))
guard
	let ctx = CGContext(
		data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
		space: CGColorSpace(name: CGColorSpace.sRGB)!,
		bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
else { fail("cannot make a \(width)x\(height) bitmap") }
ctx.setShouldAntialias(true)
let originX = pad - ink.minX
let originY = pad + shadowDrop - ink.minY // y grows up: the shadow sits below the letters
for (drawn, dy) in [(shadow, -shadowDrop), (border, 0), (face, 0)] {
	ctx.textPosition = CGPoint(x: originX, y: originY + dy)
	CTLineDraw(drawn, ctx)
}

guard let image = ctx.makeImage(),
	let out = CGImageDestinationCreateWithURL(
		URL(fileURLWithPath: outPath) as CFURL, UTType.png.identifier as CFString, 1, nil)
else { fail("cannot write \(outPath)") }
CGImageDestinationAddImage(out, image, nil)
if !CGImageDestinationFinalize(out) { fail("cannot write \(outPath)") }
print("\(outPath) \(width)x\(height)")
