import type { VbenFormSchema } from '#/adapter/form';
import type { VxeTableGridOptions } from '#/adapter/vxe-table';
import type { PrintTemplateApi } from '#/api/infra/print';

import { computed, markRaw } from 'vue';

import { $t } from '@vben/locales';

import { z } from '#/adapter/form';
import { validateSourceTarget } from '#/api/infra/print';
import {
  CUSTOM_PAPER,
  DEFAULT_PAPER,
  PAPER_PRESETS,
} from '#/components/print/print-template-render';
import {
  DICT_TYPE,
  getDictOptions,
  getRangePickerDefaultProps,
  InfraPrintTemplateBizType,
  MODULE_TYPE_ENUM,
} from '#/utils';

import KeyValueEditor from './modules/key-value-editor.vue';

/** 纸张下拉选项：由 PAPER_PRESETS 生成，避免表单与渲染尺寸两处硬编码 */
function getPaperOptions() {
  const presetOptions = Object.entries(PAPER_PRESETS)
    .filter(([value]) => value !== CUSTOM_PAPER)
    .map(([value, preset]) => ({
      label: preset.width
        ? `${$t(preset.labelKey)} (${preset.width}×${preset.height}mm)`
        : $t(preset.labelKey),
      value,
    }));
  // 「自定义」固定排在最后
  const custom = PAPER_PRESETS[CUSTOM_PAPER];
  return custom
    ? [...presetOptions, { label: $t(custom.labelKey), value: CUSTOM_PAPER }]
    : presetOptions;
}
/** 新增/修改的表单 */
export function useFormSchema(): VbenFormSchema[] {
  return [
    {
      fieldName: 'id',
      component: 'Input',
      dependencies: {
        triggerFields: [''],
        show: () => false,
      },
    },
    /** 模块 */
    {
      fieldName: 'systemModuleType',
      label: $t('infra.printTemplate.field.systemModuleType'),
      rules: 'required',
      component: 'I18nSelect',
      componentProps: {
        disabled: true,
        options: getDictOptions(DICT_TYPE.SYSTEM_MODULE_TYPE, 'string'),
        placeholder: $t('ui.placeholder.select', [
          $t('infra.printTemplate.field.systemModuleType'),
        ]),
      },
      defaultValue: MODULE_TYPE_ENUM.ERP,
    },
    /** 模板名称 */
    {
      fieldName: 'name',
      label: $t('infra.printTemplate.field.name'),
      rules: 'required',
      component: 'Input',
      componentProps: {
        placeholder: $t('ui.placeholder.input', [
          $t('infra.printTemplate.field.name'),
        ]),
      },
    },
    /** 模板编码 */
    {
      fieldName: 'code',
      label: $t('infra.printTemplate.field.code'),
      rules: 'required',
      component: 'Input',
      componentProps: {
        placeholder: $t('ui.placeholder.input', [
          $t('infra.printTemplate.field.code'),
        ]),
      },
    },
    /** 业务类型 */
    {
      fieldName: 'bizType',
      label: $t('infra.printTemplate.field.bizType'),
      rules: 'required',
      component: 'I18nSelect',
      componentProps: {
        options: getDictOptions(
          DICT_TYPE.INFRA_PRINT_TEMPLATE_BIZ_TYPE,
          'number',
        ),
        placeholder: $t('ui.placeholder.select', [
          $t('infra.printTemplate.field.bizType'),
        ]),
      },
      defaultValue: InfraPrintTemplateBizType.BIZ_TYPE_1,
    },
    /** 模板内容（在 form.vue 中通过 #content 插槽渲染为编辑器的入口） */
    {
      fieldName: 'content',
      label: $t('infra.printTemplate.field.content'),
      // 内容较长，占满一行
      formItemClass: 'col-span-2',
      rules: 'required',
      component: 'Input',
      componentProps: {
        placeholder: $t('ui.placeholder.input', [
          $t('infra.printTemplate.field.content'),
        ]),
      },
    },
    /** 状态 */
    {
      fieldName: 'status',
      label: $t('infra.printTemplate.field.status'),
      rules: 'required',
      component: 'I18nRadioGroup',
      componentProps: {
        options: getDictOptions(DICT_TYPE.COMMON_STATUS, 'number'),
        buttonStyle: 'solid',
        optionType: 'button',
      },
    },
    /** 是否默认 */
    {
      fieldName: 'isDefault',
      label: $t('infra.printTemplate.field.isDefault'),
      rules: 'required',
      component: 'I18nRadioGroup',
      componentProps: {
        options: getDictOptions(DICT_TYPE.COMMON_WHETHER, 'number'),
        buttonStyle: 'solid',
        optionType: 'button',
      },
      defaultValue: 0,
    },
    /** 备注 */
    {
      fieldName: 'remark',
      label: $t('infra.printTemplate.field.remark'),
      component: 'Textarea',
      componentProps: {
        placeholder: $t('ui.placeholder.input', [
          $t('infra.printTemplate.field.remark'),
        ]),
      },
      formItemClass: 'col-span-2',
    },
  ];
}

