<script lang="ts" setup>
import type { PrintOptions } from './typing';

/**
 * 选择打印模板弹窗
 *
 * 按「模块 + 模板编码」查询启用的模板（精简列表），默认选中「是否默认」的模板，
 * 确认后跳转到打印页：模板、业务编号放 query，已取好的业务数据暂存到 pending。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { useVbenModal } from '@vben/common-ui';

import { Radio } from 'ant-design-vue';

import { getPrintTemplateSimpleList } from '#/api/infra/print';
import { $t } from '#/locales';
import { setPendingData, setPendingExtraTitle } from '#/router/state';
import { CommonWhether } from '#/utils';

const router = useRouter();

/** 当前打印参数 */
const options = ref<PrintOptions>({
  moduleType: '',
  code: '',
});
/** 可选模板 */
const templateList = ref<Awaited<
  ReturnType<typeof getPrintTemplateSimpleList>
> | null>(null);
/** 选中的模板编号 */
const selectedId = ref<number>();
/** 加载中 */
const loading = ref(false);

/** 选中的模板 */
const selectedTemplate = computed(() =>
  templateList.value?.find((item) => item.id === selectedId.value),
);

/** 打开组件：在模态框打开处调用 */
const [Modal, modalApi] = useVbenModal({
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      return;
    }
    const data = modalApi.getData<PrintOptions>();
    options.value = data ?? { moduleType: '', code: '' };
    templateList.value = null;
    selectedId.value = undefined;
    loading.value = true;
    try {
      const list = await getPrintTemplateSimpleList({
        code: options.value.code,
        systemModuleType: options.value.moduleType,
      });
      templateList.value = list;
      // 默认选中「是否默认」的模板，没有则选中第一个
      selectedId.value =
        list.find((item) => item.isDefault === CommonWhether.WHETHER_1)?.id ??
        list[0]?.id;
    } finally {
      loading.value = false;
    }
  },
  async onConfirm() {
    const template = selectedTemplate.value;
    if (!template) {
      return;
    }
    // 先算出目标页面的完整路径（含 query），标题和数据都按它缓存，避免拿错
    const target = router.resolve({
      name: 'InfraPrint',
      query: {
        id: String(template.id),
        code: template.code,
        moduleType: options.value.moduleType,
        bizId:
          options.value.bizId === undefined
            ? undefined
            : String(options.value.bizId),
      },
    });
    // 页面标题：模板编码-单号，如 erp_sale_order-XS202612130001
    const titleContent = options.value.bizNo ?? template.code;
    setPendingExtraTitle(`${template.name}-${titleContent}`, target.fullPath);
    // 已取好的业务数据不拼进 URL，按完整路径暂存，刷新后仍可读取
    setPendingData(options.value.data, target.fullPath);
    modalApi.close();
    // 与项目其他跳转一致：只走 query 传参，刷新页面也能恢复
    await router.push(target);
  },
});
</script>

<template>
  <Modal
    :footer="!!templateList && templateList.length > 0"
    :title="$t('infra.printTemplate.message.printSelectTemplate')"
  >
    <div v-if="loading" class="flex justify-center py-8">
      <Radio.Group disabled />
    </div>
    <div
      v-else-if="templateList && templateList.length === 0"
      class="py-6 text-center text-gray-400"
    >
      {{ $t('infra.printTemplate.message.printTemplateEmpty') }}
    </div>
    <Radio.Group
      v-else
      v-model:value="selectedId"
      class="flex flex-col gap-3 pl-6"
    >
      <Radio v-for="item in templateList ?? []" :key="item.id" :value="item.id">
        {{ item.name }}
        <span
          v-if="item.isDefault === CommonWhether.WHETHER_1"
          class="ml-1 text-xs text-gray-400"
        >
          ({{ $t('infra.printTemplate.message.default') }})
        </span>
      </Radio>
    </Radio.Group>
  </Modal>
</template>
