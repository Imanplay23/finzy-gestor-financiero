import { Injectable, inject } from '@angular/core';
import { Firestore, collection, addDoc } from '@angular/fire/firestore';
import { GuestStorageService } from './guest-storage.service';

type IdMap = Record<string, string>;

@Injectable({ providedIn: 'root' })
export class MigrationService {
  private firestore = inject(Firestore);
  private guestStorage = inject(GuestStorageService);

  /**
   * Migrates all local guest data to Firestore under the given uid.
   * Cross-references (cuentaId, periodoId, categoriaId) are remapped to the
   * new Firestore-generated IDs.
   */
  async migrate(uid: string): Promise<void> {
    if (!this.guestStorage.hasData()) {
      console.log('[MigrationService] migrate() llamado pero guestStorage no tiene datos, uid=', uid);
      return;
    }

    const data = this.guestStorage.exportAll() as Record<string, any[]>;
    console.log('[MigrationService] migrando a uid=', uid, 'cuentas=', data['cuentas']?.length, 'transacciones=', data['transacciones']?.length);
    const col = (name: string) => collection(this.firestore, `usuarios/${uid}/${name}`);

    const cuentaMap:    IdMap = {};
    const categoriaMap: IdMap = {};
    const periodoMap:   IdMap = {};

    // 1. Categorías
    for (const c of data['categorias']) {
      const { id, ...rest } = c;
      const ref = await addDoc(col('categorias'), { ...rest, uid });
      categoriaMap[id] = ref.id;
    }

    // 2. Cuentas
    for (const c of data['cuentas']) {
      const { id, ...rest } = c;
      const ref = await addDoc(col('cuentas'), { ...rest, uid });
      cuentaMap[id] = ref.id;
    }

    // 3. Periodos (remapear cuentaId)
    for (const p of data['periodos']) {
      const { id, ...rest } = p;
      const ref = await addDoc(col('periodos'), {
        ...rest,
        uid,
        cuentaId: cuentaMap[rest.cuentaId] ?? rest.cuentaId,
      });
      periodoMap[id] = ref.id;
    }

    // 4. Transacciones (remapear cuentaId, periodoId, categoriaId)
    for (const t of data['transacciones']) {
      const { id, ...rest } = t;
      await addDoc(col('transacciones'), {
        ...rest,
        uid,
        cuentaId:    cuentaMap[rest.cuentaId]       ?? rest.cuentaId,
        periodoId:   periodoMap[rest.periodoId]      ?? rest.periodoId,
        categoriaId: categoriaMap[rest.categoriaId]  ?? rest.categoriaId,
      });
    }

    // 5. Traspasos (remapear cuentaOrigenId, cuentaDestinoId)
    for (const t of data['traspasos']) {
      const { id, ...rest } = t;
      await addDoc(col('traspasos'), {
        ...rest,
        uid,
        cuentaOrigenId:  cuentaMap[rest.cuentaOrigenId]  ?? rest.cuentaOrigenId,
        cuentaDestinoId: cuentaMap[rest.cuentaDestinoId] ?? rest.cuentaDestinoId,
      });
    }

    // 6. Metas (remapear cuentaId)
    for (const m of data['metas']) {
      const { id, ...rest } = m;
      await addDoc(col('metas'), {
        ...rest,
        uid,
        cuentaId: cuentaMap[rest.cuentaId] ?? rest.cuentaId,
      });
    }

    // 7. Pasivos (remapear cuentaId)
    for (const p of data['pasivos']) {
      const { id, ...rest } = p;
      await addDoc(col('pasivos'), {
        ...rest,
        uid,
        cuentaId: cuentaMap[rest.cuentaId] ?? rest.cuentaId,
      });
    }

    console.log('[MigrationService] migración completa para uid=', uid);
  }
}
