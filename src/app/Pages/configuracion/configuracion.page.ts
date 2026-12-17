import { Component, inject } from '@angular/core';
import {
  AlertController, ToastController, ModalController, LoadingController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonCard, IonCardHeader, IonCardTitle,
  IonItem, IonLabel, IonIcon, IonToggle,
  IonItemSliding, IonItemOptions, IonItemOption,
  IonNote, IonSelect, IonSelectOption, IonButtons, IonBackButton } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { Router, RouterLink } from '@angular/router';
import {
  moonOutline, sunnyOutline, calendarOutline, cashOutline,
  personCircleOutline, logOutOutline, informationCircleOutline,
  createOutline, trashOutline, addCircleOutline,
  walletOutline, cardOutline, businessOutline, phonePortraitOutline,
  briefcaseOutline, homeOutline, carOutline,
  notificationsOutline, pricetagsOutline, chevronForwardOutline, logoGoogle,
  settingsOutline, refreshOutline,
  helpCircleOutline, shieldCheckmarkOutline,
} from 'ionicons/icons';
import { ThemeService } from '../../Core/services/theme.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AuthService } from '../../Core/services/auth.service';
import { NotificationService } from '../../Core/services/notification.service';
import { ExchangeRateService } from '../../Core/services/exchange-rate.service';
import { PeriodoService } from '../../Core/services/periodo.service';
import { TraspasoService } from '../../Core/services/traspaso.service';
import { MetaService } from '../../Core/services/meta.service';
import { Divisa } from '../../Core/models';
import { NuevaCuentaModal } from '../../modals/nueva-cuenta/nueva-cuenta.modal';
import { CategoriasModal } from '../../modals/categorias/categorias.modal';
import { Cuenta } from '../../Core/models';
import { TutorialService } from '../../shared/onboarding-tutorial/tutorial.service';
import { TransaccionService } from 'src/app/Core/services/transaccion.service';
import { Firestore, collection, getDocs } from '@angular/fire/firestore';
import { GuestStorageService } from '../../Core/services/guest-storage.service';

@Component({
  selector: 'app-configuracion',
  templateUrl: 'configuracion.page.html',
  styleUrls: ['configuracion.page.scss'],
  imports: [RouterLink, IonBackButton, IonButtons, 
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonCard, IonCardHeader, IonCardTitle,
    IonItem, IonLabel, IonIcon, IonToggle,
    IonItemSliding, IonItemOptions, IonItemOption,
    IonNote, IonSelect, IonSelectOption,
  ],
})
export class ConfiguracionPage {
  themeService = inject(ThemeService);
  cuentaService = inject(CuentaService);
  authService = inject(AuthService);
  private notificationService = inject(NotificationService);
   private transaccionService = inject(TransaccionService);
  private exchangeRateService = inject(ExchangeRateService);
  private periodoService = inject(PeriodoService);
  private traspasoService = inject(TraspasoService);
  private metaService = inject(MetaService);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private modalCtrl = inject(ModalController);
  private tutorialService = inject(TutorialService);
  private router = inject(Router);
  private firestore = inject(Firestore);
  private guestStorage = inject(GuestStorageService);
  private loadingCtrl = inject(LoadingController);

  readonly divisas: { valor: Divisa; label: string }[] = [
    { valor: 'DOP', label: 'Peso dominicano (DOP)' },
    { valor: 'USD', label: 'Dólar estadounidense (USD)' },
    { valor: 'EUR', label: 'Euro (EUR)' },
    { valor: 'GBP', label: 'Libra esterlina (GBP)' },
    { valor: 'MXN', label: 'Peso mexicano (MXN)' },
    { valor: 'COP', label: 'Peso colombiano (COP)' },
  ];

  readonly version = '1.3.0';

  // displayName y email se leen directamente de authService.displayName() y authService.email() en el template