/** 接口配置表单 */
export function useSourceConfigSchema(): VbenFormSchema[] {
  return [
    /** 数据源接口 */
    {
      fieldName: 'sourceTarget',
      label: $t('infra.printTemplate.field.sourceTarget'),
      component: 'Input',
      componentProps: {
        placeholder: '/erp/purchase/order/{0}/detail-info/{1}',
      },
      help: $t('infra.printTemplate.field.sourceTargetHelp'),
      // 只允许 `/` 开头的内部接口，或 http(s):// 开头的外部接口
      rules: z
        .string()
        .refine(
          (value) => validateSourceTarget(value) !== 'invalid',
          $t('infra.printTemplate.field.sourceTargetInvalid'),
        )
        .optional(),
    },
    /** 查询参数 */
    {
      fieldName: 'sourceConfigParams',
      label: $t('infra.printTemplate.field.sourceConfigParams'),
      component: markRaw(KeyValueEditor),
      formItemClass: 'col-span-2',
      componentProps: {
        emptyText: $t('infra.printTemplate.field.sourceConfigParamsEmpty'),
        keyPlaceholder: 'id',
        valuePlaceholder: '$bizId',
      },
    },
    /** 路径插槽：键由地址里的 {0} {1} 自动生成 */
    {
      fieldName: 'sourceConfigPathParams',
      label: $t('infra.printTemplate.field.sourceConfigPathParams'),
      component: markRaw(KeyValueEditor),
      formItemClass: 'col-span-2',
      componentProps: (values: any) => ({
        emptyText: $t('infra.printTemplate.field.sourceConfigPathParamsEmpty'),
        slotSource: values.sourceTarget ?? '',
        valuePlaceholder: '123',
      }),
      help: $t('infra.printTemplate.field.sourceConfigPathParamsHelp'),
    },
    /** 请求头 */
    {
      fieldName: 'sourceConfigHeaders',
      label: $t('infra.printTemplate.field.sourceConfigHeaders'),
      component: markRaw(KeyValueEditor),
      formItemClass: 'col-span-2',
      componentProps: {
        emptyText: $t('infra.printTemplate.field.sourceConfigHeadersEmpty'),
        keyPlaceholder: 'X-Token',
        valuePlaceholder: 'xxx',
      },
    },
  ];
}

/** 打印配置表单 */
export function usePrintConfigSchema(): VbenFormSchema[] {
  return [
    /** 纸张 */
    {
      fieldName: 'paper',
      label: $t('infra.printTemplate.field.printConfigPaper'),
      component: 'Select',
      componentProps: {
        options: getPaperOptions(),
      },
      defaultValue: DEFAULT_PAPER,
    },
    /** 自定义纸张宽度：只在纸张选「自定义」时出现 */
    {
      fieldName: 'paperWidth',
      label: $t('infra.printTemplate.field.printConfigPaperWidth'),
      component: 'InputNumber',
      componentProps: { addonAfter: 'mm', class: 'w-full', min: 10, max: 2000 },
      defaultValue: 210,
      dependencies: {
        triggerFields: ['paper'],
        show: (values) => values.paper === CUSTOM_PAPER,
      },
    },
    /** 自定义纸张高度：只在纸张选「自定义」时出现 */
    {
      fieldName: 'paperHeight',
      label: $t('infra.printTemplate.field.printConfigPaperHeight'),
      component: 'InputNumber',
      componentProps: { addonAfter: 'mm', class: 'w-full', min: 10, max: 2000 },
      help: $t('infra.printTemplate.field.printConfigPaperCustomHelp'),
      defaultValue: 297,
      dependencies: {
        triggerFields: ['paper'],
        show: (values) => values.paper === CUSTOM_PAPER,
      },
    },
    /** 朝向 */
    {
      fieldName: 'orientation',
      label: $t('infra.printTemplate.field.printConfigOrientation'),
      component: 'Select',
      componentProps: {
        options: [
          {
            label: $t('infra.printTemplate.field.printConfigPortrait'),
            value: 'portrait',
          },
          {
            label: $t('infra.printTemplate.field.printConfigLandscape'),
            value: 'landscape',
          },
        ],
      },
      defaultValue: 'portrait',
    },
    /** 上边距 */
    {
      fieldName: 'marginTop',
      label: $t('infra.printTemplate.field.printConfigMarginTop'),
      component: 'InputNumber',
      componentProps: { addonAfter: 'mm', class: 'w-full', min: 0, max: 100 },
      defaultValue: 10,
    },
    /** 下边距 */
    {
      fieldName: 'marginBottom',
      label: $t('infra.printTemplate.field.printConfigMarginBottom'),
      component: 'InputNumber',
      componentProps: { addonAfter: 'mm', class: 'w-full', min: 0, max: 100 },
      defaultValue: 10,
    },
    /** 左边距 */
    {
      fieldName: 'marginLeft',
      label: $t('infra.printTemplate.field.printConfigMarginLeft'),
      component: 'InputNumber',
      componentProps: { addonAfter: 'mm', class: 'w-full', min: 0, max: 100 },
      defaultValue: 10,
    },
    /** 右边距 */
    {
      fieldName: 'marginRight',
      label: $t('infra.printTemplate.field.printConfigMarginRight'),
      component: 'InputNumber',
      componentProps: { addonAfter: 'mm', class: 'w-full', min: 0, max: 100 },
      defaultValue: 10,
    },
    /** 套打横向偏移 */
    {
      fieldName: 'offsetX',
      label: $t('infra.printTemplate.field.printConfigOffsetX'),
      component: 'InputNumber',
      componentProps: { class: 'w-full', min: -50, max: 50 },
      help: $t('infra.printTemplate.field.printConfigOffsetHelp'),
      defaultValue: 0,
    },
    /** 套打纵向偏移 */
    {
      fieldName: 'offsetY',
      label: $t('infra.printTemplate.field.printConfigOffsetY'),
      component: 'InputNumber',
      componentProps: { class: 'w-full', min: -50, max: 50 },
      help: $t('infra.printTemplate.field.printConfigOffsetHelp'),
      defaultValue: 0,
    },
  ];
}

