<script lang="ts" setup>
import { computed } from 'vue';

import { Button, Input } from 'ant-design-vue';

import { $t } from '#/locales';

/**
 * 键值对数组编辑器
 *
 * 绑定值为 `{ key, value }[]`，提交时由 `stringifyKeyValue` 转成后端要求的 JSON 字符串。
 * 用数组而不是让用户手写 JSON，避免引号 / 逗号打错导致保存后解析失败。
 */
defineOptions({ name: 'KeyValueEditor' });

const props = withDefaults(
  defineProps<{
    disabled?: boolean;
    emptyText?: string;
    keyPlaceholder?: string;
    modelValue?: { key: string; value: string }[];
    /**
     * 路径插槽模式：键固定取地址里的 `{0}` `{1}`，只填示例值
     *
     * 这里直接传地址而不是外部算好行数组，是因为表单框架会用组件参数覆盖掉
     * vee-validate 注入的 modelValue，外部塞行数据会把绑定值顶掉。
     */
    slotSource?: string;
    valuePlaceholder?: string;
  }>(),
  {
    disabled: false,
    emptyText: '',
    keyPlaceholder: 'key',
    modelValue: () => [],
    slotSource: undefined,
    valuePlaceholder: 'value',
  },
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: { key: string; value: string }[]): void;
}>();

/** 地址里的插槽序号，如 `/erp/order/{0}/detail-info/{1}` → [0, 1] */
const slotIndexes = computed(() => {
  if (props.slotSource === undefined) return [];
  const indexes = new Set<number>();
  for (const match of (props.slotSource ?? '').matchAll(/\{(\d+)\}/g)) {
    const index = Number(match[1]);
    if (Number.isInteger(index)) indexes.add(index);
  }
  return [...indexes].sort((a, b) => a - b);
});

/** 是否路径插槽模式（由传入 slotSource 触发） */
const slotMode = computed(() => props.slotSource !== undefined);

/**
 * 实际渲染的行
 *
 * 插槽模式下以「地址里解析出的序号」为准，示例值从当前绑定值里按 key 取，
 * 这样用户改了地址、插槽数量变化时，行会自动增减且已填的值不丢。
 */
const rows = computed<{ key: string; value: string }[]>(() => {
  if (!slotMode.value) return props.modelValue ?? [];
  const current = new Map(
    (props.modelValue ?? []).map((item) => [item.key, item.value]),
  );
  return slotIndexes.value.map((index) => ({
    key: String(index),
    value: current.get(String(index)) ?? '',
  }));
});

/** 路径插槽标签：`{0}` `{1}` */
function slotLabel(key: string) {
  return `{${key}}`;
}

/** 修改某一行的键或值 */
function updateCell(index: number, field: 'key' | 'value', val: unknown) {
  const next = rows.value.map((row, i) =>
    i === index ? { ...row, [field]: String(val ?? '') } : row,
  );
  emit('update:modelValue', next);
}

/** 追加一行空键值对（仅普通模式） */
function addRow() {
  emit('update:modelValue', [...rows.value, { key: '', value: '' }]);
}

/** 删除指定行（仅普通模式） */
function removeRow(index: number) {
  emit(
    'update:modelValue',
    rows.value.filter((_, i) => i !== index),
  );
}
</script>

<template>
  <div class="flex w-full flex-col gap-2">
    <div
      v-for="(row, index) in rows"
      :key="`${row.key}-${index}`"
      class="flex w-full items-center gap-2"
    >
      <!-- 路径插槽模式：键固定显示为 {n}，只填示例值 -->
      <template v-if="slotMode">
        <span class="w-12 shrink-0 font-mono text-xs text-gray-500">
          {{ slotLabel(row.key) }}
        </span>
        <Input
          :disabled="disabled"
          :placeholder="valuePlaceholder"
          :value="row.value"
          class="flex-1"
          @update:value="(val: any) => updateCell(index, 'value', val)"
        />
      </template>
      <template v-else>
        <Input
          :disabled="disabled"
          :placeholder="keyPlaceholder"
          :value="row.key"
          class="flex-1"
          @update:value="(val: any) => updateCell(index, 'key', val)"
        />
        <Input
          :disabled="disabled"
          :placeholder="valuePlaceholder"
          :value="row.value"
          class="flex-1"
          @update:value="(val: any) => updateCell(index, 'value', val)"
        />
        <Button
          :disabled="disabled"
          danger
          size="small"
          type="text"
          @click="removeRow(index)"
        >
          ✕
        </Button>
      </template>
    </div>
    <div v-if="rows.length === 0" class="text-xs text-gray-400">
      {{ emptyText }}
    </div>
    <!-- 插槽条目由地址决定，不提供手动新增 -->
    <Button v-if="!slotMode" :disabled="disabled" block @click="addRow">
      + {{ $t('infra.printTemplate.action.addItem') }}
    </Button>
  </div>
</template>
