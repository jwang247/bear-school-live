import AppKit

// Bundle-level regression test. No windows are shown and no system content
// picker is opened. Feed locally drawn text through the shipping OCR path.
func startSelfTest(_ studio:Studio) {
    func report(_ str:String){FileHandle.standardOutput.write(Data((str+"\n").utf8))}
    func fail(_ str:String)->Never{report("FAIL | "+str);exit(1)}
    report("Starting local bundle test")
    PublicThanksAX.selfTest()
    report("PASS | offline public thanks controls, draft and caption checks")
    studio.offscreen=true
    var ready=0,stage=0
    studio.bench={s,p in
        guard let type=p["type"] as? String else{return}
        if type=="error"{fail(p["message"] as? String ?? "unknown")}
        if type=="ready"{
            ready+=1
            if ready==2{
                DispatchQueue.main.async{
                    s.toStage(["type":"batch","events":[
                        ["type":"chat","name":"雪松","text":"入座"],
                        ["type":"chat","name":"小北","text":"小心心"],
                        ["type":"gift","name":"雪梨","gift":"天鹅之梦","count":1]
                    ]])
                }
            }
        }
        if type=="result"{
            guard p["count"] as? Int == 6 else{fail("message count")}
            stage=2
            s.toStage(["type":"probe"])
            return
        }
        guard type=="state",let snap=p["state"] as? Message else{return}
        if stage==0,let gifts=snap["receipts"] as? Message,gifts["天鹅之梦"] as? Int==1 {
            guard let seats=snap["people"] as? [[Any]],seats.count==5,
                  seats.filter({$0.count>9 && $0[9] as? Bool==true && $0[7] as? Int==0}).count==4,
                  seats.contains(where:{$0.count>9 && $0[0] as? String=="雪梨" && $0[9] as? Bool==false && $0[7] as? Int==0}),
                  snap["standby"] as? Bool==false, snap["giftTotal"] as? Int==1 else{fail("unexpected guest class or free admission")}
            report("PASS | four virtual pupils, one gift admission, no chat admissions")
            stage=1
            s.toControl(["type":"probe"])
        }
        if stage==2,let t=snap["time"] as? Double,t>11.49{
            guard let people=snap["people"] as? [[Any]],people.count==2,
              people.contains(where:{$0[0] as? String=="小鹿" && $0[7] as? Int==3 && $0[8] as? Bool==true}),
              people.contains(where:{$0[0] as? String=="小满" && $0[7] as? Int==1 && $0[8] as? Bool==true}),
              snap["giftTotal"] as? Int==4, snap["applause"] as? Int==1 else{fail("unexpected classroom state")}
            report("PASS | local app bundle, OCR, 6 sample events, 4 hearts, 2 avatars and 1 clap")
            exit(0)
        }
    }
    DispatchQueue.main.asyncAfter(deadline:.now()+50){ fail("local test timeout") }
}
