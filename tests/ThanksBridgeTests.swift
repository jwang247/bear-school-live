// Standalone offline test. Do not link Studio.swift or use the live AX invoker.
import Foundation
typealias Message = [String:Any]
private typealias Source = ThanksBridge.Source

// The fake AX endpoint runs on the bridge's real serial worker. Holding a call
// lets us stop/rebind on the main thread before a simulated success comes back.
private final class FakeAX {
    private let lock = NSLock()
    private var replies: [(Message,DispatchSemaphore?)] = []
    private var texts: [String] = []
    private var cancelled: (() -> Bool)?
    private let source:Source
    init(_ source:Source) { self.source=source }

    func respond(_ reply:Message, gate:DispatchSemaphore? = nil) {
        lock.withLock { replies.append((reply,gate)) }
    }
    var messages:[String] { lock.withLock { texts } }
    var stopped:Bool { lock.withLock { cancelled?() == true } }

    func invoke(_ op:String,_ pid:pid_t,_ target:String,_ text:String,_ expiry:Int64,
                _ check:@escaping () -> Bool) -> Message {
        precondition(!Thread.isMainThread && pid == source.pid)
        let ttl=expiry-Int64(Date().timeIntervalSince1970*1000)
        precondition(ttl>0 && ttl<=5000)
        if op=="probe" {
            precondition(target.isEmpty && text.isEmpty)
        } else {
            precondition(op=="send" && target==source.target && !text.isEmpty)
        }
        let (reply,gate) = lock.withLock {
            precondition(!replies.isEmpty,"Unexpected AX request")
            texts.append(text)
            cancelled=check
            return replies.removeFirst()
        }
        if let gate { precondition(gate.wait(timeout:.now()+3) == .success) }
        return reply
    }
}

private final class Session {
    let panel=Source(pid:17,number:80,launch:4321)
    var time=100.0
    private(set) var status:Message=[:]
    lazy var ax=FakeAX(panel)
    lazy var bridge=ThanksBridge(clock:{ [unowned self] in self.time },invoke:ax.invoke,notify:{ [unowned self] state in
        precondition(Thread.isMainThread && state["type"] as? String=="thanksStatus")
        for key in ["text","name","gift","id","target","thanksFrame","thanksID"] {
            precondition(state[key]==nil)
        }
        self.status=state
    })
    func flag(_ key:String) -> Bool { status[key] as? Bool == true }
    var reason:String { status["reason"] as! String }
    var ticket:String { status["ticket"] as! String }
    var submitted:Int { status["submitted"] as! Int }
    var skipped:Int { status["skipped"] as! Int }
    func wait(_ complete:() -> Bool) {
        let limit=Date().addingTimeInterval(2)
        while !complete() {
            precondition(Date()<limit,"No bridge callback")
            RunLoop.current.run(until:Date().addingTimeInterval(0.002))
        }
    }
    func stage(_ changes:Message=[:]) {
        let state:Message=["runNumber":1,"route":1,"phase":"lesson","paused":false,"demo":false,
                           "sample":false,"speed":1.0,"anonymous":false]
        bridge.update(state.merging(changes){_ ,value in value})
    }
    func link() {
        bridge.bind(panel)
        bridge.control(["op":"link","enabled":true])
        stage()
        _=bridge.frame(["sameFrame":true])
        precondition(flag("ready") && !flag("enabled"))
    }
    func tick(_ seconds:Int) {
        for _ in 0..<seconds {
            time+=1
            stage()
            _=bridge.frame(["sameFrame":true])
        }
    }
    @discardableResult func probe(_ target:String?=nil) -> String {
        ax.respond(["ok":true,"target":target ?? panel.target])
        bridge.control(["op":"probe"])
        precondition(flag("checking"))
        wait { !flag("checking") }
        return ticket
    }
    func confirm(_ id:String) { bridge.control(["op":"confirm","ticket":id]) }
    func enable() {
        let id=probe()
        precondition(!id.isEmpty && !flag("enabled"))
        confirm(id)
        precondition(flag("enabled") && ticket.isEmpty)
    }
    func frame() -> String { bridge.frame(["sameFrame":false,"capturedAt":time])["thanksFrame"] as! String }
    func gift(_ name:String,_ frame:String,_ label:String="小心心") -> Message {
        ["name":name,"gift":label,"type":"gift","source":"gift","thanksFrame":frame]
    }
    func batch(_ events:[Message]) -> [Message] {
        let packet=bridge.prepare(["type":"batch","events":events])
        let rows=packet["events"] as! [Message]
        precondition(rows.count==events.count && rows.allSatisfy { $0["thanksFrame"]==nil })
        return rows
    }
    func receipt(_ event:Message) -> Message {
        ["id":event["thanksID"] as! String,"name":event["name"] as! String,"gift":event["gift"] as! String]
    }
    func fresh(_ name:String,_ label:String="小心心") -> Message {
        receipt(batch([gift(name,frame(),label)])[0])
    }
    func send(_ event:Message,_ reply:Message=["ok":true]) {
        ax.respond(reply)
        bridge.accepted(event)
        precondition(flag("sending"))
        wait { !flag("sending") }
    }
}

