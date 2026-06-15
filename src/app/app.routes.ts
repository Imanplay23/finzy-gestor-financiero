import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'tabs',
    loadComponent: () => import('./tabs/tabs.page').then((m) => m.TabsPage),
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
