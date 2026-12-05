"use strict";
const { spawn } = require("node:child_process");

// Long-lived PowerShell that prints one JSON line each time the foreground app (process) changes.
const SCRIPT = `
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Text;
public class FG { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern int GetWindowThreadProcessId(IntPtr h, out int pid);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n); }
"@
$last = ""
while ($true) {
  $h = [FG]::GetForegroundWindow(); $procId = 0
  [void][FG]::GetWindowThreadProcessId($h, [ref]$procId)
  $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
  if ($p -and $p.ProcessName -ne $last) {
    $last = $p.ProcessName
    $sb = New-Object System.Text.StringBuilder 256
    [void][FG]::GetWindowText($h, $sb, 256)
    [Console]::Out.WriteLine((@{ proc = $p.ProcessName; title = $sb.ToString() } | ConvertTo-Json -Compress))
  }
  Start-Sleep -Milliseconds 1000
}`;

function watchFocus(onChange) {
  const ps = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(SCRIPT, "utf16le").toString("base64")], { windowsHide: true });
  let buf = "";
  ps.stdout.on("data", (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      try { onChange(JSON.parse(line)); } catch { /* ignore noise */ }
    }
  });
  return () => ps.kill();
}

module.exports = { watchFocus };
