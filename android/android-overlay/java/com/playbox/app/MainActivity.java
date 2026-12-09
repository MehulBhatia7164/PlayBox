package com.playbox.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PlayboxPlugin.class);
        super.onCreate(savedInstanceState);
    }

    // Keep the WebView (and its <audio> element) running when the app goes to the background.
    @Override
    public void onPause() {
        super.onPause();
        try {
            getBridge().getWebView().onResume();
            getBridge().getWebView().resumeTimers();
        } catch (Exception ignored) {
        }
    }
}
