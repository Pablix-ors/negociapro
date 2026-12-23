using System;
using System.Diagnostics;
using System.IO;
using System.Net;

class HostProLauncher {
    static void Main() {
        Console.Title = "HostPro Agente Local + Tunel HTTPS (Firebird)";
        string baseDir = AppDomain.CurrentDomain.BaseDirectory;
        Directory.SetCurrentDirectory(baseDir);

        Console.WriteLine("========================================================");
        Console.WriteLine("  HostPro Agente Local - Ponte Firebird (Porta 3055)");
        Console.WriteLine("========================================================");

        ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; // TLS 1.2

        string agentDir = Path.Combine(baseDir, "agent-local");
        if (!Directory.Exists(agentDir)) Directory.CreateDirectory(agentDir);

        string agentScript = Path.Combine(agentDir, "hostpro-agent.mjs");
        if (!File.Exists(agentScript)) {
            Console.WriteLine("Baixando hostpro-agent.mjs...");
            using (var wc = new WebClient()) {
                wc.DownloadFile("https://negociapro.app-br.workers.dev/hostpro-agent.mjs", agentScript);
            }
        }

        string fbDir = Path.Combine(baseDir, "node_modules", "node-firebird");
        if (!Directory.Exists(fbDir)) {
            Console.WriteLine("Instalando driver Firebird e JSZip...");
            var npm = Process.Start(new ProcessStartInfo("cmd.exe", "/c npm install --no-save --silent node-firebird jszip") {
                UseShellExecute = false
            });
            npm.WaitForExit();
        }

        string cfExe = Path.Combine(agentDir, "cloudflared.exe");
        if (!File.Exists(cfExe)) {
            Console.WriteLine("Baixando Cloudflare Tunnel (cloudflared.exe)...");
            using (var wc = new WebClient()) {
                wc.DownloadFile("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe", cfExe);
            }
        }

        Console.WriteLine("\n1) Iniciando servidor local do Firebird (porta 3055)...");
        Process.Start(new ProcessStartInfo("cmd.exe", "/k node \"" + agentScript + "\"") {
            UseShellExecute = true,
            WorkingDirectory = baseDir
        });

        System.Threading.Thread.Sleep(2000);
        Console.WriteLine("2) Abrindo Tunel HTTPS (copie a URL https://...trycloudflare.com e cole no site!)");
        Console.WriteLine("========================================================");

        var tun = Process.Start(new ProcessStartInfo(cfExe, "tunnel --url http://127.0.0.1:3055") {
            UseShellExecute = false,
            WorkingDirectory = baseDir
        });
        tun.WaitForExit();
    }
}
