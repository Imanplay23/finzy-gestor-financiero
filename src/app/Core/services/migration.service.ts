import { Injectable, inject } from '@angular/core';
import { Firestore, collection, doc, writeBatch } from '@angular/fire/firestore';
import { GuestStorageService } from './guest-storage.service';

@Injectable({ providedIn: 'root' })
export class MigrationService {
  private firestore = inject(Firestore);
  private guestStorage = inject(GuestStorageService);

  /**
   * Migrates all local guest data to Firestore under the given uid.
   * Reuses local IDs so cross-references remain valid and retries are idempotent.
   */
  async migrate(uid: string): Promise<void> {
    if (!this.guestStorage.hasData()) {
      console.log('[MigrationService] migrate() llamado pero guestStorage no tiene datos, uid=', uid);
      return;
    }

    const data = this.guestStorage.exportAll() as Record<string, any[]>;
    console.log('[MigrationService] migrando a uid=', uid, 'cuentas=', data['cuentas']?.length, 'transacciones=', data['transacciones']?.length);
    const col = (name: string) => collection(this.firestore, `usuarios/${uid}/${name}`);

    const colecciones = ['categorias', 'cuentas', 'periodos', 'transacciones', 'traspasos', 'metas', 'pasivos'];
    const pendientes: Array<{ nombre: string; id: string; valor: Record<string, unknown> }> = [];
    for (const nombre of colecciones) {
      for (const item of data[nombre] ?? []) {
        const { id, ...rest } = item;
        if (!id) throw new Error(`Registro sin identificador en ${nombre}`);
        pendientes.push({ nombre, id: String(id), valor: { ...rest, uid } });
      }
    }

    // Firestore limita cada batch a 500 escrituras. IDs estables evitan
    // duplicados si una migración se interrumpe y luego se reintenta.
    for (let inicio = 0; inicio < pendientes.length; inicio += 450) {
      const batch = writeBatch(this.firestore);
      for (const item of pendientes.slice(inicio, inicio + 450)) {
        batch.set(doc(col(item.nombre), item.id), item.valor);
      }
      await batch.commit();
    }

    console.log('[MigrationService] migración completa para uid=', uid);
  }
}
