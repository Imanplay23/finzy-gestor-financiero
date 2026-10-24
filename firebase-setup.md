# Script de Base de Datos - Finzy

## Estructura de Firestore

### Colecciones principales:
- **usuarios** - Perfiles de usuario (email, nombre)
- **transacciones** - Movimientos financieros
- **periodos** - Ciclos mensuales de presupuesto
- **metas** - Metas de ahorro
- **pasivos** - Deudas y obligaciones

### Inicialización:
Firebase Firestore se inicializa automáticamente al hacer login.
Las colecciones se crean bajo demanda al insertar datos.

Ver: `src/firebase/firestore-setup.ts`