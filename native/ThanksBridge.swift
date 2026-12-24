import Foundation

// The desk can inspect, confirm or stop. It cannot submit text. A fresh native
// OCR frame and a matching receipt from the separate game view are both needed.
final class ThanksBridge {
    struct Source: Equatable {
        let pid: pid_t
        let number: UInt32
        let launch: Int64
        var target: String { "\(pid).\(launch).\(number)" }
    }
    private struct Gift {
        let name: String, gift: String, expires: TimeInterval
    }
    private let queue = DispatchQueue(label: "studio.bearschool.publicThanks")
    private let clock: () -> TimeInterval
    private let notify: (Message) -> Void
    typealias Invoke = (String,pid_t,String,String,Int64,@escaping () -> Bool) -> Message
    private let invoke: Invoke
    private var source: Source?
    private var linked=false, playing=false, anonymous=false
    private var stageTime = -Double.infinity, frameTime = -Double.infinity
    private var route="", phase="", target="", pending="", reason=""
    private var confirmUntil=0.0,enabledAt=0.0,next=0.0,deadline=0.0
    private var submitted=0, skipped=0
    private var recent=[String:TimeInterval]()
    private var frames=[String:TimeInterval]()
    private var receipts=[String:Gift]()
    // Keep one shuffle bag per gift for the lifetime of this desk. Avoid
    // repeating an opening across different gifts when there is a choice.
    private var remaining=[String:[Int]](),lastIndex=[String:Int]()
    private var lastStyle:Int?
    private func nextLine(for gift:String) -> Int? {
        guard let lines=publicThanksLines[gift] else{return nil}
        var pool=remaining[gift] ?? []
        if pool.isEmpty {pool=Array(lines.indices)}
        let available=pool.filter{$0 != lastIndex[gift]}
        let styles=available.filter{$0 != lastStyle}
        guard let index=(styles.isEmpty ? available : styles).randomElement() else{return nil}
        remaining[gift]=pool.filter{$0 != index}
        lastStyle=index;lastIndex[gift]=index
        return index
    }
    private var flight: DispatchWorkItem?
    private var lastStatus: NSDictionary?

