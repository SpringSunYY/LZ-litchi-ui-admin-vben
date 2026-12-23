<script setup lang="ts">
import type { PrintTemplateApi } from '#/api/infra/print';

import { ref } from 'vue';

import { useVbenModal } from '@vben/common-ui';

import { PrintTemplateEditor } from '#/components/print/print-template-editor';
import { $t } from '#/locales';

const props = withDefaults(
  defineProps<{
    fieldConfig?: PrintTemplateApi.FieldConfig[];
    moduleType?: string;
  }>(),
  {
    fieldConfig: () => [],
    moduleType: undefined,
  },
);

const emits = defineEmits<{
  (e: 'confirm', value: string): void;
}>();

const valueHtml = ref('');
/** 本次打开传入的字段配置（以打开时刻的快照为准，不依赖外层 props 透传） */
const openedFieldConfig = ref<PrintTemplateApi.FieldConfig[]>([]);

const [Modal, modalApi] = useVbenModal({
  async onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      return;
    }
    modalApi.lock();
    try {
      const { content, fieldConfig } = modalApi.getData<{
        content: string;
        fieldConfig?: PrintTemplateApi.FieldConfig[];
      }>();
      valueHtml.value = content ?? '';
      openedFieldConfig.value = fieldConfig ?? props.fieldConfig ?? [];
    } finally {
      modalApi.unlock();
    }
  },
  onConfirm() {
    emits('confirm', valueHtml.value);
    modalApi.close();
  },
});
</script>

<template>
  <Modal class="w-3/4" :title="$t('infra.printTemplate.action.editContent')">
    <PrintTemplateEditor
      v-model="valueHtml"
      :field-config="openedFieldConfig"
      :module-type="props.moduleType"
    />
  </Modal>
</template>
