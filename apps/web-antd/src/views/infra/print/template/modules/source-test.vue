<script lang="ts" setup>
import type { PrintTemplateApi } from '#/api/infra/print';

import { computed, ref } from 'vue';

import { Button, message, Typography } from 'ant-design-vue';

import {
  requestDataSource,
  validateSourceTarget,
} from '#/api/infra/print';
import { $t } from '#/locales';

/**
 * 数据源试请求
 *
 * 用当前表单里填的地址 / query / 路径插槽 / 请求头发一次请求，
 * 把格式化后的数据交给父组件（填进「预览数据」，直接就能看到打印效果）。
 */
const props = withDefaults(
  defineProps<{
    /** 接口配置表单的当前值（地址 / 参数 / 插槽 / 请求头） */
    values?: Record<string, any>;
  }>(),
  {
    values: () => ({}),
  },
);

/** 请求成功回调 */
const emit = defineEmits<{
  (e: 'success', data: unknown): void;
}>();

const loading = ref(false);
const errorText = ref('');
const lastUrl = ref('');

/** 地址合法性：空或非法时禁用按钮，避免发出必然失败的请求 */
const targetKind = computed(() =>
  validateSourceTarget(props.values?.sourceTarget),
);
const canRequest = computed(
  () => targetKind.value === 'internal' || targetKind.value === 'external',
);

/** 路径插槽示例值 → 按 {0} {1} 顺序排列的值数组 */
const pathValues = computed(() => {
  const rows: PrintTemplateApi.KeyValueItem[] =
    props.values?.sourceConfigPathParams ?? [];
  const map = new Map(rows.map((item) => [item.key, item.value ?? '']));
  const indexes = [...map.keys()]
    .map(Number)
    .filter((index) => Number.isInteger(index))
    .sort((a, b) => a - b);
  return indexes.map((index) => map.get(String(index)) ?? '');
});

async function onRequest() {
  if (!canRequest.value) return;
  loading.value = true;
  errorText.value = '';
  try {
    const result = await requestDataSource({
      headers: props.values?.sourceConfigHeaders,
      params: props.values?.sourceConfigParams,
      pathParams: pathValues.value,
      target: props.values?.sourceTarget,
    });
    lastUrl.value = result.url;
    emit('success', result.data);
    message.success(
      $t('infra.printTemplate.message.sourceRequestSuccess', [
        String(result.duration),
      ]),
    );
  } catch (error: any) {
    // requestClient 的失败已有全局 toast，这里只记录本身的信息，避免重复弹窗
    errorText.value =
      error?.message === 'invalid-target'
        ? $t('infra.printTemplate.field.sourceTargetInvalid')
        : (error?.msg ?? error?.message ?? String(error));
    message.error(
      $t('infra.printTemplate.message.sourceRequestFail', [errorText.value]),
    );
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="flex w-full flex-col items-center gap-2">
    <Button
      :disabled="!canRequest"
      :loading="loading"
      type="primary"
      @click="onRequest"
    >
      {{ $t('infra.printTemplate.action.testSource') }}
    </Button>
    <div class="text-center text-xs text-gray-400">
      {{
        targetKind === 'internal'
          ? $t('infra.printTemplate.field.sourceTargetInternalTip')
          : targetKind === 'external'
            ? $t('infra.printTemplate.field.sourceTargetExternalTip')
            : $t('infra.printTemplate.field.sourceTargetInvalid')
      }}
    </div>
    <Typography.Text v-if="lastUrl" class="text-xs" type="secondary">
      GET {{ lastUrl }}
    </Typography.Text>
    <Typography.Text v-if="errorText" class="text-xs" type="danger">
      {{ errorText }}
    </Typography.Text>
  </div>
</template>
