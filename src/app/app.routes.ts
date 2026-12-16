import { Routes } from '@angular/router';
import { authGuard } from './Core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'preguntas-frecuentes',
    loadComponent: () => import('./Pages/ayuda/faq.page').then((m) => m.FaqPage),
  },
  {
    path: 'privacidad',
    loadComponent: () => import('./Pages/ayuda/privacidad.page').then((m) => m.PrivacidadPage),
  },
  {
    path: 'eliminar-cuenta',
    loadComponent: () => import('./Pages/ayuda/eliminar-cuenta.page').then((m) => m.EliminarCuentaPage),
  },
  {
    path: 'login',
    loadComponent: () => import('./Pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'balance-inicial',
    loadComponent: () => import('./Pages/balance-inicial/balance-inicial.page').then((m) => m.BalanceInicialPage),
    canActivate: [authGuard],
  },
  {
    path: 'tabs',
    loadComponent: () => import('./tabs/tabs.page').then((m) => m.TabsPage),
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./Pages/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'movimientos',
        loadComponent: () => import('./Pages/movimientos/movimientos.page').then((m) => m.MovimientosPage),
      },

      {
        path: 'presupuesto',
        loadComponent: () => import('./Pages/presupuesto/presupuesto.page').then((m) => m.PresupuestoPage),
      },
      {
        path: 'estadisticas',
        loadComponent: () => import('./Pages/estadisticas/estadisticas.page').then((m) => m.EstadisticasPage),
      },
      {
        path: 'configuracion',
        loadComponent: () => import('./Pages/configuracion/configuracion.page').then((m) => m.ConfiguracionPage),
      },
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '',
    redirectTo: 'tabs/dashboard',
    pathMatch: 'full',
  },
];
