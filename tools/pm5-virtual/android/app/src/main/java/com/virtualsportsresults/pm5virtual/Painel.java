package com.virtualsportsresults.pm5virtual;

import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattServer;
import android.bluetooth.BluetoothGattServerCallback;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.BluetoothStatusCodes;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;
import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** O lado Bluetooth: publica os serviços que a tela mandar, anuncia o aparelho como "PM5 …" e leva os pacotes de um lado ao outro.
 *  Tudo roda na linha principal; os retornos do Android chegam em outra e são repassados para cá. */
@SuppressLint("MissingPermission")   // as permissões são pedidas em Tela antes de chamar liga()
class Painel {
    private static final UUID CCCD = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final class Aviso {
        final BluetoothDevice dev; final String c; final byte[] v;
        Aviso(BluetoothDevice dev, String c, byte[] v) { this.dev = dev; this.c = c; this.v = v; }
    }

    private final Handler h = new Handler(Looper.getMainLooper());
    private final Context contexto;
    private final BluetoothManager bm;
    private final SharedPreferences prefs;
    private final Consumer<JSONObject> tela;
    private final Map<String, BluetoothGattCharacteristic> cars = new HashMap<>();
    private final Map<UUID, String> curto = new HashMap<>();
    private final Map<String, byte[]> valores = new HashMap<>();
    private final Map<String, Set<BluetoothDevice>> inscritos = new HashMap<>();
    private final Set<BluetoothDevice> conectados = new HashSet<>();
    private final ArrayDeque<BluetoothGattService> aPublicar = new ArrayDeque<>();
    private final ArrayDeque<Aviso> fila = new ArrayDeque<>();
    private BluetoothGattServer srv;
    private BluetoothLeAdvertiser anuncio;
    private AdvertiseCallback retorno;
    private ParcelUuid principal;
    private boolean voando;
    private int vez;   // muda a cada ligar e desligar; retornos de uma vez anterior são ignorados

    Painel(Context c, Consumer<JSONObject> tela) {
        contexto = c;
        bm = c.getSystemService(BluetoothManager.class);
        prefs = c.getSharedPreferences("painel", Context.MODE_PRIVATE);
        this.tela = tela;
    }

