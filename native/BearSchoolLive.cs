using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// The stage owns its own audio session. Bound the input queue so a slow
// device cannot block the WebView's UI thread or accumulate stale sound.
sealed class PcmStream : Stream
{
    readonly BlockingCollection<byte[]> queue = new BlockingCollection<byte[]>(4);
    byte[] block;
    int offset;
    public void Push(byte[] data)
    {
        if (queue.TryAdd(data)) return;
        byte[] old;
        queue.TryTake(out old);
        queue.TryAdd(data);
    }
    public void Finish() { queue.CompleteAdding(); }
    public override int Read(byte[] bytes, int start, int count)
    {
        if (block == null && !queue.TryTake(out block, Timeout.Infinite)) return 0;
        int length = Math.Min(count, block.Length - offset);
        Buffer.BlockCopy(block, offset, bytes, start, length);
        offset += length;
        if (offset == block.Length) { block = null; offset = 0; }
        return length;
    }
    public override bool CanRead { get { return true; } }
    public override bool CanWrite { get { return false; } }
    public override bool CanSeek { get { return false; } }
    public override long Length { get { throw new NotSupportedException(); } }
    public override long Position { get { throw new NotSupportedException(); } set { throw new NotSupportedException(); } }
    public override void Flush() {}
    public override long Seek(long offset, SeekOrigin origin) { throw new NotSupportedException(); }
    public override void SetLength(long length) { throw new NotSupportedException(); }
    public override void Write(byte[] buffer, int offset, int count) { throw new NotSupportedException(); }
}

sealed class BearSchoolLive : Form
{
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr hwnd, int msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string cls, string title);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hwnd, int cmd);
#if ALT_STAGE
    const string Instance = "BearSchool30B";
    const string TitlePrefix = "三列B · ";
#else
    const string Instance = "BearSchool30";
    const string TitlePrefix = "三列 · ";