@main
enum ThanksBridgeTests {
    static func main() {
        PublicThanksAX.selfTest()
        confirmation()
        receipts()
        rateLimits()
        variety()
        rejection()
        cancellation()
        print("Offline public thanks and bridge checks passed")
    }

    private static func confirmation() {
        let s=Session(), b=s.bridge
        b.control(["op":"probe"])
        precondition(!s.flag("ready") && !s.flag("checking"))
        s.link()
        for changes:Message in [["paused":true],["speed":2.0],["demo":true],["sample":true]] {
            s.stage(changes)
            b.control(["op":"probe"])
            precondition(!s.flag("ready") && !s.flag("checking"))
        }
        s.stage()
        b.control(["op":"send","text":"谢谢你送的礼物！"])
        precondition(b.frame([:])["thanksFrame"]==nil && s.ax.messages.isEmpty)
        for target in ["18.4321.80","17.4321.81","17.4322.80",""] {
            precondition(s.probe(target).isEmpty && s.reason=="changed" && !s.flag("enabled"))
        }
        let expired=s.probe()
        s.confirm("wrong")
        precondition(!s.flag("enabled"))
        s.tick(30)
        s.confirm(expired)
        precondition(s.reason=="expired" && !s.flag("enabled") && s.ticket.isEmpty)
        let stale=s.probe()
        s.stage(["route":2])
        s.confirm(stale)
        precondition(!s.flag("enabled") && s.reason=="interrupted")
        s.enable()
        b.control(["op":"stop"])
        s.confirm(stale)
        precondition(!s.flag("enabled") && s.ax.messages.allSatisfy(\.isEmpty))
    }

    private static func receipts() {
        let s=Session(), b=s.bridge
        s.link();s.enable()
        precondition(b.frame(["sameFrame":true])["thanksFrame"]==nil)
        precondition(b.frame(["capturedAt":-1.0])["thanksFrame"]==nil)
        let key=s.frame()
        var fake=s.gift("小熊","invalid")
        fake["thanksID"]="forged"
        var manual=s.gift("小熊",key), chat=manual
        manual["source"]="manual";chat["type"]="chat"
        precondition(s.batch([fake,manual,chat]).allSatisfy { $0["thanksID"]==nil })
        b.accepted(["id":"forged","name":"小熊","gift":"小心心"])
        let old=s.frame(), stale=s.fresh("小叶")
        s.tick(4)
        precondition(s.batch([s.gift("小熊",old)])[0]["thanksID"]==nil)
        b.accepted(stale)
        for badKey in ["name","gift"] {
            let original=s.fresh("小叶")
            var changed=original;changed[badKey]="其他"
            b.accepted(changed);b.accepted(original)
        }
        let staleRound=s.fresh("小叶")
        s.stage(["route":2]);b.accepted(staleRound)
        precondition(!s.flag("sending") && s.skipped==0 && s.submitted==0)
        let grant=s.frame(), gift=s.gift("小花",grant)
        let events=s.batch([gift,s.gift("小叶",grant,"啤酒")])
        let a=s.receipt(events[0]), c=s.receipt(events[1])
        precondition(a["id"] as? String != c["id"] as? String)
        precondition(s.batch([gift])[0]["thanksID"]==nil)
        s.send(a)
        b.accepted(a)
        precondition(s.submitted==1 && s.skipped==0 && allowed(s.ax.messages.last!, "小花", "小心心"))
        b.accepted(c);b.accepted(c)
        precondition(s.skipped==1)
    }

