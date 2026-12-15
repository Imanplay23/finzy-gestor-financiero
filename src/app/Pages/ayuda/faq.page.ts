import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent,
  IonAccordionGroup, IonAccordion, IonItem, IonLabel, IonIcon, IonCard, IonCardContent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { helpCircleOutline, cloudOfflineOutline, walletOutline, micOutline, shieldCheckmarkOutline } from 'ionicons/icons';

@Component({
  standalone: true,
  selector: 'app-faq',
  template: `
    <ion-header><ion-toolbar>
      <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/configuracion" text=""></ion-back-button></ion-buttons>
      <ion-title>Preguntas frecuentes</ion-title>
    </ion-toolbar></ion-header>
    <ion-content class="ion-padding help-content">
      <ion-card><ion-card-content>Respuestas rápidas para administrar tu dinero con Finzy.</ion-card-content></ion-card>
      <ion-accordion-group expand="inset">
        @for (item of preguntas; track item.pregunta) {
          <ion-accordion [value]="item.pregunta">
            <ion-item slot="header"><ion-label>{{ item.pregunta }}</ion-label></ion-item>
            <div class="ion-padding" slot="content">{{ item.respuesta }}</div>
          </ion-accordion>
        }
      </ion-accordion-group>
      <ion-item class="help-links" button routerLink="/privacidad">
        <ion-icon slot="start" name="shield-checkmark-outline" color="primary"></ion-icon>
        <ion-label>Lee la política de privacidad</ion-label>
      </ion-item>
      <ion-item class="help-links" button routerLink="/eliminar-cuenta">
        <ion-icon slot="start" name="cloud-offline-outline" color="danger"></ion-icon>
        <ion-label>Solicitar eliminación de cuenta</ion-label>
      </ion-item>
    </ion-content>
  `,
  styles: [`
    .help-content { max-width: 850px; margin-inline: auto; }
    ion-card { margin: 0 0 14px; }
    ion-accordion { margin: 0 0 8px; border: 1px solid var(--ion-color-step-150); border-radius: 14px; overflow: hidden; }
    [slot="content"] { line-height: 1.55; color: var(--ion-color-medium-shade); }
    .help-links { margin-top: 8px; border-radius: 12px; }
  `],
  imports: [RouterLink, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonAccordionGroup, IonAccordion, IonItem, IonLabel, IonIcon, IonCard, IonCardContent],
})
export class FaqPage {
  preguntas = [
    { pregunta: '¿Puedo usar Finzy sin crear una cuenta?', respuesta: 'Sí. Puedes continuar como invitado. Tus datos de invitado se guardan en ese dispositivo; al vincularlos con Google puedes respaldarlos y sincronizarlos.' },
    { pregunta: '¿Qué diferencia hay entre mis cuentas de dinero y mi perfil?', respuesta: 'Tus cuentas de dinero son las que registras en Finzy, como efectivo, una tarjeta o una cuenta de banco. Mi perfil es tu acceso a Finzy: puede ser una sesión de invitado o tu usuario de Google.' },
    { pregunta: '¿Finzy funciona sin internet?', respuesta: 'Sí. Finzy está diseñada para trabajar sin conexión. Los datos del invitado permanecen en el dispositivo; los cambios de una cuenta conectada se sincronizan con Firestore al recuperar conexión.' },
    { pregunta: '¿Qué diferencia hay entre balance inicial y disponible?', respuesta: 'El balance inicial es el monto asignado al comenzar el período. El disponible se calcula considerando también los ingresos, gastos y fondos apartados en metas.' },
    { pregunta: '¿Los traspasos entre mis cuentas cuentan como gastos?', respuesta: 'No. Un traspaso mueve dinero entre cuentas propias y no representa consumo. Por eso no se incluye en las estadísticas de gastos.' },
    { pregunta: '¿Los aportes a metas y los abonos a pasivos cuentan igual?', respuesta: 'No. El aporte a una meta aparta dinero propio y no se cuenta como gasto de consumo. Un abono a un pasivo sí es una salida de dinero y se registra como gasto en su categoría.' },
    { pregunta: '¿Qué puedo registrar con voz?', respuesta: 'Puedes dictar gastos e ingresos; si Finzy reconoce con confianza el monto y la categoría, los registra automáticamente. Comprueba luego el movimiento en la lista y corrige cualquier dato si hace falta. En traspasos, metas y pasivos el dictado completa los datos reconocidos y tú confirmas las cuentas, fechas y demás campos antes de guardar. El reconocimiento depende del dispositivo y puede usar su servicio de voz.' },
    { pregunta: '¿Puedo cambiar la divisa?', respuesta: 'Sí, en Configuración. Finzy convierte los saldos y registros relacionados usando las tasas de cambio disponibles. Confirma la conversión antes de aplicarla.' },
    { pregunta: '¿Cómo elimino mi perfil de Finzy y mis datos?', respuesta: 'Desde Configuración toca “Eliminar perfil y datos” y confirma escribiendo ELIMINAR. Se requiere conexión. También puedes abrir esta página web, iniciar sesión con Google y seguir los pasos de eliminación.' },
    { pregunta: '¿Qué ocurre con los datos del modo invitado al borrar mi perfil?', respuesta: 'Si borras los datos desde una sesión de invitado, también se eliminan sus registros locales. Si habías conservado datos de invitado separados al usar un perfil de Google, esos datos no vinculados permanecen en el dispositivo hasta que los borres desde Finzy o sus ajustes de almacenamiento.' },
  ];

  constructor() { addIcons({ helpCircleOutline, cloudOfflineOutline, walletOutline, micOutline, shieldCheckmarkOutline }); }
}