// ==================== 字段加载配置 ====================

/** 格式化器选项 */
export const formatterOptions = computed(() =>
  getDictOptions(DICT_TYPE.INFRA_PRINT_TEMPLATE_FILED_FORMATTER, 'string').map(
    (item) => ({ label: item.label, value: String(item.value) }),
  ),
);

/** 字段类型选项（field 表单 / tableColumn 表格列 / image 图片） */
export const fieldTypeOptions = computed(() =>
  getDictOptions(DICT_TYPE.INFRA_PRINT_TEMPLATE_FIELD_TYPE, 'string').map(
    (item) => ({ label: item.label, value: String(item.value) }),
  ),
);

/** 字段加载配置表格的列 */
export function useFieldConfigColumns(): any[] {
  return [
    {
      title: $t('infra.printTemplate.field.fieldConfigType'),
      dataIndex: 'type',
      key: 'type',
      align: 'center',
      width: 130,
    },
    {
      title: $t('infra.printTemplate.field.fieldConfigId'),
      dataIndex: 'id',
      key: 'id',
      align: 'center',
      width: 200,
    },
    {
      title: $t('infra.printTemplate.field.fieldConfigName'),
      dataIndex: 'name',
      key: 'name',
      align: 'center',
      width: 200,
    },
    {
      title: $t('infra.printTemplate.field.fieldConfigFormatter'),
      dataIndex: 'formatter',
      align: 'center',
      key: 'formatter',
      width: 150,
    },
    {
      title: $t('infra.printTemplate.field.fieldConfigDictType'),
      dataIndex: 'dictType',
      align: 'center',
      key: 'dictType',
      width: 180,
    },
    {
      title: $t('infra.printTemplate.field.fieldConfigSampleValue'),
      align: 'center',
      dataIndex: 'sampleValue',
      key: 'sampleValue',
    },
    {
      title: $t('common.operation'),
      key: 'operation',
      align: 'center',
      width: 100,
    },
  ];
}

