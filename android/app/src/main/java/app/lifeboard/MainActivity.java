package app.lifeboard;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LocalSpeechPlugin.class);
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(QuickAddPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
