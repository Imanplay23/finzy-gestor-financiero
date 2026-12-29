import { Injectable } from '@angular/core';

const MAX_RECORDING_MS = 12_000;

@Injectable({ providedIn: 'root' })
export class VoiceAudioRecorderService {
  isAvailable(): boolean {
    return typeof navigator !== 'undefined'
      && !!navigator.mediaDevices?.getUserMedia
      && typeof MediaRecorder !== 'undefined';
  }

  async record(onStarted?: (stop: () => Promise<void>) => void): Promise<Blob> {
    if (!this.isAvailable()) throw new Error('La grabación de audio no está disponible en este dispositivo.');
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });

    const mimeType = this.chooseMimeType();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    return new Promise<Blob>((resolve, reject) => {
      const chunks: BlobPart[] = [];
      let timeoutId: number | undefined;
      let settled = false;

      const cleanup = () => {
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
        stream.getTracks().forEach(track => track.stop());
      };
      const fail = (message: string) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error(message));
      };
      const stop = () => {
        if (recorder.state !== 'inactive') recorder.stop();
      };

      recorder.ondataavailable = event => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => fail('No se pudo grabar el audio. Inténtalo de nuevo.');
      recorder.onstop = () => {
        if (settled) return;
        settled = true;
        cleanup();
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' });
        if (blob.size < 512) reject(new Error('El audio fue muy corto. Mantén pulsado y habla un poco más.'));
        else if (blob.size > 2 * 1024 * 1024) reject(new Error('La grabación es demasiado grande. Inténtalo en una frase más corta.'));
        else resolve(blob);
      };

      try {
        recorder.start(200);
        timeoutId = window.setTimeout(stop, MAX_RECORDING_MS);
        onStarted?.(async () => stop());
      } catch {
        fail('No se pudo iniciar la grabación. Revisa el permiso del micrófono.');
      }
    });
  }

  private chooseMimeType(): string | undefined {
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
    return candidates.find(type => MediaRecorder.isTypeSupported(type));
  }
}
