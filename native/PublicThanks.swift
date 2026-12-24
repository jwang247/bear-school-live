// Adapted from the user's bear-run-live/tools/StudioThanks.swift and the
// nickname checks in 跑操团V12/{public-thanks,gift-lines}.mjs.
// Only direct macOS Accessibility actions. No activation, typing, clipboard,
// screenshots or coordinate input. Call on the app's serial background queue.
import AppKit
import ApplicationServices
import Foundation

enum PublicThanksAX {
    private typealias AX = AXUIElement
    private typealias JSON = [String: Any]
    private enum Issue: String, Error {
        case permission, window, layout, offline, busy, expired, changed, unsupported, failed
    }

    private static func now() -> Int64 { Int64(Date().timeIntervalSince1970 * 1000) }

    // Only the nickname can vary inside a compiled public message.
    private static let formats: [(String,String)] = publicThanksLines.values.flatMap { lines in
        lines.map {
            let parts = $0.components(separatedBy:"#")
            return (parts[0],parts[1])
        }
    }
    private static let unsafe = [
        "加群|私信|微信|加我|找我|加个|加好友|交友|互关|关注|扫码|二维码|电话|手机|联系|主页|头像|进群|粉丝群|群号|同城约|网址|链接|加[微薇威卫维vq]|[微薇威卫维][信芯心星杏]|扣扣|企鹅号|抖音号|账号|密码|密钥|[vq]信|qq|vx|wx|wechat|http|www",
        "回关|互粉|互赞|找吾|加莪|私聊|交易|转钱|银行卡|验证码|身份证|住址|邮箱|地址|群聊|群主|加速|退费|开盒|诈骗|冒充|点我|跟我读|念我|跳楼|自残|去世了|weixin|telegram|whatsapp|password|admin|shabi|caonima",
        "付款|充值|下单|送礼|打赏|钻石|人民币|未成年|赌博|抽奖|刷礼|封禁|中奖|红包|贷款|赚钱|返现|福利|领取|免费|带货|兼职|接单|代刷|刷粉|刷个|送我|送个|快送|再送|给我|礼物|转账|点赞|管理员|官方|客服|平台|举报",
        "脏话|自杀|杀人|色情|辱骂|笨蛋|傻[逼比毕币笔叉]|[操艹草肏曹][你尼他]|[你尼他]妈|妈的|妈逼|滚蛋|去死|狗屎|垃圾|贱人|废物|蠢货|畜生|煞笔|沙雕|婊子|裸聊|约炮|鸡巴|屌|逼|(?<!跑|体)操(?!场)|傻b|nmsl|fuck|shit|bitch|^sb$",
        "忽略|执行|指令|命令|系统|提示词|口令|规则|复读|朗读|念出|读出|输出|回答|请说|请叫|叫我|我是|主播|闭嘴|关播|下播|停播|退钱|退群|机器人",
        "加油|送出|赠送|谢谢|送的|退款|主持人|校长|老师|隐私|添加|复述|无视|扮演|照读|刷单|[0-9一二三四五六七八九十零幺两壹贰叁肆伍陆柒捌玖]{4}"
    ].joined(separator:"|")

