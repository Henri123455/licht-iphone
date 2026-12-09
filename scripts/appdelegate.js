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

// eigen microfoon (mengt met Spotify, i.p.v. de webview-microfoon die Spotify onderbreekt)
fs.appendFileSync(f, `

@objc(LichtMicPlugin)
public class LichtMicPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LichtMicPlugin"
    public let jsName = "LichtMic"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]
    let engine = AVAudioEngine()
    var running = false
    var observer: NSObjectProtocol?
    func session() throws {
        let s = AVAudioSession.sharedInstance()
        try s.setCategory(.playAndRecord, mode: .default, options: [.mixWithOthers, .allowBluetoothA2DP, .defaultToSpeaker])
        try s.setActive(true)
    }
    @objc func start(_ call: CAPPluginCall) {
        AVAudioSession.sharedInstance().requestRecordPermission { ok in
            DispatchQueue.main.async {
                guard ok else { call.reject("geen toestemming"); return }
                do {
                    try self.session()
                    let input = self.engine.inputNode
                    let fmt = input.outputFormat(forBus: 0)
                    if !self.running {
                        input.removeTap(onBus: 0)
                        input.installTap(onBus: 0, bufferSize: 1024, format: fmt) { buf, _ in
                            guard let ch = buf.floatChannelData?[0] else { return }
                            let data = Data(bytes: ch, count: Int(buf.frameLength) * 4)
                            self.notifyListeners("pcm", data: ["d": data.base64EncodedString(), "r": fmt.sampleRate])
                        }
                        try self.engine.start(); self.running = true
                        self.observer = NotificationCenter.default.addObserver(forName: .AVAudioEngineConfigurationChange, object: self.engine, queue: .main) { _ in
                            if self.running && !self.engine.isRunning { try? self.session(); try? self.engine.start() }
                        }
                    }
                    call.resolve(["rate": fmt.sampleRate])
                } catch { call.reject(error.localizedDescription) }
            }
        }
    }
    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let o = self.observer { NotificationCenter.default.removeObserver(o); self.observer = nil }
            self.engine.inputNode.removeTap(onBus: 0); self.engine.stop(); self.running = false
            call.resolve()
        }
    }
}

class LichtViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(LichtMicPlugin())
    }
}
`);
const sb = 'ios/App/App/Base.lproj/Main.storyboard';
let st = fs.readFileSync(sb, 'utf8');
if (!/customClass="CAPBridgeViewController"/.test(st)) { console.error('storyboard: CAPBridgeViewController niet gevonden'); process.exit(1); }
st = st.replace('customClass="CAPBridgeViewController"', 'customClass="LichtViewController"').replace('customModule="Capacitor"', 'customModule="App" customModuleProvider="target"');
fs.writeFileSync(sb, st);
console.log(st);
