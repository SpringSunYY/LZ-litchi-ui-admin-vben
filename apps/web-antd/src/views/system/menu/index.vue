<script lang="ts" setup>
import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { SystemMenuApi } from '#/api/system/menu';

import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { DocAlert, Page, useVbenModelDrawer } from '@vben/common-ui';
import { IconifyIcon } from '@vben/icons';

import { message } from 'ant-design-vue';

import { ACTION_ICON, TableAction, useVbenVxeGrid } from '#/adapter/vxe-table';
import { deleteMenu, getMenuList } from '#/api/system/menu';
import { CascadeDeleteSwitch } from '#/components/cascade-delete-switch';
import { $t } from '#/locales';
import { SystemMenuTypeEnum } from '#/utils';

import { useGridColumns } from './data';
import Form from './modules/form.vue';

const [FormModal, formModalApi] = useVbenModelDrawer({
  connectedComponent: Form,
  destroyOnClose: true,
  type: 'drawer',
});

/** 刷新表格 */
function onRefresh() {
  gridApi.query();
}

/** 创建菜单 */
function handleCreate() {
  formModalApi.setData({ parentId: 0 }).open();
}

/** 添加下级菜单 */
function handleAppend(row: SystemMenuApi.Menu) {
  formModalApi.setData({ parentId: row.id }).open();
}

/** 编辑菜单 */
function handleEdit(row: SystemMenuApi.Menu) {
  formModalApi.setData(row).open();
}

/** 全局级联删除开关（默认 false） */
const isDeleteChildren = ref(false);

/** 删除菜单 */
async function handleDelete(row: SystemMenuApi.Menu) {
  const hideLoading = message.loading({
    content: $t('ui.actionMessage.deleting', [row.name]),
    key: 'action_key_msg',
  });
  try {
    await deleteMenu(row.id as number, isDeleteChildren.value);
    message.success({
      content: $t('ui.actionMessage.deleteSuccess', [row.name]),
      key: 'action_key_msg',
    });
    onRefresh();
  } finally {
    hideLoading();
  }
}

/** 切换树形展开/收缩状态 */
const isExpanded = ref(false);

function toggleExpand() {
  isExpanded.value = !isExpanded.value;
  gridApi.grid.setAllTreeExpand(isExpanded.value);
}

const [Grid, gridApi] = useVbenVxeGrid({
  gridOptions: {
    columns: useGridColumns(),
    height: 'auto',
    keepSource: true,
    pagerConfig: {
      enabled: false,
    },
    scrollY: {
      enabled: true,
      gt: 201,
      cacheSize: 201,
      oSize: 201,
    },
    proxyConfig: {
      ajax: {
        query: async (_params) => {
          return await getMenuList();
        },
      },
    },
    rowConfig: {
      keyField: 'id',
    },
    toolbarConfig: {
      refresh: { code: 'query' },
    },
    treeConfig: {
      parentField: 'parentId',
      rowField: 'id',
      transform: true,
      reserve: true,
    },
  } as VxeTableGridOptions,
});
const router = useRouter();
const toI18n = (i18n?: string) => {
  if (!i18n) return;
  const routeData = router.resolve({
    name: 'i18nMessage',
    query: {
      messageKey: i18n,
    },
  });
  // 使用新窗口打开
  window.open(routeData?.href, '_blank');
};
</script>

<template>
  <Page auto-content-height>
    <template #doc>
      <DocAlert
        title="功能权限"
        url="https://doc.iocoder.cn/resource-permission"
      />
      <DocAlert
        :title="$t('system.menu.message.route')"
        url="https://doc.iocoder.cn/vue3/route/"
      />
    </template>

    <FormModal @success="onRefresh" />
    <Grid :table-title="$t('system.menu.list')">
      <template #toolbar-tools>
        <TableAction
          :actions="[
            {
              label: $t('ui.actionTitle.create', [$t('system.menu.menu')]),
              type: 'primary',
              icon: ACTION_ICON.ADD,
              auth: ['system:menu:create'],
              onClick: handleCreate,
            },
            {
              label: isExpanded ? $t('common.collapse') : $t('common.expand'),
              type: 'primary',
              onClick: toggleExpand,
            },
          ]"
        />
        <CascadeDeleteSwitch v-model="isDeleteChildren" />
      </template>
      <template #name="{ row }">
        <div class="flex w-full items-center gap-1">
          <div class="size-5 flex-shrink-0">
            <IconifyIcon
              v-if="row.type === SystemMenuTypeEnum.BUTTON"
              icon="carbon:square-outline"
              class="size-full"
            />
            <IconifyIcon
              v-else-if="row.icon"
              :icon="row.icon || 'carbon:circle-dash'"
              class="size-full"
            />
          </div>
          <span class="flex-auto">{{ $t(row.name) }}</span>
          <div class="items-center justify-end"></div>
        </div>
      </template>
      <template #i18n="{ row }">
        <a @click="toI18n(row.i18n)" v-if="row.i18n">{{ $t(row.i18n) }}</a>
      </template>
      <template #actions="{ row }">
        <TableAction
          :actions="[
            {
              label: $t('system.menu.message.append'),
              type: 'link',
              icon: ACTION_ICON.ADD,
              auth: ['system:menu:create'],
              onClick: handleAppend.bind(null, row),
            },
            {
              label: $t('common.edit'),
              type: 'link',
              icon: ACTION_ICON.EDIT,
              auth: ['system:menu:update'],
              onClick: handleEdit.bind(null, row),
            },
            {
              label: $t('common.delete'),
              type: 'link',
              danger: true,
              icon: ACTION_ICON.DELETE,
              auth: ['system:menu:delete'],
              popConfirm: {
                title: $t('ui.actionMessage.deleteCascadeConfirm', [row.name]),
                confirm: handleDelete.bind(null, row),
              },
            },
          ]"
        />
      </template>
    </Grid>
  </Page>
</template>
