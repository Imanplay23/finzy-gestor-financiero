# Finzy — Gestión Financiera Personal para Android y Web

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Ionic](https://img.shields.io/badge/Ionic-v8-blue)](https://ionicframework.com)
[![Angular](https://img.shields.io/badge/Angular-v21-red)](https://angular.io)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore-orange)](https://firebase.google.com)

**Finzy** es una aplicación de gestión financiera personal diseñada para el contexto dominicano. Comparte la misma base de código entre Android y navegador, con navegación móvil en teléfonos y un menú lateral en pantallas grandes.

---

## 🎯 Características Principales

- **Registro rápido de gastos** — Registra un movimiento en menos de 30 segundos
- **Funciona sin internet** — Persistencia offline con Firebase Firestore
- **Modo invitado** — Comienza a usar sin crear cuenta
- **Estadísticas en tiempo real** — Gráficas actualizadas con ApexCharts
- **Gestión de múltiples cuentas** — Efectivo, tarjetas, monedas
- **Metas de ahorro** — Define y monitorea tus objetivos financieros
- **Control de pasivos** — Registra y abona deudas
- **Alertas de presupuesto** — Notificaciones locales sin servidor
- **Validación contable** — Modelo basado en partida doble
- **Diseño adaptable** — Navegación optimizada para teléfonos y computadoras

---

## 📋 Requisitos Previos

Antes de instalar, asegúrate de tener:

- **Node.js** v20 o superior — [Descargar](https://nodejs.org/)
- **npm** (incluido con Node.js) o **yarn**
- **Git** — [Descargar](https://git-scm.com/)
- **Android SDK** (para dispositivo físico o emulador)
- **Java JDK 11+** (requerido por Android)

### Para desarrollo en Android:
- **Android Studio** — [Descargar](https://developer.android.com/studio)
- **Android SDK API 23+**
- Emulador configurado o dispositivo físico con USB Debugging habilitado

---

## 🚀 Instalación

### 1. Clonar el repositorio

```bash
git clone https://github.com/Imanplay23/finzy.git
cd finzy
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar Firebase

La configuración por entorno se encuentra en `src/environments/environment.ts` y `src/environments/environment.prod.ts`. Para conectar otro proyecto Firebase, actualiza esos archivos y las reglas de Firestore. En Firebase Authentication, agrega los dominios web publicados a **Dominios autorizados** para que Google Login funcione en navegador.

### 4. Ejecutar en desarrollo

```bash
npm start
```

La aplicación se abrirá en el navegador en `http://localhost:4200`

### Dictado con IA (gastos, ingresos, metas y pasivos)

El dictado asistido usa una función callable de Firebase y requiere un proyecto Firebase con Functions habilitado en el plan Blaze. Configura una clave de OpenAI como secreto; no la agregues a los archivos del cliente:

```bash
firebase functions:secrets:set OPENAI_API_KEY
cd functions
npm install
npm run build
cd ..
firebase deploy --only functions:interpretVoice
```

La función requiere Firebase Authentication (también acepta sesiones anónimas), limita el uso por usuario y procesa grabaciones de hasta 12 segundos. En caso de error, la app vuelve al dictado disponible en el dispositivo o navegador.

Para usar Firestore en desarrollo cuando App Check está enforced, ejecuta la app y copia el token `App Check debug token` que aparece en la consola del navegador. Regístralo en **Firebase Console → App Check → Apps → tu app web → Manage debug tokens**. Firebase rechazará el token hasta que lo registres; no lo compartas ni lo agregues al repositorio. La clave de reCAPTCHA Enterprise de producción debe tener autorizado el dominio publicado.

## 🌐 Usar y publicar la versión web

El servidor de desarrollo permite abrir Finzy en un navegador de teléfono o computadora:

```bash
npm start
```

Para generar el sitio listo para hosting:

```bash
npm run build
```

Angular genera los archivos en `www/`. Firebase Hosting ya está configurado en `firebase.json` para servir esa carpeta y redirigir las rutas de la aplicación a `index.html`. Con Firebase CLI instalado y autenticado, puedes publicar solo el sitio web con:

```bash
firebase deploy --only hosting
```

Antes del primer despliegue, confirma el proyecto seleccionado con `firebase use` y agrega el dominio publicado a los dominios autorizados de Firebase Authentication. El despliegue web no publica una nueva versión Android.

---

## 📱 Compilar para Android

### Con Capacitor (recomendado)

```bash
# 1. Compilar el proyecto Angular
npm run build

# 2. Sincronizar con Capacitor
npx cap sync android

# 3. Abrir en Android Studio
npx cap open android
```

Desde Android Studio, selecciona tu dispositivo/emulador y presiona "Run".

### Generar APK para distribución

```bash
# En Android Studio:
# Build → Generate Signed Bundle / APK → seguir el wizard
```

---

## 📂 Estructura del Proyecto

```
proyecto-final/
├── src/
│   ├── app/
│   │   ├── core/              # Servicios principales
│   │   │   ├── services/      # Firebase, Transacciones, Periodos
│   │   │   └── guards/        # Guards de rutas
│   │   ├── shared/            # Componentes y pipes reutilizables
│   │   │   ├── components/    # Navbar, Footer, etc.
│   │   │   └── pipes/         # FechaDominicanaPipe, etc.
│   │   ├── modules/           # Módulos de features
│   │   │   ├── dashboard/     # Dashboard principal
│   │   │   ├── transacciones/ # Registro de movimientos
│   │   │   ├── estadisticas/  # Gráficas y análisis
│   │   │   ├── metas/         # Metas de ahorro
│   │   │   └── pasivos/       # Control de deudas
│   │   └── app.component.ts   # Componente raíz
│   ├── assets/                # Imágenes, iconos
│   ├── environments/          # Configuración por entorno
│   ├── index.html
│   └── main.ts
├── capacitor.config.ts        # Configuración de Capacitor
├── package.json
├── tsconfig.json
├── angular.json
├── .env.example               # Template de variables
└── README.md
```

---

## 🛠 Tecnologías Utilizadas

| Tecnología | Versión | Uso |
|---|---|---|
| **Ionic** | 8 | Framework móvil |
| **Angular** | 21 | Framework web |
| **Capacitor** | v5 | Bridge nativo |
| **Firebase** | v9+ | Backend + Firestore |
| **ApexCharts** | v3 | Gráficas |
| **TypeScript** | 5 | Lenguaje |

### Dependencias principales

```json
{
  "@angular/core": "21.2.18",
  "@ionic/angular": "8",
  "@capacitor/core": "5",
  "firebase": "10.x",
  "apexcharts": "3.x"
}
```

---

## 💾 Base de Datos (Firebase Firestore)

### Colecciones principales

#### **usuarios**
```javascript
{
  uid: string,
  email: string,
  nombre: string,
  fechaRegistro: timestamp
}
```

#### **transacciones**
```javascript
{
  id: string,
  usuarioId: string,
  tipo: "gasto" | "ingreso" | "traspaso" | "meta" | "pasivo",
  monto: number,
  categoria: string,
  cuenta: string,
  descripcion: string,
  fecha: timestamp
}
```

#### **periodos** (ciclos de presupuesto)
```javascript
{
  id: string,
  usuarioId: string,
  nombre: string,
  presupuesto: number,  // Balance Inicial
  fechaInicio: timestamp,
  fechaFin: timestamp
}
```

#### **metas**
```javascript
{
  id: string,
  usuarioId: string,
  nombre: string,
  montoObjetivo: number,
  montoAhorro: number,
  fechaLimite: timestamp
}
```

#### **pasivos**
```javascript
{
  id: string,
  usuarioId: string,
  nombre: string,
  montoOriginal: number,
  montoPendiente: number,
  tasaInteres: number,
  fechaVencimiento: timestamp
}
```

### Inicialización de Firestore

Las colecciones se crean automáticamente al insertar el primer documento. No se requiere script SQL.

```typescript
// src/app/core/services/firebase.service.ts
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const db = getFirestore();
export default db;
```

---

## 🔐 Seguridad

### Firebase Rules (Firestore)

Asegúrate de que tus reglas de Firestore en `firebase.json` o en la consola de Firebase restricten el acceso:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Solo usuarios autenticados pueden leer sus propios datos
    match /usuarios/{userId} {
      allow read, write: if request.auth.uid == userId;
    }
    match /transacciones/{document=**} {
      allow read, write: if request.auth.uid == resource.data.usuarioId;
    }
  }
}
```

## 📖 Uso

### Primer inicio

1. Abre la app
2. Toca "Modo Invitado" para comenzar sin cuenta
3. Registra tu Balance Inicial (dinero disponible)
4. Comienza a registrar gastos e ingresos
5. Crea una cuenta para sincronizar datos a la nube

### Registro de gastos

1. Toca el botón flotante "+"
2. Selecciona "Gasto"
3. Ingresa monto, categoría, descripción
4. Selecciona la cuenta (Efectivo, Tarjeta, etc.)
5. Guardar

### Consultar estadísticas

1. Ve a la pestaña "Estadísticas"
2. Visualiza gastos por categoría, mes o rango personalizado
3. Exporta reportes (versión Premium)

---

## 🧪 Testing

### Pruebas unitarias

```bash
npm run test
```

### Pruebas en dispositivo físico

```bash
# Conecta un Android con USB Debugging habilitado
npx cap run android

# O desde Android Studio: Run → Select Device
```

---

## 📦 Distribución

### Generar APK de prueba

```bash
npm run build
npx cap sync android
# Desde Android Studio: Build → Build Bundle(s)/APK(s) → Build APK
```

### Publicar en Google Play Store

1. Crea una cuenta de desarrollador en Google Play ($25 único pago)
2. Genera un signed APK en Android Studio
3. Sube a Google Play Console
4. Completa información de la app, capturas, política de privacidad

---

## 🐛 Solución de Problemas

### "No puedo instalar dependencias"

```bash
# Limpia caché de npm
npm cache clean --force

# Elimina node_modules y package-lock.json
rm -rf node_modules package-lock.json

# Reinstala
npm install
```

### "Capacitor no sincroniza"

```bash
# Reinstala Capacitor
npm install @capacitor/core@latest @capacitor/android@latest

# Sincroniza forzadamente
npx cap sync android --prod
```

### "Firebase no se conecta"

- Verifica que `.env` tenga las credenciales correctas
- Confirma que tu proyecto en Firebase está activo
- Revisa las reglas de Firestore (deben permitir lectura/escritura)
- Limpia el caché del navegador

### "La app funciona en navegador pero no en Android"

- Asegúrate de que Firebase Auth permite autenticación anónima
- Habilita "Persistent Offline Persistence" en Firestore settings
- Verifica que Capacitor tenga permisos en `android/app/AndroidManifest.xml`

---

## 👨‍💼 Autores

- **Imanol Vallejo Sánchez** — [GitHub](https://github.com/Imanplay23)
- **Evans Issac Almonte Roque** — [GitHub](https://github.com/Arkanait056) 

**Asesor:** Ing. Héctor Emilio Canario Leal  
**Validadora Temática:** Lic. Amada Recio  
**Instituto Técnico Superior Comunitario (ITSC)**


**Última actualización:** Agosto 2026  
**Versión:** 1.0.0 (Defensa Oral)
