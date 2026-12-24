import Foundation
import AppKit
@main struct VisionTests {
    static func main() throws{
        if CommandLine.arguments.count==3,CommandLine.arguments[1]=="--catalogue"{
            let json=Data(CommandLine.arguments[2].utf8)
            let groups=try JSONDecoder().decode([[[String]]].self,from:json)
            for (i,group) in groups.enumerated(){
                let img=LocalOCR.fixture(0,gifts:group[0],comments:group[1])
                let bmp=NSBitmapImageRep(cgImage:img)
                try bmp.representation(using:.png,properties:[:])?.write(to:URL(fileURLWithPath:"dist/catalogue-\(i).png"))
                let lines=try LocalOCR.words(img)
                print(String(data:try JSONSerialization.data(withJSONObject:lines,options:[.sortedKeys]),encoding:.utf8)!)
            }
            return
        }
        for n in [0,1,3,6,8,10] {
            let img=LocalOCR.fixture(n)
            if CommandLine.arguments.contains("--fixture") {
                let bmp=NSBitmapImageRep(cgImage:img)
                try bmp.representation(using:.png,properties:[:])?.write(to:URL(fileURLWithPath:"dist/fixture-\(n).png"))
            }
            let lines=try LocalOCR.words(img)
            let obj:[String:Any]=["frame":n,"words":lines]
            print(String(data:try JSONSerialization.data(withJSONObject:obj,options:[.sortedKeys]),encoding:.utf8)!)
        }
    }
}
