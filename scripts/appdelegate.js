// AppDelegate aanpassen: mengen met Spotify + show laten doorlopen als de app op de achtergrond staat
const fs = require('fs'), f = 'ios/App/App/AppDelegate.swift';
let s = fs.readFileSync(f, 'utf8');
const must = (re, what) => { if (!re.test(s)) { console.error('niet gevonden: ' + what); process.exit(1); } };
s = s.replace('import UIKit', 'import UIKit\nimport AVFoundation');
must(/var window: UIWindow\?/, 'window');
s = s.replace(/var window: UIWindow\?/, `var window: UIWindow?
    var keepAlive: AVAudioPlayer?
    func silentWav() -> Data {
        let sr: UInt32 = 8000, n: UInt32 = 8000
        var d = Data()
        func u32(_ v: UInt32) { var x = v.littleEndian; withUnsafeBytes(of: &x) { d.append(contentsOf: $0) } }
        func u16(_ v: UInt16) { var x = v.littleEndian; withUnsafeBytes(of: &x) { d.append(contentsOf: $0) } }
        d.append(contentsOf: Array("RIFF".utf8)); u32(36 + n * 2); d.append(contentsOf: Array("WAVEfmt ".utf8))
        u32(16); u16(1); u16(1); u32(sr); u32(sr * 2); u16(2); u16(16)
        d.append(contentsOf: Array("data".utf8)); u32(n * 2); d.append(Data(count: Int(n * 2)))
        return d
    }`);
must(/didFinishLaunchingWithOptions[^{]*\{/, 'didFinishLaunching');
s = s.replace(/(didFinishLaunchingWithOptions[^{]*\{)/, `$1
        try? AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .default, options: [.mixWithOthers, .allowBluetoothA2DP, .defaultToSpeaker])`);
must(/func applicationDidEnterBackground\(_ application: UIApplication\) \{/, 'background');
s = s.replace(/(func applicationDidEnterBackground\(_ application: UIApplication\) \{)/, `$1
        if UserDefaults.standard.string(forKey: "CapacitorStorage.showOn") == "1" {
            try? AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .default, options: [.mixWithOthers, .allowBluetoothA2DP, .defaultToSpeaker])
            try? AVAudioSession.sharedInstance().setActive(true)
            keepAlive = try? AVAudioPlayer(data: silentWav())
            keepAlive?.numberOfLoops = -1; keepAlive?.volume = 0.01; keepAlive?.play()
        }`);
must(/func applicationWillEnterForeground\(_ application: UIApplication\) \{/, 'foreground');
s = s.replace(/(func applicationWillEnterForeground\(_ application: UIApplication\) \{)/, `$1
        keepAlive?.stop(); keepAlive = nil`);
fs.writeFileSync(f, s);
console.log(s);
