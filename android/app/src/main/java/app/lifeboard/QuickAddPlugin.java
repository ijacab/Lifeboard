package app.lifeboard;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The app's side of quick add (QuickAddActivity): it hands the widget the service's address and
 * this phone's key once signed in, takes them back on signing out, picks up a sentence the widget
 * couldn't send, and can ask the launcher to put the widget on the home screen.
 */
@CapacitorPlugin(name = "QuickAdd")
public class QuickAddPlugin extends Plugin {

    @PluginMethod
    public void configure(PluginCall call) {
        String url = call.getString("url");
        String key = call.getString("key");
        String id = call.getString("id");
        if (url == null || key == null || !url.startsWith("https://")) {
            call.reject("An https address and a key are needed");
            return;
        }
        QuickAddStore.configure(getContext(), url, key, id);
        call.resolve();
    }

    @PluginMethod
    public void status(PluginCall call) {
        AppWidgetManager m = AppWidgetManager.getInstance(getContext());
        int widgets = m.getAppWidgetIds(new ComponentName(getContext(), QuickAddWidget.class)).length;
        JSObject r = new JSObject();
        r.put("configured", QuickAddStore.configured(getContext()));
        r.put("url", QuickAddStore.url(getContext()));
        r.put("id", QuickAddStore.id(getContext()));
        r.put("widgets", widgets);
        r.put("canPin", Build.VERSION.SDK_INT >= 26 && m.isRequestPinAppWidgetSupported());
        call.resolve(r);
    }

    @PluginMethod
    public void clear(PluginCall call) {
        QuickAddStore.clear(getContext());
        call.resolve();
    }

    @PluginMethod
    public void takePending(PluginCall call) {
        JSObject r = new JSObject();
        String text = QuickAddStore.takePending(getContext());
        if (text != null) r.put("text", text);
        call.resolve(r);
    }

    @PluginMethod
    public void pinWidget(PluginCall call) {
        JSObject r = new JSObject();
        if (Build.VERSION.SDK_INT < 26) {
            r.put("asked", false);
            call.resolve(r);
            return;
        }
        AppWidgetManager m = AppWidgetManager.getInstance(getContext());
        boolean asked = m.isRequestPinAppWidgetSupported() && m.requestPinAppWidget(new ComponentName(getContext(), QuickAddWidget.class), null, null);
        r.put("asked", asked);
        call.resolve(r);
    }
}
