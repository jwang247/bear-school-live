import Cocoa
import WebKit

// Load the assembled local manual together with its poster and movie.
@main final class Guide:NSObject,NSApplicationDelegate,WKNavigationDelegate {
    private var page:WKWebView!
    private var surface:NSWindow!
    private var launched=false
    private var url:URL!
    static func note(_ text:String){FileHandle.standardOutput.write(Data((text+"\n").utf8))}
    static func fail(_ text:String)->Never{note("FAIL "+text);exit(1)}
    static func main() {
        let app=NSApplication.shared,delegate=Guide()
        app.setActivationPolicy(.accessory)
        app.delegate=delegate
        DispatchQueue.main.asyncAfter(deadline:.now()+64){fail("Local page timed out")}
        withExtendedLifetime(delegate){app.run()}
    }
    func applicationDidFinishLaunching(_ notification:Notification) {
        let arg=CommandLine.arguments.dropFirst().first ?? "dist/开播说明.html"
        url=URL(fileURLWithPath:arg).standardizedFileURL
        let width=CGFloat(Int(CommandLine.arguments.dropFirst(2).first ?? "1280") ?? 1280)
        let config=WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback=[]
        config.preferences.isElementFullscreenEnabled=false
        if #available(macOS 14.0,*){config.preferences.inactiveSchedulingPolicy = .none}
        config.websiteDataStore = .nonPersistent()
        page=WKWebView(frame:NSRect(x:0,y:0,width:width,height:880),configuration:config)
        // WebKit defers media metadata until the page belongs to a window.
        surface=NSWindow(contentRect:page.frame,styleMask:.borderless,backing:.buffered,defer:false)
        surface.alphaValue=0;surface.ignoresMouseEvents=true
        surface.contentView=page;surface.orderBack(nil)
        page.navigationDelegate=self
        page.loadFileURL(url,allowingReadAccessTo:url.deletingLastPathComponent())
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        decisionHandler(action.request.url?.standardizedFileURL==url ? .allow:.cancel)
    }
    func webView(_ webView:WKWebView,didFailProvisionalNavigation nav:WKNavigation!,withError err:Error){Self.fail(err.localizedDescription)}
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){Self.fail("Unexpected termination")}
    func webView(_ view:WKWebView,didFinish navigation:WKNavigation!) {
        guard !launched else{return}
        launched=true
        Self.note("Loaded local guide")
        let entry=CommandLine.arguments[3],op=CommandLine.arguments[4]
        let code="""
        const press=a=>document.querySelector('[data-a="'+a+'"]').click()
        const tab=a=>document.querySelector('nav button[data-tab="'+a+'"]').click()
        if(window.innerWidth<=780&&document.querySelector('.mobileButton'))document.querySelector('.mobileButton').click()
        if(op==='tour'||op==='demo'||op==='gifts')press('mode')
        if(op==='tour')press('tour')
        if(op==='gifts'||op==='list')press('gifts')
        if(op==='review'){tab('vision')}
        if(op==='sample'||op==='avatar'||op==='evidence'){
          tab('vision');press('fixture')
          for(let n=0;n<70;n++){
            await new Promise(r=>setTimeout(r,350))
            if(document.getElementById('sourceState').textContent==='样本结束')break
          }
          if(op==='sample'){
            document.getElementById('monitor').scrollIntoView({block:'center'})
            await new Promise(r=>setTimeout(r,5300))
          }
          if(op==='evidence'){tab('seats');document.querySelector('#seatmap button:not([disabled])').click()}
          if(op==='avatar'){tab('play');press('stage')}
        }
        if(op==='host'){
          document.getElementById('hostEnable').click()
          document.getElementById('hostPreview').click()
          document.getElementById('hostCard').scrollIntoView({block:'nearest'})
        }
        if(op==='guide')document.getElementById('gifts').scrollIntoView()
        if(op==='seats'){press('mode');tab('seats')}
        if(op==='filled'){
          press('mode');press('gifts')
          for(const name of ['桃酥','铃铛','银杏','小木马']){
            const field=document.getElementById('giftName')
            field.value=name;field.dispatchEvent(new Event('input'))
            document.querySelector('[data-gift="heart"]').click()
          }
          tab('seats')
          await new Promise(r=>setTimeout(r,4800))
          document.getElementById('seatQuery').value='56号';document.getElementById('seekSeat').click()
        }
        if(op==='log'){tab('log')}
        if(op==='prefs'){tab('prefs')}
        return document.documentElement.scrollWidth
        """
        view.callAsyncJavaScript(code,arguments:["op":op],in:nil,in:.page){result in
            do{let x=try result.get();Self.note("width \(String(describing:x))")}catch{Self.fail("\((error as NSError).userInfo)")}
            DispatchQueue.main.asyncAfter(deadline:.now()+1.25){
                let options=WKSnapshotConfiguration()
                options.afterScreenUpdates=true
                options.snapshotWidth=NSNumber(value:view.frame.width)
                view.takeSnapshot(with:options){snap,err in
                    guard let raw=snap?.tiffRepresentation,let png=NSBitmapImageRep(data:raw)?.representation(using:.png,properties:[:]) else{Self.fail("snapshot")}
                    try! png.write(to:URL(fileURLWithPath:entry))
                    exit(0)
                }
            }
        }
    }
}