  constructor() {
    addIcons({
      moonOutline, sunnyOutline, calendarOutline, cashOutline,
      personCircleOutline, logOutOutline, informationCircleOutline,
      createOutline, trashOutline, addCircleOutline,
      walletOutline, cardOutline, businessOutline, phonePortraitOutline,
      briefcaseOutline, homeOutline, carOutline,
      notificationsOutline, pricetagsOutline, chevronForwardOutline, logoGoogle,
      settingsOutline, refreshOutline,
      helpCircleOutline, shieldCheckmarkOutline,
    });
  }

  actualizandoTasas = false;

  verTutorial(): void {
    void this.tutorialService.repetirDesdeInicio().then(() => this.router.navigate(['/tabs/dashboard']));
  }

  ionViewDidEnter(): void {
    window.setTimeout(() => void this.tutorialService.mostrarSiCorresponde('configuracion', [
      {
        target: '[data-tour="settings-appearance"]', eyebrow: 'Configuración · Apariencia',
        title: 'Adapta Finzy a tu gusto',
        description: 'Cambia entre el modo claro y oscuro desde aquí.',
      },
      {
        target: '[data-tour="settings-accounts"]', eyebrow: 'Configuración · Cuentas',
        title: 'Administra tus cuentas',
        description: 'Agrega, edita o elimina tus cuentas de dinero. Desliza una cuenta para ver sus acciones.',
      },
      {
        target: '[data-tour="settings-categories"]', eyebrow: 'Configuración · Categorías',
        title: 'Organiza los movimientos a tu manera',
        description: 'Personaliza las categorías disponibles para gastos e ingresos.',
      },
      {
        target: '[data-tour="settings-currency"]', eyebrow: 'Configuración · Divisa',
        title: 'Elige tu moneda y actualiza tasas',
        description: 'Finzy te advierte qué montos se convertirán antes de cambiar la divisa de toda la app.',
      },
      {
        target: '[data-tour="settings-notifications"]', eyebrow: 'Configuración · Alertas',
        title: 'Mantén tus recordatorios al día',
        description: 'Reprograma avisos de gastos, límites por categoría, vencimientos y metas.',
      },
      {
        target: '[data-tour="settings-help"]', eyebrow: 'Configuración · Ayuda',
        title: 'Encuentra respuestas o vuelve a la guía',
        description: 'Consulta las preguntas frecuentes, escribe a soporte o reinicia las guías de Finzy.',
      },
    ]), 350);
  }

