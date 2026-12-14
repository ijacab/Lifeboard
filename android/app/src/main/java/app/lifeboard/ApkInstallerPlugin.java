package app.lifeboard;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;

/**
 * Installs a newer Lifeboard APK from the website: downloads it, then opens Android's own
 * installer, which asks the person to confirm. The first time, Android asks them to let Lifeboard
 * install apps; this opens that setting and says so. Android only accepts an APK signed with the
 * same key as the installed app, so nothing else can be installed over it this way.
 *
 * The web layer can be updated over the air, so this class doesn't trust the address it is given:
 * it only downloads from the site this build was made for, and it looks inside the APK before
 * opening the installer (see check).
 */
@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {

    /** Whether Lifeboard may open the installer yet. */
    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject r = new JSObject();
        r.put("allowed", allowed(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void install(PluginCall call) {
        final String url = call.getString("url");
        if (url == null || !url.startsWith("https://")) {
            call.reject("An https address is needed.");
            return;
        }
        if (!fromOurSite(url)) {
            call.reject("That address isn't Lifeboard's website.");
            return;
        }
        final Context ctx = getContext();
        if (!allowed(ctx)) {
            Intent ask = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName()));
            ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(ask);
            JSObject r = new JSObject();
            r.put("needsPermission", true);
            call.resolve(r);
            return;
        }
        new Thread(() -> {
            try {
                File dir = new File(ctx.getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new IOException("no room for the download");
                File apk = new File(dir, "lifeboard.apk");
                try {
                    download(url, apk);
                    check(ctx, apk);
                } catch (Exception e) {
                    // never leave a refused (or half-downloaded) file around to be opened later
                    //noinspection ResultOfMethodCallIgnored
                    apk.delete();
                    throw e;
                }
                Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apk);
                Intent open = new Intent(Intent.ACTION_VIEW);
                open.setDataAndType(uri, "application/vnd.android.package-archive");
                open.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(open);
                JSObject r = new JSObject();
                r.put("started", true);
                call.resolve(r);
            } catch (Refused e) {
                call.reject("The update was refused: " + e.getMessage());
            } catch (Exception e) {
                call.reject("Couldn't download the update: " + e.getMessage());
            }
        }).start();
    }

    /** Thrown when the downloaded file isn't an update to this app. */
    private static class Refused extends IOException {
        Refused(String message) {
            super(message);
        }
    }

    /**
     * Whether the address is on the site this build was made for. UPDATE_ORIGIN is set at build
     * time (see app/build.gradle); empty, as in local builds, allows any https address. The
     * trailing slash is added so "https://site/Lifeboard" can't also match "https://site/Lifeboard-evil/".
     */
    private static boolean fromOurSite(String url) {
        String origin = BuildConfig.UPDATE_ORIGIN;
        if (origin == null || origin.isEmpty()) return true;
        if (!origin.endsWith("/")) origin = origin + "/";
        return url.startsWith(origin);
    }

    /**
     * Looks inside the downloaded APK before the installer is opened, and refuses it unless it is
     * a newer build of this very app.
     *
     * The package name is the key protection. Android's installer only accepts an update to an
     * installed package if it is signed with the same key as the installed one; an APK for any
     * other package name would not be an update at all but would install as a separate app, with
     * no key check. So an APK for another package is refused here.
     */
    private static void check(Context ctx, File apk) throws IOException {
        PackageManager pm = ctx.getPackageManager();
        boolean checkSigners = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P;
        int flags = checkSigners ? PackageManager.GET_SIGNING_CERTIFICATES : 0;
        PackageInfo fresh = pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
        if (fresh == null) throw new Refused("that file isn't an app.");
        if (!ctx.getPackageName().equals(fresh.packageName)) throw new Refused("that file is a different app.");
        PackageInfo installed;
        try {
            installed = pm.getPackageInfo(ctx.getPackageName(), flags);
        } catch (PackageManager.NameNotFoundException e) {
            throw new Refused("couldn't read the installed app.");
        }
        if (PackageInfoCompat.getLongVersionCode(fresh) <= PackageInfoCompat.getLongVersionCode(installed)) {
            throw new Refused("that isn't a newer version.");
        }
        // Android 9 and up: also compare the signing certificates, so a wrongly signed APK is
        // turned away here rather than failing in the installer. Below 9 the system enforces it.
        if (checkSigners && !sameSigners(fresh.signingInfo, installed.signingInfo)) {
            throw new Refused("it isn't signed by the same key as this app.");
        }
    }

    private static boolean sameSigners(SigningInfo a, SigningInfo b) {
        if (a == null || b == null) return false;
        Signature[] x = a.getApkContentsSigners();
        Signature[] y = b.getApkContentsSigners();
        if (x == null || y == null || x.length == 0 || y.length == 0) return false;
        // the same certificates, in any order
        return new HashSet<Signature>(Arrays.asList(x)).equals(new HashSet<Signature>(Arrays.asList(y)));
    }

    private static boolean allowed(Context ctx) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || ctx.getPackageManager().canRequestPackageInstalls();
    }

    private void download(String address, File to) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(address).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        // GitHub Pages serves the APK directly, so a redirect (possibly to another host) is refused
        c.setInstanceFollowRedirects(false);
        c.setRequestProperty("Cache-Control", "no-cache");
        try {
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) throw new IOException("the website redirected, which isn't allowed");
            if (code != 200) throw new IOException("the website said " + code);
            long total = c.getContentLengthLong();
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(to)) {
                byte[] buf = new byte[64 * 1024];
                long got = 0;
                int last = -1;
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    got += n;
                    int percent = total > 0 ? (int) (got * 100 / total) : -1;
                    if (percent != last) {
                        last = percent;
                        JSObject p = new JSObject();
                        p.put("percent", percent);
                        notifyListeners("progress", p);
                    }
                }
            }
        } finally {
            c.disconnect();
        }
    }
}
