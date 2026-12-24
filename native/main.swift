import AppKit

if CommandLine.arguments.contains("--verify"){
    guard Bundle.main.url(forResource:"presenter",withExtension:"mjs") != nil,
          let asset=Bundle.main.url(forResource:"index",withExtension:"html"),
          let game=try? String(contentsOf:asset,encoding:.utf8),
          game.contains("<title>熊熊小学圣诞联欢会</title>"),game.contains("schoolReceive") else {
        fputs("Missing game resources\n",stderr)
        exit(2)
    }
    print("BearSchool verified "+String(game.utf8.count)+" bytes")
    exit(0)
}

let app = NSApplication.shared
let studio = Studio()
if CommandLine.arguments.contains("--stats"){
    studio.reportStats=true
}
if CommandLine.arguments.contains("--self-test"){
    app.setActivationPolicy(.accessory)
    startSelfTest(studio)
}else{
    app.setActivationPolicy(.regular)
}
app.delegate = studio
app.run()
