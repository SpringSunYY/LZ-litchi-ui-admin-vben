<script lang="ts" setup>
import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { PrintTemplateApi } from '#/api/infra/print';

import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { Page } from '@vben/common-ui';
import { downloadFileFromBlobPart, isEmpty } from '@vben/utils';

import { message } from 'ant-design-vue';

import { ACTION_ICON, TableAction, useVbenVxeGrid } from '#/adapter/vxe-table';
import {
  deletePrintTemplate,
  deletePrintTemplateList,
  exportPrintTemplate,
  getPrintTemplatePage,
} from '#/api/infra/print';
import { $t } from '#/locales';
import { setPendingExtraTitle } from '#/router/state';
import { pickSort } from '#/utils';

import { useGridColumns, useGridFormSchema } from './data';

const router = useRouter();

/** 刷新表格 */
function onRefresh() {
  gridApi.query();
}

/** 创建打印模板 */
function handleCreate() {
  setPendingExtraTitle(`${$t('common.create')}`);
  router.push({ name: 'InfraPrintTemplateEdit' });
}

/** 编辑打印模板 */
function handleEdit(row: PrintTemplateApi.PrintTemplate) {
  setPendingExtraTitle(`${row.name}-${$t('common.edit')}`);
  router.push({ name: 'InfraPrintTemplateEdit', query: { id: row.id } });
}

/** 复制打印模板：带上当前行数据跳到新增页 */
function handleCopy(row: PrintTemplateApi.PrintTemplate) {
  setPendingExtraTitle(`${row.name}-${$t('common.copy')}`);
  router.push({ name: 'InfraPrintTemplateEdit', query: { copyId: row.id } });
}

/** 删除打印模板 */
async function handleDelete(row: PrintTemplateApi.PrintTemplate) {
  const hideLoading = message.loading({
    content: $t('ui.actionMessage.deleting', [row.id]),
    key: 'action_key_msg',
  });
  try {
    await deletePrintTemplate(row.id as number);
    message.success({
      content: $t('ui.actionMessage.deleteSuccess', [row.id]),
      key: 'action_key_msg',
    });
    onRefresh();
  } finally {
    hideLoading();
  }
}

/** 批量删除打印模板 */
async function handleDeleteBatch() {
  const hideLoading = message.loading({
    content: $t('ui.actionMessage.deleting'),
    key: 'action_key_msg',
  });
  try {
    await deletePrintTemplateList(checkedIds.value);
    message.success({
      content: $t('ui.actionMessage.deleteSuccess'),
      key: 'action_key_msg',
    });
    onRefresh();
  } finally {
    hideLoading();
  }
}

const checkedIds = ref<number[]>([]);
function handleRowCheckboxChange({
  records,
}: {
  records: PrintTemplateApi.PrintTemplate[];
}) {
  checkedIds.value = records.map((item) => item.id);
}

/** 导出打印模板 */
const exportLoading = ref(false);
async function handleExport() {
  try {
    exportLoading.value = true;
    message.loading({
      content: $t('ui.actionMessage.exporting'),
      key: 'action_key_msg',
    });
    const data = await exportPrintTemplate(await gridApi.formApi.getValues());
    downloadFileFromBlobPart({
      fileName: `${$t('infra.printTemplate.printTemplate')}.xls`,
      source: data,
    });
  } finally {
    exportLoading.value = false;
  }
}

const [Grid, gridApi] = useVbenVxeGrid({
  formOptions: {
    schema: useGridFormSchema(),
  },
  gridOptions: {
    columns: useGridColumns(),
    height: 'auto',
    pagerConfig: {
      enabled: true,
    },
    proxyConfig: {
      ajax: {
        query: async (ctx, formValues) => {
          const { page } = ctx || {};
          const { sortBy, sort } = pickSort(ctx);
          return await getPrintTemplatePage({
            pageNo: page.currentPage,
            pageSize: page.pageSize,
            ...formValues,
            ...(sortBy?.length ? { sortBy, sort } : {}),
          });
        },
      },
    },
    rowConfig: {
      keyField: 'id',
      isHover: true,
    },
    toolbarConfig: {
      refresh: { code: 'query' },
      search: true,
    },
    sortConfig: {
      remote: true,
      multiple: true,
    },
  } as VxeTableGridOptions<PrintTemplateApi.PrintTemplate>,
  gridEvents: {
    checkboxAll: handleRowCheckboxChange,
    checkboxChange: handleRowCheckboxChange,
    sortChange: () => gridApi.query(),
  },
});
</script>

<template>
  <Page auto-content-height>
    <Grid :table-title="$t('infra.printTemplate.list')">
      <template #toolbar-tools>
        <TableAction
          :actions="[
            {
              label: $t('ui.actionTitle.create', [
                $t('infra.printTemplate.printTemplate'),
              ]),
              type: 'primary',
              icon: ACTION_ICON.ADD,
              auth: ['infra:print-template:create'],
              onClick: handleCreate,
            },
            {
              label: $t('ui.actionTitle.export', [
                $t('infra.printTemplate.printTemplate'),
              ]),
              type: 'primary',
              icon: ACTION_ICON.DOWNLOAD,
              auth: ['infra:print-template:export'],
              onClick: handleExport,
              loading: exportLoading,
            },
            {
              label: $t('ui.actionTitle.deleteBatch', [
                $t('infra.printTemplate.printTemplate'),
              ]),
              type: 'primary',
              danger: true,
              icon: ACTION_ICON.DELETE,
              disabled: isEmpty(checkedIds),
              auth: ['infra:print-template:delete'],
              onClick: handleDeleteBatch,
            },
          ]"
        />
      </template>
      <template #actions="{ row }">
        <TableAction
          :actions="[
            {
              label: $t('common.edit'),
              type: 'link',
              icon: ACTION_ICON.EDIT,
              auth: ['infra:print-template:update'],
              onClick: handleEdit.bind(null, row),
            },
            {
              label: $t('common.copy'),
              type: 'link',
              icon: ACTION_ICON.ADD,
              auth: ['infra:print-template:create'],
              onClick: handleCopy.bind(null, row),
            },
            {
              label: $t('common.delete'),
              type: 'link',
              danger: true,
              icon: ACTION_ICON.DELETE,
              auth: ['infra:print-template:delete'],
              popConfirm: {
                title: $t('ui.actionMessage.deleteConfirm', [
                  row.id,
                  $t('infra.printTemplate.printTemplate'),
                ]),
                confirm: handleDelete.bind(null, row),
              },
            },
          ]"
        />
      </template>
    </Grid>
  </Page>
</template>
