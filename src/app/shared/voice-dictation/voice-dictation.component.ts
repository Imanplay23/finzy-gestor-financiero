import { Component, EventEmitter, Input, OnDestroy, Output, inject } from '@angular/core';
import { IonButton, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { micOutline, stopCircleOutline } from 'ionicons/icons';
import { VoiceDictationService } from './voice-dictation.service';

@Component({
  selector: 'app-voice-dictation',
  standalone: true,
  templateUrl: './voice-dictation.component.html',
  styleUrl: './voice-dictation.component.scss',
  imports: [IonButton, IonIcon],
})
export class VoiceDictationComponent implements OnDestroy {
  private voiceService = inject(VoiceDictationService);
  @Input() label = 'Dictar';
  @Input() hint = 'Habla con naturalidad; revisa los datos antes de guardar.';
  @Output() transcript = new EventEmitter<string>();

  listening = false;
  processing = false;
  voiceUsesService = false;
  recognizedText = '';
  errorMessage = '';
  private stopRecognition?: () => Promise<void>;

  constructor() { addIcons({ micOutline, stopCircleOutline }); }

  ngOnDestroy(): void { void this.stopRecognition?.(); }

  get available(): boolean { return this.voiceService.isAvailable(); }

  async toggle(): Promise<void> {
    if (this.listening) {
      await this.stopRecognition?.();
      return;
    }
    if (this.processing) return;

    this.processing = true;
    this.errorMessage = '';
    this.recognizedText = '';
    try {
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
}
