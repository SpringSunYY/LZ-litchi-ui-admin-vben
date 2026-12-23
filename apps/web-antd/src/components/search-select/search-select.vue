<script lang="ts" setup>
/**
 * 真搜索下拉选择器
 *
 * 与 ApiSelect 的区别：
 * - ApiSelect：一次性拉取全部选项，前端本地过滤
 * - SearchSelect：输入关键词后由后端真搜索（分页），并支持联动筛选参数
 *
 * 支持：
 * - 关键词搜索（后端分页），关键词字段名由调用方通过 keywordField 指定
 * - 联动筛选（filterFields 指定的表单字段 + params 传入的默认条件）
 * - 自定义选项渲染（通过 optionRender）
 * - 首次回显：首次查询时若已绑定值，按 valueField 直接带上绑定值查询
 *   （firstQueryByValueField，默认 true），保证编辑回显时该条必定在结果中
 */
import type { PropType } from 'vue';

import type { Recordable } from '@vben/types';

import type { SearchSelectEmits, SearchSelectProps } from './typing';

import { computed, defineComponent, ref, watch } from 'vue';

import { ApiComponent, useFormValues } from '@vben/common-ui';

import { Select } from 'ant-design-vue';

defineOptions({ name: 'SearchSelect', inheritAttrs: false });

const props = withDefaults(defineProps<SearchSelectProps>(), {
  api: undefined,
  resultField: 'list',
  labelField: 'name',
  valueField: 'id',
  keywordField: 'keyword',
  params: () => ({}),
  placeholder: '',
  disabled: false,
  allowClear: true,
  beforeFetch: undefined,
  afterFetch: undefined,
  pageSize: 50,
  filterFields: () => [],
  optionRender: undefined,
  firstQueryByValueField: true,
});

const emit = defineEmits<SearchSelectEmits>();

/**
 * 选项渲染包装组件
 *
 * ant-design-vue 4.x 的 Select 没有 optionRender 属性，
 * 只能通过 option 插槽渲染，因此这里把渲染函数包装成组件。
 */
const OptionRenderer = defineComponent({
  name: 'SearchSelectOptionRenderer',
  inheritAttrs: false,
  props: {
    render: {
      type: Function as PropType<(option: any) => any>,
      required: true,
    },
  },
  setup(rendererProps, { attrs }) {
    return () => rendererProps.render(attrs);
  },
});

const apiRef = ref<any>();
const keyword = ref('');

// 表单值，用于联动筛选（在 form 外部使用时为空对象）
const formValues = useFormValues();

/**
 * 联动筛选参数
 *
 * 来源：props.params（调用方传入的默认条件）+ props.filterFields 对应的表单字段值
 */
const filterParams = computed(() => {
  const params: Recordable<any> = { ...props.params };
  const values = formValues?.value ?? {};
  for (const field of props.filterFields) {
    const value = values[field];
    // 值为空时不作为筛选条件
    if (value !== undefined && value !== null && value !== '') {
      params[field] = value;
    }
  }
  return params;
});

/**
 * 首次查询已消耗标记：消耗后 requestParams 不再带 valueField 条件，后续搜索走正常分页。
 * 用户一旦搜索/选中即消耗；在此之前不消耗，
 * 这样组件先挂载、详情后返回时，绑定值到达后 computed 重新求值会自动带上条件重新查询。
 */
const firstBoundConsumed = ref(false);

const hasBoundValue = computed(
  () =>
    props.value !== undefined &&
    props.value !== null &&
    props.value !== '' &&
    !Array.isArray(props.value),
);

/**
 * 是否立即执行首次查询。
 * 开启 firstQueryByValueField 且尚无绑定值时先不查（immediate=false），
 * 避免详情未到先发一次空条件查询、绑定值到达后又发第二次；
 * 绑定值到达后 requestParams 变化会触发 ApiComponent 重新查询（仅此一次，且带 id 条件）；
 * 新增场景一直没有绑定值时，首次打开下拉框由 ApiComponent 的 visibleEvent 触发查询。
 */
const apiImmediate = computed(
  () =>
    !props.firstQueryByValueField ||
    firstBoundConsumed.value ||
    hasBoundValue.value,
);

/**
 * 请求参数：包含搜索关键词与联动筛选参数。
 * firstQueryByValueField=true 且首次未消耗时，若已有绑定值则按 valueField 带上（如 { id: 绑定值 }）；
 * 组件比详情先挂载时绑定值后到，computed 依赖 props.value 重新求值，
 * ApiComponent 的参数 watch 会自动重新请求带条件的参数，无需额外监听/补查。
 */
const requestParams = computed(() => {
  const params: Recordable<any> = {
    pageNo: 1,
    pageSize: props.pageSize,
    [props.keywordField]: keyword.value,
    ...filterParams.value,
  };
  if (
    props.firstQueryByValueField &&
    !firstBoundConsumed.value &&
    props.valueField &&
    hasBoundValue.value
  ) {
    params[props.valueField] = props.value;
  }
  return params;
});

/** 联动筛选参数变化时，重新查询（不消耗首次绑定值条件，等用户搜索/选中后再消耗） */
watch(
  filterParams,
  (value) => {
    apiRef.value?.updateParam?.({
      ...value,
      [props.keywordField]: keyword.value,
    });
  },
  { deep: true },
);

/** 处理搜索 */
function handleSearch(value: string) {
  firstBoundConsumed.value = true;
  keyword.value = value;
  emit('search', value);
  apiRef.value?.updateParam?.({
    ...filterParams.value,
    [props.keywordField]: value,
  });
}

/** 处理选中值变化：选中后消耗首次绑定值条件；清空时重置关键词 */
function handleChange(value: any) {
  if (value === undefined || value === null || value === '') {
    keyword.value = '';
    apiRef.value?.updateParam?.({
      ...filterParams.value,
      [props.keywordField]: '',
    });
  } else {
    firstBoundConsumed.value = true;
  }
  emit('change', value);
  emit('update:value', value);
}

defineExpose({
  /** 更新接口参数 */
  updateParam: (newParams: Recordable<any>) =>
    apiRef.value?.updateParam?.(newParams),
  /** 获取当前选中的值 */
  getValue: () => apiRef.value?.getValue?.(),
});
</script>

<template>
  <ApiComponent
    ref="apiRef"
    v-bind="$attrs"
    :value="props.value"
    :api="props.api"
    :after-fetch="props.afterFetch"
    :allow-clear="props.allowClear"
    :before-fetch="props.beforeFetch"
    :component="Select"
    :disabled="props.disabled"
    :immediate="apiImmediate"
    :filter-option="false"
    :label-field="props.labelField"
    loading-slot="suffixIcon"
    model-prop-name="value"
    :option-render="props.optionRender"
    :params="requestParams"
    :placeholder="props.placeholder"
    :result-field="props.resultField"
    show-search
    :value-field="props.valueField"
    visible-event="onDropdownVisibleChange"
    @change="handleChange"
    @options-change="(options) => emit('optionsChange', options)"
    @search="handleSearch"
  >
    <template #option="optionProps">
      <OptionRenderer
        v-if="props.optionRender"
        :render="props.optionRender"
        v-bind="optionProps"
      />
      <template v-else>{{ optionProps.label }}</template>
    </template>
  </ApiComponent>
</template>
