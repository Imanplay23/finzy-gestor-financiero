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
        path: 'gastos',
        loadComponent: () => import('./Pages/gastos/gastos.page').then((m) => m.GastosPage),
      },
      {
        path: 'ingresos',
        loadComponent: () => import('./Pages/ingresos/ingresos.page').then((m) => m.IngresosPage),
      },
      {
        path: 'traspasos',
        loadComponent: () => import('./Pages/traspasos/traspasos.page').then((m) => m.TraspasosPage),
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
