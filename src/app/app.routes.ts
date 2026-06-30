import { Routes } from '@angular/router';
import { authGuard } from './Core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./Pages/login/login.page').then((m) => m.LoginPage),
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
        path: 'metas',
        loadComponent: () => import('./Pages/metas/metas.page').then((m) => m.MetasPage),
      },
      {
        path: 'pasivos',
        loadComponent: () => import('./Pages/pasivos/pasivos.page').then((m) => m.PasivosPage),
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
