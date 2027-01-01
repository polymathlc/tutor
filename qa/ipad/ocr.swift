import Foundation; import Vision; import AppKit
// ocr <png> : every line of text on the picture, as x y w h (0 to 1, from the top left) and the words
let url = URL(fileURLWithPath: CommandLine.arguments[1])
guard let img = NSImage(contentsOf: url), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { exit(1) }
let r = VNRecognizeTextRequest(); r.recognitionLevel = .accurate; r.usesLanguageCorrection = false
try VNImageRequestHandler(cgImage: cg).perform([r])
for o in r.results ?? [] { if let t = o.topCandidates(1).first { let b = o.boundingBox; print("\(b.minX)\t\(1 - b.maxY)\t\(b.width)\t\(b.height)\t\(t.string)") } }
