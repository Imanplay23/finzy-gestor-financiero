import { Injectable, inject, effect } from '@angular/core';
import { AuthService } from './auth.service';
import { CuentaService } from './cuenta.service';
import { PeriodoService } from './periodo.service';
import { TransaccionService } from './transaccion.service';
import { TraspasoService } from './traspaso.service';
import { CategoriaService } from './categoria.service';
import { MetaService } from './meta.service';
import { PasivoService } from './pasivo.service';

/**
 * Centraliza la carga reactiva de todos los datos del usuario.
 * Se instancia una vez en AppComponent y los efectos manejan todo el ciclo de vida.
 */
@Injectable({ providedIn: 'root' })
export class DatabaseService {
  private authService = inject(AuthService);
  private cuentaService = inject(CuentaService);
  private periodoService = inject(PeriodoService);
  private transaccionService = inject(TransaccionService);
  private traspasoService = inject(TraspasoService);
  private categoriaService = inject(CategoriaService);
  private metaService = inject(MetaService);
  private pasivoService = inject(PasivoService);

  constructor() {
    // 1. Cuando el usuario se autentica → suscribirse a sus cuentas y categorías
    let uidAnterior: string | null = null;
    effect(() => {
      const usuario = this.authService.usuario();
      const uidActual = usuario?.uid ?? null;

      // Reiniciamos TODO el estado reactivo (incluida cuentaActiva) cada vez
      // que el uid realmente cambia, no solo cuando se cierra sesión. Esto es
      // necesario porque al vincular una sesión de invitado con una cuenta de
      // Google que YA existía, Firebase Auth cambia de uid anónimo al uid
      // real sin pasar por un estado intermedio "sin usuario" — sin este
      // reinicio explícito, cuentaActiva se quedaba apuntando a la cuenta
      // local de invitado (que ya no existe en la nueva suscripción) en vez
      // de recalcularse a la primera cuenta real del usuario.
      if (uidActual !== uidAnterior) {
        this.cuentaService.detener();
        this.periodoService.detenerPeriodo();
        this.transaccionService.detener();
        this.transaccionService.detenerAbonosPasivos();
        this.traspasoService.detener();
        this.categoriaService.detener();
        this.metaService.detener();
        this.pasivoService.detener();
        uidAnterior = uidActual;
      }

      if (usuario) {
        this.cuentaService.iniciar();
        this.categoriaService.iniciar();
        this.transaccionService.iniciarAbonosPasivos();
      }
    });

    // 2. Cuando cambia la cuenta activa → cargar su periodo, traspasos, metas y pasivos
    effect(() => {
      const cuenta = this.cuentaService.cuentaActiva();
      if (!cuenta) return;

      this.traspasoService.iniciar(cuenta.id);
      this.periodoService.iniciarPeriodoActivo(cuenta.id);
      this.periodoService.cargarHistorial(cuenta.id);
      this.metaService.iniciar(cuenta.id);
      this.pasivoService.iniciar();
    });

    // 3. Solo re-suscribir cuando cambia el ID del periodo (no al cambiar presupuesto u otros campos)
    effect(() => {
      const periodoId = this.periodoService.periodoActivo()?.id ?? null;
      if (periodoId) {
        this.transaccionService.iniciar(periodoId);
      } else {
        this.transaccionService.detener();
      }
    });
  }
}
