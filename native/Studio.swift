import Cocoa
import WebKit
import UniformTypeIdentifiers

final class StageWindow:NSWindow{
    override var canBecomeKey:Bool {true}
    override var canBecomeMain:Bool {true}
    override var acceptsFirstResponder:Bool {true}
}
final class DragLayer:NSView{
    var showDesk:(()->Void)?
    override func mouseDown(with event:NSEvent){
        if event.clickCount>=2{showDesk?()}else{window?.performDrag(with:event)}
    }
    override func acceptsFirstMouse(for event:NSEvent?)->Bool{true}
}
final class Studio:NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate, NSWindowDelegate {
    let reader=WindowReader()
    private var presenter:PresenterBridge?
    private lazy var thanks=ThanksBridge{ [weak self] status in self?.toControl(status) }
    private var thanksTimer:Timer?
    var stage:WKWebView!,desk:WKWebView!
    var screen:StageWindow!,control:NSWindow!
    var isScreenReady=false,isControlReady=false
    var lastState:Message?
    var bench:((Studio,Message)->Void)?
    var offscreen=false
    var reportStats=false
    var activity:NSObjectProtocol?
    var templates:Message {
        get{UserDefaults.standard.dictionary(forKey:"localGiftDescriptors") ?? [:]}
        set{UserDefaults.standard.set(newValue,forKey:"localGiftDescriptors")}
    }
    func applicationDidFinishLaunching(_ notification:Notification) {
        if !offscreen{menu()}
        guard let url=Bundle.main.url(forResource:"index",withExtension:"html"),
              let html=try? String(contentsOf:url,encoding:.utf8) else {
            let a=NSAlert();a.messageText="找不到离线舞台文件，请重新解压应用。";a.runModal();NSApp.terminate(nil);return
        }
        screen=StageWindow(contentRect:NSRect(x:0,y:0,width:405,height:720),styleMask:[.borderless,.resizable,.miniaturizable],backing:.buffered,defer:false)
        screen.title="熊熊小学圣诞联欢会 · 舞台"
        screen.hasShadow=false;screen.backgroundColor=NSColor(calibratedRed:0.06,green:0.27,blue:0.3,alpha:1)
        screen.contentAspectRatio=NSSize(width:9,height:16)
        screen.contentMinSize=NSSize(width:216,height:384);screen.isReleasedWhenClosed=false
        screen.isMovableByWindowBackground=true;screen.delegate=self
        let surface=NSView(frame:screen.contentView!.bounds)
        surface.autoresizingMask=[.width,.height];screen.contentView=surface
        stage=web("stage",frame:surface.bounds)
        surface.addSubview(stage)
        let drag=DragLayer(frame:surface.bounds);drag.autoresizingMask=[.width,.height]
        drag.showDesk={[weak self] in self?.showDesk()};surface.addSubview(drag)
        control=NSWindow(contentRect:NSRect(x:0,y:0,width:518,height:764),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
        control.title="熊熊小学圣诞联欢会 · 主播控制台";control.isReleasedWhenClosed=false
        control.contentMinSize=NSSize(width:430,height:512)
        control.delegate=self
        desk=web("desk",frame:control.contentView!.bounds);control.contentView=desk
        reader.onSource={[weak self] panel in self?.thanks.bind(panel)}
        reader.output={[weak self] packet in
            guard let self=self else{return}
            self.toControl(packet["type"] as? String=="panel" ? self.thanks.frame(packet) : packet)
        }
        if !offscreen {
            thanksTimer=Timer.scheduledTimer(withTimeInterval:1,repeats:true){[weak self] _ in self?.thanks.check()}
        }
        if !offscreen{arrange()}
        stage.loadHTMLString(html,baseURL:nil);desk.loadHTMLString(html,baseURL:nil)
        if !offscreen{screen.orderFront(nil);control.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)}
        activity=ProcessInfo.processInfo.beginActivity(options:[.userInitiatedAllowingIdleSystemSleep,.latencyCritical],reason:"绘制实时互动舞台")
    }
    func applicationWillTerminate(_ notification:Notification){
        thanksTimer?.invalidate();presenter?.stop()
        reader.stop();if let a=activity{ProcessInfo.processInfo.endActivity(a)}
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
    func applicationShouldHandleReopen(_ sender:NSApplication,hasVisibleWindows flag:Bool)->Bool {
        showStage();showDesk();return true
    }
    func windowWillClose(_ notification:Notification){
        if let window=notification.object as? NSWindow,window===control{
            reader.stop();toControl(["type":"stopped","message":"关闭控制台后已停止窗口共享。"])
        }
    }
    @objc func showDesk(){
        if control.isMiniaturized{control.deminiaturize(nil)}
        control.makeKeyAndOrderFront(nil)
    }
    @objc func showStage(){if screen.isMiniaturized{screen.deminiaturize(nil)};screen.orderFront(nil)}
    @objc func arrange(){
        guard let area=(control.screen ?? NSScreen.main)?.visibleFrame else{return}
        let h=max(400,min(960,area.height-48)),w=round(h*9/16)
        let dw=max(430,min(544,area.width-w-52)),dh=max(510,min(888,area.height-72))
        let left=area.minX+max(6,(area.width-w-dw-20)/2)
        screen.setFrame(NSRect(x:left,y:area.midY-h/2,width:w,height:round(w*16/9)),display:true)
        let rect=control.frameRect(forContentRect:NSRect(x:0,y:0,width:dw,height:dh))
        control.setFrame(NSRect(x:min(area.maxX-dw,left+w+20),y:area.midY-rect.height/2,width:dw,height:rect.height),display:true)
        showStage();showDesk()
    }
    @objc func stopOCR(){reader.stop();toControl(["type":"stopped","message":"已停止窗口共享。"])}
    func web(_ role:String,frame:NSRect)->WKWebView{
        let cfg=WKWebViewConfiguration()
        cfg.websiteDataStore = .nonPersistent()
        cfg.mediaTypesRequiringUserActionForPlayback=[]
        cfg.preferences.isElementFullscreenEnabled=false
        // Keep both embedded views responsive behind a streaming application.
        cfg.preferences.inactiveSchedulingPolicy = .none
        let bridge=WKUserContentController()
        bridge.add(self,name:"schoolbridge")
        bridge.addUserScript(WKUserScript(source:"window.SchoolRole='"+role+"';",injectionTime:.atDocumentStart,forMainFrameOnly:true))
        if offscreen{bridge.addUserScript(WKUserScript(source:"window.SchoolProbe=true;",injectionTime:.atDocumentStart,forMainFrameOnly:true))}
        cfg.userContentController=bridge
        let v=WKWebView(frame:frame,configuration:cfg)
        v.autoresizingMask=[.width,.height];v.allowsLinkPreview=false
        v.navigationDelegate=self
        v.underPageBackgroundColor=NSColor.white
        return v
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        let u=action.request.url
        decisionHandler((u==nil || u?.scheme=="about") ? .allow:.cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){
        presenter?.stop()
        reader.stop()
        let alert=NSAlert()
        alert.messageText="显示进程意外中止"
        alert.informativeText="识别已停用。可重新打开应用恢复演练。"
        alert.runModal()
    }
    func deliver(_ v:WKWebView,_ packet:Message){
        v.callAsyncJavaScript("window.schoolReceive(data);",arguments:["data":packet],in:nil,in:.page){[weak self] result in
            if case .failure(let error)=result,self?.offscreen==true{
                fputs("Script bridge failed \((error as NSError).userInfo)\n",stderr)
            }
        }
    }
    func toControl(_ p:Message){if isControlReady{deliver(desk,p)}}
    func toStage(_ p:Message){if isScreenReady{deliver(stage,p)}}
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage){
        guard message.frameInfo.isMainFrame,let m=message.body as? Message,let name=m["type"] as? String else{return}
        if offscreen{bench?(self,m)}
        if name=="error"{
            reader.stop()
            let a=NSAlert();a.messageText="无法载入熊熊小学圣诞联欢会";a.informativeText=m["message"] as? String ?? "无法渲染";a.runModal();return
        }
        if message.webView===stage{
            switch name{
            case "ready":isScreenReady=true;toStage(["type":"ping"])
            case "presenter":
                // Offscreen regression tests never touch credentials, microphone or speech engines.
                guard !offscreen else {
                    toStage(["type":"hostResult","op":m["op"] as? String ?? "probe",
                             "id":m["id"] as? Int ?? 0,"ok":false,"enabled":false,"speaking":false,
                             "mode":"off","cloudReady":false,"msg":"测试模式未启用主持服务"])
                    return
                }
                if presenter==nil {presenter=PresenterBridge{[weak self] packet in self?.toStage(packet)}}
                presenter?.receive(m)
            case "thanksReceipt":
                if !offscreen{thanks.accepted(m)}
            case "state":
                if let s=m["state"] as? Message{thanks.update(s)}
                lastState=m;toControl(m)
                if reportStats,let state=m["state"] as? Message,let n=state["sequence"] as? Int,n%12==0{
                    let line="fps=\(state["fps"] ?? "-")  players=\((state["people"] as? [Any])?.count ?? 0)  window=\(screen.isVisible)\n"
                    FileHandle.standardOutput.write(Data(line.utf8))
                }
            case "toast","photoReady":toControl(m)
            case "save":savePNG(m)
            default:break
            }
        }else if message.webView===desk{
            switch name{
            case "ready":
                isControlReady=true
                if let s=lastState{toControl(s)}
                toControl(["type":"templates","value":templates])
                toStage(["type":"ping"])
            case "thanks":
                if m["op"] as? String=="preview" {
                    let line=PublicThanksAX.line(name:m["name"] as? String ?? "",gift:m["gift"] as? String ?? "",anonymous:m["anonymous"] as? Bool == true,index:m["index"] as? Int ?? 0)
                    toControl(["type":"thanksPreview","text":line])
                }else if !offscreen { thanks.control(m) }
            case "command":if let payload=m["data"] as? Message{toStage(thanks.prepare(payload))}
            case "pick":reader.pick(m["layout"] as? String ?? "auto")
            case "crop":if let box=m["box"] as? Message{reader.selectBox(box)}
            case "fixture":reader.runFixture()
            case "stop":reader.stop()
            case "templates":if let v=m["value"] as? Message, v.count<=23,PropertyListSerialization.propertyList(v,isValidFor:.binary){templates=v}
            case "showStage":showStage()
            case "locate":arrange()
            default:break
            }
        }
    }
    func savePNG(_ m:Message){
        guard let data=m["data"] as? String,data.hasPrefix("data:image/png;base64,"),let bytes=Data(base64Encoded:String(data.dropFirst(22))) else{return}
        let p=NSSavePanel();p.allowedContentTypes=[.png]
        p.nameFieldStringValue=m["fn"] as? String ?? "班级合影.png"
        p.beginSheetModal(for:control){[weak self] response in
            if response == .OK,let out=p.url{
                do{try bytes.write(to:out,options:.atomic);self?.toControl(["type":"toast","text":"已保存 "+out.lastPathComponent])}
                catch{self?.toControl(["type":"toast","text":"保存失败。"+error.localizedDescription])}
            }
        }
    }
    func menu(){
        let bar=NSMenu();NSApp.mainMenu=bar
        func make(_ title:String)->NSMenu{
            let parent=NSMenuItem(title:title,action:nil,keyEquivalent:"");bar.addItem(parent)
            let sub=NSMenu(title:title);parent.submenu=sub;return sub
        }
        let app=make("熊熊小学圣诞联欢会")
        app.addItem(withTitle:"隐藏熊熊小学圣诞联欢会",action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        app.addItem(.separator())
        app.addItem(withTitle:"退出熊熊小学圣诞联欢会",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        let edit=make("编辑")
        for (n,a,k) in [("撤销","undo:","z"),("剪切","cut:","x"),("拷贝","copy:","c"),("粘贴","paste:","v"),("全选","selectAll:","a")]{
            edit.addItem(withTitle:n,action:Selector(a),keyEquivalent:k)
        }
        let windows=make("窗口")
        for (n,a,k) in [("显示舞台",#selector(showStage),"1"),("主播控制台",#selector(showDesk),"2"),("窗口归位",#selector(arrange),"0"),("停止互动识别",#selector(stopOCR),"k")] {
            windows.addItem(withTitle:n,action:a,keyEquivalent:k).target=self
        }
        windows.addItem(withTitle:"最小化",action:#selector(NSWindow.performMiniaturize(_:)),keyEquivalent:"m")
        windows.addItem(withTitle:"关闭窗口",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        NSApp.windowsMenu=windows
    }
}