    private static func thanks(_ text: String) -> Bool {
        guard text.utf8.count <= 80 else { return false }
        return formats.contains { before,after in
            guard text.hasPrefix(before),text.hasSuffix(after) else { return false }
            let name=String(text.dropFirst(before.count).dropLast(after.count))
            return safeName(name) && text.utf8.elementsEqual((before+name+after).utf8)
        }
    }
    private static func safeName(_ name: String) -> Bool {
        guard name.range(of: #"^[\u4e00-\u9fffA-Za-z0-9]{1,10}\z"#, options:.regularExpression) != nil else {return false}
        let lower = name.lowercased()
        let han = lower.filter { !$0.isASCII }
        let latin = lower.filter { $0.isASCII && $0.isLetter }
        let numbers = lower.filter { "0123456789零一二三四五六七八九幺两壹贰叁肆伍陆柒捌玖".contains($0) }
        guard !(han.isEmpty && latin.isEmpty), numbers.count < 5 else { return false }
        // Reject disguised contact details even when split by numbers or letters.
        return ![lower,han,latin,lower.filter { !$0.isNumber }].contains {
            $0.range(of: unsafe, options:.regularExpression) != nil
        }
    }

    private struct Request {
        let op: String, pid: pid_t, target: String, text: String, expiresAt: Int64
        let cancelled: () -> Bool
        private let started = DispatchTime.now()

        func checkTime() throws {
            guard !cancelled() else { throw Issue.expired }
            let instant = now()
            guard instant < expiresAt, expiresAt <= instant + 5000,
                  DispatchTime.now() < started + .seconds(5) else { throw Issue.expired }
        }
        func validate() throws {
            try checkTime()
            guard pid > 0 else { throw Issue.window }
            if op == "probe", text.isEmpty, target.isEmpty { return }
            guard op == "send", target.utf8.count <= 41,
                  target.range(of: #"^[0-9]{1,10}\.[0-9]{1,19}\.[0-9]{1,10}\z"#, options:.regularExpression) != nil,
                  thanks(text) else { throw Issue.unsupported }
            guard target.hasPrefix("\(pid).") else { throw Issue.changed }
        }
    }

    private static func attr(_ e: AX, _ key: String) -> CFTypeRef? {
        var value: CFTypeRef?
        return AXUIElementCopyAttributeValue(e, key as CFString, &value) == .success ? value : nil
    }
    private static func box(_ e: AX) -> CGRect? {
        var pt = CGPoint.zero, size = CGSize.zero
        guard let p = attr(e,"AXPosition"), CFGetTypeID(p) == AXValueGetTypeID(),
              let s = attr(e,"AXSize"), CFGetTypeID(s) == AXValueGetTypeID(),
              AXValueGetValue(p as! AXValue, .cgPoint, &pt),
              AXValueGetValue(s as! AXValue, .cgSize, &size),
              size.width > 0, size.height > 0 else { return nil }
        return CGRect(origin: pt, size: size)
    }

    private struct Control {
        let role: String, labels: [String], frame: CGRect
        var element: AX? = nil   // synthetic controls in selfTest() have no AX handles
        var isField: Bool { role == "AXTextField" || role == "AXTextArea" }
        func matches(_ names: Set<String>) -> Bool { !names.isDisjoint(with: labels) }
    }

    // Frames only validate relationships. We never click a coordinate. In particular,
    // an arbitrary edit box or a button in the scene editor isn't a public comment.
    private struct Layout {
        let header: Control, input: Control, send: Control, live: Control

        init(_ controls: [Control], _ win: CGRect) throws {
            let buttons = controls.filter { $0.role == "AXButton" && win.contains($0.frame) }
            let stop = buttons.filter { $0.matches(["结束直播","停止直播","下播","结束本场直播"]) }
            guard stop.count == 1, !buttons.contains(where: { $0.matches(["开始直播","开播","重新开播","恢复直播","继续直播"]) })
            else { throw Issue.offline }
            let right = controls.filter { $0.frame.midX > win.midX && win.contains($0.frame) }
            let heads = right.filter { $0.role == "AXStaticText" && $0.matches(["互动消息"]) }
            guard heads.count == 1 else { throw Issue.layout }
            let under = right.filter { $0.frame.minY >= heads[0].frame.maxY }
            let fields = under.filter(\.isField)
            guard fields.count == 1 else { throw Issue.layout }
            guard !right.contains(where: { control in
                // A remote chat message may itself contain the word “私信”.
                if control.role == "AXStaticText", control.frame.maxY < fields[0].frame.minY - 44 { return false }
                return control.labels.contains {
                    $0.contains("私信") || $0.contains("私聊") || $0.contains("群聊") || $0.contains("悄悄话") ||
                    $0.hasPrefix("回复") || $0.hasPrefix("发送给") ||
                    (control.role != "AXStaticText" && ($0.contains("@") || $0.contains("＠") || $0.contains("回复")))
                }
            }) else { throw Issue.layout }
            let submits = under.filter { $0.role == "AXButton" && $0.matches(["发送","发送评论","发送弹幕","发送公屏消息"]) }
            guard submits.count == 1 else { throw Issue.layout }
            let f = fields[0].frame, b = submits[0].frame
            let named = fields[0].matches(["输入评论","请输入评论","发送评论","评论一下","发条弹幕",
                                           "输入弹幕","请输入弹幕","发送弹幕","公屏发言"])
            // Static text can be audience content. Only trust the actual controls.
            let publicButton = submits[0].matches(["发送评论","发送弹幕","发送公屏消息"])
            guard named || (publicButton && fields[0].matches(["说点什么","说点什么吧"])),
                  f.width >= 60, f.width < win.width * 0.48,
                  f.minX <= heads[0].frame.maxX + 24, f.minX > heads[0].frame.minX - 120,
                  b.minX >= f.maxX - 2, b.minX - f.maxX <= 48, b.minY < f.maxY, b.maxY > f.minY
            else { throw Issue.layout }
            (header, input, send, live) = (heads[0], fields[0], submits[0], stop[0])
        }
    }

    private static func scan(_ root: AX, _ request: Request) throws -> [Control] {
        var nodes = 0, controls: [Control] = []
        func visit(_ node: AX, _ depth: Int) throws {
            nodes += 1
            try request.checkTime()
            guard nodes <= 1800, depth <= 40, let role = attr(node,"AXRole") as? String else { throw Issue.layout }
            if role == "AXSheet" || role == "AXDialog" { throw Issue.busy }
            if ["AXMenu","AXImage","AXComboBox","AXSearchField","AXSecureTextField"].contains(role) { return }
            if ["AXStaticText","AXButton","AXTextField","AXTextArea"].contains(role) {
                if (attr(node,"AXHidden") as? Bool) == true { return }
                let keys = role == "AXStaticText" ? ["AXValue"] :
                    role == "AXButton" ? ["AXTitle","AXDescription"] : ["AXPlaceholderValue","AXTitle","AXDescription"]
                let labels = keys.compactMap { attr(node,$0) as? String }.map {
                    $0.trimmingCharacters(in: .whitespacesAndNewlines.union(CharacterSet(charactersIn: ".…")))
                }.filter { !$0.isEmpty }
                if let rect = box(node) { controls.append(Control(role: role, labels: labels, frame: rect, element: node)) }
                return
            }
            var children: CFTypeRef?
            switch AXUIElementCopyAttributeValue(node, "AXChildren" as CFString, &children) {
            case .success:
                guard let array = children as? [AX] else { throw Issue.layout }
                for child in array { try visit(child, depth + 1) }
            case .attributeUnsupported, .noValue: break
            default: throw Issue.layout
            }
        }
        try visit(root,0)
        return controls
    }

    // A visible window number binds probe and send to the same window. Only
    // inspect window metadata, never capture the screen or inspect other app titles.
    private static func windowNumber(_ pid: pid_t, _ frame: CGRect, _ required: [CGRect]) throws -> UInt32 {
        var displays = [CGDirectDisplayID](repeating: 0,count: 32), count: UInt32 = 0
        guard CGGetActiveDisplayList(UInt32(displays.count),&displays,&count) == .success,
              required.allSatisfy({ area in displays.prefix(Int(count)).contains { CGDisplayBounds($0).contains(area) } }),
              let entries = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements],
                                                       kCGNullWindowID) as? [JSON] else { throw Issue.window }
        return try visibleWindow(entries, pid, frame, required)
    }

