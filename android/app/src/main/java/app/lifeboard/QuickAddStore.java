package app.lifeboard;

import android.content.Context;
import android.content.SharedPreferences;

/**
 * What the home-screen widget needs to add without opening the app: the service's quick-add
 * address and this phone's key (made by the app when it's signed in), and a sentence waiting for
 * the app when it couldn't be sent. Kept in the app's own private storage.
 */
final class QuickAddStore {
    private static final String NAME = "lifeboard.quickadd";

    private QuickAddStore() {}

    static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences(NAME, Context.MODE_PRIVATE);
    }

    static String url(Context c) {
        return prefs(c).getString("url", null);
    }

    static String key(Context c) {
        return prefs(c).getString("key", null);
    }

    static String id(Context c) {
        return prefs(c).getString("id", null);
    }

    static boolean configured(Context c) {
        return url(c) != null && key(c) != null;
    }

    static void configure(Context c, String url, String key, String id) {
        prefs(c).edit().putString("url", url).putString("key", key).putString("id", id).apply();
    }

    static void clear(Context c) {
        prefs(c).edit().remove("url").remove("key").remove("id").apply();
    }

    /** A sentence for the app to deal with when it next opens. */
    static void setPending(Context c, String text) {
        prefs(c).edit().putString("pending", text).apply();
    }

    /** The waiting sentence, if any, taken so it's only dealt with once. */
    static String takePending(Context c) {
        SharedPreferences p = prefs(c);
        String text = p.getString("pending", null);
        if (text != null) p.edit().remove("pending").apply();
        return text;
    }
}