    private static func rateLimits() {
        let s=Session(), b=s.bridge
        s.link();s.enable()
        s.send(s.fresh("小熊A"))
        s.tick(9)
        b.accepted(s.fresh("小叶"))
        s.tick(1)
        b.accepted(s.fresh(" 🐻小熊ａ💛 ","墨镜"))
        precondition(s.skipped==2 && s.submitted==1)
        s.send(s.fresh("小叶","天鹅之梦"))
        s.tick(19)
        b.accepted(s.fresh("小熊A"))
        precondition(s.skipped==3)
        s.tick(1)
        s.stage(["anonymous":true])
        s.send(s.fresh("小熊A","热气球"))
        precondition(s.submitted==3)
        let sent=s.ax.messages
        precondition(sent.count==4 && sent[0].isEmpty)
        precondition(allowed(sent[1],"小熊A","小心心") && allowed(sent[2],"小叶","天鹅之梦"))
        precondition(allowed(sent[3],"你","热气球") && !sent[3].contains("小熊A"))
    }

    private static func allowed(_ text:String, _ who:String, _ gift:String) -> Bool {
        publicThanksLines[gift]!.contains { $0.replacingOccurrences(of:"#",with:who)==text }
    }

    private static func variety() {
        let s=Session()
        s.link();s.enable()
        let unknown=s.batch([s.gift("小熊",s.frame(),"其他文字")])
        precondition(unknown[0]["thanksID"]==nil)
        var history=[String:[String]]()
        for i in 0..<12 {
            for gift in publicThanksLines.keys.sorted() {
                s.tick(30)
                s.send(s.fresh("冬冬",gift))
                let line=s.ax.messages.last!
                precondition(allowed(line,"冬冬",gift))
                var seen=history[gift] ?? []
                precondition(seen.last != line)
                seen.append(line)
                if i%5==4 {precondition(Set(seen.suffix(5)).count==5)}
                history[gift]=seen
            }
        }
    }

    private static func rejection() {
        let s=Session(), b=s.bridge
        s.link();s.enable()
        let item=s.fresh("小叶"), unused=s.fresh("冬冬")
        s.send(item,["ok":false,"reason":"busy"])
        precondition(!s.flag("enabled") && s.reason=="busy" && s.skipped==1 && s.submitted==0)
        s.enable()
        b.accepted(item);b.accepted(unused)
        precondition(s.skipped==1 && !s.flag("sending"))
        s.time+=5;b.check()
        precondition(!s.flag("ready") && !s.flag("enabled") && s.reason=="interrupted")
    }

    private static func cancellation() {
        for timeout in [false,true] {
            let s=Session(), b=s.bridge
            s.link();s.enable()
            let gate=DispatchSemaphore(value:0)
            s.ax.respond(["ok":true],gate:gate)
            b.accepted(s.fresh("小叶"))
            s.wait { s.ax.messages.count==2 }
            precondition(!s.ax.stopped && s.flag("sending"))
            if timeout { s.tick(5) } else { b.bind(nil) }
            precondition(s.ax.stopped && s.reason==(timeout ? "expired":"interrupted"))
            precondition(!s.flag("sending") && !s.flag("enabled") && s.skipped==1)
            gate.signal()
            s.link();s.enable()
            precondition(s.submitted==0 && s.skipped==1)
            s.tick(10)
            s.send(s.fresh("冬冬"))
            precondition(s.submitted==1 && s.ax.messages.count==4)
        }
    }
}