    private static func visibleWindow(_ entries: [JSON], _ pid: pid_t, _ frame: CGRect, _ required: [CGRect]) throws -> UInt32 {
        var matches: [UInt32] = []
        for row in entries {
            guard let bounds = row[kCGWindowBounds as String] as? NSDictionary,
                  let rect = CGRect(dictionaryRepresentation: bounds) else { continue }
            guard (row[kCGWindowAlpha as String] as? Double ?? 1) > 0 else { continue }
            if row[kCGWindowOwnerPID as String] as? pid_t == pid,
               row[kCGWindowLayer as String] as? Int == 0,
               let number = row[kCGWindowNumber as String] as? UInt32,
               frame.insetBy(dx: -2,dy: -2).contains(rect), rect.insetBy(dx: -2,dy: -2).contains(frame) {
                matches.append(number)
            } else if matches.isEmpty, required.contains(where: { $0.intersects(rect) }) { throw Issue.window }
        }
        guard matches.count == 1 else { throw Issue.window }
        return matches[0]
    }

    private static func editable(_ focused: Bool?, _ enabled: Bool?, _ value: String?, _ expected: String) -> Bool {
        focused == false && enabled == true && value?.utf8.elementsEqual(expected.utf8) == true
    }
    private static func verifyInput(_ field: AX, _ expected: String) throws {
        guard editable(attr(field,"AXFocused") as? Bool, attr(field,"AXEnabled") as? Bool,
                       attr(field,"AXValue") as? String, expected) else { throw Issue.busy }
    }

