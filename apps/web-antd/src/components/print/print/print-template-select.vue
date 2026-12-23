<script lang="ts" setup>
import type { PrintOptions, PrintTemplateSelectExpose } from './typing';

/**
 * 打印选择器（页面里用的小组件）
 *
 * 只负责挂载「选择模板」弹窗并暴露 open()：
 *
 * ```vue
 * <PrintTemplateSelect ref="printRef" />
 * printRef.value?.open({ moduleType, code, bizId, bizNo });
 * ```
 */
import { useVbenModal } from '@vben/common-ui';

import PrintTemplateSelectModal from './print-template-select-modal.vue';

const [SelectModal, selectModalApi] = useVbenModal({
  connectedComponent: PrintTemplateSelectModal,
  destroyOnClose: true,
});

/** 打开选择模板弹窗 */
function open(options: PrintOptions) {
  selectModalApi.setData(options).open();
}

defineExpose<PrintTemplateSelectExpose>({ open });
</script>

<template>
  <SelectModal />
</template>
