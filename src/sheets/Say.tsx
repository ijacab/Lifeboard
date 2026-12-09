import { useEffect, useState } from "react";

/**
 * The device's own Korean voice, if it has one: Android and iOS have good offline ones, most
 * desktop Linux browsers have none. Nothing leaves the device.
 */
export function useKoreanVoice(): SpeechSynthesisVoice | null {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  useEffect(() => {
    if (typeof speechSynthesis === "undefined") return;
    // a local voice over a network one, so it works offline and sends nothing anywhere
    const pick = () => {
      const ko = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("ko"));
      setVoice(ko.find((v) => v.localService) ?? ko[0] ?? null);
    };
    pick();
    speechSynthesis.addEventListener("voiceschanged", pick);
    return () => speechSynthesis.removeEventListener("voiceschanged", pick);
  }, []);
  return voice;
}

/** Read some Korean aloud, a little slower than normal speech. */
export function sayKorean(text: string, voice: SpeechSynthesisVoice) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 0.85;
  speechSynthesis.speak(u);
}

export function SpeakerIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 10v4h3l5 4V6L7 10z" />
      <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
    </svg>
  );
}

/** A speaker button that reads `text`; nothing at all when the device has no Korean voice. */
export function Say({ text, voice, label, className = "icon-btn say", size }: { text: string; voice: SpeechSynthesisVoice | null; label: string; className?: string; size?: number }) {
  if (!voice) return null;
  return (
    <button type="button" className={className} aria-label={label} onClick={() => sayKorean(text, voice)}>
      <SpeakerIcon size={size} />
    </button>
  );
}
