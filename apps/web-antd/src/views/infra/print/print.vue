<script lang="ts" setup>
/**
 * 打印预览页
 *
 * 由「选择模板」弹窗跳转而来：
 * - query：id 模板编号、bizId 业务编号、code 模板编码、moduleType 模块；
 * - pending：调用方已取好的业务数据（销售订单详情 + 合同等），按「模板 + 业务」暂存，刷新后可再次读取。
 *
 * 职责：
 * 1. 按 id 查模板详情；
 * 2. 取数：有暂存数据就直接用；否则按模板的 sourceTarget / sourceConfig 请求接口；
 * 3. 渲染并打印：PrintTemplateRender 自带打印按钮，纸张 / 边距 / 套打偏移都按模板的打印配置。
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';

import { Page } from '@vben/common-ui';
import { ReloadOutlined } from '@vben/icons';

import { Button, Card, message, Spin } from 'ant-design-vue';

import {
  getPrintTemplate,
  parseKeyValueJson,
  requestDataSource,
} from '#/api/infra/print';
import { PrintTemplateRender } from '#/components/print/print-template-render';
import { $t } from '#/locales';
import { getPendingData } from '#/router/state';

const route = useRoute();

/** 模板编号（query） */
const templateId = computed(() => Number(route.query.id ?? 0));
/** 业务编号（query）：接口取数时替换参数里的 $bizId */
const bizId = computed(() => {
  const value = route.query.bizId;
  return value === undefined || value === null ? undefined : String(value);
});

/** 模板详情（含 content / fieldConfig / printConfig / sourceTarget / sourceConfig） */
const template = ref<Awaited<ReturnType<typeof getPrintTemplate>>>();
/** 打印数据 */
const printData = ref<Record<string, any>>();
/** 加载中 */
const loading = ref(false);
/** 错误信息 */
const errorText = ref('');

/**
 * 替换参数里的变量
 *
 * 只处理 $bizId：它对应本次打印的业务编号（query 传入）。
 * $userId / $tenantId 等由后端真实打印时注入，前端不需要处理。
 */
function resolveVariable(value = ''): string {
  return value.replaceAll('$bizId', String(bizId.value ?? ''));
}

/** 按模板配置请求数据（没有 pending 数据时） */
async function loadSourceData() {
  const sourceTarget = template.value?.sourceTarget;
  if (!sourceTarget) {
    throw new Error($t('infra.printTemplate.message.printNoSourceTarget'));
  }
  // 参数值可能是 $bizId，先替换再请求
  const params = parseKeyValueJson(template.value?.sourceConfig?.params).map(
    (item) => ({ key: item.key, value: resolveVariable(item.value) }),
  );
  const headers = parseKeyValueJson(template.value?.sourceConfig?.headers);
  // 路径插槽：键是序号（0/1…），值同样支持变量
  const slotMap = new Map(
    parseKeyValueJson(template.value?.sourceConfig?.pathParams).map((item) => [
      item.key,
      resolveVariable(item.value),
    ]),
  );
  const pathValues = [...slotMap.keys()]
    .map(Number)
    .filter((index) => Number.isInteger(index))
    .sort((a, b) => a - b)
    .map((index) => slotMap.get(String(index)) ?? '');
  const result = await requestDataSource({
    target: sourceTarget,
    params,
    pathParams: pathValues,
    headers,
  });
  return result.data;
}

onMounted(loadPrint);

/** 加载模板与打印数据（刷新按钮也走这里，重新请求） */
async function loadPrint() {
  // 暂存数据按当前完整路径读取，刷新后仍能拿到，也不会和别的页面串数据
  const fullPath = route.fullPath;
  const pendingData = getPendingData(fullPath);
  errorText.value = '';
  if (!templateId.value) {
    errorText.value = $t('infra.printTemplate.message.printSelectTemplate');
    return;
  }
  if (loading.value) return;
  loading.value = true;
  message.loading($t('common.loadingData'));
  try {
    // 选择列表只返回精简字段，这里查详情
    template.value = await getPrintTemplate(templateId.value);
    // 跳转时带了数据就直接用，否则自己请求接口
    printData.value =
      pendingData ??
      ((await loadSourceData()) as Record<string, any> | undefined);
  } catch (error: any) {
    errorText.value = $t('infra.printTemplate.message.printDataFail', [
      error?.message ?? String(error),
    ]);
  } finally {
    loading.value = false;
  }
}

/** 页面标题 */
const pageTitle = computed(
  () => template.value?.name ?? $t('infra.printTemplate.action.print'),
);
</script>

<template>
  <Page auto-content-height>
    <Card :title="pageTitle">
      <template #extra>
        <Button
          :icon="h(ReloadOutlined)"
          :loading="loading"
          type="text"
          @click="loadPrint"
        />
      </template>
      <Spin :spinning="loading">
        <div v-if="errorText" class="py-10 text-center text-red-500">
          {{ errorText }}
        </div>
        <!-- PrintTemplateRender 自带打印按钮，这里不再重复 -->
        <PrintTemplateRender
          v-else-if="template"
          :content="template.content"
          :fields="template.fieldConfig"
          :data="printData"
          :print-config="template.printConfig"
          :pop-title="pageTitle"
        />
      </Spin>
    </Card>
  </Page>
</template>
