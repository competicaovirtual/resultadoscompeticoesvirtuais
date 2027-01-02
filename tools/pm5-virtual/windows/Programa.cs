using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Pm5Virtual;

static class Programa
{
    [STAThread]
    static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        // --teste <arquivo>: abre, toca em Ligar, grava o que a tela mostra e fecha (usado para conferir o programa pronto)
        Application.Run(new Janela(args is ["--teste", var arq] ? arq : null));
    }
}

/// <summary>Mostra a tela do PM5 virtual (app.html, a mesma do tablet) e faz a ponte dela com o Bluetooth do Windows.</summary>
class Janela : Form
{
    const string Endereco = "https://pm5.example/";   // domínio reservado: nada sai para a internet, tudo vem de dentro do programa
    readonly WebView2 web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(10, 15, 13) };
    readonly Painel painel;
    readonly string? teste;

    public Janela(string? teste)
    {
        this.teste = teste;
        Text = "PM5 Virtual"; ClientSize = new Size(1120, 720); MinimumSize = new Size(480, 560); StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(10, 15, 13); Icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath!);
        Controls.Add(web);
        painel = new Painel(ParaTela);
        Load += async (_, _) => await Abre();
        FormClosed += (_, _) => painel.Desliga();
    }

    async Task Abre()
    {
        try
        {
            var pasta = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PM5 Virtual");
            // a remada não pode parar quando a janela fica coberta ou minimizada
            var op = new CoreWebView2EnvironmentOptions("--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion");
            await web.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null, pasta, op));
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(this, "Falta o componente WebView2 da Microsoft, que já vem no Windows 11. Instale o \"WebView2 Runtime\" pelo site da Microsoft e abra de novo.", "PM5 Virtual", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            Close(); return;
        }
        var c = web.CoreWebView2;
        c.Settings.AreDevToolsEnabled = false; c.Settings.AreDefaultContextMenusEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsZoomControlEnabled = true;
        c.AddWebResourceRequestedFilter(Endereco + "*", CoreWebView2WebResourceContext.All);
        c.WebResourceRequested += (_, e) =>
        {
            var nome = new Uri(e.Request.Uri).AbsolutePath.TrimStart('/');
            var s = nome is "app.html" or "pm5.js" ? typeof(Janela).Assembly.GetManifestResourceStream(nome) : null;
            e.Response = s is null ? c.Environment.CreateWebResourceResponse(null, 404, "Not Found", "") : c.Environment.CreateWebResourceResponse(s, 200, "OK", "Content-Type: " + (nome.EndsWith(".js") ? "text/javascript" : "text/html") + "; charset=utf-8");
        };
        c.WebMessageReceived += async (_, e) => await DaTela(e.TryGetWebMessageAsString());
        if (teste is not null) c.NavigationCompleted += async (_, _) => await Confere();
        c.Navigate(Endereco + "app.html");
    }

    async Task DaTela(string s)
    {
        using var d = JsonDocument.Parse(s); var o = d.RootElement;
        switch (o.GetProperty("t").GetString())
        {
            case "liga": await painel.Liga(o.Clone()); break;
            case "desliga": painel.Desliga(); ParaTela(new { t = "estado", e = "desligado" }); break;
            case "avisa": painel.Avisa(o.GetProperty("c").GetString()!, Convert.FromHexString(o.GetProperty("h").GetString()!)); break;
        }
    }

    /* os eventos do Bluetooth chegam em outras linhas de execução */
    void ParaTela(object o)
    {
        if (IsDisposed || !IsHandleCreated) return;
        BeginInvoke(async () => { if (!IsDisposed && web.CoreWebView2 is { } c) try { await c.ExecuteScriptAsync($"nativo({JsonSerializer.Serialize(o)})"); } catch (Exception e) when (e is InvalidOperationException or ObjectDisposedException) { } });
    }

    async Task Confere()
    {
        await web.CoreWebView2.ExecuteScriptAsync("document.getElementById('liga').click();document.getElementById('rema').click()");
        await Task.Delay(6000);
        var r = await web.CoreWebView2.ExecuteScriptAsync("({nome:document.getElementById('nome').textContent,bluetooth:document.getElementById('bte').textContent,aviso:document.getElementById('btm').textContent,metros:+document.getElementById('d').textContent,guardado:!!localStorage.pm5})");
        File.WriteAllText(teste!, r); Close();
    }
}
