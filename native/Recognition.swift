import AppKit
import Vision
import CoreMedia
import ImageIO
import UniformTypeIdentifiers

typealias Message = [String:Any]

// All processing stays within this process. No OCR frames are written to disk.
enum LocalOCR {
    static let lexicon = ["小心心","抖音","啤酒","大啤酒","玫瑰","棒棒糖","鲜花","加油鸭","爱你呦","爱你哟","天鹅之梦","送你花花","墨镜","Thuglife","热气球","圣诞快乐","我在哪","点赞","薯片","午睡","火锅","换颜色","换装","换座","换位","坐好","同意","拒绝","鼓掌","邀请同桌","送出了","为主播点赞了"]
    static func words(_ input: CGImage) throws -> [Message] {
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.recognitionLanguages = ["zh-Hans","en-US"]
        request.usesLanguageCorrection = false
        request.customWords = lexicon
        request.minimumTextHeight = 0.006
        try VNImageRequestHandler(cgImage: input, options: [:]).perform([request])
        var result = [Message]()
        for line in request.results ?? [] {
            guard let first = line.topCandidates(1).first else {continue}
            let b = line.boundingBox
            result.append(["s":first.string, "q":Double(first.confidence),
                "x":Double(b.minX),"y":Double(1 - b.maxY),"w":Double(b.width),"h":Double(b.height)])
        }
        return result
    }
    static func preview(_ image:CGImage,maxWidth:Double=620) -> String? {
        let scale = min(1.0,maxWidth/Double(image.width),1800.0/Double(image.height))
        let w = max(2,Int(Double(image.width)*scale)), h = max(2,Int(Double(image.height)*scale))
        guard let ctx = CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:0,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue) else {return nil}
        ctx.interpolationQuality = .high
        ctx.draw(image,in:CGRect(x:0,y:0,width:w,height:h))
        let bytes = NSMutableData()
        if let cg = ctx.makeImage(),let out = CGImageDestinationCreateWithData(bytes,UTType.jpeg.identifier as CFString,1,nil){
            CGImageDestinationAddImage(out,cg,[kCGImageDestinationLossyCompressionQuality:0.82] as CFDictionary)
            if CGImageDestinationFinalize(out){return (bytes as Data).base64EncodedString()}
        }
        return nil
    }
    static func packet(_ img:CGImage) throws -> Message {
        let start=CACurrentMediaTime()
        let lines = try words(img)
        var p:Message = ["type":"panel","t":CACurrentMediaTime(),"words":lines]
        if let image = preview(img){p["jpeg"]=image}
        p["ms"]=Int((CACurrentMediaTime()-start)*1000)
        return p
    }
    // Deterministic stand-in matching the two list regions. No user content involved.
    static func fixture(_ frame:Int, gifts:[String]=[],comments:[String]=[]) -> CGImage {
        let w=840,h=1440
        let rep=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:w,pixelsHigh:h,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:rep)
        func block(_ x:Int,_ y:Int,_ width:Int,_ height:Int,_ color:NSColor){
            color.setFill();NSRect(x:x,y:h-y-height,width:width,height:height).fill()
        }
        func line(_ s:String,_ x:Int,_ top:Int,_ size:CGFloat,_ color:NSColor){
            let attributes:[NSAttributedString.Key:Any]=[.font:NSFont.systemFont(ofSize:size,weight:.medium),.foregroundColor:color]
            (s as NSString).draw(at:NSPoint(x:x,y:h-top-Int(size*1.4)),withAttributes:attributes)
        }
        func face(_ y:Int,_ mint:Bool) {
            func dot(_ x:Int,_ cy:Int,_ r:Int,_ c:NSColor) {
                c.setFill()
                NSBezierPath(ovalIn:NSRect(x:x-r,y:h-cy-r,width:2*r,height:2*r)).fill()
            }
            dot(67,y,26,mint ? NSColor(red:0.15,green:0.74,blue:0.64,alpha:1) : NSColor(red:0.92,green:0.42,blue:0.52,alpha:1))
            dot(67,y+2,15,NSColor(white:0.96,alpha:1))
            for s in [-1,1] {
                dot(67+s*10,y-9,5,NSColor(white:0.96,alpha:1))
                dot(67+s*6,y,2,NSColor(white:0.19,alpha:1))
            }
            dot(67,y+6,3,.orange)
        }
        let cream=NSColor(calibratedRed:1,green:0.87,blue:0.58,alpha:1)
        let white=NSColor(calibratedWhite:0.97,alpha:1)
        let mint=NSColor(calibratedRed:0.58,green:0.94,blue:0.84,alpha:1)
        block(0,0,w,h,NSColor(white:0.10,alpha:1))
        block(15,78,810,1345,NSColor(white:0.172,alpha:1))
        line("互动消息    本地自测",44,14,28,white)
        block(28,470,772,2,NSColor(white:0.33,alpha:1))
        if !gifts.isEmpty{
            let people=["小鹿","小满","小雨","桃子"]
            for (i,gift) in gifts.prefix(4).enumerated(){
                line(people[i]+"  送出了  "+gift+"  × "+String(i+1),58,113+84*i,34,cream)
            }
            for (i,text) in comments.prefix(4).enumerated(){
                line(people[i]+"："+text,58,535+88*i,34,mint)
            }
        }else{
        if frame>=3 {face(192,false);line("小鹿  送出了  小心心  × "+(frame<6 ? "1":"3"),125,166,34,cream)}
        if frame>=8 {face(302,true);line("小满  送出了  小心心  × 1",125,276,34,cream)}
        if frame>=1 {line("小鹿：圣诞快乐",58,600,34,mint);line("小满：点赞",58,692,34,white)}
        if frame>=10 {line("小满：鼓掌",58,784,34,mint)}
        }
        block(40,1330,750,65,NSColor(white:0.22,alpha:1))
        line("说点什么…",65,1340,26,NSColor.lightGray)
        NSGraphicsContext.restoreGraphicsState()
        return rep.cgImage!
    }
}