/** 列表的搜索表单 */
export function useGridFormSchema(): VbenFormSchema[] {
  return [
    /** 模块 */
    {
      fieldName: 'systemModuleType',
      label: $t('infra.printTemplate.field.systemModuleType'),
      component: 'I18nSelect',
      componentProps: {
        allowClear: true,
        options: getDictOptions(DICT_TYPE.SYSTEM_MODULE_TYPE, 'string'),
        placeholder: $t('ui.placeholder.select', [
          $t('infra.printTemplate.field.systemModuleType'),
        ]),
      },
    },
    /** 模板名称 */
    {
      fieldName: 'name',
      label: $t('infra.printTemplate.field.name'),
      component: 'Input',
      componentProps: {
        allowClear: true,
        placeholder: $t('ui.placeholder.input', [
          $t('infra.printTemplate.field.name'),
        ]),
      },
    },
    /** 模板编码 */
    {
      fieldName: 'code',
      label: $t('infra.printTemplate.field.code'),
      component: 'Input',
      componentProps: {
        allowClear: true,
        placeholder: $t('ui.placeholder.input', [
          $t('infra.printTemplate.field.code'),
        ]),
      },
    },
    /** 业务类型 */
    {
      fieldName: 'bizType',
      label: $t('infra.printTemplate.field.bizType'),
      component: 'I18nSelect',
      componentProps: {
        allowClear: true,
        options: getDictOptions(
          DICT_TYPE.INFRA_PRINT_TEMPLATE_BIZ_TYPE,
          'number',
        ),
        placeholder: $t('ui.placeholder.select', [
          $t('infra.printTemplate.field.bizType'),
        ]),
      },
    },
    /** 状态 */
    {
      fieldName: 'status',
      label: $t('infra.printTemplate.field.status'),
      component: 'I18nSelect',
      componentProps: {
        allowClear: true,
        options: getDictOptions(DICT_TYPE.COMMON_STATUS, 'number'),
        placeholder: $t('ui.placeholder.select', [
          $t('infra.printTemplate.field.status'),
        ]),
      },
    },
    /** 是否默认 */
    {
      fieldName: 'isDefault',
      label: $t('infra.printTemplate.field.isDefault'),
      component: 'I18nSelect',
      componentProps: {
        allowClear: true,
        options: getDictOptions(DICT_TYPE.COMMON_WHETHER, 'boolean'),
        placeholder: $t('ui.placeholder.select', [
          $t('infra.printTemplate.field.isDefault'),
        ]),
      },
    },
    /** 创建时间 */
    {
      fieldName: 'createTime',
      label: $t('infra.printTemplate.field.createTime'),
      component: 'RangePicker',
      componentProps: {
        ...getRangePickerDefaultProps(),
        allowClear: true,
      },
    },
  ];
}

/** 列表的字段 */
export function useGridColumns(): VxeTableGridOptions<PrintTemplateApi.PrintTemplate>['columns'] {
  return [
    { type: 'checkbox', width: 40 },
    /** 模板编号 */
    {
      field: 'id',
      title: $t('infra.printTemplate.field.id'),
      minWidth: 120,
    },
    /** 模块 */
    {
      field: 'systemModuleType',
      title: $t('infra.printTemplate.field.systemModuleType'),
      minWidth: 120,
      cellRender: {
        name: 'CellI18nDict',
        props: { type: DICT_TYPE.SYSTEM_MODULE_TYPE },
      },
    },
    /** 模板名称 */
    {
      field: 'name',
      title: $t('infra.printTemplate.field.name'),
      minWidth: 120,
    },
    /** 模板编码 */
    {
      field: 'code',
      title: $t('infra.printTemplate.field.code'),
      minWidth: 120,
    },
    /** 业务类型 */
    {
      field: 'bizType',
      title: $t('infra.printTemplate.field.bizType'),
      minWidth: 120,
      cellRender: {
        name: 'CellI18nDict',
        props: { type: DICT_TYPE.INFRA_PRINT_TEMPLATE_BIZ_TYPE },
      },
    },
    /** 状态 */
    {
      field: 'status',
      title: $t('infra.printTemplate.field.status'),
      minWidth: 120,
      cellRender: {
        name: 'CellI18nDict',
        props: { type: DICT_TYPE.COMMON_STATUS },
      },
    },
    /** 数据源接口 */
    {
      field: 'sourceTarget',
      title: $t('infra.printTemplate.field.sourceTarget'),
      minWidth: 120,
    },
    /** 当前版本 */
    {
      field: 'currentVersion',
      title: $t('infra.printTemplate.field.currentVersion'),
      minWidth: 120,
    },
    /** 是否默认 */
    {
      field: 'isDefault',
      title: $t('infra.printTemplate.field.isDefault'),
      minWidth: 120,
      cellRender: {
        name: 'CellI18nDict',
        props: { type: DICT_TYPE.COMMON_WHETHER },
      },
    },
    /** 备注 */
    {
      field: 'remark',
      title: $t('infra.printTemplate.field.remark'),
      minWidth: 120,
    },
    /** 创建时间 */
    {
      field: 'createTime',
      title: $t('infra.printTemplate.field.createTime'),
      minWidth: 120,
      sortable: true,
      formatter: 'formatDateTime',
    },
    {
      title: $t('common.operation'),
      width: 240,
      fixed: 'right',
      slots: { default: 'actions' },
    },
  ];
}