    static byte[] bytes(String s) {
        byte[] b = new byte[s.length() / 2];
        for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(s.substring(2 * i, 2 * i + 2), 16);
        return b;
    }
    private static String hex(byte[] b) { StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x & 255)); return s.toString(); }

    private void diz(Object... kv) {
        try { JSONObject o = new JSONObject(); for (int i = 0; i < kv.length; i += 2) o.put((String) kv[i], kv[i + 1]); tela.accept(o); }
        catch (JSONException e) { throw new IllegalStateException(e); }
    }
    private void erro(String msg) { desliga(); diz("t", "estado", "e", "erro", "msg", msg); }

    void liga(JSONObject p) throws JSONException {
        desliga();
        final int esta = ++vez;
        BluetoothAdapter a = bm.getAdapter();
        anuncio = a.getBluetoothLeAdvertiser();
        if (anuncio == null) { erro("O Bluetooth deste aparelho não consegue se anunciar como painel. Use outro tablet ou celular."); return; }
        srv = bm.openGattServer(contexto, new Servidor(esta));
        if (srv == null) { erro("O Android não abriu o servidor Bluetooth. Desligue e ligue o Bluetooth e tente de novo."); return; }
        JSONArray ss = p.getJSONArray("servicos");
        for (int i = 0; i < ss.length(); i++) {
            JSONObject s = ss.getJSONObject(i);
            UUID u = UUID.fromString(s.getString("u"));
            if (i == 0) principal = new ParcelUuid(u);
            BluetoothGattService sv = new BluetoothGattService(u, BluetoothGattService.SERVICE_TYPE_PRIMARY);
            JSONArray cs = s.getJSONArray("c");
            for (int j = 0; j < cs.length(); j++) {
                JSONObject c = cs.getJSONObject(j);
                String cod = c.getString("c"), pr = c.getString("p");
                int prop = 0, perm = 0;
                if (pr.contains("r")) { prop |= BluetoothGattCharacteristic.PROPERTY_READ; perm |= BluetoothGattCharacteristic.PERMISSION_READ; }
                if (pr.contains("w")) { prop |= BluetoothGattCharacteristic.PROPERTY_WRITE | BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE; perm |= BluetoothGattCharacteristic.PERMISSION_WRITE; }
                if (pr.contains("n")) prop |= BluetoothGattCharacteristic.PROPERTY_NOTIFY;
                BluetoothGattCharacteristic g = new BluetoothGattCharacteristic(UUID.fromString(c.getString("u")), prop, perm);
                if (pr.contains("n")) g.addDescriptor(new BluetoothGattDescriptor(CCCD, BluetoothGattDescriptor.PERMISSION_READ | BluetoothGattDescriptor.PERMISSION_WRITE));
                sv.addCharacteristic(g);
                cars.put(cod, g); curto.put(g.getUuid(), cod); valores.put(cod, bytes(c.getString("v"))); inscritos.put(cod, new HashSet<>());
            }
            aPublicar.add(sv);
        }
        trocaNome(a, p.getString("nome"));
        publica();
        h.postDelayed(() -> { if (vez == esta && retorno == null) erro("O Bluetooth não respondeu. Desligue e ligue o Bluetooth do aparelho e tente de novo."); }, 12000);
    }

    /* um serviço de cada vez: o seguinte só depois da confirmação do anterior */
    private void publica() {
        BluetoothGattService s = aPublicar.poll();
        if (s != null) { if (!srv.addService(s)) erro("O Android recusou um dos serviços do painel."); return; }
        final int esta = vez;
        h.postDelayed(() -> { if (vez == esta) anuncia(); }, 800);   // tempo para o nome novo valer
    }

    private void anuncia() {
        final int esta = vez;
        AdvertiseSettings cfg = new AdvertiseSettings.Builder().setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY).setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH).setConnectable(true).setTimeout(0).build();
        // o identificador da Concept2 ocupa o anúncio quase todo; o nome vai na resposta à busca
        AdvertiseData um = new AdvertiseData.Builder().addServiceUuid(principal).build(), dois = new AdvertiseData.Builder().setIncludeDeviceName(true).build();
        retorno = new AdvertiseCallback() {
            @Override public void onStartSuccess(AdvertiseSettings s) { h.post(() -> { if (vez == esta) diz("t", "estado", "e", "anunciando"); }); }
            @Override public void onStartFailure(int cod) { h.post(() -> { if (vez == esta) erro(cod == ADVERTISE_FAILED_FEATURE_UNSUPPORTED ? "O Bluetooth deste aparelho não consegue se anunciar como painel." : "O anúncio Bluetooth falhou (código " + cod + "). Desligue e ligue o Bluetooth e tente de novo."); }); }
        };
        anuncio.startAdvertising(cfg, um, dois, retorno);
    }

    void desliga() {
        vez++;
        try {
            if (anuncio != null && retorno != null) anuncio.stopAdvertising(retorno);
            if (srv != null) { for (BluetoothDevice d : conectados) srv.cancelConnection(d); srv.close(); }
        } catch (RuntimeException e) { /* Bluetooth já desligado: não há o que encerrar */ }
        anuncio = null; retorno = null; srv = null; voando = false;
        cars.clear(); curto.clear(); valores.clear(); inscritos.clear(); conectados.clear(); aPublicar.clear(); fila.clear();
        devolveNome();
    }

    /* o nome anunciado é o do próprio tablet: troca enquanto o painel está ligado e devolve depois */
    private void trocaNome(BluetoothAdapter a, String nome) {
        String antes = a.getName();
        if (antes != null && !antes.startsWith("PM5 VIRT")) prefs.edit().putString("nome", antes).commit();
        a.setName(nome);
    }
    void devolveNome() {
        String antes = prefs.getString("nome", null);
        if (antes == null) return;
        try { BluetoothAdapter a = bm.getAdapter(); if (a != null && a.isEnabled() && a.setName(antes)) prefs.edit().remove("nome").apply(); }
        catch (SecurityException e) { /* permissão retirada: tenta na próxima abertura */ }
    }

    void avisa(String c, byte[] v) {
        if (!valores.containsKey(c)) return;
        valores.put(c, v);
        boolean troca = c.equals("31") || c.equals("32") || c.equals("33");   // só o mais novo interessa; os outros não podem se perder
        for (BluetoothDevice d : inscritos.get(c)) {
            if (troca) fila.removeIf(a -> a.c.equals(c) && a.dev.equals(d));
            fila.add(new Aviso(d, c, v));
        }
        envia();
    }

    /* um aviso de cada vez, à espera da confirmação do rádio */
    @SuppressWarnings("deprecation")
    private void envia() {
        while (!voando && srv != null) {
            Aviso a = fila.poll();
            if (a == null) return;
            BluetoothGattCharacteristic g = cars.get(a.c);
            boolean ok;
            if (Build.VERSION.SDK_INT >= 33) ok = srv.notifyCharacteristicChanged(a.dev, g, false, a.v) == BluetoothStatusCodes.SUCCESS;
            else { g.setValue(a.v); ok = srv.notifyCharacteristicChanged(a.dev, g, false); }
            if (ok) { voando = true; h.removeCallbacks(solta); h.postDelayed(solta, 1000); }
        }
    }
    private final Runnable solta = () -> { voando = false; envia(); };

    /* o Android avisa de toda conexão Bluetooth do aparelho, até de relógios; só conta quem usou o painel */
    private void usou(BluetoothDevice d) {
        if (!conectados.add(d)) return;
        srv.connect(d, false);   // sem isto o Android não deixa o servidor encerrar a conexão depois
        diz("t", "conexao", "n", conectados.size());
    }

    private static byte[] aPartir(byte[] v, int de) { return de >= v.length ? new byte[0] : Arrays.copyOfRange(v, de, v.length); }

    private final class Servidor extends BluetoothGattServerCallback {
        private final int esta;
        Servidor(int esta) { this.esta = esta; }
        private void la(Runnable r) { h.post(() -> { if (vez == esta && srv != null) r.run(); }); }

        @Override public void onServiceAdded(int st, BluetoothGattService s) { la(() -> { if (st == BluetoothGatt.GATT_SUCCESS) publica(); else erro("O Android recusou um dos serviços do painel (código " + st + ")."); }); }
        @Override public void onConnectionStateChange(BluetoothDevice d, int st, int novo) {
            if (novo != BluetoothProfile.STATE_DISCONNECTED) return;
            la(() -> { for (Set<BluetoothDevice> s : inscritos.values()) s.remove(d); fila.removeIf(a -> a.dev.equals(d)); if (conectados.remove(d)) { voando = false; diz("t", "conexao", "n", conectados.size()); envia(); } });
        }
        @Override public void onCharacteristicReadRequest(BluetoothDevice d, int id, int de, BluetoothGattCharacteristic g) {
            la(() -> { usou(d); byte[] v = valores.get(curto.get(g.getUuid())); srv.sendResponse(d, id, v == null ? BluetoothGatt.GATT_FAILURE : BluetoothGatt.GATT_SUCCESS, de, v == null ? null : aPartir(v, de)); });
        }
        @Override public void onCharacteristicWriteRequest(BluetoothDevice d, int id, BluetoothGattCharacteristic g, boolean prep, boolean resp, int de, byte[] v) {
            la(() -> {
                usou(d);
                if (prep) { if (resp) srv.sendResponse(d, id, BluetoothGatt.GATT_REQUEST_NOT_SUPPORTED, de, null); return; }
                if (resp) srv.sendResponse(d, id, BluetoothGatt.GATT_SUCCESS, de, v);
                String c = curto.get(g.getUuid());
                if ("34".equals(c)) valores.put(c, v);
                diz("t", "escrita", "c", c, "h", hex(v));
            });
        }
        @Override public void onDescriptorReadRequest(BluetoothDevice d, int id, int de, BluetoothGattDescriptor x) {
            la(() -> { boolean on = inscritos.get(curto.get(x.getCharacteristic().getUuid())).contains(d); srv.sendResponse(d, id, BluetoothGatt.GATT_SUCCESS, de, aPartir(new byte[]{(byte) (on ? 1 : 0), 0}, de)); });
        }
        @Override public void onDescriptorWriteRequest(BluetoothDevice d, int id, BluetoothGattDescriptor x, boolean prep, boolean resp, int de, byte[] v) {
            la(() -> {
                usou(d);
                Set<BluetoothDevice> s = inscritos.get(curto.get(x.getCharacteristic().getUuid()));
                if (v.length > 0 && v[0] != 0) s.add(d); else s.remove(d);
                if (resp) srv.sendResponse(d, id, BluetoothGatt.GATT_SUCCESS, de, v);
            });
        }
        @Override public void onNotificationSent(BluetoothDevice d, int st) { la(() -> { h.removeCallbacks(solta); voando = false; envia(); }); }
    }
}
