import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage)
  },
  {
    path: 'cadastrar',
    loadComponent: () => import('./pages/cadastrar/cadastrar.page').then((m) => m.CadastrarPage)
  },
  {
    path: 'responder',
    loadComponent: () => import('./pages/responder/responder.page').then((m) => m.ResponderPage)
  },
  {
    path: 'utilizadores',
    loadComponent: () => import('./pages/utilizadores/utilizadores.page').then((m) => m.UtilizadoresPage)
  },
  {
    path: 'preventivas',
    loadComponent: () => import('./pages/preventivas/preventivas.page').then((m) => m.PreventivasPage)
  },
  {
    path: 'indicadores-manutencao',
    loadComponent: () => import('./pages/indicadores-manutencao/indicadores-manutencao.page')
      .then((m) => m.IndicadoresManutencaoPage)
  },
  {
    path: 'sincronizacao',
    loadComponent: () => import('./pages/sincronizacao/sincronizacao.page').then((m) => m.SincronizacaoPage)
  },
  {
    path: 'equipamentos',
    loadComponent: () => import('./pages/equipamentos/equipamentos.page').then((m) => m.EquipamentosPage)
  },
  {
    path: 'setores',
    loadComponent: () => import('./pages/setores/setores.page').then((m) => m.SetoresPage)
  },
  {
    path: 'gestores',
    loadComponent: () => import('./pages/gestores/gestores.page').then((m) => m.GestoresPage)
  },
  {
    path: 'ordens-servico',
    loadComponent: () => import('./pages/ordens-servico/ordens-servico.page').then((m) => m.OrdensServicoPage)
  },
  {
    path: 'dashboard-checklists',
    loadComponent: () => import('./pages/dashboard-checklists/dashboard-checklists.page').then((m) => m.DashboardChecklistsPage)
  }
];