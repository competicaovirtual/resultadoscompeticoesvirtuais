using System.Collections.Concurrent;
using System.Runtime.InteropServices.WindowsRuntime;
using System.Text.Json;
using Windows.Devices.Bluetooth;
using Windows.Devices.Bluetooth.GenericAttributeProfile;
using Windows.Devices.Radios;
using Windows.Storage.Streams;

namespace Pm5Virtual;

/// <summary>O lado Bluetooth: publica os serviços que a tela mandar e leva os pacotes de um lado ao outro.
/// O Windows não deixa escolher o nome anunciado: na lista do outro aparelho aparece o nome do computador.</summary>
class Painel(Action<object> tela)
{
    sealed class Ligacao
    {
        public readonly List<GattServiceProvider> Servicos = [];
        public readonly ConcurrentDictionary<string, GattLocalCharacteristic> Cars = new();
        public readonly ConcurrentDictionary<string, byte[]> Valores = new();
        public readonly Queue<(string c, byte[] v)> Fila = new();
        public bool Enviando; public volatile bool Fim; public int Conectados;
    }
    Ligacao? atual;

    void Erro(string msg) { Desliga(); tela(new { t = "estado", e = "erro", msg }); }

    public async Task Liga(JsonElement p)
    {
        Desliga(); var l = atual = new Ligacao();
        try
        {
            var a = await BluetoothAdapter.GetDefaultAsync();
            if (l.Fim) return;
            if (a is null) { Erro("Este computador não tem Bluetooth, ou ele está desligado. Ligue o Bluetooth nas configurações do Windows e tente de novo."); return; }
            if (!a.IsLowEnergySupported || !a.IsPeripheralRoleSupported) { Erro("O Bluetooth deste computador não consegue se passar por um painel. Use o aplicativo do tablet ou um adaptador Bluetooth 5 por USB."); return; }
            if (await a.GetRadioAsync() is { State: not RadioState.On }) { Erro("O Bluetooth do computador está desligado."); return; }
            foreach (var s in p.GetProperty("servicos").EnumerateArray())
            {
                var r = await GattServiceProvider.CreateAsync(Guid.Parse(s.GetProperty("u").GetString()!));
                if (l.Fim) return;
                if (r.Error != BluetoothError.Success) { Erro($"O Windows recusou um dos serviços do painel ({r.Error})."); return; }
                l.Servicos.Add(r.ServiceProvider);
                foreach (var c in s.GetProperty("c").EnumerateArray()) if (!await Cria(l, r.ServiceProvider.Service, c)) return;
            }
            var principal = l.Servicos[0];
            principal.AdvertisementStatusChanged += (_, e) =>
            {
                if (l.Fim) return;
                if (e.Status is GattServiceProviderAdvertisementStatus.Started or GattServiceProviderAdvertisementStatus.StartedWithoutAllAdvertisementData) tela(new { t = "estado", e = "anunciando", nome = Environment.MachineName });
                else if (e.Status == GattServiceProviderAdvertisementStatus.Aborted) tela(new { t = "estado", e = "erro", msg = $"O Windows interrompeu o anúncio Bluetooth ({e.Error}). Desligue e ligue o Bluetooth e tente de novo." });
            };
            // só o identificador principal da Concept2 cabe no anúncio; os outros serviços aparecem depois de conectar
            foreach (var s in Enumerable.Reverse(l.Servicos)) s.StartAdvertising(new GattServiceProviderAdvertisingParameters { IsConnectable = true, IsDiscoverable = s == principal });
        }
        catch (Exception e) when (!l.Fim) { Erro("Não foi possível ligar: " + e.Message); }
        catch { /* desligado no meio do caminho */ }
    }

    async Task<bool> Cria(Ligacao l, GattLocalService s, JsonElement c)
    {
        string cod = c.GetProperty("c").GetString()!, pr = c.GetProperty("p").GetString()!;
        var k = new GattLocalCharacteristicParameters { ReadProtectionLevel = GattProtectionLevel.Plain, WriteProtectionLevel = GattProtectionLevel.Plain };
        if (pr.Contains('r')) k.CharacteristicProperties |= GattCharacteristicProperties.Read;
        if (pr.Contains('w')) k.CharacteristicProperties |= GattCharacteristicProperties.Write | GattCharacteristicProperties.WriteWithoutResponse;
        if (pr.Contains('n')) k.CharacteristicProperties |= GattCharacteristicProperties.Notify;
        var r = await s.CreateCharacteristicAsync(Guid.Parse(c.GetProperty("u").GetString()!), k);
        if (l.Fim) return false;
        if (r.Error != BluetoothError.Success) { Erro($"O Windows recusou um dos dados do painel ({r.Error})."); return false; }
        var g = r.Characteristic; l.Cars[cod] = g; l.Valores[cod] = Convert.FromHexString(c.GetProperty("v").GetString()!);
        g.ReadRequested += async (_, e) =>
        {
            using var d = e.GetDeferral();
            try { if (await e.GetRequestAsync() is { } q) { var v = l.Valores[cod]; q.RespondWithValue(v.AsSpan(Math.Min((int)q.Offset, v.Length)).ToArray().AsBuffer()); } } catch (Exception) { /* quem pediu já saiu */ }
        };
        g.WriteRequested += async (_, e) =>
        {
            using var d = e.GetDeferral();
            try
            {
                if (await e.GetRequestAsync() is not { } q) return;
                var v = q.Value.ToArray(); if (cod == "34") l.Valores[cod] = v;
                if (q.Option == GattWriteOption.WriteWithResponse) q.Respond();
                if (!l.Fim) tela(new { t = "escrita", c = cod, h = Convert.ToHexString(v).ToLowerInvariant() });
            }
            catch (Exception) { /* quem pediu já saiu */ }
        };
        g.SubscribedClientsChanged += (_, _) =>
        {
            if (l.Fim) return;
            var n = l.Cars.Values.SelectMany(x => x.SubscribedClients).Select(x => x.Session.DeviceId.Id).Distinct().Count();
            if (Interlocked.Exchange(ref l.Conectados, n) != n) tela(new { t = "conexao", n });
        };
        return true;
    }

    /* chamado sempre na linha da janela; um aviso de cada vez */
    public async void Avisa(string c, byte[] v)
    {
        if (atual is not { } l || !l.Cars.TryGetValue(c, out var car)) return;
        l.Valores[c] = v; if (car.SubscribedClients.Count == 0) return;
        if (c is "31" or "32" or "33" && l.Fila.Any(x => x.c == c)) { var resto = l.Fila.Where(x => x.c != c).ToArray(); l.Fila.Clear(); foreach (var x in resto) l.Fila.Enqueue(x); }   // só o mais novo interessa
        l.Fila.Enqueue((c, v)); if (l.Enviando) return;
        l.Enviando = true;
        try { while (!l.Fim && l.Fila.TryDequeue(out var x)) try { await l.Cars[x.c].NotifyValueAsync(x.v.AsBuffer()).AsTask().WaitAsync(TimeSpan.FromSeconds(2)); } catch (Exception) { /* conexão perdida: segue para o próximo */ } }
        finally { l.Enviando = false; }
    }

    public void Desliga()
    {
        if (atual is not { } l) return;
        atual = null; l.Fim = true;
        foreach (var s in l.Servicos) try { s.StopAdvertising(); } catch (Exception) { /* já estava parado */ }
    }
}