    init(clock: @escaping () -> TimeInterval = {ProcessInfo.processInfo.systemUptime},
         invoke: @escaping Invoke = {PublicThanksAX.run(op:$0,pid:$1,target:$2,text:$3,expiresAt:$4,cancelled:$5)},
         notify: @escaping (Message)->Void) {
        self.clock=clock;self.invoke=invoke;self.notify=notify
    }
    private var ready: Bool {
        source != nil && linked && playing && clock()-stageTime < 5 && clock()-frameTime < 5
    }
    private var active: Bool { !target.isEmpty }
    private var engaged: Bool { active || flight != nil || !pending.isEmpty }
    private func publish() {
        let state: Message = ["type":"thanksStatus","source":source != nil,"ready":ready,
            "checking":flight != nil && !active,"sending":flight != nil && active,
            "enabled":active,"reason":reason,"ticket":pending,
            "seconds":max(0,Int(ceil(confirmUntil-clock()))),"submitted":submitted,"skipped":skipped]
        if lastStatus != state as NSDictionary { lastStatus=state as NSDictionary;notify(state) }
    }
    func bind(_ panel: Source?) {
        source=panel;linked=false;frameTime = -Double.infinity
        stop(engaged ? "interrupted":"")
    }
    func stop(_ why: String="") {
        if flight != nil && active { skipped+=1 }
        flight?.cancel();flight=nil
        target="";pending="";confirmUntil=0;reason=why
        frames.removeAll();receipts.removeAll()
        publish()
    }
    func interrupt() { if engaged { stop("interrupted") } }
    func update(_ state: Message) {
        let round="\(state["runNumber"] as? Int ?? -1).\(state["route"] as? Int ?? -1)"
        let step=state["phase"] as? String ?? ""
        if round != route || step != phase {
            if !active && engaged { interrupt() }
            frames.removeAll();receipts.removeAll()
        }
        route=round;phase=step
        if stageTime+5<=clock() { interrupt() }
        stageTime=clock()
        anonymous=state["anonymous"] as? Bool ?? true
        playing=state["paused"] as? Bool == false && state["demo"] as? Bool == false &&
            state["sample"] as? Bool == false && state["speed"] as? Double == 1
        check()
    }
    func check(){
        let now=clock()
        if engaged && !ready { stop("interrupted");return }
        if (!pending.isEmpty && now>=confirmUntil) || (flight != nil && now>=deadline) {
            stop("expired");return
        }
        recent=recent.filter{$0.value>now}
        frames=frames.filter{$0.value>now}
        receipts=receipts.filter{$0.value.expires>now}
        publish()
    }
    func control(_ m:Message) {
        check()
        switch m["op"] as? String {
        case "link":
            linked = m["enabled"] as? Bool == true && source != nil
            if !linked { interrupt() }
        case "stop": stop()
        case "probe":
            guard ready,!engaged else{return}
            reason="";run("probe")
        case "confirm":
            guard ready,!pending.isEmpty,clock()<confirmUntil,
                  m["ticket"] as? String == pending,let source=source else{return}
            pending="";confirmUntil=0;enabledAt=clock();target=source.target;reason=""
        default: return
        }
        publish()
    }
    // Same-frame packets keep the OCR heartbeat alive but cannot create a grant.
    func frame(_ packet:Message)->Message {
        if frameTime+5<=clock(){interrupt()}
        frameTime=clock()
        check()
        // A frame already awaiting OCR at confirmation is not a new gift.
        guard ready,active,packet["sameFrame"] as? Bool != true,
              let captured=packet["capturedAt"] as? Double,captured>=enabledAt,
              captured<=clock(),clock()-captured<4 else{return packet}
        var result=packet
        let key=UUID().uuidString
        frames[key]=captured+4
        result["thanksFrame"]=key
        return result
    }
    func prepare(_ command:Message)->Message {
        let type=command["type"] as? String
        if ["reset","pause","reel","tour","speed","next"].contains(type) ||
            (type=="appearance" && command["key"] as? String=="anonymous") { interrupt() }
        guard type=="batch",let events=command["events"] as? [Message] else{return command}
        check()
        var result=command
        // A frame can contain several gifts. Consume its grant after this batch.
        var consumed=Set<String>()
        result["events"]=events.map { input -> Message in
            var event=input
            event.removeValue(forKey:"thanksID")
            let key=event.removeValue(forKey:"thanksFrame") as? String
            guard ready,active,let key=key,let expires=frames[key],expires>clock(),
                  event["type"] as? String=="gift",event["source"] as? String=="gift",
                  let name=event["name"] as? String,!name.isEmpty,name.utf8.count<=160,
                  let gift=event["gift"] as? String,gift.utf8.count<=64,publicThanksLines[gift] != nil else{return event}
            consumed.insert(key)
            let id=UUID().uuidString
            receipts[id]=Gift(name:name,gift:gift,expires:expires)
            event["thanksID"]=id
            return event
        }
        for key in consumed {frames.removeValue(forKey:key)}
        return result
    }
    func accepted(_ message:Message){
        check()
        guard ready,active,let id=message["id"] as? String,let gift=receipts.removeValue(forKey:id),
              gift.expires>clock(),gift.name==message["name"] as? String,
              gift.gift==message["gift"] as? String else{return}
        let who=gift.name.precomposedStringWithCompatibilityMapping.lowercased()
            .filter{!$0.isWhitespace && !$0.isEmojiDecoration}
        let now=clock()
        guard flight==nil,now>=next,(recent[who] ?? 0)<=now else{skipped+=1;publish();return}
        guard let index=nextLine(for:gift.gift) else{return}
        let line=PublicThanksAX.line(name:gift.name,gift:gift.gift,anonymous:anonymous,index:index)
        next=now+10;recent[who]=now+30
        run("send",text:line)
        publish()
    }
    private func run(_ op:String,text:String=""){
        guard let panel=source else{return}
        let expires=Int64(Date().timeIntervalSince1970*1000)+4900
        let task=DispatchWorkItem{}
        flight=task;deadline=clock()+5
        let invoke=self.invoke,expected=target
        queue.async { [weak self] in
            guard !task.isCancelled else{return}
            let reply=invoke(op,panel.pid,expected,text,expires,{task.isCancelled})
            DispatchQueue.main.async { [weak self] in
                guard let self=self,self.flight===task,!task.isCancelled else{return}
                self.check()
                guard self.flight===task else{return}
                self.flight=nil
                guard reply["ok"] as? Bool==true else{
                    if op=="send"{ self.skipped+=1 }
                    self.stop(reply["reason"] as? String ?? "failed");return
                }
                if op=="probe" {
                    guard reply["target"] as? String==panel.target else{ self.stop("changed");return }
                    self.pending=UUID().uuidString;self.confirmUntil=self.clock()+30
                }else{ self.submitted+=1 }
                self.publish()
            }
        }
    }
}
private extension Character {
    var isEmojiDecoration: Bool {
        unicodeScalars.contains{$0.properties.isEmojiPresentation || $0.value==0xFE0F}
    }
}