  get ultimaActualizacionTasas(): string | null {
    const ts = this.exchangeRateService.obtenerUltimaActualizacion();
    if (!ts) return null;
    return new Date(ts).toLocaleString('es-DO', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  }

  async actualizarTasas(): Promise<void> {
    if (this.actualizandoTasas) return;
    this.actualizandoTasas = true;
    let mensaje = 'Tasas de cambio actualizadas';
    let color = 'success';
    try {
      await this.exchangeRateService.actualizarTodas();
    } catch {
      mensaje = 'No se pudieron actualizar las tasas. Revisa tu conexión.';
      color = 'danger';
    } finally {
      this.actualizandoTasas = false;
    }
    await this.mostrarToast(mensaje, color);
  }

  async abrirCategorias(tipo: 'gasto' | 'ingreso'): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: CategoriasModal,
      componentProps: { tipo },
      breakpoints: [0, 0.9, 1],
      initialBreakpoint: 0.9,
    });
    await modal.present();
  }

  async abrirNuevaCuenta(cuenta?: Cuenta): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevaCuentaModal,
      componentProps: { cuenta: cuenta ?? null, canDismiss: true },
      breakpoints: [0, 0.95, 1],
      initialBreakpoint: 0.95,
    });
    await modal.present();
  }

  async eliminarCuenta(cuenta: Cuenta): Promise<void> {
    if (this.cuentaService.cuentas().length <= 1) {
      const alert = await this.alertCtrl.create({
        header: 'Conserva al menos una cuenta',
        message: 'Finzy necesita una cuenta para guardar balances y movimientos. Crea otra cuenta antes de eliminar esta.',
        buttons: [
          { text: 'Ahora no', role: 'cancel' },
          { text: 'Crear cuenta', role: 'crear-cuenta' },
        ],
      });
      await alert.present();
      const { role } = await alert.onDidDismiss();
      if (role === 'crear-cuenta') await this.abrirNuevaCuenta();
      return;
    }

    const alert = await this.alertCtrl.create({
      header: 'Eliminar cuenta',
      message: `¿Eliminar "${cuenta.nombre}"? Se perderán todos sus datos.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            await this.cuentaService.eliminar(cuenta.id);
            await this.mostrarToast('Cuenta eliminada', 'danger');
          },
        },
      ],
    });
    await alert.present();
  }

  async reprogramarNotificaciones(): Promise<void> {
    try {
      const concedido = await this.notificationService.init();
      if (concedido) {
        await this.mostrarToast('Notificaciones reprogramadas', 'success');
      } else {
        await this.mostrarToast('Activa los permisos de notificación en los ajustes del sistema', 'warning');
      }
    } catch (e: any) {
      await this.mostrarToast(e.message ?? 'No se pudieron reprogramar las notificaciones', 'danger');
    }
  }
  
  async vincularConGoogle(): Promise<void> {
    try {
      await this.authService.vincularConGoogle();
      await this.mostrarToast('Cuenta vinculada con Google', 'success');
    } catch (e: any) {
      await this.mostrarToast(e.message ?? 'No se pudo vincular la cuenta', 'danger');
    }
  }

  async cambiarDivisa(nueva: Divisa, selector: IonSelect): Promise<void> {
    const actual = this.authService.usuario()?.divisa ?? 'DOP';
    if (actual === nueva) return;
    selector.value = actual;

    let loading: HTMLIonLoadingElement | undefined;
    let conversion: { factoresPorDivisa: Record<string, number>; mensaje: string };
    try {
      loading = await this.loadingCtrl.create({ message: 'Calculando los montos…' });
      await loading.present();
      conversion = await this.prepararResumenConversion(actual, nueva);
    } catch {
      selector.value = actual;
      await this.mostrarToast('No se pudieron calcular los montos. Revisa tu conexión e inténtalo de nuevo.', 'danger');
      return;
    } finally {
      await loading?.dismiss();
    }

    const alert = await this.alertCtrl.create({
      header: 'Cambiar divisa',
      message: conversion.mensaje,
      cssClass: 'currency-conversion-alert',
      buttons: [
        { text: 'Cancelar', role: 'cancel', handler: () => { selector.value = actual; } },
        {
          text: 'Convertir montos',
          handler: async () => {
            try {
              const cuentas = this.cuentaService.cuentas();
              const factoresPorDivisa = conversion.factoresPorDivisa;

              // Factor por cuenta (según SU PROPIA divisa), para que periodos,
              // transacciones, traspasos y metas se conviertan con la tasa correcta
              // según la cuenta a la que pertenecen — no con un único factor global.
              const factorPorCuenta: Record<string, number> = {};
              for (const c of cuentas) {
                factorPorCuenta[c.id] = factoresPorDivisa[c.divisa ?? 'DOP'] ?? 1;
              }

              await Promise.all([
                this.cuentaService.convertirMontos(factoresPorDivisa, nueva),
                this.periodoService.convertirMontos(factorPorCuenta),
                this.transaccionService.convertirMontos(factorPorCuenta),
                this.traspasoService.convertirMontos(factorPorCuenta, nueva),
                this.metaService.convertirMontos(factorPorCuenta),
                // Los pasivos NO se tocan: tienen su propia divisa fija (Pasivo.divisa)
                // y no dependen de la divisa global del usuario.
              ]);
              await this.authService.actualizarDivisa(nueva);
              selector.value = nueva;
              await this.mostrarToast(`Divisa cambiada a ${nueva}`, 'success');
            } catch {
              selector.value = actual;
              await this.mostrarToast('Error al obtener la tasa de cambio. Intenta de nuevo.', 'danger');
            }
          },
        },
      ],
    });
    await alert.present();
  }

  private async prepararResumenConversion(
    divisaActual: Divisa,
    nueva: Divisa,
  ): Promise<{ factoresPorDivisa: Record<string, number>; mensaje: string }> {
    const datos = await this.obtenerDatosConversion();
    const monedaPorCuenta = new Map<string, Divisa>(
      datos.cuentas.map((cuenta) => [cuenta.id, (cuenta.divisa ?? divisaActual) as Divisa]),
    );
    const divisasOrigen = Array.from(new Set(datos.cuentas.map((cuenta) =>
      (cuenta.divisa ?? divisaActual) as Divisa,
    )));
    const factoresPorDivisa: Record<string, number> = { [nueva]: 1 };
    for (const divisa of divisasOrigen) {
      if (divisa !== nueva) factoresPorDivisa[divisa] = await this.exchangeRateService.getRate(divisa, nueva);
    }

    type Totales = Record<string, number>;
    const filas: { nombre: string; totales: Totales }[] = [];
    const fila = (nombre: string): Totales => {
      const totales: Totales = {};
      filas.push({ nombre, totales });
      return totales;
    };
    const sumar = (totales: Totales, divisa: Divisa, monto: unknown): void => {
      if (typeof monto !== 'number' || !Number.isFinite(monto)) return;
      totales[divisa] = (totales[divisa] ?? 0) + monto;
    };
    const divisaDe = (cuentaId: string | undefined): Divisa =>
      monedaPorCuenta.get(cuentaId ?? '') ?? divisaActual;

    const saldos = fila('Saldos de cuentas');
    for (const cuenta of datos.cuentas) sumar(saldos, divisaDe(cuenta.id), cuenta.saldo);

    const movimientos = fila('Movimientos guardados');
    for (const movimiento of datos.transacciones) {
      sumar(movimientos, divisaDe(movimiento.cuentaId), movimiento.monto);
    }

    const presupuestos = fila('Presupuestos de períodos');
    const historicos = fila('Totales guardados de períodos');
    const limites = fila('Límites por categoría');
    for (const periodo of datos.periodos) {
      const divisa = divisaDe(periodo.cuentaId);
      sumar(presupuestos, divisa, periodo.presupuesto);
      sumar(historicos, divisa, periodo.totalGastado);
      sumar(historicos, divisa, periodo.totalIngresado);
      for (const monto of Object.values(periodo.presupuestosCategoria ?? {})) sumar(limites, divisa, monto);
    }

    const traspasosOrigen = fila('Montos de traspasos (origen)');
    const traspasosDestino = fila('Montos de traspasos (destino)');
    for (const traspaso of datos.traspasos) {
      sumar(traspasosOrigen, divisaDe(traspaso.cuentaOrigenId), traspaso.monto);
      sumar(traspasosDestino, divisaDe(traspaso.cuentaDestinoId), traspaso.montoDestino ?? traspaso.monto);
    }

    const objetivos = fila('Montos objetivo de metas');
    const ahorros = fila('Ahorro acumulado en metas');
    for (const meta of datos.metas) {
      const divisa = divisaDe(meta.cuentaId);
      sumar(objetivos, divisa, meta.montoObjetivo);
      sumar(ahorros, divisa, meta.montoActual);
    }

    const contenido = filas
      .filter(({ totales }) => Object.keys(totales).length > 0)
      .map(({ nombre, totales }) => {
        const antes = Object.entries(totales)
          .map(([divisa, monto]) => this.formatearMonto(monto, divisa))
          .join(' + ');
        const convertido = Object.entries(totales).reduce(
          (total, [divisa, monto]) => total + monto * (factoresPorDivisa[divisa] ?? 1), 0,
        );
        return `${nombre}:\n${antes}\n≈ ${this.formatearMonto(convertido, nueva)}`;
      }).join('\n\n');

    const mensaje = [
      `Estos son los montos guardados que se convertirán a ${nueva}. Los importes finales son estimados y usan las tasas consultadas ahora:`,
      contenido,
      'Los pasivos conservarán su divisa original. ¿Deseas continuar?',
    ].filter(Boolean).join('\n\n');
    return { factoresPorDivisa, mensaje };
  }

  private async obtenerDatosConversion(): Promise<{
    cuentas: any[]; periodos: any[]; transacciones: any[]; traspasos: any[]; metas: any[];
  }> {
    if (this.authService.esInvitado()) {
      const datos = this.guestStorage.exportAll() as Record<string, any[]>;
      return {
        cuentas: datos['cuentas'] ?? [],
        periodos: datos['periodos'] ?? [],
        transacciones: datos['transacciones'] ?? [],
        traspasos: datos['traspasos'] ?? [],
        metas: datos['metas'] ?? [],
      };
    }

    const uid = this.authService.uid;
    if (!uid) throw new Error('No hay una sesión activa.');
    const base = `usuarios/${uid}`;
    const [cuentas, periodos, transacciones, traspasos, metas] = await Promise.all(
      ['cuentas', 'periodos', 'transacciones', 'traspasos', 'metas'].map((nombre) =>
        getDocs(collection(this.firestore, `${base}/${nombre}`)),
      ),
    );
    const convertir = (snapshot: any): any[] =>
      snapshot.docs.map((documento: any) => ({
        ...(documento.data() as Record<string, unknown>), id: documento.id,
      }));
    return {
      cuentas: convertir(cuentas),
      periodos: convertir(periodos),
      transacciones: convertir(transacciones),
      traspasos: convertir(traspasos),
      metas: convertir(metas),
    };
  }

  private formatearMonto(monto: number, divisa: string): string {
    try {
      return new Intl.NumberFormat('es-DO', {
        style: 'currency', currency: divisa, maximumFractionDigits: 2,
      }).format(monto);
    } catch {
      return `${monto.toFixed(2)} ${divisa}`;
    }
  }

  async cerrarSesion(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Cerrar sesión',
      message: '¿Estás seguro de que quieres cerrar sesión?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Cerrar sesión',
          role: 'destructive',
          handler: () => this.authService.cerrarSesion(),
        },
      ],
    });
    await alert.present();
  }

  async confirmarEliminarCuenta(): Promise<void> {
    const esInvitado = this.authService.esInvitado();
    const alert = await this.alertCtrl.create({
      header: esInvitado ? 'Borrar datos de invitado' : 'Eliminar perfil y datos',
      message: esInvitado
        ? 'Se borrarán permanentemente los registros de Finzy guardados en este dispositivo. Esta acción no se puede deshacer.'
        : 'Se eliminarán permanentemente tu perfil de Finzy y los datos financieros sincronizados. Esta acción no se puede deshacer.',
      inputs: [{ name: 'confirmacion', type: 'text', placeholder: 'Escribe ELIMINAR' }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: esInvitado ? 'Borrar datos' : 'Eliminar definitivamente', role: 'destructive',
          handler: async (data) => {
            if (data.confirmacion?.trim().toUpperCase() !== 'ELIMINAR') {
              await this.mostrarToast('Escribe ELIMINAR para confirmar.', 'warning');
              return false;
            }
            try {
              await this.authService.eliminarCuentaCompleta();
            } catch (error: any) {
              await this.mostrarToast(error?.message ?? 'No se pudo eliminar la cuenta.', 'danger');
              return false;
            }
            return true;
          },
        },
      ],
    });
    await alert.present();
  }

  private async mostrarToast(message: string, color: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 2000, color, position: 'bottom' });
    await toast.present();
  }
}