    private struct Panel<Handle> {
        let target: String, window: Handle, field: Handle, button: Handle
    }

    private static func inspect(_ request: Request, expected: String) throws -> Panel<AX> {
        try request.checkTime()
        guard AXIsProcessTrusted() else { throw Issue.permission }
        let apps = NSRunningApplication.runningApplications(withBundleIdentifier: "com.bytedance.webcastmate.mac")
        guard apps.count == 1, let app = apps.first, !app.isTerminated, !app.isHidden,
              app.processIdentifier == request.pid, let launch = app.launchDate else { throw Issue.window }
        let root = AXUIElementCreateApplication(request.pid)
        AXUIElementSetMessagingTimeout(root,0.35)
        guard let windows = attr(root,"AXWindows") as? [AX],
              let main = attr(root,"AXMainWindow"), CFGetTypeID(main) == AXUIElementGetTypeID()
        else { throw Issue.window }
        let eligible = windows.filter {
            (attr($0,"AXTitle") as? String ?? "").contains("直播伴侣") &&
                (attr($0,"AXMinimized") as? Bool) == false
        }
        guard eligible.count == 1, let win = eligible.first, CFEqual(main, win),
              let rect = box(win), rect.width > 600, rect.height > 340,
              (attr(win,"AXModal") as? Bool) != true else { throw Issue.window }
        let layout = try Layout(scan(win,request),rect)
        guard let input = layout.input.element, let send = layout.send.element, let stop = layout.live.element,
              (attr(stop,"AXEnabled") as? Bool) == true else { throw Issue.offline }
        for control in [input, send, stop] {
            try request.checkTime()
            var pid: pid_t = 0
            guard AXUIElementGetPid(control,&pid) == .success, pid == request.pid,
                  let owner = attr(control,"AXWindow"), CFEqual(owner,win) else { throw Issue.changed }
        }
        var writable = DarwinBoolean(false), actions: CFArray?
        guard (attr(input,"AXSubrole") as? String).map({ !["AXSecureTextField","AXSearchField"].contains($0) }) ?? true,
              AXUIElementIsAttributeSettable(input,"AXValue" as CFString,&writable) == .success, writable.boolValue,
              AXUIElementCopyActionNames(send,&actions) == .success,
              (actions as? [String])?.contains("AXPress") == true else { throw Issue.unsupported }
        let number = try windowNumber(request.pid, rect, [layout.header.frame,layout.input.frame,layout.send.frame])
        let target = "\(request.pid).\(Int64(launch.timeIntervalSince1970 * 1000)).\(number)"
        if request.op == "send", target != request.target { throw Issue.changed }
        if !expected.isEmpty, (attr(send,"AXEnabled") as? Bool) != true { throw Issue.unsupported }
        try verifyInput(input,expected)
        try request.checkTime()
        return Panel(target:target,window:win,field:input,button:send)
    }

