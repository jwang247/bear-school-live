import AppKit
import ScreenCaptureKit
import CoreMedia
import CoreImage
import VideoToolbox

// Access only a single window picked by the user in the macOS sharing picker.
// No accessibility permissions, network interfaces, audio or keyboard monitoring.
final class WindowReader: NSObject, SCContentSharingPickerObserver, SCStreamDelegate, SCStreamOutput {
    var output: ((Message)->Void)?
    var onSource: ((ThanksBridge.Source?) -> Void)?
    // The normal OCR reader remains usable even if the picker cannot identify
    // the window. Only bind thanks to the actual window the user selected.
    private func selectedStudio(_ filter:SCContentFilter) -> ThanksBridge.Source? {
        // The public includedWindows property is absent from older SDKs.
        guard filter.responds(to:NSSelectorFromString("includedWindows")),
              let windows=filter.value(forKey:"includedWindows") as? [SCWindow],
              windows.count==1, let win=windows.first, let owner=win.owningApplication,
              owner.bundleIdentifier=="com.bytedance.webcastmate.mac",
              let app=NSRunningApplication(processIdentifier:owner.processID),
              app.bundleIdentifier==owner.bundleIdentifier,let launch=app.launchDate else{return nil}
        return .init(pid:owner.processID,number:win.windowID,launch:Int64(launch.timeIntervalSince1970*1000))
    }
    private let picker=SCContentSharingPicker.shared
    private var active:SCStream?
    private let worker=DispatchQueue(label:"studio.bearschool.read",qos:.userInitiated)
    private var session=0
    private var timer:DispatchSourceTimer?
    private var selecting=false
    private var layout="auto"
    // Buffers below are confined to worker.
    private var readerID:ObjectIdentifier?
    private var latest:CGImage?
    private var capturedAt=0.0
    private var lastPacket:Message?
    private var noImage=0
    private var pendingCrop=false
    private var previewSent=false
    private var area=CGRect(x:0,y:0,width:1,height:1)
    private var epoch=0
    private var faults=0
    override init(){
        super.init()
        picker.add(self)
    }
    deinit {picker.remove(self)}
    func stop(){
        onSource?(nil)
        session += 1;selecting=false
        if let s=active{
            active=nil
            s.stopCapture { _ in }
        }
        timer?.cancel();timer=nil
        worker.async{[weak self] in
            self?.readerID=nil;self?.latest=nil;self?.lastPacket=nil;self?.faults=0;self?.noImage=0
        }
        if picker.isActive {picker.isActive=false}
    }
    func pick(_ layout:String="auto"){
        stop();selecting=true;self.layout=layout
        var config=SCContentSharingPickerConfiguration()
        config.allowedPickerModes = .singleWindow
        config.allowsChangingSelectedContent=false
        config.excludedBundleIDs=[Bundle.main.bundleIdentifier ?? "studio.bearschool.WinterParty"]
        picker.defaultConfiguration=config
        picker.maximumStreamCount=1
        picker.isActive=true
        picker.present(using:.window)
    }
    private func failed(_ m:String){
        stop();output?(["type":"stopped","message":m])
    }
    func contentSharingPicker(_ picker:SCContentSharingPicker, didCancelFor stream:SCStream?){
        DispatchQueue.main.async{[weak self] in
            guard let self=self,self.selecting else{return}
            self.failed("已取消选择窗口，未开始读取。")
        }
    }
    func contentSharingPickerStartDidFailWithError(_ error:Error){
        DispatchQueue.main.async{[weak self] in
            guard let self=self,self.selecting else{return}
            self.failed("无法选择窗口。"+error.localizedDescription)
        }
    }
    func contentSharingPicker(_ picker:SCContentSharingPicker, didUpdateWith filter:SCContentFilter, for stream:SCStream?){
        DispatchQueue.main.async{[weak self] in
            guard let self=self,self.selecting else{return}
            self.selecting=false;self.begin(filter)
        }
    }
    private func begin(_ filter:SCContentFilter){
        guard filter.style == .window else{failed("请只选择直播伴侣的互动消息窗口。");return}
        let f=filter.contentRect,scale=CGFloat(filter.pointPixelScale)
        guard f.width>115,f.height>180 else{failed("所选窗口太小，请放大互动消息窗口再试。");return}
        let manual=layout=="manual"
        let selected=selectedStudio(filter)
        let isWide=layout=="wide" || (layout=="auto" && f.width/f.height>1.20)
        let region=isWide ? CGRect(x:0.7735,y:0.4444,width:0.211,height:0.53) : CGRect(x:0,y:0,width:1,height:1)
        // On the wide layout only extract the lower-right interaction panel. On the
        // dedicated message pop-out the full local preview enables manual calibration.
        let conf=SCStreamConfiguration()
        let factor=min(max(1,scale),min(3200/f.width,2400/f.height))
        conf.width=Int(f.width*factor)/2*2;conf.height=Int(f.height*factor)/2*2
        conf.pixelFormat=kCVPixelFormatType_32BGRA
        conf.showsCursor=false;conf.capturesAudio=false;conf.excludesCurrentProcessAudio=true
        conf.ignoreShadowsSingleWindow=true
        if #available(macOS 14.2,*){conf.includeChildWindows=false}
        conf.streamName="熊熊小学圣诞联欢会 · 本机消息识别"
        conf.minimumFrameInterval=CMTime(value:1,timescale:5);conf.queueDepth=3
        let s=SCStream(filter:filter,configuration:conf,delegate:self),id=session
        active=s
        do{try s.addStreamOutput(self,type:.screen,sampleHandlerQueue:worker)}
        catch{failed("无法读取所选窗口。"+error.localizedDescription);return}
        worker.async{[weak self] in
            self?.readerID=ObjectIdentifier(s);self?.epoch=id;self?.area=region
            self?.pendingCrop=manual;self?.previewSent=false
        }
        s.startCapture{[weak self] err in DispatchQueue.main.async{
            guard let self=self,self.session==id else{return}
            if let err=err{self.failed("无法开启窗口预览。"+err.localizedDescription);return}
            self.onSource?(selected)
            self.output?(["type":"capture","kind":manual ? "manual":isWide ? "wide":"pop","label":manual ? "等待框选":isWide ? "主窗口右下角":"互动小窗"])
            let t=DispatchSource.makeTimerSource(queue:self.worker)
            t.setEventHandler{[weak self] in self?.process(id)}
            t.schedule(deadline:.now(),repeating:.milliseconds(340),leeway:.milliseconds(25))
            self.timer=t;t.resume()
        }}
    }
    func stream(_ stream:SCStream,didStopWithError error:Error){
        DispatchQueue.main.async{[weak self] in
            guard let self=self,stream===self.active else{return}
            self.failed("窗口共享结束。"+error.localizedDescription)
        }
    }
    func userDidStopStream(_ stream:SCStream){
        DispatchQueue.main.async{[weak self] in
            guard let self=self,stream===self.active else{return}
            self.failed("窗口共享已由系统停止。")
        }
    }
    func stream(_ stream:SCStream,didOutputSampleBuffer buffer:CMSampleBuffer,of type:SCStreamOutputType){
        guard type == .screen,readerID==ObjectIdentifier(stream),buffer.isValid else{return}
        if let dicts=CMSampleBufferGetSampleAttachmentsArray(buffer,createIfNecessary:false) as? [[SCStreamFrameInfo:Any]],
           let raw=dicts.first?[.status] as? Int,let status=SCFrameStatus(rawValue:raw),status != .complete {
            if status != .idle {latest=nil;lastPacket=nil}
            return
        }
        guard let pix=buffer.imageBuffer else{return}
        autoreleasepool {
            var frame:CGImage?
            guard VTCreateCGImageFromCVPixelBuffer(pix,options:nil,imageOut:&frame)==noErr,let cg=frame else{return}
            capturedAt=ProcessInfo.processInfo.systemUptime
            latest=pendingCrop ? cg:Self.cropFrame(cg,area)
        }
    }
    static func cropFrame(_ cg:CGImage,_ f:CGRect)->CGImage?{
        let w=CGFloat(cg.width),h=CGFloat(cg.height)
        let target=CGRect(x:f.minX*w,y:f.minY*h,width:f.width*w,height:f.height*h)
            .integral.intersection(CGRect(x:0,y:0,width:w,height:h))
        guard target.width>=80,target.height>=100 else{return nil}
        if target.width==w,target.height==h{return cg}
        return cg.cropping(to:target)
    }
    func selectBox(_ box:Message){
        guard let x=box["x"] as? Double, let y=box["y"] as? Double,
           let w=box["w"] as? Double, let h=box["h"] as? Double,
           x>=0,y>=0,w>=0.04,h>=0.07,x+w<=1.000001,y+h<=1.000001
        else{failed("框选区域过小，请重新选择。");return}
        let id=session,rect=CGRect(x:x,y:y,width:w,height:h)
        worker.async{[weak self] in
            guard let self=self,self.epoch==id,self.pendingCrop else{return}
            self.area=rect;self.pendingCrop=false;self.noImage=0
            if let cg=self.latest{
                self.latest=Self.cropFrame(cg,rect)
                if self.latest==nil{self.endOnMain(id,"框选区域太小，请放大互动消息窗口再选。");return}
            }
            self.publish(["type":"capture","kind":"pop","label":"框选区域"],id)
        }
    }
    private func publish(_ packet:Message,_ id:Int){
        DispatchQueue.main.async{[weak self] in
            guard let self=self,self.session==id else{return}
            self.output?(packet)
        }
    }
    private func process(_ id:Int){
        guard epoch==id else{return}
        if pendingCrop{
            if previewSent{return}
            if let full=latest,let jpg=LocalOCR.preview(full,maxWidth:1440){
                publish(["type":"cropPreview","jpeg":jpg],id);previewSent=true
            }else{
                noImage+=1
                if noImage>30{endOnMain(id,"窗口没有可用静帧，请重新选择。")}
            }
            return
        }
        if let frame=latest{
            latest=nil;noImage=0
            do{
                var packet=try autoreleasepool{try LocalOCR.packet(frame)}
                packet["capturedAt"]=capturedAt
                publish(packet,id);packet.removeValue(forKey:"jpeg");lastPacket=packet;faults=0
            }catch{
                faults+=1
                if faults>=3{endOnMain(id,"无法读取文字，已暂停。请重新选择清晰的互动消息窗口。")}
            }
        }else if var packet=lastPacket{
            // ScreenCaptureKit only supplies changed frames. Retain text, never the image.
            packet["t"]=CACurrentMediaTime();packet["ms"]=0;packet["sameFrame"]=true;publish(packet,id)
        }else{
            noImage+=1
            if noImage>30{endOnMain(id,"十秒内没有收到可读画面，请恢复窗口并重新选择。")}
        }
    }
    private func endOnMain(_ id:Int,_ msg:String){
        DispatchQueue.main.async{[weak self] in
            guard let self=self,self.session==id else{return}
            self.failed(msg)
        }
    }
    func runFixture(){
        stop()
        let id=session
        output?(["type":"capture","kind":"pop","label":"本地样本"])
        runFrame(0,id)
    }
    private func runFrame(_ n:Int,_ id:Int){
        guard session==id else{return}
        guard n<=12 else{output?(["type":"fixtureEnd"]);return}
        let image=LocalOCR.fixture(n)
        worker.async{[weak self] in
            guard let self=self else{return}
            do{
                let packet=try autoreleasepool{try LocalOCR.packet(image)}
                self.publish(packet,id)
                DispatchQueue.main.asyncAfter(deadline:.now()+0.36){[weak self] in self?.runFrame(n+1,id)}
            }catch{self.endOnMain(id,"系统文字识别失败。"+error.localizedDescription)}
        }
    }
}
