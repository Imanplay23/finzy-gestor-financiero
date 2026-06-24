import { Injectable, inject, effect } from '@angular/core';
import { AuthService } from './auth.service';
import { CuentaService } from './cuenta.service';
import { PeriodoService } from './periodo.service';
import { TransaccionService } from './transaccion.service';
import { TraspasoService } from './traspaso.service';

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

  constructor() {
    // 1. Cuando el usuario se autentica → suscribirse a sus cuentas
    effect(() => {
      const usuario = this.authService.usuario();
      if (usuario) {
        this.cuentaService.iniciar();
      } else {
        this.cuentaService.detener();
        this.periodoService.periodoActivo.set(null);
        this.transaccionService.detener();
        this.traspasoService.detener();
      }
    });

    // 2. Cuando cambia la cuenta activa → cargar su periodo y traspasos
    effect(() => {
      const cuenta = this.cuentaService.cuentaActiva();
      if (!cuenta) return;

      this.traspasoService.iniciar(cuenta.id);
      this.periodoService.cargarPeriodoActivo(cuenta.id);
      this.periodoService.cargarHistorial(cuenta.id);
    });

    // 3. Cuando cambia el periodo activo → suscribirse a sus transacciones
    effect(() => {
      const periodo = this.periodoService.periodoActivo();
      if (periodo) {
        this.transaccionService.iniciar(periodo.id);
      } else {
        this.transaccionService.detener();
      }
    });
  }
}
