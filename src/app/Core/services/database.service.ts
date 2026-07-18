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
    effect(() => {
      const usuario = this.authService.usuario();
      if (usuario) {
        this.cuentaService.iniciar();
        this.categoriaService.iniciar();
        this.transaccionService.iniciarAbonosPasivos();
      } else {
        this.cuentaService.detener();
        this.periodoService.detenerPeriodo();
        this.transaccionService.detener();
        this.transaccionService.detenerAbonosPasivos();
        this.traspasoService.detener();
        this.categoriaService.detener();
        this.metaService.detener();
        this.pasivoService.detener();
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
