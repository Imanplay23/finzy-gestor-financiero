import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { SpeechRecognition } from '@capgo/capacitor-speech-recognition';

interface BrowserRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>>; resultIndex: number }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type VoiceWindow = Window & {
  SpeechRecognition?: new () => BrowserRecognition;
  webkitSpeechRecognition?: new () => BrowserRecognition;
};

@Injectable({ providedIn: 'root' })
export class VoiceDictationService {
  isAvailable(): boolean {
    if (Capacitor.isNativePlatform()) return true;
    const w = window as VoiceWindow;
    return !!(w.SpeechRecognition ?? w.webkitSpeechRecognition);
  }

  async listen(onNativeStarted?: (stop: () => Promise<void>) => void): Promise<{ text: string; remote: boolean }> {
    if (Capacitor.isNativePlatform()) {
      const permission = await SpeechRecognition.requestPermissions();
      if (permission.speechRecognition !== 'granted') throw new Error('Activa el permiso del micrófono para dictar.');
      const { available } = await SpeechRecognition.available();
      if (!available) throw new Error('El reconocimiento de voz no está disponible en este dispositivo.');
      const language = 'es-ES';
      const { available: onDevice } = await SpeechRecognition.isOnDeviceRecognitionAvailable({ language });
      onNativeStarted?.(() => SpeechRecognition.stop().then(() => undefined));
      const result = await SpeechRecognition.start({
        language, maxResults: 1, partialResults: false, popup: false,
        useOnDeviceRecognition: onDevice,
      });
      const text = result.matches?.[0]?.trim();
      if (!text) throw new Error('No se entendió el audio. Inténtalo de nuevo.');
      return { text, remote: !onDevice };
    }

    const w = window as VoiceWindow;
    const Constructor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Constructor) throw new Error('El reconocimiento de voz no está disponible en este navegador.');
    return new Promise((resolve, reject) => {
      const recognition = new Constructor();
      recognition.lang = 'es-DO';
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        const text = event.results[event.resultIndex]?.[0]?.transcript?.trim();
        text ? resolve({ text, remote: true }) : reject(new Error('No se entendió el audio. Inténtalo de nuevo.'));
      };
      recognition.onerror = (event) => reject(new Error(event.error === 'not-allowed'
        ? 'Activa el permiso del micrófono para dictar.'
        : 'No se entendió el audio. Inténtalo de nuevo.'));
      recognition.onend = () => reject(new Error('No se entendió el audio. Inténtalo de nuevo.'));
      onNativeStarted?.(async () => recognition.stop());
      try { recognition.start(); } catch { reject(new Error('No se pudo iniciar el micrófono. Inténtalo de nuevo.')); }
    });
  }
}
