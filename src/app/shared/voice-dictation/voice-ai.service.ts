import { Injectable, inject } from '@angular/core';
import { Functions, httpsCallable } from '@angular/fire/functions';

export type VoiceAiMode = 'expense' | 'income' | 'goal' | 'liability';
export interface VoiceAiCategory { id: string; name: string; }
export interface VoiceAiFields {
  description: string | null;
  amount: number | null;
  categoryId: string | null;
  dueDate: string | null;
}
export interface VoiceAiResult { transcript: string; fields: VoiceAiFields; }

interface VoiceAiRequest {
  audioBase64: string;
  mimeType: string;
  mode: VoiceAiMode;
  categories: VoiceAiCategory[];
  today: string;
}

@Injectable({ providedIn: 'root' })
export class VoiceAiService {
  private functions = inject(Functions);

  async interpret(audio: Blob, mode: VoiceAiMode, categories: VoiceAiCategory[], today: string): Promise<VoiceAiResult> {
    const bytes = new Uint8Array(await audio.arrayBuffer());
    let binary = '';
    const chunkSize = 0x8000;
    for (let index = 0; index < bytes.length; index += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
    }
    const payload: VoiceAiRequest = {
      audioBase64: btoa(binary),
      mimeType: audio.type || 'audio/webm',
      mode,
      categories,
      today,
    };
    const call = httpsCallable<VoiceAiRequest, VoiceAiResult>(this.functions, 'interpretVoice', { timeout: 120_000 });
    return (await call(payload)).data;
  }
}
