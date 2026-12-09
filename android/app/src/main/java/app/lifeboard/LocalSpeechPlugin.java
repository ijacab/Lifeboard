package app.lifeboard;

import android.Manifest;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

/**
 * Speech to text on the phone itself. On Android 12 and later it uses the on-device recogniser,
 * which never sends audio anywhere; it needs the language's offline pack (Settings, then search
 * "offline speech"). Older phones get the standard recogniser, asked to prefer offline.
 */
@CapacitorPlugin(name = "LocalSpeech", permissions = { @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone") })
public class LocalSpeechPlugin extends Plugin {

    private SpeechRecognizer recognizer;

    @PluginMethod
    public void available(PluginCall call) {
        JSObject r = new JSObject();
        boolean onDevice = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
        r.put("available", onDevice || SpeechRecognizer.isRecognitionAvailable(getContext()));
        r.put("onDevice", onDevice);
        call.resolve(r);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphoneAnswered");
            return;
        }
        listen(call);
    }

    @PermissionCallback
    private void microphoneAnswered(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) listen(call);
        else call.reject("The microphone isn't allowed", "NotAllowedError");
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (recognizer != null) recognizer.stopListening();
            call.resolve();
        });
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (recognizer != null) recognizer.cancel();
            call.resolve();
        });
    }

    private void listen(PluginCall call) {
        final String language = call.getString("language", "en-AU");
        call.setKeepAlive(false);
        getActivity().runOnUiThread(() -> {
            if (recognizer != null) recognizer.destroy();
            final boolean onDevice = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext());
            recognizer = onDevice ? SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext()) : SpeechRecognizer.createSpeechRecognizer(getContext());
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
            intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
            recognizer.setRecognitionListener(new RecognitionListener() {
                private boolean answered = false;

                private void answer(ArrayList<String> matches) {
                    if (answered) return;
                    answered = true;
                    JSObject r = new JSObject();
                    JSArray list = new JSArray();
                    if (matches != null) for (String m : matches) list.put(m);
                    r.put("matches", list);
                    call.resolve(r);
                }

                @Override
                public void onResults(Bundle results) {
                    answer(results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION));
                }

                @Override
                public void onError(int error) {
                    if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT || error == SpeechRecognizer.ERROR_CLIENT) {
                        answer(null);
                    } else if (!answered) {
                        answered = true;
                        // 12 and 13: the language isn't on the phone yet
                        boolean missing = error == 12 || error == 13;
                        call.reject(missing ? "Download the offline speech pack for English in Android's settings" : "Speech error " + error, missing ? "LanguageMissing" : "SpeechError");
                    }
                }

                @Override
                public void onRmsChanged(float rmsdB) {
                    JSObject level = new JSObject();
                    level.put("value", Math.max(0, Math.min(1, (rmsdB + 2) / 12)));
                    notifyListeners("level", level);
                }

                @Override
                public void onEndOfSpeech() {
                    notifyListeners("thinking", new JSObject());
                }

                @Override
                public void onReadyForSpeech(Bundle params) {}

                @Override
                public void onBeginningOfSpeech() {}

                @Override
                public void onBufferReceived(byte[] buffer) {}

                @Override
                public void onPartialResults(Bundle partialResults) {}

                @Override
                public void onEvent(int eventType, Bundle params) {}
            });
            recognizer.startListening(intent);
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (recognizer != null) recognizer.destroy();
    }
}