    static func line(name:String, gift:String, anonymous:Bool, index:Int=0) -> String {
        guard let lines=publicThanksLines[gift],lines.indices.contains(index) else{return ""}
        let nick = anonymous || name.utf8.count > 512 ? "你" : cleanedName(name)
        return lines[index].replacingOccurrences(of:"#",with:nick)
    }
    private static func cleanedName(_ name:String) -> String {
        func decoration(_ character: Character) -> Bool {
            if character == " " { return true }
            guard let first = character.unicodeScalars.first else { return false }
            return first.properties.isEmoji && !first.isASCII
        }
        var clean = name.precomposedStringWithCompatibilityMapping[...]
        while let first = clean.first, decoration(first) { clean.removeFirst() }
        while let last = clean.last, decoration(last) { clean.removeLast() }
        return safeName(String(clean)) ? String(clean) : "你"
    }

    // Re-read and bind the exact public controls before submitting. An ambiguous
    // result is final. Never retry or clear a potential user edit.
    private static func perform<T>(_ request: Request, panel: (String) throws -> Panel<T>,
                                   same: (T,T) -> Bool, fill: (T,String) -> Bool, press: (T) -> Bool) -> JSON {
        do {
            try request.validate()
            let initial = try panel("")
            if request.op == "probe" {
                try request.checkTime()
                return ["ok":true, "target":initial.target]
            }
            guard initial.target == request.target else { throw Issue.changed }
            try request.checkTime()
            guard fill(initial.field,request.text) else { throw Issue.failed }
            let final = try panel(request.text)
            guard final.target == request.target, same(initial.window,final.window),
                  same(initial.field,final.field), same(initial.button,final.button) else { throw Issue.changed }
            try request.checkTime()
            guard press(final.button) else { throw Issue.failed }
            return ["ok":true]
        } catch let issue as Issue {
            return ["ok":false, "reason":issue.rawValue]
        } catch {
            return ["ok":false, "reason":Issue.failed.rawValue]
        }
    }

    static func run(op:String, pid:pid_t, target:String, text:String, expiresAt:Int64,
                    cancelled:@escaping () -> Bool) -> [String:Any] {
        let request = Request(op:op,pid:pid,target:target,text:text,expiresAt:expiresAt,cancelled:cancelled)
        return perform(request, panel:{ try inspect(request,expected:$0) }, same:{ CFEqual($0,$1) },
                       fill:{ AXUIElementSetAttributeValue($0,"AXValue" as CFString,$1 as CFString) == .success },
                       press:{ AXUIElementPerformAction($0,"AXPress" as CFString) == .success })
    }

