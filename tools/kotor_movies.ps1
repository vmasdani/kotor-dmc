# KOTOR's prerendered movies (movies\*.bik) -> .mp4 files a browser can play.
# The pictures are decoded by the game's own Bink library (binkw32.dll in its folder, 32-bit: the script
# restarts itself in 32-bit PowerShell), the sound by vgmstream, and Windows' built-in H.264 and AAC
# encoders write the file. Nothing is downloaded, nothing of the game is copied into the mod's sources.
# Usage: kotor_movies.ps1 <KOTOR dir> <out dir> <vgmstream-cli.exe> name1,name2,...
# Personal use only: the movies stay on this machine.
param([string]$Game, [string]$Out, [string]$Vg, [string]$Names)
$ErrorActionPreference = 'Stop'
if ([IntPtr]::Size -ne 4) {
  & "$env:WINDIR\SysWOW64\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File $MyInvocation.MyCommand.Path $Game $Out $Vg $Names
  exit $LASTEXITCODE
}
Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Runtime.InteropServices;

[ComImport, Guid("2cd2d921-c447-44a7-a13c-4adabfc247e3"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMFAttributes {
  void GetItem(); void GetItemType(); void CompareItem(); void Compare(); void GetUINT32(); void GetUINT64(); void GetDouble(); void GetGUID();
  void GetStringLength(); void GetString(); void GetAllocatedString(); void GetBlobSize(); void GetBlob(); void GetAllocatedBlob(); void GetUnknown();
  void SetItem(); void DeleteItem(); void DeleteAllItems();
  void SetUINT32([In, MarshalAs(UnmanagedType.LPStruct)] Guid k, int v);
  void SetUINT64([In, MarshalAs(UnmanagedType.LPStruct)] Guid k, long v);
  void SetDouble();
  void SetGUID([In, MarshalAs(UnmanagedType.LPStruct)] Guid k, [In, MarshalAs(UnmanagedType.LPStruct)] Guid v);
}
[ComImport, Guid("045FA593-8799-42b8-BC8D-8968C6453507"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMFMediaBuffer {
  void Lock(out IntPtr p, out int max, out int cur); void Unlock(); void GetCurrentLength(out int n); void SetCurrentLength(int n); void GetMaxLength(out int n);
}
[ComImport, Guid("c40a00f2-b93a-4d80-ae8c-5a1c634f58e4"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMFSample {
  void a1(); void a2(); void a3(); void a4(); void a5(); void a6(); void a7(); void a8(); void a9(); void a10(); void a11(); void a12(); void a13(); void a14(); void a15();
  void a16(); void a17(); void a18(); void a19(); void a20(); void a21(); void a22(); void a23(); void a24(); void a25(); void a26(); void a27(); void a28(); void a29(); void a30();
  void GetSampleFlags(out int f); void SetSampleFlags(int f); void GetSampleTime(out long t); void SetSampleTime(long t); void GetSampleDuration(out long t); void SetSampleDuration(long t);
  void GetBufferCount(out int n); void GetBufferByIndex(int i, out IMFMediaBuffer b); void ConvertToContiguousBuffer(out IMFMediaBuffer b); void AddBuffer(IMFMediaBuffer b);
}
[ComImport, Guid("3137f1cd-fe5e-4805-a5d8-fb477448cb3d"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMFSinkWriter {
  void AddStream(IMFAttributes type, out int index);
  void SetInputMediaType(int index, IMFAttributes type, IMFAttributes enc);
  void BeginWriting();
  void WriteSample(int index, IMFSample s);
  void SendStreamTick(int index, long t);
  void PlaceMarker(int index, IntPtr c);
  void NotifyEndOfSegment(int index);
  void Flush(int index);
  void DoFinalize();
}

public static class BinkMovie {
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr LoadLibrary(string p);
  [DllImport("binkw32", EntryPoint = "_BinkOpen@8", CharSet = CharSet.Ansi)] static extern IntPtr BinkOpen(string name, uint flags);
  [DllImport("binkw32", EntryPoint = "_BinkDoFrame@4")] static extern int BinkDoFrame(IntPtr b);
  [DllImport("binkw32", EntryPoint = "_BinkNextFrame@4")] static extern void BinkNextFrame(IntPtr b);
  [DllImport("binkw32", EntryPoint = "_BinkClose@4")] static extern void BinkClose(IntPtr b);
  [DllImport("binkw32", EntryPoint = "_BinkCopyToBuffer@28")] static extern int BinkCopyToBuffer(IntPtr b, IntPtr dst, int pitch, uint h, uint x, uint y, uint flags);
  [DllImport("binkw32", EntryPoint = "_BinkSetSoundTrack@8")] static extern int BinkSetSoundTrack(uint n, uint[] tracks);
  [DllImport("mfplat")] static extern int MFStartup(int ver, int flags);
  [DllImport("mfplat")] static extern int MFCreateMediaType(out IMFAttributes t);
  [DllImport("mfplat")] static extern int MFCreateSample(out IMFSample s);
  [DllImport("mfplat")] static extern int MFCreateMemoryBuffer(int n, out IMFMediaBuffer b);
  [DllImport("mfreadwrite", CharSet = CharSet.Unicode)] static extern int MFCreateSinkWriterFromURL(string url, IntPtr stream, IMFAttributes attrs, out IMFSinkWriter w);

  static readonly Guid MajorType = new Guid("48eba18e-f8c9-4687-bf11-0a74c9f96a8f"), SubType = new Guid("f7e34c9a-42e8-4714-b74b-cb29d72c35e5"),
    Bitrate = new Guid("20332624-fb0d-4d9e-bd0d-cbf6786c102e"), Interlace = new Guid("e2724bb8-e676-4806-b4b2-a8d6efb44ccd"), FrameSize = new Guid("1652c33d-d6b2-4012-b834-72030849a37d"),
    FrameRate = new Guid("c459a2e8-3d2c-4e44-b132-fee5156c7bb0"), Aspect = new Guid("c6376a1e-8d0a-4027-be45-6d9a0ad39bb6"), Stride = new Guid("644b4e48-1e02-4516-b0eb-c01ca9d49ac6"),
    AChannels = new Guid("37e48bf5-645e-4c5b-89de-ada9e29b696a"), ARate = new Guid("5faeeae7-0290-4c31-9e8a-c534f68d9dba"), ABytes = new Guid("1aab75c8-cfef-451c-ab95-ac034b8e1731"),
    ABlock = new Guid("322de230-9eeb-43bd-ab7a-ff412251541d"), ABits = new Guid("f2deb57f-40fa-4764-aa33-ed4f2d1ff669"),
    Video = new Guid("73646976-0000-0010-8000-00AA00389B71"), Audio = new Guid("73647561-0000-0010-8000-00AA00389B71"), H264 = new Guid("34363248-0000-0010-8000-00AA00389B71"),
    RGB32 = new Guid("00000016-0000-0010-8000-00AA00389B71"), AAC = new Guid("00001610-0000-0010-8000-00AA00389B71"), PCM = new Guid("00000001-0000-0010-8000-00AA00389B71");

  static void Ok(int hr) { if (hr < 0) Marshal.ThrowExceptionForHR(hr); }
  static long Pair(int a, int b) { return ((long)a << 32) | (uint)b; }
  static IMFAttributes VideoType(Guid sub, int w, int h, int num, int den) {
    IMFAttributes t; Ok(MFCreateMediaType(out t));
    t.SetGUID(MajorType, Video); t.SetGUID(SubType, sub); t.SetUINT32(Interlace, 2);
    t.SetUINT64(FrameSize, Pair(w, h)); t.SetUINT64(FrameRate, Pair(num, den)); t.SetUINT64(Aspect, Pair(1, 1));
    return t;
  }
  static IMFAttributes AudioType(Guid sub, int ch, int rate, int bytes, int block) {
    IMFAttributes t; Ok(MFCreateMediaType(out t));
    t.SetGUID(MajorType, Audio); t.SetGUID(SubType, sub); t.SetUINT32(ABits, 16); t.SetUINT32(ARate, rate); t.SetUINT32(AChannels, ch); t.SetUINT32(ABytes, bytes);
    if (block > 0) t.SetUINT32(ABlock, block);
    return t;
  }
  static void Write(IMFSinkWriter w, int stream, IMFMediaBuffer buf, int n, long t, long dur) {
    buf.SetCurrentLength(n);
    IMFSample s; Ok(MFCreateSample(out s));
    s.AddBuffer(buf); s.SetSampleTime(t); s.SetSampleDuration(dur);
    w.WriteSample(stream, s);
    Marshal.ReleaseComObject(s); Marshal.ReleaseComObject(buf);
  }
  // 16-bit PCM from a .wav; 22050 Hz and the like are brought to 44100 (the AAC encoder takes 44100 and 48000)
  static short[] Wav(string path, out int ch, out int rate) {
    byte[] d = File.ReadAllBytes(path); ch = 2; rate = 44100; int p = 12, at = 0, len = 0;
    while (p + 8 <= d.Length) {
      string id = System.Text.Encoding.ASCII.GetString(d, p, 4); int n = BitConverter.ToInt32(d, p + 4);
      if (id == "fmt ") { ch = BitConverter.ToInt16(d, p + 10); rate = BitConverter.ToInt32(d, p + 12); }
      if (id == "data") { at = p + 8; len = Math.Min(n, d.Length - at); break; }
      p += 8 + n + (n & 1);
    }
    short[] s = new short[len / 2]; Buffer.BlockCopy(d, at, s, 0, s.Length * 2);
    int oc = Math.Min(ch, 2);
    if ((rate == 44100 || rate == 48000) && oc == ch) return s;
    int to = rate == 48000 ? 48000 : 44100; long frames = s.Length / ch, of = frames * to / rate;
    short[] o = new short[of * oc];
    for (long i = 0; i < of; i++) {
      double x = (double)i * rate / to; long a = (long)x, b = Math.Min(a + 1, frames - 1); double f = x - a;
      for (int c = 0; c < oc; c++) o[i * oc + c] = (short)(s[a * ch + c] * (1 - f) + s[b * ch + c] * f);
    }
    ch = oc; rate = to; return o;
  }
  public static void Init(string dll) { if (LoadLibrary(dll) == IntPtr.Zero) throw new Exception("cannot load " + dll); Ok(MFStartup(0x20070, 0)); }
  public static string Convert(string bik, string wav, string mp4) {
    BinkSetSoundTrack(0, new uint[1]);
    IntPtr b = BinkOpen(bik, 0x00080000 | 0x00004000); // never skip a frame; sound tracks: none
    if (b == IntPtr.Zero) throw new Exception("Bink cannot open " + bik);
    int w = Marshal.ReadInt32(b, 0), h = Marshal.ReadInt32(b, 4), frames = Marshal.ReadInt32(b, 8), num = Marshal.ReadInt32(b, 20), den = Marshal.ReadInt32(b, 24);
    while (num > 1000000) { num /= 10; den /= 10; }
    int ew = w & ~1, eh = h & ~1;
    IMFSinkWriter sw; Ok(MFCreateSinkWriterFromURL(mp4, IntPtr.Zero, null, out sw));
    int vs, au = -1; IMFAttributes vt = VideoType(H264, ew, eh, num, den);
    vt.SetUINT32(Bitrate, (int)Math.Min(6000000, 900000 + ew * (long)eh * 3));
    sw.AddStream(vt, out vs);
    IMFAttributes vi = VideoType(RGB32, ew, eh, num, den); vi.SetUINT32(Stride, ew * 4); sw.SetInputMediaType(vs, vi, null);
    short[] pcm = null; int ch = 2, rate = 44100;
    if (File.Exists(wav)) {
      pcm = Wav(wav, out ch, out rate);
      sw.AddStream(AudioType(AAC, ch, rate, 16000, 0), out au);
      sw.SetInputMediaType(au, AudioType(PCM, ch, rate, rate * ch * 2, ch * 2), null);
    }
    sw.BeginWriting();
    byte[] row = new byte[w * 4]; IntPtr full = Marshal.AllocHGlobal(w * h * 4); long done = 0;
    for (int i = 0; i < frames; i++) {
      BinkDoFrame(b);
      BinkCopyToBuffer(b, full, w * 4, (uint)h, 0, 0, 3 | 0x80000000);
      IMFMediaBuffer mb; Ok(MFCreateMemoryBuffer(ew * eh * 4, out mb)); IntPtr p; int max, cur; mb.Lock(out p, out max, out cur);
      for (int y = 0; y < eh; y++) { Marshal.Copy(new IntPtr(full.ToInt32() + y * w * 4), row, 0, ew * 4); Marshal.Copy(row, 0, new IntPtr(p.ToInt32() + y * ew * 4), ew * 4); }
      mb.Unlock();
      long t = 10000000L * den * i / num, t2 = 10000000L * den * (i + 1) / num;
      Write(sw, vs, mb, ew * eh * 4, t, t2 - t);
      if (pcm != null) { // the sound of this frame's time, so both streams advance together
        long want = Math.Min(pcm.Length / ch, i + 1 == frames ? long.MaxValue : t2 * rate / 10000000L);
        int n = (int)(want - done);
        if (n > 0) {
          IMFMediaBuffer ab; Ok(MFCreateMemoryBuffer(n * ch * 2, out ab)); ab.Lock(out p, out max, out cur);
          Marshal.Copy(pcm, (int)(done * ch), p, n * ch); ab.Unlock();
          Write(sw, au, ab, n * ch * 2, done * 10000000L / rate, n * 10000000L / rate);
          done = want;
        }
      }
      if (i + 1 < frames) BinkNextFrame(b);
    }
    Marshal.FreeHGlobal(full); BinkClose(b);
    sw.DoFinalize(); Marshal.ReleaseComObject(sw);
    return ew + "x" + eh + ", " + frames + " frames" + (pcm == null ? ", no sound" : "");
  }
}
"@
New-Item -ItemType Directory -Force $Out | Out-Null
[BinkMovie]::Init((Join-Path $Game 'binkw32.dll'))
$list = @($Names -split ',' | ? { $_ }); $i = 0; $bad = 0
foreach ($n in $list) {
  $i++
  $bik = Join-Path $Game "movies\$n.bik"; $mp4 = Join-Path $Out ($n.ToLower() + '.mp4')
  if (-not (Test-Path $bik)) { "  $n : not in this game"; continue }
  if (Test-Path $mp4) { continue }
  $wav = Join-Path $env:TEMP "kotordmc_$PID.wav"; $tmp = Join-Path $Out ($n.ToLower() + '.part.mp4')
  try {
    & $Vg -o $wav $bik | Out-Null
    $r = [BinkMovie]::Convert($bik, $wav, $tmp)
    Move-Item -Force $tmp $mp4
    "  movie $i/$($list.Count) ${n}: $r, $([Math]::Round((Get-Item $mp4).Length / 1MB, 1)) MB"
  } catch { $bad++; "  movie ${n} FAILED: $($_.Exception.InnerException.Message) $($_.Exception.Message)"; Remove-Item -Force -ErrorAction SilentlyContinue $tmp }
  Remove-Item -Force -ErrorAction SilentlyContinue $wav
}
exit $(if ($bad -and $bad -eq $list.Count) { 1 } else { 0 })
