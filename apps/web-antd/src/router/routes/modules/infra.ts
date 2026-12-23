import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/infra/job/job-log',
    component: () => import('#/views/infra/job/logger/index.vue'),
    name: 'InfraJobLog',
    meta: {
      title: '调度日志',
      i18n: 'infra.job.log.menu',
      icon: 'ant-design:history-outlined',
      activePath: '/infra/job',
      keepAlive: false,
      hideInMenu: true,
    },
  },
  {
    path: '/codegen',
    name: 'CodegenEdit',
    meta: {
      title: '代码生成',
      i18n: 'infra.codegen.menu',
      icon: 'ic:baseline-view-in-ar',
      keepAlive: true,
      hideInMenu: true,
    },
    children: [
      {
        path: '/codegen/edit',
        name: 'InfraCodegenEdit',
        component: () => import('#/views/infra/codegen/edit/index.vue'),
        meta: {
          title: '修改生成配置',
          i18n: 'infra.codegen.action.update.menu',
          activeMenu: '/infra/codegen',
        },
      },
    ],
  },
  {
    path: '/infra/print-template/edit',
    name: 'InfraPrintTemplateEdit',
    component: () => import('#/views/infra/print/template/modules/form.vue'),
    meta: {
      title: '打印模板编辑',
      i18n: 'infra.printTemplate.edit.menu',
      activePath: '/infra/print-template',
      hideInMenu: true,
      keepAlive: false,
    },
  },
  {
    // 打印：由业务页「打印」按钮选好模板后跳转过来，模板与数据经路由 state 传递
    path: '/infra/print',
    name: 'InfraPrint',
    component: () => import('#/views/infra/print/print.vue'),
    meta: {
      title: '打印',
      i18n: 'infra.print.menu',
      activePath: '/infra/print',
      hideInMenu: true,
      keepAlive: false,
    },
  },
];

export default routes;