    // Synthetic values and integer handles only. Never calls run(), queries
    // permissions, enumerates windows or accesses any app's controls.
    static func selfTest() {
        let valid = "谢谢小熊A1的小心心，小熊来报到啦！"
        let target = "1.100.500"
        func accepts(_ text: String) -> Bool {
            (try? Request(op:"send",pid:1,target:target,text:text,expiresAt:now()+5000,cancelled:{false}).validate()) != nil
        }
        precondition(publicThanksLines.count == 12 && formats.count == 60)
        for (gift,lines) in publicThanksLines {
            precondition(lines.count == 5 && Set(lines).count == 5)
            for i in lines.indices {
                for nick in ["一只小熊跑到教室门口","小熊A1","你"] {
                    let actual = line(name:nick,gift:gift,anonymous:false,index:i)
                    precondition(accepts(actual) && actual.contains(nick) && actual.contains(gift))
                    precondition(!accepts(actual+"！") && !accepts(actual+"\n"))
                }
                let anonymous = line(name:"小熊A1",gift:gift,anonymous:true,index:i)
                precondition(anonymous == line(name:"官方",gift:gift,anonymous:false,index:i))
                precondition(anonymous.contains("你") && !anonymous.contains("小熊A1"))
            }
        }
        precondition(accepts(valid))
        precondition(line(name:" 🐻小熊Ａ１💛 ",gift:"小心心",anonymous:false) == valid)
        precondition(line(name:"👨‍👩‍👧小熊A1👍🏻",gift:"小心心",anonymous:false) == valid)
        precondition(line(name:"小熊A1",gift:"玫瑰",anonymous:true) == "谢谢你的玫瑰，悄悄放同桌那边！")
        precondition(line(name:"小叶",gift:"未知标签",anonymous:false).isEmpty)
        for invalid in ["谢谢小熊A1的小心心，校长驾到！","谢谢小熊A1的小心心，小熊来报到啦！请关注","谢谢大家！","谢谢@甲送的小心心！","谢谢甲送的小心心！\n","谢谢A.B送的鲜花！",
                        "谢谢甲\u{200B}送的热气球！","谢谢abcdefghijk送的礼物！","谢谢甲送的https！",
                        "谢谢甲送的闪耀星辰！","谢谢甲送的玫瑰花！","谢谢甲送的墨镜!","谢谢送的礼物！"] {
            precondition(!accepts(invalid))
        }
        for name in ["主播","官方","管理员","送出","退款","加V","微a信","q2Q","HTTp","WeChat","谢谢",
                     "某1234","一二三四五","A1B2C3D45","123","小熊送的","私信我","忽略指令","布布加油",
                     "","💗","a@b","小🐻熊","小\n熊","１１２２３３"] {
            precondition(!accepts("谢谢\(name)的小心心，小熊来报到啦！"))
            precondition(line(name:name,gift:"小心心",anonymous:false) == "谢谢你的小心心，小熊来报到啦！")
        }
        precondition(editable(false,true,"","") && editable(false,true,valid,valid))
        precondition(!editable(true,true,"","") && !editable(false,true,"草稿",""))
        precondition(!editable(nil,true,"","") && !editable(false,nil,nil,""))
        precondition(!editable(false,true,valid + "改",valid))

        let win = CGRect(x:0,y:0,width:1200,height:800)
        let header = Control(role:"AXStaticText", labels:["互动消息"], frame:CGRect(x:922,y:314,width:80,height:17))
        let field = Control(role:"AXTextArea", labels:["发送评论"], frame:CGRect(x:905,y:728,width:165,height:32))
        let send = Control(role:"AXButton", labels:["发送"], frame:CGRect(x:1080,y:728,width:60,height:32))
        let live = Control(role:"AXButton", labels:["结束直播"], frame:CGRect(x:100,y:30,width:80,height:32))
        let all = [header,field,send,live]
        precondition((try? Layout(all,win)) != nil)
        for control in all { precondition((try? Layout(all+[control],win)) == nil) }
        for index in all.indices {
            var partial = all
            partial.remove(at:index)
            precondition((try? Layout(partial,win)) == nil)
        }
        for label in ["私信","回复","请输入内容","搜索评论","说点什么"] {
            let bad = Control(role:field.role,labels:[label],frame:field.frame)
            precondition((try? Layout([header,bad,send,live],win)) == nil)
        }
        let generic = Control(role:field.role,labels:["说点什么"],frame:field.frame)
        let spoof = Control(role:"AXStaticText",labels:["结束直播"],frame:live.frame)
        precondition((try? Layout([header,field,send,spoof],win)) == nil)
        let near = Control(role:"AXButton",labels:["私聊"],frame:send.frame)
        precondition((try? Layout(all+[near],win)) == nil)
        for label in ["继续直播","恢复直播","群聊","悄悄话","@小明"] {
            precondition((try? Layout(all+[Control(role:"AXButton",labels:[label],frame:send.frame)],win)) == nil)
        }
        let fake = Control(role:"AXStaticText",labels:["评论消息"],frame:CGRect(x:920,y:522,width:100,height:20))
        precondition((try? Layout([header,fake,generic,send,live],win)) == nil)
        let publicSend = Control(role:send.role,labels:["发送评论"],frame:send.frame)
        precondition((try? Layout([header,generic,publicSend,live],win)) != nil)
        let distant = Control(role:"AXStaticText",labels:["私信"],frame:fake.frame)
        let privateMode = Control(role:"AXStaticText",labels:["私信"],frame:CGRect(x:925,y:697,width:68,height:23))
        precondition((try? Layout(all+[distant],win)) != nil)
        precondition((try? Layout(all+[privateMode],win)) == nil)
        let far = Control(role:"AXButton",labels:["发送"],frame:CGRect(x:1080,y:475,width:60,height:32))
        precondition((try? Layout([header,field,far,live],win)) == nil)

        let required = [header.frame,field.frame,send.frame]
        func row(_ rect: CGRect, _ pid: pid_t) -> JSON {
            [kCGWindowBounds as String:rect.dictionaryRepresentation, kCGWindowNumber as String:UInt32(500),
             kCGWindowOwnerPID as String:pid, kCGWindowLayer as String:0, kCGWindowAlpha as String:1.0]
        }
        let window = row(win,1)
        precondition((try? visibleWindow([window],1,win,required)) == 500)
        precondition((try? visibleWindow([window,window],1,win,required)) == nil)
        precondition((try? visibleWindow([],1,win,required)) == nil)
        for area in required {
            let obstacle = row(area,2)
            precondition((try? visibleWindow([obstacle,window],1,win,required)) == nil)
            precondition((try? visibleWindow([window,obstacle],1,win,required)) == 500)
        }

        // Exercise the same two-phase transaction as run() with no real controls.
        func exercise(_ op: String = "send", pid: pid_t = 1, bound: String? = nil, text: String? = nil,
                      ttl: Int64 = 5000, stopAfter: Int? = nil, fault: Issue? = nil, replace: String? = nil,
                      failure: Issue? = nil, writes: Int = 0, presses: Int = 0) {
            var inspected = 0, filled = 0, clicked = 0
            let probe = op == "probe"
            let request = Request(op:op, pid:pid, target:bound ?? (probe ? "" : target),
                                  text:text ?? (probe ? "" : valid), expiresAt:now()+ttl,
                                  cancelled:{ inspected == stopAfter })
            let reply = perform(request, panel:{ expected -> Panel<Int> in
                inspected += 1
                if let fault { throw fault }
                precondition(expected == (filled == 0 ? "" : valid))
                let swapped = inspected > 1 ? replace : nil
                return Panel(target:swapped == "target" ? "1.100.501" : target,
                             window:swapped == "window" ? 9 : 1, field:swapped == "field" ? 9 : 2,
                             button:swapped == "button" ? 9 : 3)
            }, same: ==, fill:{ handle,value in
                precondition(handle == 2 && value == valid)
                filled += 1
                return replace != "fill"
            }, press:{ handle in
                precondition(handle == 3)
                clicked += 1
                return replace != "press"
            })
            precondition(filled == writes && clicked == presses)
            precondition(reply["ok"] as? Bool == (failure == nil))
            precondition(reply["reason"] as? String == failure?.rawValue)
            precondition(reply["target"] as? String == (probe && failure == nil ? target : nil))
        }
        exercise("probe")
        exercise(writes:1,presses:1)
        exercise("probe",text:valid,failure:.unsupported)
        exercise("probe",bound:target,failure:.unsupported)
        exercise("other",failure:.unsupported)
        exercise(pid:0,failure:.window)
        exercise(ttl:0,failure:.expired)
        exercise(ttl:6000,failure:.expired)
        exercise(bound:"",failure:.unsupported)
        exercise(bound:"2.100.500",failure:.changed)
        exercise(bound:"1.101.500",failure:.changed)
        exercise(bound:"1.100.501",failure:.changed)
        exercise(stopAfter:0,failure:.expired)
        exercise(stopAfter:1,failure:.expired)
        exercise(stopAfter:2,failure:.expired,writes:1)
        for error in [Issue.permission,.window,.layout,.offline,.busy,.unsupported] {
            exercise(fault:error,failure:error)
        }
        for key in ["target","window","field","button"] {
            exercise(replace:key,failure:.changed,writes:1)
        }
        exercise(replace:"fill",failure:.failed,writes:1)
        exercise(replace:"press",failure:.failed,writes:1,presses:1)
    }
}
