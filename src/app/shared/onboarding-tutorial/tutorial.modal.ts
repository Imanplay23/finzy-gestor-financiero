import { Component, inject } from '@angular/core';
import {
  IonButton,
  IonIcon,
  IonProgressBar,
  ModalController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  barChartOutline,
  flagOutline,
  homeOutline,
  swapHorizontalOutline,
  walletOutline,
} from 'ionicons/icons';

interface TutorialStep {
  eyebrow: string;
  title: string;
  description: string;
  tip: string;
  icon: string;
}

@Component({
  standalone: true,
  selector: 'app-tutorial-modal',
  templateUrl: './tutorial.modal.html',
  styleUrl: './tutorial.modal.scss',
  imports: [IonButton, IonIcon, IonProgressBar],
})
export class TutorialModal {
  private modalController = inject(ModalController);

  readonly steps: TutorialStep[] = [
    {
      eyebrow: 'Tu punto de partida',
      title: 'Bienvenido a Finzy',
      description:
        'Lleva tus cuentas, organiza tu presupuesto y entiende cómo se mueve tu dinero desde un solo lugar.',
      tip: 'Puedes comenzar como invitado y vincular tu cuenta con Google más adelante.',
      icon: homeOutline,
    },
    {
      eyebrow: 'Paso 1 de 4',
      title: 'Configura tu balance',
      description:
        'En Inicio puedes establecer el balance inicial de tu período. En Presupuesto verás cuánto tienes disponible y podrás definir límites por categoría.',
      tip: 'Los ingresos y gastos registrados actualizan el disponible del período.',
      icon: walletOutline,
    },
    {
      eyebrow: 'Paso 2 de 4',
      title: 'Registra tus movimientos',
      description:
        'En Movimientos agrega gastos, ingresos y traspasos entre tus propias cuentas. También puedes dictar con voz cuando te resulte más cómodo.',
      tip: 'Si Finzy reconoce el monto y la categoría del dictado, puede agregar el movimiento automáticamente.',
      icon: swapHorizontalOutline,
    },
    {
      eyebrow: 'Paso 3 de 4',
      title: 'Avanza con tus metas',
      description:
        'En Presupuesto cambia a Metas para crear objetivos de ahorro y registrar aportes. En Pasivos puedes llevar deudas y abonar a sus balances.',
      tip: 'Las fechas y el progreso te ayudan a saber qué requiere atención.',
      icon: flagOutline,
    },
    {
      eyebrow: 'Paso 4 de 4',
      title: 'Revisa y personaliza',
      description:
        'Inicio muestra el resumen de tus cuentas; Estadísticas te ayuda a entender tus gastos. En Configuración puedes ajustar cuentas, divisa, categorias, alertas y apariencia.',
      tip: 'Puedes volver a abrir esta guía desde Configuración cuando quieras.',
      icon: barChartOutline,
    },
  ];

  index = 0;

  constructor() {
    addIcons({
      barChartOutline,
      flagOutline,
      homeOutline,
      swapHorizontalOutline,
      walletOutline,
    });
  }

  get step(): TutorialStep {
    return this.steps[this.index];
  }
  get progress(): number {
    return (this.index + 1) / this.steps.length;
  }
  get isLastStep(): boolean {
    return this.index === this.steps.length - 1;
  }

  previous(): void {
    if (this.index > 0) this.index--;
  }

  next(): void {
    if (this.isLastStep) {
      void this.finish();
      return;
    }
    this.index++;
  }

  async finish(): Promise<void> {
    await this.modalController.dismiss(undefined, 'complete');
  }
}
