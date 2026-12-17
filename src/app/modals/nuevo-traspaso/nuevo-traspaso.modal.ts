import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonItem, IonLabel, IonInput,
  IonSelect, IonSelectOption, IonIcon, IonCard, IonCardContent, IonNote,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, swapHorizontalOutline, arrowForwardOutline, warningOutline } from 'ionicons/icons';
import { TraspasoService } from '../../Core/services/traspaso.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { ExchangeRateService } from '../../Core/services/exchange-rate.service';
import { Cuenta } from '../../Core/models';
import { VoiceDictationComponent } from '../../shared/voice-dictation/voice-dictation.component';
import { extractVoiceAmount, normalizeVoiceText } from '../../shared/voice-dictation/voice-finance.parser';
import { KeyboardFlowDirective } from '../../shared/keyboard-flow/keyboard-flow.directive';

@Component({
  selector: 'app-nuevo-traspaso-modal',
  templateUrl: 'nuevo-traspaso.modal.html',
  styleUrls: ['nuevo-traspaso.modal.scss'],
  imports: [
    FormsModule, DecimalPipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput,
    IonSelect, IonSelectOption, IonIcon, IonCard, IonCardContent, IonNote, VoiceDictationComponent,
    KeyboardFlowDirective,
  ],
})
export class NuevoTraspasoModal implements OnInit {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private traspasoService = inject(TraspasoService);
  private exchangeService = inject(ExchangeRateService);
  cuentaService = inject(CuentaService);

  cuentaOrigenId = '';
  cuentaDestinoId = '';
  monto: number | null = null;
  nota = '';
  fechaInput = new Date().toISOString().split('T')[0];
  hoy = new Date().toISOString().split('T')[0];

  tasaCambio: number | null = null;
  montoConvertido: number | null = null;
  cargandoTasa = false;

  get cuentasDestino(): Cuenta[] {
    return this.cuentaService.cuentas().filter((c) => c.id !== this.cuentaOrigenId);
  }

  get cuentaOrigen(): Cuenta | undefined {
    return this.cuentaService.cuentas().find((c) => c.id === this.cuentaOrigenId);
  }

  get cuentaDestino(): Cuenta | undefined {
    return this.cuentaService.cuentas().find((c) => c.id === this.cuentaDestinoId);
  }

  get divisasDiferentes(): boolean {
    const o = this.cuentaOrigen?.divisa ?? 'DOP';
    const d = this.cuentaDestino?.divisa ?? 'DOP';
    return !!this.cuentaOrigen && !!this.cuentaDestino && o !== d;
  }

  constructor() {
    addIcons({ closeOutline, swapHorizontalOutline, arrowForwardOutline, warningOutline });
  }

  ngOnInit(): void {
    const activa = this.cuentaService.cuentaActiva();
    if (activa) this.cuentaOrigenId = activa.id;
  }

  async onCuentasChange(): Promise<void> {
    this.tasaCambio = null;
    this.montoConvertido = null;
    if (this.divisasDiferentes) {
      await this.cargarTasa();
    }
    this.recalcularConvertido();
  }

  async onMontoChange(): Promise<void> {
    this.recalcularConvertido();
  }

  async aplicarDictado(texto: string): Promise<void> {
    const monto = extractVoiceAmount(texto);
    if (monto !== null) { this.monto = monto; this.recalcularConvertido(); }

    const frase = normalizeVoiceText(texto);
    const candidatas = this.cuentaService.cuentas()
      .map((cuenta) => ({ cuenta, nombre: normalizeVoiceText(cuenta.nombre), posicion: frase.indexOf(normalizeVoiceText(cuenta.nombre)) }))
      .filter((item) => item.nombre.length > 1 && item.posicion >= 0);
    const coincidencias = candidatas
      .filter((item) => !candidatas.some((otra) => otra.cuenta.id !== item.cuenta.id
        && otra.nombre.length > item.nombre.length && otra.posicion === item.posicion))
      .sort((a, b) => a.posicion - b.posicion)
      .map((item) => item.cuenta);
    const desde = coincidencias.find((cuenta) => {
      const pos = frase.indexOf(normalizeVoiceText(cuenta.nombre));
      return /\b(?:de|desde)\s*$/.test(frase.slice(Math.max(0, pos - 16), pos));
    });
    const hacia = coincidencias.find((cuenta) => {
      const pos = frase.indexOf(normalizeVoiceText(cuenta.nombre));
      return /\b(?:a|hacia|para)\s*$/.test(frase.slice(Math.max(0, pos - 16), pos));
    });
    const primera = desde ?? coincidencias[0];
    const segunda = hacia ?? coincidencias.find((cuenta) => cuenta.id !== primera?.id);
    if (primera) this.cuentaOrigenId = primera.id;
    if (segunda) this.cuentaDestinoId = segunda.id;
    if (!desde && !hacia && coincidencias.length >= 2) {
      this.cuentaOrigenId = coincidencias[0].id;
      this.cuentaDestinoId = coincidencias[1].id;
    }
    if (primera || segunda) await this.onCuentasChange();
    if (monto === null) await this.error('No detecté el monto. Completa ese dato antes de guardar.');
    else if (!primera || !segunda) await this.error('Monto reconocido. Selecciona o confirma las cuentas de origen y destino.');
  }

  private async cargarTasa(): Promise<void> {
    const o = this.cuentaOrigen?.divisa ?? 'DOP';
    const d = this.cuentaDestino?.divisa ?? 'DOP';
    this.cargandoTasa = true;
    try {
      this.tasaCambio = await this.exchangeService.getRate(o as any, d as any);
    } catch {
      this.tasaCambio = null;
    } finally {
      this.cargandoTasa = false;
    }
  }

  private recalcularConvertido(): void {
    if (this.divisasDiferentes && this.tasaCambio && this.monto) {
      this.montoConvertido = Math.round(this.monto * this.tasaCambio * 100) / 100;
    } else {
      this.montoConvertido = null;
    }
  }

  cancelar(): void {
    this.modalCtrl.dismiss();
  }

  async guardar(): Promise<void> {
    if (!this.cuentaOrigenId) return this.error('Selecciona la cuenta de origen');
    if (!this.cuentaDestinoId) return this.error('Selecciona la cuenta de destino');
    if (this.cuentaOrigenId === this.cuentaDestinoId) return this.error('Las cuentas deben ser diferentes');
    if (!this.monto || this.monto <= 0) return this.error('Ingresa un monto válido mayor a 0');

    if (this.divisasDiferentes && !this.tasaCambio) {
      await this.cargarTasa();
      if (!this.tasaCambio) return this.error('No se pudo obtener la tasa de cambio');
      this.recalcularConvertido();
    }

    const divisaOrigen = this.cuentaOrigen?.divisa;
    const divisaDestino = this.cuentaDestino?.divisa;

    try {
      await this.traspasoService.agregar(
        this.cuentaOrigenId,
        this.cuentaDestinoId,
        this.monto,
        this.fechaInput,
        this.nota.trim() || undefined,
        this.montoConvertido ?? undefined,
        divisaOrigen,
        divisaDestino,
      );
    } catch (e) {
      console.error('Error al registrar el traspaso:', e);
      return this.error('No se pudo registrar el traspaso. Intenta de nuevo.');
    }

    this.modalCtrl.dismiss({ guardado: true });
  }

  private async error(msg: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: msg, duration: 2500, color: 'danger', position: 'top',
    });
    await toast.present();
  }
}
