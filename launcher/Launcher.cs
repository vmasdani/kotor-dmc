// KOTOR x DMC launcher: one window that
//   1. finds (or lets the player browse to) their own KOTOR and DMC5 installs and counts the
//      game files the converters need (found / required),
//   2. runs setup.ps1 to build game\assets from those installs (log shown in the window),
//   3. serves game\ on localhost and shows it in a window of its own (GameForm: Edge WebView2, the
//      Chromium that ships with Windows 10/11); without WebView2 it opens the browser instead.
// KotorDMC.exe --play skips straight to the game when the game files are built.
// No game content is inside this exe. Build it with tools\build_launcher.ps1 (uses the C#
// compiler that ships with Windows' .NET Framework 4.x, so C# 5 syntax only).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Program
{
    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        string root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');
        if (!File.Exists(Path.Combine(root, "setup.ps1")) || !Directory.Exists(Path.Combine(root, "game")))
        {
            MessageBox.Show("Put this exe in the mod folder, next to setup.ps1 and the game folder.",
                "KOTOR x DMC", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        // the WebView2 SDK DLLs sit in runtime\webview2 (tools\build_launcher.ps1), not next to the exe
        AppDomain.CurrentDomain.AssemblyResolve += (s, e) => {
            string f = Path.Combine(root, @"runtime\webview2\" + new AssemblyName(e.Name).Name + ".dll");
            return File.Exists(f) ? Assembly.LoadFrom(f) : null;
        };
        bool play = Environment.GetCommandLineArgs().Skip(1).Any(a => a.Equals("--play", StringComparison.OrdinalIgnoreCase));
        Application.Run(new LauncherForm(root, play));
    }
}

// result of a folder check: how many required files were found
class Check
{
    public int Found, Total;
    public List<string> Missing = new List<string>();
    public string Note = "";
    public bool Ok { get { return Total > 0 && Found == Total; } }
    public void Need(string what, bool ok) { Total++; if (ok) Found++; else Missing.Add(what); }
}

class LauncherForm : Form
{
    const string KotorGogId = "1207666283", Kotor2GogId = "1421404581";
    // files setup.ps1 must have produced for the game to start (same list as its final check)
    static readonly string[] CoreAssets = {
        "nero_base.json", "nero_dmc5.json", "nero_dmc5_gt.json", "dante_dmc5.json", "vergil_dmc5.json", "v_dmc5.json",
        @"kotor\pmbim.json", @"kotor\anim_male.json", @"kotor\anim_rancor.json", @"kotor\map\m14aa.json",
        @"audio\bgm.json", @"audio\kvo\kvo.json" };
    static readonly Dictionary<string, string> Mime = new Dictionary<string, string> {
        { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".css", "text/css" },
        { ".json", "application/json" }, { ".png", "image/png" }, { ".jpg", "image/jpeg" }, { ".glb", "model/gltf-binary" },
        { ".wav", "audio/wav" }, { ".mp3", "audio/mpeg" }, { ".ogg", "audio/ogg" } };

    readonly string root;
    TextBox txtKotor, txtDmc5, txtKotor2, log;
    Label lblKotor, lblDmc5, lblKotor2, lblPy, lblAssets, lblProgress;
    ProgressBar progress;
    readonly string baseTitle = "KOTOR x DMC (unofficial fan mod)";
    DateTime buildStart;
    // setup.ps1 / tools\paths.ps1 Write-ModProgress: "[ 37.4%] label" on stderr
    static readonly Regex ProgressLine = new Regex(@"^\[\s*([0-9]+(?:\.[0-9]+)?)%\]\s*(.*)$");
    CheckBox chkVoice;
    Button btnBuild, btnPlay, btnPython;
    Check kotor, dmc5, kotor2;
    string python;
    Process build;
    HttpListener server;
    int port;
    Form game;          // the open game window (a GameForm; typed Form so this class loads without WebView2)
    readonly bool playOnly; // --play: straight into the game, and quit when its window closes
    static bool loaderSet;

    public LauncherForm(string root, bool playOnly)
    {
        this.root = root;
        this.playOnly = playOnly;
        Text = baseTitle;
        ClientSize = new Size(760, 660);
        MinimumSize = new Size(640, 480);
        Font = new Font("Segoe UI", 9f);
        StartPosition = FormStartPosition.CenterScreen;

        var intro = new Label {
            Left = 12, Top = 10, Width = 736, Height = 34, Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
            Text = "Builds the game from YOUR installed copies of KOTOR and Devil May Cry 5. Nothing from the games is " +
                   "downloaded or included; the generated files stay on this PC. Don't share them." };
        Controls.Add(intro);

        AddFolderRow(52, "Star Wars: KOTOR folder (contains chitin.key)", out txtKotor, out lblKotor);
        AddFolderRow(122, "Devil May Cry 5 folder (contains re_chunk_000.pak)", out txtDmc5, out lblDmc5);
        AddFolderRow(192, "Optional: KOTOR II - The Sith Lords folder (contains swkotor2.exe), adds its campaigns", out txtKotor2, out lblKotor2);

        lblPy = new Label { Left = 12, Top = 264, Width = 560, Height = 20, Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right };
        Controls.Add(lblPy);
        btnPython = new Button { Text = "Get Python", Left = 648, Top = 260, Width = 100, Anchor = AnchorStyles.Top | AnchorStyles.Right, Visible = false };
        btnPython.Click += delegate { Process.Start("https://www.python.org/downloads/"); };
        Controls.Add(btnPython);

        chkVoice = new CheckBox {
            Left = 12, Top = 288, Width = 736, Height = 22, Checked = true, Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right,
            Text = "Download vgmstream (official GitHub build) to decode Nero's voice and Red Queen sounds" };
        chkVoice.Visible = !File.Exists(Path.Combine(root, "runtime\\vgmstream\\vgmstream-cli.exe")); // the release has it inside
        Controls.Add(chkVoice);

        lblAssets = new Label { Left = 12, Top = 318, Width = 500, Height = 20, Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right };
        Controls.Add(lblAssets);
        btnBuild = new Button { Text = "Build game files", Left = 520, Top = 312, Width = 110, Height = 30, Anchor = AnchorStyles.Top | AnchorStyles.Right };
        btnBuild.Click += delegate { Build(); };
        Controls.Add(btnBuild);
        btnPlay = new Button { Text = "Play", Left = 638, Top = 312, Width = 110, Height = 30, Anchor = AnchorStyles.Top | AnchorStyles.Right,
            Font = new Font("Segoe UI", 9f, FontStyle.Bold) };
        btnPlay.Click += delegate { Play(); };
        Controls.Add(btnPlay);

        progress = new ProgressBar { Left = 12, Top = 352, Width = 300, Height = 20, Maximum = 1000,
            Anchor = AnchorStyles.Top | AnchorStyles.Left, Visible = false };
        Controls.Add(progress);
        lblProgress = new Label { Left = 320, Top = 354, Width = 428, Height = 20, Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right };
        Controls.Add(lblProgress);

        log = new TextBox {
            Left = 12, Top = 380, Width = 736, Height = 268, Multiline = true, ReadOnly = true, ScrollBars = ScrollBars.Vertical,
            Font = new Font("Consolas", 8.5f), BackColor = Color.FromArgb(20, 20, 24), ForeColor = Color.Gainsboro,
            Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right };
        Controls.Add(log);

        txtKotor.Text = ConfigValue("kotor") ?? DetectKotor() ?? "";
        txtDmc5.Text = ConfigValue("dmc5") ?? DetectSteam("Devil May Cry 5", "re_chunk_000.pak") ?? "";
        txtKotor2.Text = ConfigValue("kotor2") ?? DetectKotor2() ?? "";
        txtKotor2.TextChanged += delegate { Recheck(); };
        txtKotor.TextChanged += delegate { Recheck(); };
        txtDmc5.TextChanged += delegate { Recheck(); };
        python = FindPython();
        Recheck();
        Log(AssetsReady() ? "Game files found. Press Play." : "Check both folders, then press \"Build game files\" (takes a while, about 6 GB).");
        FormClosing += OnClosing;
        if (playOnly) Shown += delegate { if (AssetsReady()) Play(); };
    }

    void AddFolderRow(int y, string caption, out TextBox box, out Label status)
    {
        Controls.Add(new Label { Text = caption, Left = 12, Top = y, Width = 600, Height = 18 });
        var tb = new TextBox { Left = 12, Top = y + 20, Width = 628, Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right };
        Controls.Add(tb);
        var b = new Button { Text = "Browse...", Left = 648, Top = y + 18, Width = 100, Anchor = AnchorStyles.Top | AnchorStyles.Right };
        b.Click += delegate {
            using (var d = new FolderBrowserDialog { Description = caption, ShowNewFolderButton = false })
            {
                if (Directory.Exists(tb.Text)) d.SelectedPath = tb.Text;
                if (d.ShowDialog(this) == DialogResult.OK) tb.Text = d.SelectedPath;
            }
        };
        Controls.Add(b);
        var st = new Label { Left = 12, Top = y + 46, Width = 736, Height = 20, Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right };
        Controls.Add(st);
        box = tb; status = st;
    }

    // ------------------------------------------------------------------ checks
    void Recheck()
    {
        kotor = CheckKotor(Clean(txtKotor.Text));
        dmc5 = CheckDmc5(Clean(txtDmc5.Text));
        ShowCheck(lblKotor, kotor);
        ShowCheck(lblDmc5, dmc5);
        string k2 = Clean(txtKotor2.Text);
        kotor2 = CheckKotor2(k2);
        if (k2 == "") { lblKotor2.Text = "Not set: the game is built without the KOTOR 2 campaigns"; lblKotor2.ForeColor = Color.DimGray; }
        else ShowCheck(lblKotor2, kotor2);
        bool pkgs = python != null && Run(python, "-c \"import numpy, mmh3, zstandard\"", 15000) != null;
        if (python == null)
        {
            lblPy.Text = "Python 3.10+: NOT FOUND. Install it from python.org (tick \"Add python.exe to PATH\"), then restart this.";
            lblPy.ForeColor = Color.Firebrick;
        }
        else
        {
            bool bundled = python.StartsWith(Path.Combine(root, "runtime"), StringComparison.OrdinalIgnoreCase);
            lblPy.Text = bundled ? "Python: built in (nothing to install)" : "Python: " + python + (pkgs ? "  (numpy, mmh3, zstandard OK)" : "  (packages numpy, mmh3, zstandard get installed by the build)");
            lblPy.ForeColor = Color.DarkGreen;
        }
        btnPython.Visible = python == null;
        bool ready = AssetsReady();
        bool k2Built = File.Exists(Path.Combine(root, @"game\assets\kotor\mod\k2\101per.json"));
        lblAssets.Text = ready ? (kotor2.Ok && !k2Built ? "Game files: built, without KOTOR 2. Build again to add it." : "Game files: built. Rebuild only after updating the mod.") : "Game files: not built yet.";
        lblAssets.ForeColor = ready ? Color.DarkGreen : Color.DarkOrange;
        btnBuild.Enabled = build == null && kotor.Ok && dmc5.Ok && python != null;
        btnPlay.Enabled = build == null && ready;
    }

    static void ShowCheck(Label l, Check c)
    {
        string s = c.Found + " / " + c.Total + " required files found";
        if (c.Note != "") s += "  (" + c.Note + ")";
        if (c.Missing.Count > 0) s += "   missing: " + string.Join(", ", c.Missing.Take(4)) + (c.Missing.Count > 4 ? ", ..." : "");
        l.Text = (c.Ok ? "OK  " : "X  ") + s;
        l.ForeColor = c.Ok ? Color.DarkGreen : Color.Firebrick;
    }

    static string Clean(string p) { return (p ?? "").Trim().Trim('"').TrimEnd('\\'); }

    // KOTOR: chitin.key, every BIF it lists, the texture pack, and the music / voice folders
    static Check CheckKotor(string d)
    {
        var c = new Check();
        if (d == "" || !Directory.Exists(d)) { c.Need("folder", false); return c; }
        string key = Path.Combine(d, "chitin.key");
        c.Need("chitin.key", File.Exists(key));
        if (File.Exists(key))
        {
            try { foreach (string b in KeyBifs(key)) c.Need(b, File.Exists(Path.Combine(d, b))); }
            catch (Exception e) { c.Need("readable chitin.key (" + e.Message + ")", false); }
        }
        c.Need(@"TexturePacks\swpc_tex_tpa.erf", File.Exists(Path.Combine(d, @"TexturePacks\swpc_tex_tpa.erf")));
        c.Need(@"streammusic\", HasFiles(Path.Combine(d, "streammusic"), "mus_*.wav"));
        c.Need(@"streamsounds\", HasFiles(Path.Combine(d, "streamsounds"), "*"));
        return c;
    }

    // KOTOR 2: what its setup step reads
    static Check CheckKotor2(string d)
    {
        var c = new Check();
        if (d == "" || !Directory.Exists(d)) { c.Need("folder", false); return c; }
        foreach (string f in new[] { "swkotor2.exe", "chitin.key", "dialog.tlk", @"TexturePacks\swpc_tex_tpa.erf", @"Modules\101PER.rim", @"Modules\101PER_s.rim", @"Modules\101PER_dlg.erf" })
            c.Need(f, File.Exists(Path.Combine(d, f)));
        c.Need(@"StreamMusic\", HasFiles(Path.Combine(d, "StreamMusic"), "mus_*.wav"));
        c.Need(@"StreamVoice\", HasFiles(Path.Combine(d, "StreamVoice"), "*"));
        return c;
    }

    // BIF names listed in a KEY V1 file: header (type, version, bifCount, keyCount, fileTableOffset),
    // then 12-byte entries (size, nameOffset, nameSize u16, drives u16)
    static List<string> KeyBifs(string key)
    {
        byte[] k = File.ReadAllBytes(key);
        if (Encoding.ASCII.GetString(k, 0, 4) != "KEY ") throw new Exception("not a KEY file");
        int n = BitConverter.ToInt32(k, 8), off = BitConverter.ToInt32(k, 16);
        var l = new List<string>();
        for (int i = 0; i < n; i++)
        {
            int e = off + i * 12;
            int no = BitConverter.ToInt32(k, e + 4), ns = BitConverter.ToUInt16(k, e + 8);
            l.Add(Encoding.ASCII.GetString(k, no, ns).TrimEnd('\0').Replace('/', '\\'));
        }
        return l;
    }

    // DMC5: the base archive; patch archives are optional (later patches override it)
    static Check CheckDmc5(string d)
    {
        var c = new Check();
        if (d == "" || !Directory.Exists(d)) { c.Need("folder", false); return c; }
        c.Need("re_chunk_000.pak", File.Exists(Path.Combine(d, "re_chunk_000.pak")));
        c.Note = Directory.GetFiles(d, "re_chunk_000.pak.patch_*.pak").Length + " patch paks";
        return c;
    }

    static bool HasFiles(string dir, string pat)
    {
        try { return Directory.Exists(dir) && Directory.EnumerateFiles(dir, pat, SearchOption.AllDirectories).Any(); }
        catch { return false; }
    }

    bool AssetsReady()
    {
        string a = Path.Combine(root, @"game\assets");
        return CoreAssets.All(f => File.Exists(Path.Combine(a, f)));
    }

    // ------------------------------------------------------------------ detection
    // value from setup.config.json (written by setup.ps1, local only)
    string ConfigValue(string key)
    {
        try
        {
            string f = Path.Combine(root, "setup.config.json");
            if (!File.Exists(f)) return null;
            var m = Regex.Match(File.ReadAllText(f), "\"" + key + "\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"");
            if (!m.Success) return null;
            string v = Regex.Unescape(m.Groups[1].Value);
            return (File.Exists(v) || Directory.Exists(v)) ? v : null;
        }
        catch { return null; }
    }

    static List<string> SteamLibraries()
    {
        var libs = new List<string>();
        foreach (var k in new[] { new[] { "HKCU", @"Software\Valve\Steam", "SteamPath" },
                                  new[] { "HKLM", @"SOFTWARE\WOW6432Node\Valve\Steam", "InstallPath" },
                                  new[] { "HKLM", @"SOFTWARE\Valve\Steam", "InstallPath" } })
        {
            string v = RegValue(k[0], k[1], k[2]);
            if (v != null) libs.Add(v.Replace('/', '\\'));
        }
        foreach (string s in libs.ToArray())
        {
            string vdf = Path.Combine(s, @"steamapps\libraryfolders.vdf");
            if (!File.Exists(vdf)) continue;
            foreach (Match m in Regex.Matches(File.ReadAllText(vdf), "\"path\"\\s+\"([^\"]+)\""))
                libs.Add(m.Groups[1].Value.Replace(@"\\", @"\"));
        }
        return libs.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
    }

    static string RegValue(string hive, string path, string name)
    {
        try
        {
            using (var k = (hive == "HKCU" ? Registry.CurrentUser : Registry.LocalMachine).OpenSubKey(path))
                return k == null ? null : k.GetValue(name) as string;
        }
        catch { return null; }
    }

    static string DetectSteam(string folder, string check)
    {
        foreach (string lib in SteamLibraries())
        {
            string d = Path.Combine(lib, @"steamapps\common\" + folder);
            if (File.Exists(Path.Combine(d, check))) return d;
        }
        return null;
    }

    static string DetectKotor()
    {
        foreach (string n in new[] { "swkotor", "Star Wars Knights of the Old Republic" })
        {
            string d = DetectSteam(n, "chitin.key");
            if (d != null) return d;
        }
        foreach (string p in new[] { @"SOFTWARE\WOW6432Node\GOG.com\Games\" + KotorGogId, @"SOFTWARE\GOG.com\Games\" + KotorGogId })
        {
            string d = RegValue("HKLM", p, "path");
            if (d != null && File.Exists(Path.Combine(d, "chitin.key"))) return d;
        }
        return null;
    }

    static string DetectKotor2()
    {
        string s = DetectSteam("Knights of the Old Republic II", "swkotor2.exe");
        if (s != null) return s;
        foreach (string p in new[] { @"SOFTWARE\WOW6432Node\GOG.com\Games\" + Kotor2GogId, @"SOFTWARE\GOG.com\Games\" + Kotor2GogId })
        {
            string d = RegValue("HKLM", p, "path");
            if (d != null && File.Exists(Path.Combine(d, "swkotor2.exe"))) return d;
        }
        return null;
    }

    // a real python.exe path (not the Microsoft Store stub), version 3.10+
    string FindPython()
    {
        var cands = new List<string[]>();
        // the release's bundled Python (tools\build_runtime.ps1): players install nothing
        string rt = Path.Combine(root, @"runtime\python\python.exe");
        if (File.Exists(rt)) cands.Add(new[] { rt, "" });
        string cfg = ConfigValue("python");
        if (cfg != null) cands.Add(new[] { cfg, "" });
        cands.Add(new[] { "python", "" });
        cands.Add(new[] { "py", "-3 " });
        foreach (var c in cands)
        {
            string o = Run(c[0], c[1] + "-c \"import sys;print(sys.executable);print(sys.version_info>=(3,10))\"", 15000);
            if (o == null) continue;
            string[] lines = o.Trim().Split('\n');
            if (lines.Length >= 2 && lines[1].Trim() == "True" && File.Exists(lines[0].Trim())) return lines[0].Trim();
        }
        return null;
    }

    // runs a command hidden; its stdout, or null if it failed / timed out
    static string Run(string file, string args, int timeoutMs)
    {
        try
        {
            var psi = new ProcessStartInfo(file, args) { UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true, CreateNoWindow = true };
            using (var p = Process.Start(psi))
            {
                var err = p.StandardError.ReadToEndAsync();
                string o = p.StandardOutput.ReadToEnd();
                if (!p.WaitForExit(timeoutMs)) { try { p.Kill(); } catch { } return null; }
                return p.ExitCode == 0 ? o : null;
            }
        }
        catch { return null; }
    }

    // ------------------------------------------------------------------ build
    void Build()
    {
        Recheck();
        if (!btnBuild.Enabled) return;
        string args = "-NoProfile -ExecutionPolicy Bypass -File \"" + Path.Combine(root, "setup.ps1") + "\"" +
            " -Kotor \"" + Clean(txtKotor.Text) + "\" -Dmc5 \"" + Clean(txtDmc5.Text) + "\" -Python \"" + python + "\" -Auto" +
            (kotor2.Ok ? " -Kotor2 \"" + Clean(txtKotor2.Text) + "\"" : "") +
            (chkVoice.Checked ? "" : " -NoVgmstream");
        log.Clear();
        Log("Building game files from your installs. This takes a while; keep this window open.");
        var psi = new ProcessStartInfo("powershell.exe", args) {
            UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true, CreateNoWindow = true, WorkingDirectory = root };
        build = new Process { StartInfo = psi, EnableRaisingEvents = true };
        build.OutputDataReceived += (s, e) => { if (e.Data != null) Line(e.Data); };
        build.ErrorDataReceived += (s, e) => { if (e.Data != null) Line(e.Data); };
        buildStart = DateTime.Now;
        progress.Value = 0; progress.Visible = true;
        lblProgress.Text = "0.0%  starting";
        build.Exited += (s, e) => {
            var p = (Process)s;
            p.WaitForExit(); // flush the output readers
            int code = p.ExitCode;
            BeginInvoke(new Action(() => {
                build = null;
                Text = baseTitle;
                Recheck();
                if (code == 0 && AssetsReady()) { Log("Build finished. Starting the game..."); Play(); }
                else Log("Build stopped (exit code " + code + "). See the messages above.");
            }));
        };
        build.Start();
        build.BeginOutputReadLine();
        build.BeginErrorReadLine();
        Recheck();
    }

    // build output: progress lines drive the bar (one decimal), everything else goes to the log
    void Line(string s)
    {
        if (InvokeRequired) { BeginInvoke(new Action<string>(Line), s); return; }
        var m = ProgressLine.Match(s.Trim());
        if (!m.Success) { Log(s); return; }
        double pct;
        if (!double.TryParse(m.Groups[1].Value, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out pct)) return;
        pct = Math.Max(0, Math.Min(100, pct));
        progress.Value = Math.Max(progress.Value, (int)Math.Round(pct * 10)); // never moves backwards
        string shown = (progress.Value / 10.0).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) + "%";
        TimeSpan t = DateTime.Now - buildStart;
        lblProgress.Text = shown + "  " + m.Groups[2].Value + "   (" + (int)t.TotalMinutes + ":" + t.Seconds.ToString("00") + " elapsed)";
        Text = shown + " building - " + baseTitle;
    }

    void Log(string s)
    {
        if (InvokeRequired) { BeginInvoke(new Action<string>(Log), s); return; }
        log.AppendText(s + "\r\n");
    }

    // ------------------------------------------------------------------ play: local server + game window
    void Play()
    {
        if (server == null && !StartServer()) return;
        string url = "http://localhost:" + port + "/";
        if (game != null)
        {
            var g = game;
            try { g.BeginInvoke(new Action(() => { if (g.WindowState == FormWindowState.Minimized) g.WindowState = FormWindowState.Normal; g.Activate(); })); } catch { }
            return;
        }
        string why = WebViewMissing();
        if (why == null)
        {
            try { game = OpenGameWindow(url); Hide(); return; }
            catch (Exception e) { why = e.Message; }
        }
        Log("No game window (" + why + "): opening the game in your browser. Keep this window open while you play.");
        Log("The game window needs the Microsoft Edge WebView2 Runtime: https://go.microsoft.com/fwlink/p/?LinkId=2124703");
        Process.Start(url);
    }

    // null when the game window can open, else why not
    string WebViewMissing()
    {
        string dir = Path.Combine(root, @"runtime\webview2");
        if (!File.Exists(Path.Combine(dir, "WebView2Loader.dll"))) return @"runtime\webview2 is missing";
        try { WebViewVersion(dir); return null; }
        catch (Exception e) { return "WebView2 Runtime not found: " + e.Message; }
    }

    // apart from the callers so that a missing SDK DLL throws inside their try
    [MethodImpl(MethodImplOptions.NoInlining)]
    static string WebViewVersion(string dir)
    {
        if (!loaderSet) { CoreWebView2Environment.SetLoaderDllFolderPath(dir); loaderSet = true; }
        return CoreWebView2Environment.GetAvailableBrowserVersionString();
    }

    // The game window runs on a UI thread of its own that is per-monitor DPI aware, so the game renders
    // sharp on a scaled display; this launcher's fixed pixel layout stays DPI-unaware (Windows scales it).
    [MethodImpl(MethodImplOptions.NoInlining)]
    Form OpenGameWindow(string url)
    {
        GameForm g = null;
        Exception err = null;
        var made = new ManualResetEvent(false);
        var t = new Thread(() => {
            try { SetThreadDpiAwarenessContext((IntPtr)(-4)); } catch { } // PER_MONITOR_AWARE_V2; Windows 10 1703+
            try
            {
                g = new GameForm(url, baseTitle);
                g.FormClosed += delegate { BeginInvoke(new Action(GameClosed)); };
                var h = g.Handle; // BeginInvoke from the launcher works from here on
            }
            catch (Exception e) { err = e; }
            made.Set();
            if (err == null) Application.Run(g);
        });
        t.IsBackground = true;
        t.SetApartmentState(ApartmentState.STA);
        t.Start();
        made.WaitOne();
        if (err != null) throw err;
        Log("Game window open. Close it to come back here.");
        return g;
    }

    [DllImport("user32.dll")]
    static extern IntPtr SetThreadDpiAwarenessContext(IntPtr context);

    void GameClosed()
    {
        game = null;
        if (playOnly) { Close(); return; }
        Show();
        Activate();
    }

    bool StartServer()
    {
        for (int p = 8080; p < 8100; p++)
        {
            var l = new HttpListener();
            l.Prefixes.Add("http://localhost:" + p + "/");
            try { l.Start(); server = l; port = p; break; }
            catch { try { l.Close(); } catch { } }
        }
        if (server == null)
        {
            MessageBox.Show(this, "No free local port between 8080 and 8099.", Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return false;
        }
        string gameDir = Path.GetFullPath(Path.Combine(root, "game")) + "\\";
        var listener = server;
        new Thread(() => {
            while (listener.IsListening)
            {
                HttpListenerContext ctx;
                try { ctx = listener.GetContext(); } catch { return; }
                ThreadPool.QueueUserWorkItem(_ => Serve(ctx, gameDir));
            }
        }) { IsBackground = true }.Start();
        Log("Game served at http://localhost:" + port + "/");
        return true;
    }

    static void Serve(HttpListenerContext ctx, string gameDir)
    {
        try
        {
            string rel = Uri.UnescapeDataString(ctx.Request.Url.AbsolutePath).TrimStart('/');
            if (rel == "") rel = "index.html";
            string f = Path.GetFullPath(Path.Combine(gameDir, rel.Replace('/', '\\')));
            var res = ctx.Response;
            if (f.StartsWith(gameDir, StringComparison.OrdinalIgnoreCase) && File.Exists(f))
            {
                string m;
                if (!Mime.TryGetValue(Path.GetExtension(f).ToLowerInvariant(), out m)) m = "application/octet-stream";
                res.ContentType = m;
                res.AddHeader("Cache-Control", "no-cache");
                using (var fs = File.OpenRead(f)) { res.ContentLength64 = fs.Length; fs.CopyTo(res.OutputStream); }
            }
            else res.StatusCode = 404;
            res.Close();
        }
        catch { try { ctx.Response.Abort(); } catch { } } // client aborted (refresh / closed tab)
    }

    void OnClosing(object sender, FormClosingEventArgs e)
    {
        if (build != null)
        {
            if (MessageBox.Show(this, "The build is still running. Stop it and quit?", Text, MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes)
            { e.Cancel = true; return; }
            // the whole tree: setup.ps1 starts python and powershell children
            try { Process.Start(new ProcessStartInfo("taskkill", "/T /F /PID " + build.Id) { CreateNoWindow = true, UseShellExecute = false }).WaitForExit(5000); } catch { }
        }
        if (server != null) { try { server.Stop(); server.Close(); } catch { } }
    }
}

// The game in a window of its own: Edge WebView2 showing the local server. Its profile (where the game's
// saves live) sits in the user's local app data, not in the mod's folder, so saves survive unzipping a
// new version somewhere else. F11 or the page's own fullscreen request: borderless fullscreen.
class GameForm : Form
{
    readonly WebView2 web;
    readonly string url;
    bool full;
    FormWindowState before;

    public GameForm(string url, string title)
    {
        this.url = url;
        Text = title;
        BackColor = Color.Black;
        ClientSize = new Size(1280, 720);
        StartPosition = FormStartPosition.CenterScreen;
        WindowState = FormWindowState.Maximized;
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
        web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.Black };
        Controls.Add(web);
        Load += async (s, e) => {
            try { await Init(); }
            catch (Exception ex)
            {
                MessageBox.Show(this, "The game window could not start (" + ex.Message + "). Opening the game in your browser instead.",
                    Text, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                try { Process.Start(url); } catch { }
                Close();
            }
        };
    }

    async System.Threading.Tasks.Task Init()
    {
        string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"KotorDMC\WebView2");
        // voices and music may start before the first click, as in a game (a browser tab waits for one)
        var opts = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
        var env = await CoreWebView2Environment.CreateAsync(null, data, opts);
        await web.EnsureCoreWebView2Async(env);
        var c = web.CoreWebView2;
        c.Settings.IsStatusBarEnabled = false;
        c.Settings.IsZoomControlEnabled = false;          // Ctrl + wheel must not zoom the game
        c.Settings.AreDefaultContextMenusEnabled = false;
        c.Settings.IsPinchZoomEnabled = false;
        c.Settings.IsSwipeNavigationEnabled = false;
        // the title bar says F11, since nothing in the game does (only the window has it)
        c.DocumentTitleChanged += delegate { if (c.DocumentTitle != "") Text = c.DocumentTitle + "   (F11: fullscreen)"; };
        c.ContainsFullScreenElementChanged += delegate { SetFull(c.ContainsFullScreenElement); };
        // links that open a new window (docs, downloads) go to the player's browser
        c.NewWindowRequested += (s, e) => { e.Handled = true; try { Process.Start(e.Uri); } catch { } };
        c.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) c.Reload(); };
        // F11 toggles fullscreen; the page asks, so Esc leaves it as in any browser
        await c.AddScriptToExecuteOnDocumentCreatedAsync(
            "addEventListener('keydown', e => { if (e.key !== 'F11') return; e.preventDefault();" +
            " if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); }, true);");
        // and a notice on the first page of each window, gone after 6 s or on going fullscreen
        await c.AddScriptToExecuteOnDocumentCreatedAsync(
            "addEventListener('DOMContentLoaded', () => {" +
            " if (sessionStorage.getItem('kdmcF11') || document.fullscreenElement) return; sessionStorage.setItem('kdmcF11', '1');" +
            " const n = document.createElement('div'); n.textContent = 'Press F11 for fullscreen';" +
            " n.style.cssText = 'position:fixed;left:50%;top:24px;transform:translateX(-50%);z-index:99999;padding:8px 18px;border-radius:6px;" +
            "background:rgba(8,16,32,.88);border:1px solid #3a8fd8;color:#cfe6ff;font:15px Segoe UI,sans-serif;pointer-events:none;transition:opacity .8s';" +
            " document.body.appendChild(n);" +
            " const hide = () => { n.style.opacity = '0'; setTimeout(() => n.remove(), 900); };" +
            " setTimeout(hide, 6000); document.addEventListener('fullscreenchange', hide, { once: true }); });");
        c.Navigate(url);
    }

    void SetFull(bool on)
    {
        if (on == full) return;
        full = on;
        if (on)
        {
            before = WindowState;
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Normal; // maximizing again without the border covers the taskbar
            WindowState = FormWindowState.Maximized;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            WindowState = before;
        }
    }
}
