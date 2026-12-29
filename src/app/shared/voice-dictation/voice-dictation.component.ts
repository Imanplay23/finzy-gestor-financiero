import { Component, EventEmitter, Input, OnDestroy, Output, inject } from '@angular/core';
import { IonButton, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { micOutline, stopCircleOutline } from 'ionicons/icons';
import { VoiceDictationService } from './voice-dictation.service';
import { VoiceAudioRecorderService } from './voice-audio-recorder.service';
import { VoiceAiCategory, VoiceAiFields, VoiceAiMode, VoiceAiService } from './voice-ai.service';

@Component({
  selector: 'app-voice-dictation',
  standalone: true,
  templateUrl: './voice-dictation.component.html',
  styleUrl: './voice-dictation.component.scss',
  imports: [IonButton, IonIcon],
})
export class VoiceDictationComponent implements OnDestroy {
  private voiceService = inject(VoiceDictationService);
  private recorder = inject(VoiceAudioRecorderService);
  private voiceAi = inject(VoiceAiService);
  @Input() label = 'Dictar';
  @Input() hint = 'Habla con naturalidad; revisa los datos antes de guardar.';
  @Input() aiMode: VoiceAiMode | null = null;
  @Input() categories: VoiceAiCategory[] = [];
  @Output() transcript = new EventEmitter<string>();
  @Output() interpretation = new EventEmitter<VoiceAiFields>();

  listening = false;
  processing = false;
  voiceUsesService = false;
  voiceAiUsed = false;
  recognizedText = '';
  errorMessage = '';
  fallbackMessage = '';
  private stopRecognition?: () => Promise<void>;

  constructor() { addIcons({ micOutline, stopCircleOutline }); }

  ngOnDestroy(): void { void this.stopRecognition?.(); }

  get available(): boolean {
    return this.voiceService.isAvailable() || (!!this.aiMode && this.recorder.isAvailable());
  }

  async toggle(): Promise<void> {
    if (this.listening) {
      await this.stopRecognition?.();
      return;
    }
    if (this.processing) return;

    this.processing = true;
    this.errorMessage = '';
    this.fallbackMessage = '';
    this.recognizedText = '';
    this.voiceUsesService = false;
    this.voiceAiUsed = false;
    try {
      if (this.aiMode && this.recorder.isAvailable()) {
        try {
          const audio = await this.recorder.record((stop) => {
            this.stopRecognition = stop;
            this.listening = true;
          });
          this.listening = false;
          this.stopRecognition = undefined;
          const result = await this.voiceAi.interpret(audio, this.aiMode, this.categories, this.localDate());
          this.recognizedText = result.transcript;
          this.voiceAiUsed = true;
          this.transcript.emit(result.transcript);
          this.interpretation.emit(result.fields);
          return;
        } catch (error) {
          console.warn('No se pudo completar el dictado asistido:', error);
          this.fallbackMessage = 'La interpretación con IA no está disponible. Toca de nuevo para dictar con el reconocimiento del dispositivo.';
          return;
        }
      }

      const result = await this.voiceService.listen((stop) => {
        this.stopRecognition = stop;
        this.listening = true;
      });
      this.recognizedText = result.text;
      this.voiceUsesService = result.remote;
      this.transcript.emit(result.text);
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'No se pudo reconocer la voz.';
    } finally {
      this.listening = false;
      this.processing = false;
      this.stopRecognition = undefined;
    }
  }

  private localDate(): string {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
