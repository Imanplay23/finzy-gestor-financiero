import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonItem, IonLabel } from '@ionic/angular/standalone';

@Component({
  standalone: true,
  selector: 'app-privacidad',
  template: `
    <ion-header><ion-toolbar>
      <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/configuracion" text=""></ion-back-button></ion-buttons>
      <ion-title>Política de privacidad</ion-title>
    </ion-toolbar></ion-header>
    <ion-content class="ion-padding legal-content">
      <p class="updated">Última actualización: 25 de octubre de 2026</p>
      <ion-card><ion-card-content>Finzy es una aplicación de gestión financiera personal. Esta política explica qué información se utiliza y cómo puedes solicitar su eliminación.</ion-card-content></ion-card>
      <ion-card><ion-card-header><ion-card-title>Información que utiliza Finzy</ion-card-title></ion-card-header><ion-card-content>
        <p>Al iniciar sesión con Google, Firebase Authentication proporciona a Finzy un identificador de usuario y, según tu cuenta, tu nombre y correo electrónico. Si eliges el modo invitado, Firebase crea una sesión anónima con un identificador aleatorio.</p>
        <p>Finzy guarda los datos que introduces para sus funciones: cuentas y saldos, categorías, períodos, ingresos, gastos, traspasos, metas y pasivos. Estos datos se guardan en el dispositivo para el funcionamiento sin conexión y, cuando utilizas una cuenta autenticada, se sincronizan con Cloud Firestore.</p>
        <p>Si dictas un movimiento, traspaso, meta o pasivo, el sistema operativo y el servicio de reconocimiento de voz disponible pueden procesar el audio para devolver una transcripción. Finzy usa esa transcripción para completar los campos que puede reconocer; revisa la información antes de confirmar. La disponibilidad del reconocimiento en el dispositivo depende del equipo y del idioma.</p>
      </ion-card-content></ion-card>
      <ion-card><ion-card-header><ion-card-title>Uso, servicios y conservación</ion-card-title></ion-card-header><ion-card-content>
        <p>La información se usa para mostrar tus registros, calcular presupuestos y estadísticas, sincronizar la cuenta y habilitar las funciones que solicitas. La autenticación y sincronización usan Firebase Authentication y Cloud Firestore de Google. Finzy no conecta con bancos ni inicia pagos.</p>
        <p>Las notificaciones de presupuesto, vencimientos y metas se programan localmente en el dispositivo. Para convertir montos, la app consulta ExchangeRate-API enviando los códigos de las divisas; no necesita enviarle tus movimientos financieros para obtener una tasa.</p>
        <p>Los datos asociados a la cuenta se conservan hasta que solicites eliminarla. Al eliminar la cuenta, Finzy elimina el perfil y los documentos asociados de Firestore y solicita a Firebase Authentication borrar la identidad. Los datos de invitado sin vincular permanecen en el dispositivo original hasta que se borren allí.</p>
      </ion-card-content></ion-card>
      <ion-card><ion-card-header><ion-card-title>Tus opciones y contacto</ion-card-title></ion-card-header><ion-card-content>
        <p>Puedes cambiar los datos desde Finzy, exportar movimientos en CSV o eliminar la cuenta en Configuración. También puedes iniciar sesión y solicitar la eliminación desde la página externa:</p>
        <ion-item button routerLink="/eliminar-cuenta"><ion-label>Ir a eliminación de cuenta</ion-label></ion-item>
        <p>Para consultas de privacidad, contacta al desarrollador en <a href="mailto:soportefinzy@gmail.com">soportefinzy@gmail.com</a>.</p>
      </ion-card-content></ion-card>
    </ion-content>
  `,
  styles: [`
    .legal-content { max-width: 850px; margin-inline: auto; }
    .updated { color: var(--ion-color-medium); font-size: 13px; }
    ion-card { margin: 0 0 14px; }
    ion-card-title { font-size: 16px; }
    ion-card-content { line-height: 1.55; }
    p { margin: 0 0 12px; }
  `],
  imports: [RouterLink, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonItem, IonLabel],
})
export class PrivacidadPage {}
