package app.lifeboard;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognizerIntent;
import android.text.InputType;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Add to Lifeboard by voice, from the home-screen widget or the app icon's "Add by voice"
 * shortcut, without opening the app: the phone's speech recogniser listens, and what it heard
 * goes to the service with this phone's quick-add key. The service says what it did, shown as a
 * toast. With no key (not signed in, or a home hub instead of an account), or no network, the
 * app opens and deals with the sentence itself, so nothing said is lost.
 *
 * It has no window of its own (a translucent theme): the recogniser's prompt is all that shows.
 */
public class QuickAddActivity extends Activity {

    private static final int SPEECH = 1;
    private static final int TIMEOUT_MS = 10_000;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // after a rotation the recogniser is already up
        if (savedInstanceState == null) listen();
    }

    private void listen() {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag());
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, getString(R.string.quick_add_prompt));
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        try {
            startActivityForResult(i, SPEECH);
        } catch (ActivityNotFoundException e) {
            // no recogniser on this phone: type it instead
            typeInstead();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != SPEECH) return;
        ArrayList<String> heard = resultCode == RESULT_OK && data != null ? data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
        String text = heard != null && !heard.isEmpty() ? heard.get(0) : null;
        if (text == null || text.trim().isEmpty()) {
            finish();
            return;
        }
        send(text.trim());
    }

    private void typeInstead() {
        EditText field = new EditText(this);
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        field.setHint(R.string.quick_add_hint);
        FrameLayout box = new FrameLayout(this);
        int pad = Math.round(20 * getResources().getDisplayMetrics().density);
        box.setPadding(pad, pad / 2, pad, 0);
        box.addView(field);
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Light_Dialog_Alert)
            .setTitle(R.string.quick_add_prompt)
            .setView(box)
            .setPositiveButton(R.string.quick_add_add, (d, w) -> {
                String text = field.getText().toString().trim();
                if (text.isEmpty()) finish();
                else send(text);
            })
            .setNegativeButton(android.R.string.cancel, (d, w) -> finish())
            .setOnCancelListener((d) -> finish())
            .show();
    }

    private void send(String text) {
        String url = QuickAddStore.url(this);
        String key = QuickAddStore.key(this);
        if (url == null || key == null) {
            openApp(text);
            return;
        }
        Handler main = new Handler(Looper.getMainLooper());
        new Thread(() -> {
            Reply r = post(url, key, text);
            main.post(() -> {
                if (r == null) {
                    // offline or the service is down: the app keeps it and sends it when it can
                    openApp(text);
                    return;
                }
                if (r.status == 401) {
                    // the key was removed: the app makes a new one, and deals with this sentence
                    QuickAddStore.clear(this);
                    openApp(text);
                    return;
                }
                toast(r.said != null ? r.said : getString(R.string.quick_add_failed));
                finish();
            });
        }).start();
    }

    private void openApp(String text) {
        QuickAddStore.setPending(this, text);
        Intent i = new Intent(this, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        startActivity(i);
        finish();
    }

    private void toast(String text) {
        Toast.makeText(getApplicationContext(), text, Toast.LENGTH_LONG).show();
    }

    private static final class Reply {
        final int status;
        final String said;

        Reply(int status, String said) {
            this.status = status;
            this.said = said;
        }
    }

    /** POST the sentence; null if the service couldn't be reached. */
    private static Reply post(String url, String key, String text) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setRequestMethod("POST");
            c.setConnectTimeout(TIMEOUT_MS);
            c.setReadTimeout(TIMEOUT_MS);
            c.setDoOutput(true);
            c.setRequestProperty("Authorization", "Bearer " + key);
            c.setRequestProperty("Content-Type", "application/json");
            c.setRequestProperty("Accept", "application/json");
            byte[] body = new JSONObject().put("text", text).toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream out = c.getOutputStream()) {
                out.write(body);
            }
            int status = c.getResponseCode();
            InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
            String said = null;
            if (in != null) {
                try (InputStream s = in) {
                    ByteArrayOutputStream buf = new ByteArrayOutputStream();
                    byte[] chunk = new byte[4096];
                    int n;
                    while ((n = s.read(chunk)) > 0) buf.write(chunk, 0, n);
                    JSONObject json = new JSONObject(new String(buf.toByteArray(), StandardCharsets.UTF_8));
                    said = json.optString("said", json.optString("error", null));
                } catch (Exception e) {
                    // not JSON: say nothing more specific
                }
            }
            // a server error is treated like no network: the app will try
            if (status >= 500) return null;
            return new Reply(status, said);
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