#endif
    const string DeskTitle = TitlePrefix + "主播控制台 · 熊熊小学圣诞联欢会";
    const string Page = "https://school.example/index.html";
    const string StageTitle = TitlePrefix + "直播舞台 · 熊熊小学圣诞联欢会";
    static readonly string Bin = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Root = Path.GetFullPath(Path.Combine(Bin, @"..\.."));
    static readonly string Run = Environment.GetEnvironmentVariable("BEAR_RUN_HOME") ?? @"D:\Codex\bear-run-live";
    static readonly string TestLog = Path.Combine(Root, @"dist\windows-sdk\check.txt");
    readonly Form stage = new Form();
    readonly WebView2 deskView = new WebView2 { Dock = DockStyle.Fill };
    readonly WebView2 stageView = new WebView2 { Dock = DockStyle.Fill };
    readonly bool test;
    readonly PcmStream pcm = new PcmStream();
    readonly System.Windows.Forms.Timer watchdog = new System.Windows.Forms.Timer { Interval = 75000 };
    readonly Stopwatch startup = Stopwatch.StartNew();
    BearWindowAudio audio;
    Process bridge;
    StreamWriter writer;
    bool closing, audioFailed, ready;
    int soundingBlocks;

    [STAThread]
    static int Main(string[] args)
    {
        bool test = Array.IndexOf(args, "--self-test") != -1;
        bool first;
        using (var mutex = new Mutex(true, @"Local\" + Instance + (test ? "_Test" : ""), out first))
        {
            if (!first) {
                if (!test) {
                    var existing = FindWindow(null, DeskTitle);
                    if (existing != IntPtr.Zero) { ShowWindow(existing, 9); SetForegroundWindow(existing); }
                }
                return test ? 2 : 0;
            }
            SetProcessDPIAware();
            Application.EnableVisualStyles();
            if (test) File.WriteAllText(TestLog, "Testing WebView2\r\n");
            try {
                using (var app = new BearSchoolLive(test)) Application.Run(app);
            } catch (Exception error) {
                if (test) File.AppendAllText(TestLog, error.ToString());
                else MessageBox.Show("启动失败，请检查 WebView2 和本机运行库。\n" + error.Message, DeskTitle);
                return 1;
            }
            return Environment.ExitCode;
        }
    }

    BearSchoolLive(bool selfTest)
    {
        test = selfTest;
        Text = DeskTitle;
        stage.Text = StageTitle;
        Icon = stage.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        ShowInTaskbar = stage.ShowInTaskbar = !test;
        AutoScaleMode = stage.AutoScaleMode = AutoScaleMode.None;
        StartPosition = stage.StartPosition = FormStartPosition.Manual;
        stage.FormBorderStyle = FormBorderStyle.None;
        stage.BackColor = Color.FromArgb(13, 42, 70);
        BackColor = Color.FromArgb(240, 246, 244);
        ArrangeWindows();
        MinimumSize = new Size(Math.Min(460, Width), Math.Min(590, Height));
        Controls.Add(deskView);
        stage.Controls.Add(stageView);
        stage.FormClosing += (s, e) => {
            if (closing) return;
            e.Cancel = true;
            FocusWindow(this);
        };
        FormClosing += (s, e) => {
            if (!closing && !test && ready && e.CloseReason == CloseReason.UserClosing &&
                MessageBox.Show(this, "这会关闭直播舞台、互动读取和声音。确认退出联欢会？", DeskTitle,
                    MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.Yes) {
                e.Cancel = true;
                return;
            }
            Shutdown();
        };
        watchdog.Tick += (s, e) => Fail("启动或自检超时，请检查 WebView2、语音运行库及显卡。");
        Shown += async (s, e) => {
            watchdog.Start();
            try { await StartStudio(); }
            catch (Exception error) { Fail("联欢会启动失败。\n" + error.Message); }
        };
    }

    void ArrangeWindows()
    {
        Rectangle area = Screen.PrimaryScreen.WorkingArea;
        int unit = Math.Min(120, Math.Min((area.Width - 16) / 9, (area.Height - 16) / 16));
        float scale;
        using (Graphics g = CreateGraphics()) scale = Math.Max(1, g.DpiX / 96f);
        Size = new Size(Math.Min(area.Width - 20, (int)(558 * scale)), Math.Min(area.Height - 20, (int)(978 * scale)));
        int right = test ? -2500 : area.Right - 10;
        Location = new Point(right - Width, area.Top + 10);
        int left = right - Width - 16 - 9 * unit;
        stage.Bounds = new Rectangle(test ? -5200 : Math.Max(area.Left + 8, left), area.Top + 8, 9 * unit, 16 * unit);
    }

    static void FocusWindow(Form target)
    {
        target.WindowState = FormWindowState.Normal;
        target.Show();
        target.Activate();
    }

    async Task StartStudio()
    {
        string node = Path.Combine(Run, @"yierbubu-live\runtime\win-x64\node.exe");
        if (!File.Exists(node) || !File.Exists(Path.Combine(Root, @"native\windows.mjs")))
            throw new FileNotFoundException("请保留完整的联欢会目录，检查跑操团路径或 BEAR_RUN_HOME。");
        string route = Path.Combine(Run, @"runtime\window\audio-device.local.txt");
        audio = new BearWindowAudio(File.Exists(route) ? File.ReadAllText(route).Trim() : "");
        var info = new ProcessStartInfo(node, "native/windows.mjs" + (test ? " --self-test" : "")) {
            UseShellExecute = false, WorkingDirectory = Root, CreateNoWindow = true,
            RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true,
            StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
        };
        info.EnvironmentVariables["BEAR_RUN_HOME"] = Run;
        bridge = new Process { StartInfo = info };
        bridge.OutputDataReceived += (s, e) => {
            if (e.Data == null) Dispatch(() => Fail("本机互动服务已退出。请重新打开联欢会。"));
            else Dispatch(() => Deliver(e.Data));
        };
        bridge.ErrorDataReceived += (s, e) => {
            if (test && e.Data != null) TraceTest(e.Data);
        };
        bridge.Start();
        writer = new StreamWriter(bridge.StandardInput.BaseStream, new UTF8Encoding(false)) { AutoFlush = true };
        bridge.BeginOutputReadLine();
        bridge.BeginErrorReadLine();
        string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                      Instance, test ? "Check" : "WebView");
        var options = new CoreWebView2EnvironmentOptions(
            "--autoplay-policy=no-user-gesture-required --disable-backgrounding-occluded-windows " +
            "--disable-background-timer-throttling --disable-renderer-backgrounding --disable-features=CalculateNativeWinOcclusion");
        var environment = await CoreWebView2Environment.CreateAsync(null, profile, options);
        if (closing) return;
        stage.Show();
        await Task.WhenAll(Prepare(stageView, "stage", environment), Prepare(deskView, "desk", environment));
        if (closing) return;
        deskView.CoreWebView2.Navigate(Page);
        stageView.CoreWebView2.Navigate(Page);
        if (!test) Activate();
    }

    async Task Prepare(WebView2 view, string role, CoreWebView2Environment environment)
    {
        await view.EnsureCoreWebView2Async(environment);
        var core = view.CoreWebView2;
        core.SetVirtualHostNameToFolderMapping("school.example", Path.Combine(Bin, "web"), CoreWebView2HostResourceAccessKind.Deny);
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.IsZoomControlEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsPinchZoomEnabled = false;
        core.Settings.IsSwipeNavigationEnabled = false;
        core.Settings.IsPasswordAutosaveEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        core.NewWindowRequested += (s, e) => e.Handled = true;
        core.PermissionRequested += (s, e) => e.State = CoreWebView2PermissionState.Deny;
        bool navigated = false;
        core.NavigationStarting += (s, e) => {
            e.Cancel = navigated || e.Uri != Page;
            if (!e.Cancel) navigated = true;
        };
        core.NavigationCompleted += (s, e) => { if (!e.IsSuccess) Fail("联欢会页面加载失败。" + e.WebErrorStatus); };
        core.ProcessFailed += (s, e) => {
            if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited ||
                e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) Fail("窗口进程中断，请重新打开联欢会。");
        };
        core.WebMessageReceived += (s, e) => {
            if (closing || e.Source != Page) return;
            string json = e.WebMessageAsJson;
            if (role == "stage" && json.StartsWith("\"pcm ", StringComparison.Ordinal)) {
                Play(e.TryGetWebMessageAsString().Substring(4));
                return;
            }
            try { writer.WriteLine(role + " " + json); }
            catch (IOException) { Fail("控制台通信中断，请重新打开联欢会。"); }
        };
        string setup = "window.SchoolRole='" + role + "';window.SchoolWindows=true;";
        if (test && role == "desk") setup += "window.SchoolProbe=true;\n" +
            File.ReadAllText(Path.Combine(Root, @"tests\windows-live.js"));
        await core.AddScriptToExecuteOnDocumentCreatedAsync(setup);
    }

    void Play(string encoded)
    {
        if (audioFailed || encoded.Length != 10240) return;
        byte[] samples = Convert.FromBase64String(encoded);
        if (test) {
            if (Array.Exists(samples, b => b != 0)) soundingBlocks++;
            return;
        }
        pcm.Push(samples);
    }

    void StartAudio()
    {
        // Make the process available to the application mixer before unmuting.
        // The self-test passes only this silent block to the device.
        pcm.Push(new byte[3840]);
        new Thread(delegate() {
            try { audio.Pump(pcm); }
            catch (Exception) {
                Dispatch(() => {
                    audioFailed = true;
                    Fail("无法打开音频输出。请检查跑操团的输出设备设置后重新打开联欢会。");
                });
            }
        }) { IsBackground = true, Name = "School audio" }.Start();
    }

    void Deliver(string line)
    {
        if (closing) return;
        if (line.StartsWith("stage ")) stageView.CoreWebView2.PostWebMessageAsJson(line.Substring(6));
        else if (line.StartsWith("desk ")) deskView.CoreWebView2.PostWebMessageAsJson(line.Substring(5));
        else if (line == "ready") {
            if (ready) return;
            ready = true;
            StartAudio();
            if (!test) watchdog.Stop();
            TraceTest("Windows bridge ready in " + startup.ElapsedMilliseconds + " ms");
        } else if (line == "drag" && !test) {
            ReleaseCapture();
            SendMessage(stage.Handle, 0xA1, new IntPtr(2), IntPtr.Zero);
        } else if (line == "showStage" && !test) FocusWindow(stage);
        else if (line == "showDesk" && !test) FocusWindow(this);
        else if (line == "locate" && !test) { ArrangeWindows(); FocusWindow(stage); FocusWindow(this); }
        else if (line.StartsWith("fail ")) Fail(line.Substring(5));
        else if (test && line.StartsWith("check ")) TraceTest(line.Substring(6));
        else if (test && line == "passed") {
            TraceTest("Non-silent PCM blocks discarded: " + soundingBlocks);
            if (soundingBlocks == 0) { Fail("缺少混音输出"); return; }
            if (audio.MonitorState == "pending") { Fail("未能初始化输出通道"); return; }
            TraceTest("Output session: " + audio.MonitorState);
            TraceTest("PASS");
            Close();
        }
    }

    void TraceTest(string line)
    {
        if (test) File.AppendAllText(TestLog, line + "\r\n");
    }

    void Dispatch(Action callback)
    {
        if (closing || IsDisposed) return;
        try { BeginInvoke(new Action(() => { if (!closing) callback(); })); }
        catch (InvalidOperationException) {}
    }

    void Fail(string message)
    {
        if (closing) return;
        watchdog.Stop();
        Environment.ExitCode = 1;
        if (test) TraceTest("FAIL " + message);
        else MessageBox.Show(this, message, DeskTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
        ready = false;
        Close();
    }

    void Shutdown()
    {
        if (closing) return;
        closing = true;
        watchdog.Stop();
        pcm.Finish();
        if (audio != null) audio.Dispose();
        if (writer != null) { try { writer.Close(); } catch (IOException) {} }
        if (bridge != null) {
            try { if (!bridge.HasExited && !bridge.WaitForExit(1800)) bridge.Kill(); }
            catch (InvalidOperationException) {}
            bridge.Dispose();
        }
        stage.Close();
        stage.Dispose();
    }
}
