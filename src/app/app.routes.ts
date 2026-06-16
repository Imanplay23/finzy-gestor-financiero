import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'tabs',
    loadComponent: () => import('./tabs/tabs.page').then((m) => m.TabsPage),
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () => import('./dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'gastos',
        loadComponent: () => import('./gastos/gastos.page').then((m) => m.GastosPage),
      },
      {
        path: 'presupuesto',
        loadComponent: () => import('./presupuesto/presupuesto.page').then((m) => m.PresupuestoPage),
      },
      {
        path: 'estadisticas',
        loadComponent: () => import('./estadisticas/estadisticas.page').then((m) => m.EstadisticasPage),
      },
      {
        path: 'configuracion',
        loadComponent: () => import('./configuracion/configuracion.page').then((m) => m.ConfiguracionPage),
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
