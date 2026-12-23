using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("HostPro Agente Local")]
[assembly: AssemblyDescription("Ponte local segura entre o navegador e o Firebird HOST.FDB")]
[assembly: AssemblyCompany("HostPro Tecnologia")]
[assembly: AssemblyProduct("HostPro Gestão & Relatórios")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

class HostProTrayApp : Form {
    private NotifyIcon trayIcon;
    private ToolStripMenuItem statusItem;
    private ToolStripMenuItem copyUrlItem;
    private Process agentProc;
    private Process tunnelProc;
    private string currentTunnelUrl = "";
    private readonly string baseDir;

    [STAThread]
    static void Main() {
        bool createdNew;
        using (var mutex = new Mutex(true, "HostProAgenteLocalSingleton", out createdNew)) {
            if (!createdNew) {
                MessageBox.Show("O HostPro Agente já está rodando em segundo plano (ícone perto do relógio).", "HostPro Agente", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new HostProTrayApp());
        }
    }

    public HostProTrayApp() {
        baseDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "HostProAgente"
        );
        if (!Directory.Exists(baseDir)) Directory.CreateDirectory(baseDir);
        Directory.SetCurrentDirectory(baseDir);

        this.ShowInTaskbar = false;
        this.WindowState = FormWindowState.Minimized;
        this.Visible = false;

        statusItem = new ToolStripMenuItem("Iniciando HostPro Agente...");
        statusItem.Enabled = false;

        copyUrlItem = new ToolStripMenuItem("Copiar URL do Túnel HTTPS");
        copyUrlItem.Enabled = false;
        copyUrlItem.Click += (s, e) => {
            if (!string.IsNullOrEmpty(currentTunnelUrl)) {
                Clipboard.SetText(currentTunnelUrl);
                trayIcon.ShowBalloonTip(3000, "URL Copiada", currentTunnelUrl + "\nCole em Banco HOST.FDB > Ponte Agente Local.", ToolTipIcon.Info);
            }
        };

        var openSiteItem = new ToolStripMenuItem("Abrir HostPro no Navegador");
        openSiteItem.Click += (s, e) => Process.Start("https://negociapro.app-br.workers.dev/host-config");

        var exitItem = new ToolStripMenuItem("Encerrar Agente");
        exitItem.Click += (s, e) => {
            StopProcesses();
            trayIcon.Visible = false;
            Application.Exit();
        };

        var menu = new ContextMenuStrip();
        menu.Items.Add(statusItem);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(copyUrlItem);
        menu.Items.Add(openSiteItem);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(exitItem);

        Icon appIcon = SystemIcons.Application;
        try {
            appIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath) ?? SystemIcons.Application;
        } catch { }

        trayIcon = new NotifyIcon {
            Icon = appIcon,
            Text = "HostPro Agente (Segundo Plano)",
            ContextMenuStrip = menu,
            Visible = true
        };

        try {
            var _ensureHandle = this.Handle;
        } catch (Exception ex) {
            File.AppendAllText(Path.Combine(baseDir, "agent-error.log"), ex.ToString() + "\n");
        }

        trayIcon.DoubleClick += (s, e) => {
            if (!string.IsNullOrEmpty(currentTunnelUrl)) {
                try { Clipboard.SetText(currentTunnelUrl); } catch { }
                trayIcon.ShowBalloonTip(3000, "HostPro Agente Ativo", "URL copiada: " + currentTunnelUrl, ToolTipIcon.Info);
            }
        };

        new Thread(StartBackgroundServices) { IsBackground = true }.Start();
    }

    protected override void SetVisibleCore(bool value) {
        if (!this.IsHandleCreated) {
            CreateHandle();
        }
        base.SetVisibleCore(false);
    }

    private void StartBackgroundServices() {
        try {
            ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072;
            string agentDir = Path.Combine(baseDir, "agent-local");
            if (!Directory.Exists(agentDir)) Directory.CreateDirectory(agentDir);

            string agentScript = Path.Combine(agentDir, "hostpro-agent.mjs");
            if (!File.Exists(agentScript)) {
                UpdateStatus("Baixando agente...");
                using (var wc = new WebClient()) {
                    wc.Headers.Add("User-Agent", "HostProAgente/1.0");
                    wc.DownloadFile("https://negociapro.app-br.workers.dev/hostpro-agent.mjs", agentScript);
                }
            }

            string fbDir = Path.Combine(baseDir, "node_modules", "node-firebird");
            if (!Directory.Exists(fbDir)) {
                UpdateStatus("Instalando driver Firebird...");
                var npm = Process.Start(new ProcessStartInfo("cmd.exe", "/c npm install --no-save --silent node-firebird jszip") {
                    CreateNoWindow = true,
                    UseShellExecute = false,
                    WorkingDirectory = baseDir
                });
                npm.WaitForExit();
            }

            string cfExe = Path.Combine(agentDir, "cloudflared.exe");
            if (!File.Exists(cfExe)) {
                UpdateStatus("Baixando túnel HTTPS...");
                using (var wc = new WebClient()) {
                    wc.Headers.Add("User-Agent", "HostProAgente/1.0");
                    wc.DownloadFile("https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe", cfExe);
                }
            }

            var agentPsi = new ProcessStartInfo("node", "\"" + agentScript + "\"") {
                CreateNoWindow = true,
                UseShellExecute = false,
                WorkingDirectory = baseDir
            };
            agentPsi.EnvironmentVariables["HOSTPRO_NO_TUNNEL"] = "1";
            agentProc = Process.Start(agentPsi);

            Thread.Sleep(1500);
            UpdateStatus("Agente 3055 ativo • Abrindo túnel...");

            var tunPsi = new ProcessStartInfo(cfExe, "tunnel --url http://127.0.0.1:3055") {
                CreateNoWindow = true,
                UseShellExecute = false,
                RedirectStandardError = true,
                RedirectStandardOutput = true,
                WorkingDirectory = baseDir
            };
            tunnelProc = new Process { StartInfo = tunPsi };
            DataReceivedEventHandler onLine = (sender, args) => {
                if (string.IsNullOrEmpty(args.Data)) return;
                var m = Regex.Match(args.Data, @"https://[a-z0-9\-]+\.trycloudflare\.com", RegexOptions.IgnoreCase);
                if (m.Success && string.IsNullOrEmpty(currentTunnelUrl)) {
                    string candidateUrl = m.Value;
                    currentTunnelUrl = candidateUrl;
                    new Thread(() => {
                        bool ready = false;
                        for (int attempt = 0; attempt < 20; attempt++) {
                            try {
                                using (var wc = new WebClient()) {
                                    string resp = wc.DownloadString(candidateUrl + "/health");
                                    if (resp.Contains("hostpro-local")) {
                                        ready = true;
                                        break;
                                    }
                                }
                            } catch { }
                            Thread.Sleep(1000);
                        }
                        if (this.IsHandleCreated) {
                            this.BeginInvoke((Action)(() => {
                                if (ready) {
                                    statusItem.Text = "Conectado: " + candidateUrl;
                                    copyUrlItem.Enabled = true;
                                    try { Clipboard.SetText(candidateUrl); } catch { }
                                    trayIcon.ShowBalloonTip(5000, "HostPro Agente Pronto!", "Túnel HTTPS validado!\nConectando no navegador...", ToolTipIcon.Info);
                                    try {
                                        Process.Start("https://negociapro.app-br.workers.dev/host-config?agent=" + Uri.EscapeDataString(candidateUrl));
                                    } catch { }
                                } else {
                                    statusItem.Text = "Agente local ativo (http://127.0.0.1:3055)";
                                    copyUrlItem.Enabled = true;
                                    trayIcon.ShowBalloonTip(5000, "Túnel demorou a responder", "Usando ponte local http://127.0.0.1:3055.", ToolTipIcon.Warning);
                                }
                            }));
                        }
                    }) { IsBackground = true }.Start();
                }
            };
            tunnelProc.OutputDataReceived += onLine;
            tunnelProc.ErrorDataReceived += onLine;
            tunnelProc.Start();
            tunnelProc.BeginOutputReadLine();
            tunnelProc.BeginErrorReadLine();
        } catch (Exception ex) {
            try { File.AppendAllText(Path.Combine(baseDir, "agent-error.log"), DateTime.Now + " " + ex.ToString() + "\n"); } catch { }
            UpdateStatus("Erro: " + ex.Message);
            trayIcon.ShowBalloonTip(5000, "Erro no HostPro Agente", ex.Message, ToolTipIcon.Error);
        }
    }

    private void UpdateStatus(string text) {
        if (this.IsHandleCreated) {
            this.BeginInvoke((Action)(() => { statusItem.Text = text; }));
        }
    }

    private void StopProcesses() {
        try { if (tunnelProc != null && !tunnelProc.HasExited) tunnelProc.Kill(); } catch { }
        try { if (agentProc != null && !agentProc.HasExited) agentProc.Kill(); } catch { }
    }
}
