using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Management;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("ColorCRM")]
[assembly: AssemblyProduct("ColorCRM")]
[assembly: AssemblyDescription("Личная CRM колориста")]
[assembly: AssemblyVersion("1.2.0.0")]
[assembly: AssemblyFileVersion("1.2.0.0")]

static class Program
{
    private const int StartupTimeoutMs = 40000;
    private const int BrowserStartTimeoutMs = 20000;
    private const int MonitorIntervalMs = 1000;
    private const int MissesToConsiderClosed = 3;
    /// <summary>Сколько ждём checkpoint перед принудительным завершением процесса.</summary>
    private const int ShutdownTimeoutMs = 8000;

    private static readonly object LogLock = new object();
    private static string _logPath;
    /// <summary>Секрет для /api/shutdown: только лаунчер может просить сохранить WAL.</summary>
    private static string _shutdownToken;

    [STAThread]
    private static int Main(string[] args)
    {
        string root = AppDomain.CurrentDomain.BaseDirectory;
        string nodePath = Path.Combine(root, "runtime", "node.exe");
        string appDir = Path.Combine(root, "app");
        string serverPath = Path.Combine(appDir, "server.js");
        string dataDir = Path.Combine(root, "data");
        string logDir = Path.Combine(dataDir, "logs");
        string pidFile = Path.Combine(dataDir, "runtime.pid");
        string portFile = Path.Combine(dataDir, "runtime.port");
        string urlFile = Path.Combine(dataDir, "runtime.url");

        try
        {
            Directory.CreateDirectory(dataDir);
            Directory.CreateDirectory(logDir);
        }
        catch (Exception ex)
        {
            ShowError("Не удалось создать папку данных:\n" + dataDir + "\n\n" + ex.Message);
            return 1;
        }

        _logPath = Path.Combine(logDir, "launcher.log");
        try
        {
            FileInfo logInfo = new FileInfo(_logPath);
            if (logInfo.Exists && logInfo.Length > 2 * 1024 * 1024) File.Delete(_logPath);
        }
        catch { }

        Log("=== Запуск. Папка: " + root + " ===");

        string missing = CheckLayout(root, nodePath, serverPath);
        if (missing != null)
        {
            Log("Не хватает файлов: " + missing);
            ShowError("Папка приложения неполная.\n\nНе найдено: " + missing
                + "\n\nСкопируйте папку ColorCRM целиком, не по частям.");
            return 1;
        }

        bool createdNew;
        Mutex mutex = new Mutex(true, "Local\\ColorCRM.Launcher", out createdNew);
        if (!createdNew)
        {
            Log("Уже запущен другой экземпляр.");
            MessageBox.Show("ColorCRM уже запущен.\n\nНайдите окно приложения на панели задач.",
                "ColorCRM", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return 0;
        }

        TryCleanupStale(pidFile, portFile, urlFile, nodePath);

        _shutdownToken = Guid.NewGuid().ToString("N");

        Process server = null;
        string url = null;
        try
        {
            int port = 0;

            for (int attempt = 1; attempt <= 2 && url == null; attempt += 1)
            {
                port = FindFreePort();
                Log("Попытка " + attempt + ". Порт: " + port);

                server = StartServer(nodePath, serverPath, appDir, dataDir, port);
                File.WriteAllText(pidFile, server.Id.ToString());
                File.WriteAllText(portFile, port.ToString());

                string candidate = "http://127.0.0.1:" + port;
                if (WaitForServer(candidate, StartupTimeoutMs))
                {
                    url = candidate;
                    break;
                }

                Log("Сервер не ответил за " + (StartupTimeoutMs / 1000) + " с.");
                KillTree(server);
                server = null;
                Thread.Sleep(700);
            }

            if (url == null)
            {
                ShowError("Сервер не запустился.\n\n" + LogTail(25) + "\n\nПолный лог:\n" + _logPath);
                return 1;
            }

            File.WriteAllText(urlFile, url);
            Log("Сервер готов: " + url);

            string browser = FindBrowser();
            if (browser == null)
            {
                Log("Не найден Edge/Chrome.");
                ShowError("Не найден Microsoft Edge или Google Chrome.\n\nУстановите Edge — без него приложение не сможет открыть окно.");
                return 1;
            }
            Log("Браузер: " + browser);

            string profileDir = Path.Combine(dataDir, "browser");
            LaunchBrowser(browser, url, profileDir);

            // Окно должно появиться. Если сервер умер в первые секунды — честно сообщаем,
            // вместо того чтобы оставить пользователя со страницей ERR_CONNECTION_REFUSED.
            DateTime launchedAt = DateTime.UtcNow;
            if (!WaitForBrowserWindow(profileDir, BrowserStartTimeoutMs))
            {
                if (server.HasExited)
                {
                    Log("Сервер завершился сразу после запуска окна.");
                    ShowError("Сервер остановился сразу после запуска.\n\n" + LogTail(25)
                        + "\n\nПолный лог:\n" + _logPath);
                }
                else
                {
                    Log("Окно не появилось за " + (BrowserStartTimeoutMs / 1000) + " с.");
                    ShowError("Окно приложения не открылось.\n\nПроверьте, что установлен Microsoft Edge.\n\n" + LogTail(15));
                }
                return 1;
            }

            Thread.Sleep(1500);
            if (server.HasExited || !Ping(url))
            {
                Log("Сервер не отвечает после открытия окна.");
                ShowError("Сервер перестал отвечать сразу после открытия окна.\n\n" + LogTail(25)
                    + "\n\nПолный лог:\n" + _logPath);
                return 1;
            }

            Log("Окно открыто, следим за состоянием.");

            int misses = 0;
            while (true)
            {
                Thread.Sleep(MonitorIntervalMs);

                if (server.HasExited)
                {
                    Log("Сервер завершился неожиданно. Код: " + SafeExitCode(server));
                    ShowError("Сервер остановился.\n\n" + LogTail(25)
                        + "\n\nПолный лог:\n" + _logPath);
                    return 1;
                }

                if (WindowIsOpen(profileDir))
                {
                    misses = 0;
                    continue;
                }

                // Даём окну время появиться после старта, чтобы не принять
                // ещё не созданный процесс за закрытое окно.
                if ((DateTime.UtcNow - launchedAt).TotalMilliseconds < 3000)
                {
                    continue;
                }

                misses += 1;
                if (misses >= MissesToConsiderClosed)
                {
                    Log("Окно закрыто, останавливаем сервер.");
                    return 0;
                }
            }
        }
        catch (Exception ex)
        {
            Log("Ошибка: " + ex);
            ShowError("Ошибка запуска ColorCRM.\n\n" + ex.Message + "\n\nЛог: " + _logPath);
            return 1;
        }
        finally
        {
            // Перед принудительным завершением просим сервер перенести данные
            // из WAL в основной файл базы. Иначе после работы в `crm.db` почти
            // ничего нет, а вся история — в `crm.db-wal`, и копирование папки
            // теряет данные.
            RequestShutdown(url);

            KillTree(server);
            TryDelete(pidFile);
            TryDelete(portFile);
            TryDelete(urlFile);
            GC.KeepAlive(mutex);
        }
    }

    private static string CheckLayout(string root, string nodePath, string serverPath)
    {
        string[] required = new string[]
        {
            nodePath,
            serverPath,
            Path.Combine(root, "app", ".next"),
            Path.Combine(root, "app", "node_modules", "better-sqlite3"),
            Path.Combine(root, "app", "drizzle")
        };

        foreach (string path in required)
        {
            bool exists = Directory.Exists(path) || File.Exists(path);
            if (!exists) return path;
        }
        return null;
    }

    private static Process StartServer(string nodePath, string serverPath, string appDir, string dataDir, int port)
    {
        ProcessStartInfo psi = new ProcessStartInfo();
        psi.FileName = nodePath;
        psi.Arguments = "\"" + serverPath + "\"";
        psi.WorkingDirectory = appDir;
        psi.UseShellExecute = false;
        psi.CreateNoWindow = true;
        psi.RedirectStandardOutput = true;
        psi.RedirectStandardError = true;
        psi.StandardOutputEncoding = Encoding.UTF8;
        psi.StandardErrorEncoding = Encoding.UTF8;
        psi.EnvironmentVariables["PORT"] = port.ToString();
        psi.EnvironmentVariables["HOSTNAME"] = "127.0.0.1";
        psi.EnvironmentVariables["CRM_DATA_DIR"] = dataDir;
        psi.EnvironmentVariables["CRM_SHUTDOWN_TOKEN"] = _shutdownToken;
        psi.EnvironmentVariables["NODE_ENV"] = "production";
        psi.EnvironmentVariables["NEXT_TELEMETRY_DISABLED"] = "1";

        Process server = new Process();
        server.StartInfo = psi;
        server.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e)
        {
            if (e.Data != null) Log("[server] " + e.Data);
        };
        server.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e)
        {
            if (e.Data != null) Log("[server:err] " + e.Data);
        };
        server.Start();
        server.BeginOutputReadLine();
        server.BeginErrorReadLine();
        return server;
    }

    private static bool WaitForServer(string url, int timeoutMs)
    {
        DateTime deadline = DateTime.UtcNow.AddMilliseconds(timeoutMs);
        while (DateTime.UtcNow < deadline)
        {
            if (Ping(url)) return true;
            Thread.Sleep(350);
        }
        return false;
    }

    /// <summary>
    /// Просит сервер сделать checkpoint WAL перед остановкой. Ждёт ответа
    /// ограниченное время и никогда не бросает исключений: это последний шаг
    /// перед завершением, сбой здесь не должен мешать закрытию приложения.
    /// </summary>
    private static void RequestShutdown(string url)
    {
        if (string.IsNullOrEmpty(url) || string.IsNullOrEmpty(_shutdownToken)) return;

        try
        {
            HttpWebRequest request = (HttpWebRequest)WebRequest.Create(url + "/api/shutdown");
            request.Method = "POST";
            request.Proxy = null;
            request.Timeout = ShutdownTimeoutMs;
            request.ReadWriteTimeout = ShutdownTimeoutMs;
            request.ContentLength = 0;
            request.Headers.Add("x-crm-token", _shutdownToken);

            using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
            {
                Log("Checkpoint перед выходом: " + (int)response.StatusCode);
            }
        }
        catch (Exception ex)
        {
            Log("Checkpoint перед выходом не удался: " + ex.Message);
        }
    }

    private static bool Ping(string url)
    {
        try
        {
            HttpWebRequest request = (HttpWebRequest)WebRequest.Create(url + "/");
            request.Proxy = null;
            request.Timeout = 1500;
            request.ReadWriteTimeout = 1500;
            using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
            {
                return (int)response.StatusCode == 200;
            }
        }
        catch
        {
            return false;
        }
    }

    private static void LaunchBrowser(string browser, string url, string profileDir)
    {
        ProcessStartInfo bpsi = new ProcessStartInfo();
        bpsi.FileName = browser;
        bpsi.Arguments = "--app=" + url
            + " --user-data-dir=\"" + profileDir + "\""
            + " --no-first-run --no-default-browser-check"
            + " --disable-background-mode --disable-sync --disable-component-update"
            + " --hide-crash-restore-bubble"
            + " --window-size=1400,900";
        bpsi.WorkingDirectory = Path.GetDirectoryName(browser);
        bpsi.UseShellExecute = false;
        Process.Start(bpsi);
    }

    /// <summary>
    /// Процессы браузера, запущенные с нашим профилем. Не опираемся на хэндл,
    /// который вернул Process.Start: Edge может передать окно уже работающему
    /// экземпляру и завершиться, и тогда хэндл «умирает» вместе с живым окном.
    /// </summary>
    private static List<int> FindBrowserProcesses(string profileDir)
    {
        List<int> result = new List<int>();
        string[] names = new string[] { "msedge.exe", "chrome.exe" };

        foreach (string name in names)
        {
            try
            {
                using (ManagementObjectSearcher searcher = new ManagementObjectSearcher(
                    "SELECT ProcessId, CommandLine FROM Win32_Process WHERE Name = '" + name + "'"))
                using (ManagementObjectCollection items = searcher.Get())
                {
                    foreach (ManagementBaseObject item in items)
                    {
                        object commandLine = item["CommandLine"];
                        if (commandLine == null) continue;
                        if (commandLine.ToString().IndexOf(profileDir, StringComparison.OrdinalIgnoreCase) < 0) continue;

                        object pidValue = item["ProcessId"];
                        if (pidValue == null) continue;
                        result.Add(Convert.ToInt32(pidValue));
                    }
                }
            }
            catch (Exception ex)
            {
                Log("WMI недоступен: " + ex.Message);
                return result;
            }
        }
        return result;
    }

    private static bool WaitForBrowserWindow(string profileDir, int timeoutMs)
    {
        DateTime deadline = DateTime.UtcNow.AddMilliseconds(timeoutMs);
        while (DateTime.UtcNow < deadline)
        {
            if (WindowIsOpen(profileDir)) return true;
            Thread.Sleep(400);
        }
        return false;
    }

    private static bool WindowIsOpen(string profileDir)
    {
        foreach (int pid in FindBrowserProcesses(profileDir))
        {
            try
            {
                using (Process process = Process.GetProcessById(pid))
                {
                    if (!process.HasExited && process.MainWindowHandle != IntPtr.Zero) return true;
                }
            }
            catch { }
        }
        return false;
    }

    private static int FindFreePort()
    {
        TcpListener listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        int port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();
        return port;
    }

    private static string FindBrowser()
    {
        string[] candidates = new string[]
        {
            Path.Combine(ProgramFilesX86(), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(ProgramFiles(), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(LocalAppData(), "Microsoft", "Edge", "Application", "msedge.exe"),
            Path.Combine(ProgramFiles(), "Google", "Chrome", "Application", "chrome.exe"),
            Path.Combine(ProgramFilesX86(), "Google", "Chrome", "Application", "chrome.exe"),
            Path.Combine(LocalAppData(), "Google", "Chrome", "Application", "chrome.exe")
        };

        foreach (string path in candidates)
        {
            if (!string.IsNullOrEmpty(path) && File.Exists(path)) return path;
        }

        string fromRegistry = ReadAppPath("msedge.exe");
        if (fromRegistry != null) return fromRegistry;
        return ReadAppPath("chrome.exe");
    }

    private static string ReadAppPath(string exeName)
    {
        string[] keys = new string[]
        {
            @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exeName,
            @"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\" + exeName
        };
        RegistryKey[] roots = new RegistryKey[] { Registry.CurrentUser, Registry.LocalMachine };

        foreach (RegistryKey root in roots)
        {
            foreach (string keyName in keys)
            {
                try
                {
                    using (RegistryKey key = root.OpenSubKey(keyName))
                    {
                        if (key == null) continue;
                        string value = key.GetValue(null) as string;
                        if (!string.IsNullOrEmpty(value) && File.Exists(value)) return value;
                    }
                }
                catch { }
            }
        }
        return null;
    }

    private static string ProgramFiles()
    {
        string value = Environment.GetEnvironmentVariable("ProgramFiles");
        return value ?? "";
    }

    private static string ProgramFilesX86()
    {
        string value = Environment.GetEnvironmentVariable("ProgramFiles(x86)");
        if (string.IsNullOrEmpty(value)) value = Environment.GetEnvironmentVariable("ProgramFiles");
        return value ?? "";
    }

    private static string LocalAppData()
    {
        return Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
    }

    private static void TryCleanupStale(string pidFile, string portFile, string urlFile, string nodePath)
    {
        try
        {
            if (!File.Exists(pidFile)) return;

            string text = File.ReadAllText(pidFile).Trim();
            int pid;
            if (int.TryParse(text, out pid))
            {
                try
                {
                    using (Process stale = Process.GetProcessById(pid))
                    {
                        string fileName = null;
                        try { fileName = stale.MainModule.FileName; } catch { }
                        if (fileName != null && string.Equals(fileName, nodePath, StringComparison.OrdinalIgnoreCase))
                        {
                            Log("Останавливаем старый процесс " + pid + ".");
                            KillTree(stale);
                        }
                        else
                        {
                            Log("PID " + pid + " уже занят другим процессом, не трогаем.");
                        }
                    }
                }
                catch { }
            }

            TryDelete(pidFile);
            TryDelete(portFile);
            TryDelete(urlFile);
        }
        catch { }
    }

    private static void KillTree(Process process)
    {
        if (process == null) return;
        try
        {
            if (process.HasExited) return;

            ProcessStartInfo psi = new ProcessStartInfo();
            psi.FileName = "taskkill";
            psi.Arguments = "/PID " + process.Id + " /T /F";
            psi.UseShellExecute = false;
            psi.CreateNoWindow = true;
            using (Process killer = Process.Start(psi))
            {
                if (killer != null) killer.WaitForExit(5000);
            }
            if (!process.HasExited) process.Kill();
        }
        catch { }
    }

    private static string SafeExitCode(Process process)
    {
        try { return process.ExitCode.ToString(); } catch { return "?"; }
    }

    private static void TryDelete(string path)
    {
        try { if (File.Exists(path)) File.Delete(path); } catch { }
    }

    private static string LogTail(int lines)
    {
        try
        {
            string[] all = File.ReadAllLines(_logPath);
            int start = Math.Max(0, all.Length - lines);
            StringBuilder builder = new StringBuilder();
            builder.AppendLine("Последние строки лога:");
            for (int i = start; i < all.Length; i += 1)
            {
                builder.AppendLine(all[i]);
            }
            return builder.ToString();
        }
        catch
        {
            return "Лог недоступен.";
        }
    }

    private static void ShowError(string message)
    {
        MessageBox.Show(message, "ColorCRM", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }

    private static void Log(string message)
    {
        try
        {
            lock (LogLock)
            {
                File.AppendAllText(_logPath, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + message + Environment.NewLine);
            }
        }
        catch { }
    }
}
