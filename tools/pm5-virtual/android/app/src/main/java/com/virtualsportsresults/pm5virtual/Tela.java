package com.virtualsportsresults.pm5virtual;

import android.Manifest;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONException;
import org.json.JSONObject;

/** Mostra a tela do PM5 virtual (assets/app.html) e faz a ponte dela com o Bluetooth do aparelho. */
public class Tela extends Activity {
    private static final int PERMISSOES = 1, LIGAR = 2;
    private WebView web;
    private Painel painel;
    private JSONObject pedido;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(Color.rgb(10, 15, 13));
        getWindow().setNavigationBarColor(Color.rgb(10, 15, 13));
        painel = new Painel(this, this::paraTela);
        painel.devolveNome();   // se o app foi fechado à força na vez anterior, o tablet volta a ter o nome dele
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(10, 15, 13));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.addJavascriptInterface(new Ponte(), "Ponte");
        web.setFitsSystemWindows(true);
        setContentView(web);
        web.loadUrl("file:///android_asset/app.html");
    }

    @Override protected void onDestroy() {
        painel.desliga();
        web.destroy();
        super.onDestroy();
    }

    private void paraTela(JSONObject o) { runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript("nativo(" + o + ")", null); }); }

    private void erro(String msg) {
        try { paraTela(new JSONObject().put("t", "estado").put("e", "erro").put("msg", msg)); } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    private class Ponte {
        @JavascriptInterface public void manda(String s) {
            runOnUiThread(() -> {
                try {
                    JSONObject o = new JSONObject(s);
                    switch (o.getString("t")) {
                        case "liga": pedido = o; liga(); break;
                        case "desliga": pedido = null; painel.desliga(); break;
                        case "avisa": painel.avisa(o.getString("c"), Painel.bytes(o.getString("h"))); break;
                        default: break;
                    }
                } catch (JSONException e) { erro("Erro interno: " + e.getMessage()); }
            });
        }
    }

    private void liga() {
        if (pedido == null) return;
        if (Build.VERSION.SDK_INT >= 31 && (checkSelfPermission(Manifest.permission.BLUETOOTH_ADVERTISE) != PackageManager.PERMISSION_GRANTED || checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED)) {
            requestPermissions(new String[]{Manifest.permission.BLUETOOTH_ADVERTISE, Manifest.permission.BLUETOOTH_CONNECT}, PERMISSOES);
            return;
        }
        BluetoothAdapter a = getSystemService(BluetoothManager.class).getAdapter();
        if (a == null) { erro("Este aparelho não tem Bluetooth."); return; }
        if (!a.isEnabled()) {
            try { startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), LIGAR); }
            catch (RuntimeException e) { erro("Ligue o Bluetooth do aparelho e toque em Ligar de novo."); }
            return;
        }
        JSONObject p = pedido;
        pedido = null;
        try { painel.liga(p); } catch (JSONException | RuntimeException e) { painel.desliga(); erro("Não foi possível ligar: " + e.getMessage()); }
    }

    @Override public void onRequestPermissionsResult(int cod, String[] p, int[] r) {
        if (cod != PERMISSOES) return;
        boolean ok = r.length > 0;
        for (int x : r) ok &= x == PackageManager.PERMISSION_GRANTED;
        if (ok) liga(); else { pedido = null; erro("Falta a permissão de dispositivos por perto. Libere em Configurações, Apps, PM5 Virtual, Permissões."); }
    }

    @Override protected void onActivityResult(int cod, int r, Intent i) {
        if (cod != LIGAR) return;
        if (r == RESULT_OK) liga(); else { pedido = null; erro("O Bluetooth do aparelho está desligado."); }
    }
}
