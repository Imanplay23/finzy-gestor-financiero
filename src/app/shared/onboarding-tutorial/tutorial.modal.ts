import { Component, inject } from '@angular/core';
import { IonButton, IonProgressBar, ModalController } from '@ionic/angular/standalone';

interface TutorialStep {
  eyebrow: string;
  title: string;
  description: string;
  tip: string;
  image: string;
  imageAlt: string;
}

@Component({
  standalone: true,
  selector: 'app-tutorial-modal',
  templateUrl: './tutorial.modal.html',
  styleUrl: './tutorial.modal.scss',
  imports: [IonButton, IonProgressBar],
})
export class TutorialModal {
  private modalController = inject(ModalController);

  readonly steps: TutorialStep[] = [
    {
      eyebrow: 'Inicio',
      title: 'Tu dinero, de un vistazo',
      description: 'Desde Inicio ves tus cuentas y el resumen del período. Si todavía no tienes uno, Finzy te guía para configurarlo.',
      tip: 'Puedes comenzar como invitado y vincular Google más adelante para respaldar tus datos.',
      image: 'assets/onboarding/inicio.png',
      imageAlt: 'Inicio de Finzy vacío, con la opción para configurar el balance inicial.',
    },
    {
      eyebrow: 'Movimientos',
      title: 'Registra lo que entra y sale',
      description: 'Cambia entre Gastos, Ingresos y Traspasos. Pulsa el botón + para abrir el formulario del tipo que seleccionaste.',
      tip: 'Antes de guardar, revisa la cuenta, la categoría y el monto.',
      image: 'assets/onboarding/movimientos.png',
      imageAlt: 'Pantalla de Movimientos vacía con los segmentos Gastos, Ingresos y Traspasos.',
    },
    {
      eyebrow: 'Presupuesto · Período',
      title: 'Crea un período y define tu balance',
      description: 'El período organiza tus ingresos, gastos y límites por categoría durante una semana, quincena o mes.',
      tip: 'El balance disponible se actualiza al registrar movimientos.',
      image: 'assets/onboarding/periodo.png',
      imageAlt: 'Pestaña Período vacía, con la opción para crear un período.',
    },
    {
      eyebrow: 'Presupuesto · Metas',
      title: 'Ahorra para lo que te importa',
      description: 'Crea una meta con el monto que quieres alcanzar y registra tus aportes para seguir el progreso.',
      tip: 'Ponle una fecha objetivo para tener una referencia de avance.',
      image: 'assets/onboarding/metas.png',
      imageAlt: 'Pestaña Metas vacía, con la opción para crear una meta de ahorro.',
    },
    {
      eyebrow: 'Presupuesto · Pasivos',
      title: 'Dale seguimiento a tus deudas',
      description: 'Registra tus pasivos para consultar el balance pendiente, las cuotas y sus fechas importantes.',
      tip: 'Anota cada abono para mantener actualizado el saldo.',
      image: 'assets/onboarding/pasivos.png',
      imageAlt: 'Pestaña Pasivos vacía, con la opción para registrar un pasivo.',
    },
    {
      eyebrow: 'Estadísticas',
      title: 'Entiende cómo se mueve tu dinero',
      description: 'Consulta el resumen de tu cuenta y los gastos por categoría cuando tengas movimientos registrados.',
      tip: 'Puedes volver a abrir esta guía desde Configuración cuando quieras.',
      image: 'assets/onboarding/estadisticas.png',
      imageAlt: 'Pantalla de Estadísticas vacía, con la indicación de configurar un presupuesto.',
    },
  ];

  index = 0;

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
