import Cocoa
import WebKit

// Offline programmatic integration tests on the same code as the shipped executable.
// No display capture, UI automation, system picker or remote content.
@main enum Bench {
    static func note(_ msg:String){FileHandle.standardOutput.write(Data((msg+"\n").utf8))}
    static func fail(_ msg:String) -> Never {note("FAILED "+msg);exit(1)}
    static func main() {
        note("Launching local rendering test")
        let app=NSApplication.shared
        let studio=Studio()
        studio.offscreen=true
        let params=CommandLine.arguments
        let audition=params.dropFirst().first=="host"
        if audition {
            // Explicitly opt in to a muted integration test of the existing stock voices.
            let env=ProcessInfo.processInfo.environment
            let root=env["BEAR_RUN_HOME"] ?? FileManager.default.homeDirectoryForCurrentUser.path+"/Desktop/bear-run-live"
            guard !FileManager.default.fileExists(atPath:root+"/.mac-runtime/presenter-profile"),
                  env["DEEPSEEK_API_KEY"]=="disabled-test-credential" else{fail("Requires stock voices and a dummy environment credential")}
        }
        if params.count==1{
            // A synthetic landscape window containing the list away from the centre.
            let list=LocalOCR.fixture(10),w=2048,h=2048
            let color=CGColorSpaceCreateDeviceRGB()
            guard let c=CGContext(data:nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,space:color,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue) else{fail("Canvas")}
            let x=1024,y=112
            c.draw(list,in:CGRect(x:x,y:h-y-list.height,width:list.width,height:list.height))
            let box=CGRect(x:Double(x)/Double(w),y:Double(y)/Double(h),width:Double(list.width)/Double(w),height:Double(list.height)/Double(h))
            guard let bitmap=c.makeImage(),let cropped=WindowReader.cropFrame(bitmap,box),
                cropped.width==list.width,cropped.height==list.height,
                let words=try? LocalOCR.words(cropped),words.contains(where:{($0["s"] as? String)?.contains("小心心")==true}),
                WindowReader.cropFrame(bitmap,CGRect(x:0,y:0,width:0.01,height:0.01))==nil else{fail("Manual crop failed")}
            note("PASS off-centre window region and minimum size")
        }
        var ready=0,checking=false
        app.setActivationPolicy(.accessory)
        func export(_ i:Int,_ n:Int,_ hz:Int,_ dir:String,_ still:Double){
            let format=dir.contains("opening") ? "opening" : dir.contains("classphoto") ? "classphoto" : dir.contains("fullroom") ? "full" : dir.contains("standby") ? "standby" : dir.contains("clubs") ? (n==1 ? "clubstill":"clubs") : n==1 ? (dir.contains("story") ? "story":"png"):"jpeg"
            studio.stage.callAsyncJavaScript("return window.schoolRender(t,start,format);",arguments:["t":still+Double(i)/Double(hz),"start":i==0,"format":format],in:nil,in:.page){res in
                do{
                    guard let body=try res.get() as? String,let sep=body.firstIndex(of:","),let img=Data(base64Encoded:String(body[body.index(after:sep)...])),img.count>12000 else {fail("No image")}
                    let name=n==1 ? "cover.png":String(format:"frame%04d.jpg",i)
                    try img.write(to:URL(fileURLWithPath:dir).appendingPathComponent(name))
                    if i%30==0{note("Rendered \(i+1) of \(n)")}
                    if i+1>=n{note("PASS exported \(n)");exit(0)}
                    export(i+1,n,hz,dir,still)
                }catch{fail("frame \(i) · \((error as NSError).userInfo)")}
            }
        }
        func hostTest(_ s:Studio){
            // Reuse the real app message handlers while both windows stay hidden.
            s.offscreen=false
            for window:NSWindow in [s.screen,s.control]{
                window.alphaValue=0;window.ignoresMouseEvents=true;window.orderBack(nil)
            }
            var prev=""
            func status(){
                if let snap=s.lastState?["state"] as? Message,let h=snap["host"] as? Message{
                    let role=(h["line"] as? Message)?["role"] as? String ?? "-"
                    let line="\(h["played"] ?? 0) started · \(role) · preparing \(h["preparing"] ?? "-") · \(h["msg"] ?? "")"
                    if line != prev {note(line);prev=line}
                }
                DispatchQueue.main.asyncAfter(deadline:.now()+0.35){status()}
            }
            status()
            s.toStage(["type":"host","key":"volume","value":0])
            let verify="""
              const wait=ms=>new Promise(r=>setTimeout(r,ms)),get=id=>document.getElementById(id)
              await wait(600)
              get('hostEnable').click()
              for(let i=0;i<60 && get('hostBody').hidden;i++)await wait(80)
              if(get('hostVolume').value!=='0')throw Error('level')
              get('hostPreview').click()
              const heard=new Set()
              for(let i=0;i<320;i++){
                await wait(100)
                if(!get('hostError').hidden)throw Error(get('hostError').textContent)
                if(get('hostTone0').textContent==='个人声线')throw Error('stock voices only')
                const role=document.querySelector('#hostCast .talking b')
                if(role)heard.add(role.textContent)
                if(heard.size===3)break
              }
              if(heard.size!==3 || get('hostTone0').textContent!=='通用示范音')throw Error([...heard].join(',')+' '+get('hostLine').textContent)
              get('hostTake').click()
              await wait(500)
              if(get('hostStatus').textContent!=='真人主持'||document.querySelector('#hostCast .talking'))throw Error('takeover')
              get('hostEnable').click()
              await wait(400)
              if(!get('hostBody').hidden)throw Error('switch')
              return [...heard].join(' / ')
            """
            s.desk.callAsyncJavaScript(verify,arguments:[:],in:nil,in:.page){ result in
                do {let roles=try result.get();note("PASS muted playback \(String(describing:roles)), takeover and stop");exit(0)}
                catch{fail("host \((error as NSError).userInfo)")}
            }
        }
        studio.bench={s,p in
            guard let type=p["type"] as? String else{return}
            switch type{
            case "ready":
                ready+=1;note("Ready \(ready)")
                if ready==2{
                    DispatchQueue.main.async{
                        if audition {hostTest(s)}
                        else if params.count==6,params[1]=="render"{
                            export(0,Int(params[2])!,Int(params[3])!,params[4],Double(params[5])!)
                        }else{
                            s.toControl(["type":"probe"])
                        }
                    }
                }
            case "error":fail(p["message"] as? String ?? "unknown")
            case "result":
                guard p["count"] as? Int == 6 else{fail("Wrong message count \(p)")}
                note("Passed 6 events through the desk")
                checking=true
                s.toStage(["type":"probe"])
            case "state":
                guard checking,let snap=p["state"] as? Message,let t=snap["time"] as? Double,t>11.49 else {return}
                guard let people=snap["people"] as? [[Any]],people.count==2,
                      people.contains(where:{$0[0] as? String=="小鹿" && $0[7] as? Int==3 && $0[8] as? Bool==true}),
                      people.contains(where:{$0[0] as? String=="小满" && $0[7] as? Int==1 && $0[8] as? Bool==true}),
                      snap["giftTotal"] as? Int==4, snap["applause"] as? Int==1 else{fail("Wrong simulation \(snap)")}
                note("PASS 2 native views, Vision, 6 events, 4 hearts, 2 avatars, 1 clap")
                exit(0)
            default:break
            }
        }
        DispatchQueue.main.asyncAfter(deadline:.now()+(audition ? 50:params.count>1 ? 1200:40)){fail("timeout")}
        app.delegate=studio
        app.run()
    }
}
