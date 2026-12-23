<script lang="ts" setup>
import type { PrintTemplateApi } from '#/api/infra/print';

import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { Page, useVbenModal } from '@vben/common-ui';
import { IconifyIcon } from '@vben/icons';

import {
  Button,
  Card,
  Divider,
  Input,
  message,
  Select,
  Table,
} from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import {
  createPrintTemplate,
  getPrintTemplate,
  parseKeyValueJson,
  savePrintTemplateVersion,
  stringifyKeyValue,
  updatePrintTemplate,
} from '#/api/infra/print';
import I18nSelect from '#/components/i18n/i18n-select/i18n-select.vue';
import { PrintTemplateRender } from '#/components/print/print-template-render';
import { $t } from '#/locales';
import { InfraPrintTemplateFiledFormatter } from '#/utils';

import {
  fieldTypeOptions,
  formatterOptions,
  useFieldConfigColumns,
  useFormSchema,
  usePrintConfigSchema,
  useSourceConfigSchema,
} from '../data';
import SourceTest from './source-test.vue';
import TemplateEditor from './template-editor.vue';

defineOptions({ name: 'InfraPrintTemplateEdit' });

const route = useRoute();
const router = useRouter();

/** 当前模板编号（新增时为 undefined） */
const templateId = ref<number | undefined>();
/** 当前版本号 */
const currentVersion = ref<number>(1);
/** 版本历史（key 为版本号） */
const versionHistory = ref<Record<number, PrintTemplateApi.VersionHistory>>({});
/** 字段加载配置（扁平数组，可增删） */
const fieldConfigList = ref<PrintTemplateApi.FieldConfig[]>([]);
/** 预览数据：接口返回的原始 JSON（可编辑），预览时据此渲染，缺失时回退到字段示例值 */
const previewDataText = ref('');
/** 表单加载中 */
const loading = ref(false);

/** 解析预览数据（非法 JSON 返回 undefined，预览回退到示例值） */
const previewData = computed(() => {
  const text = previewDataText.value?.trim();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as Record<string, any>;
  } catch {
    return undefined;
  }
});

/** 编辑页标题 */
const pageTitle = computed(() =>
  templateId.value
    ? $t('ui.actionTitle.edit', [$t('infra.printTemplate.printTemplate')])
    : $t('ui.actionTitle.create', [$t('infra.printTemplate.printTemplate')]),
);

/** 版本选项：当前版本 + 历史版本 */
const versionOptions = computed(() =>
  Object.values(versionHistory.value)
    .filter((v) => v.version !== undefined)
    .sort((a, b) => (b.version ?? 0) - (a.version ?? 0))
    .map((v) => ({
      label: `v${v.version}${v.remark ? ` (${v.remark})` : ''}`,
      value: v.version,
    })),
);

// ==================== 主表单 ====================
const [Form, formApi] = useVbenForm({
  commonConfig: {
    componentProps: { class: 'w-full' },
    // 一行两列
    formItemClass: 'col-span-1',
    labelWidth: 110,
  },
  wrapperClass: 'grid-cols-2',
  layout: 'horizontal',
  schema: useFormSchema(),
  showDefaultActions: false,
  handleValuesChange: (values) => {
    contentValue.value = values.content ?? '';
    templateName.value = values.name ?? '';
  },
});

/** 模板内容（用于预览） */
const contentValue = ref('');
/** 模板名称（打印标题：名称-时间） */
const templateName = ref('');
/** 当前模块类型（图片上传归属模块） */
const moduleType = ref<string>();

// ==================== 模板内容编辑器 ====================
const [TemplateEditorModal, templateEditorModalApi] = useVbenModal({
  connectedComponent: TemplateEditor,
  destroyOnClose: true,
});

/** 打开编辑器（带当前内容与可插入字段） */
async function openTemplateEditor() {
  const values: any = await formApi.getValues();
  moduleType.value = values.systemModuleType;
  templateEditorModalApi
    .setData({
      content: contentValue.value,
      // 字段配置必须随打开一起传：connectedComponent 模式下外层 :field-config
      // 透传到弹窗内层组件并不可靠，改标识后编辑器可能拿到旧列表（@ 仍插旧标识）
      fieldConfig: fieldConfigList.value,
    })
    .open();
}

/** 编辑器确认：同步到表单与预览 */
async function onConfirmContent(html: string) {
  contentValue.value = html;
  await formApi.setFieldValue('content', html);
}

// ==================== 接口配置表单 ====================
/** 接口配置的当前值：试请求按钮据此取地址 / 参数 / 插槽 / 请求头 */
const sourceConfigValues = ref<Record<string, any>>({});

const [SourceConfigForm, sourceConfigFormApi] = useVbenForm({
  commonConfig: {
    componentProps: { class: 'w-full' },
    formItemClass: 'col-span-1',
    labelWidth: 110,
  },
  wrapperClass: 'grid-cols-2',
  layout: 'horizontal',
  schema: useSourceConfigSchema(),
  showDefaultActions: false,
  handleValuesChange: (values) => {
    sourceConfigValues.value = values as Record<string, any>;
  },
});

/** 试请求成功后，把数据填进预览 */
function onSourceTestSuccess(data: unknown) {
  previewDataText.value = JSON.stringify(data, null, 2);
}

// ==================== 打印配置表单 ====================
/** 预览用打印配置：跟随表单实时变化，改纸张 / 边距立刻能看到效果 */
const previewPrintConfig = ref<PrintTemplateApi.PrintConfig>({});

const [PrintConfigForm, printConfigFormApi] = useVbenForm({
  commonConfig: {
    componentProps: { class: 'w-full' },
    formItemClass: 'col-span-1',
    labelWidth: 110,
  },
  wrapperClass: 'grid-cols-2',
  layout: 'horizontal',
  schema: usePrintConfigSchema(),
  showDefaultActions: false,
  // 纸张 / 朝向 / 边距 / 偏移变化时，下方预览实时跟随
  handleValuesChange: (values) => {
    previewPrintConfig.value = values as PrintTemplateApi.PrintConfig;
  },
});

// ==================== 字段加载配置表格 ====================
const fieldColumns = useFieldConfigColumns();

/** 新增一个字段配置对象 */
function onAddField() {
  fieldConfigList.value = [
    ...fieldConfigList.value,
    {
      id: '',
      name: '',
      formatter: InfraPrintTemplateFiledFormatter.FILED_FORMATTER_TEXT,
      sampleValue: '',
    },
  ];
}

/** 删除一个字段配置对象 */
function onRemoveField(index: number) {
  fieldConfigList.value = fieldConfigList.value.filter((_, i) => i !== index);
}

// ==================== 数据加载 ====================
/** 把模板数据回填到各表单与表格 */
async function fillData(data: PrintTemplateApi.PrintTemplate) {
  templateId.value = data.id;
  currentVersion.value = data.currentVersion ?? 1;
  versionHistory.value = data.versionHistory ?? {};
  fieldConfigList.value = data.fieldConfig ?? [];
  contentValue.value = data.content ?? '';
  // 先重置再回填：切换版本后某些字段可能为空，setValues 只会覆盖传入的字段，旧值会残留
  await formApi.resetForm();
  await sourceConfigFormApi.resetForm();
  await printConfigFormApi.resetForm();
  await formApi.setValues(data);
  // 后端把三项都存成 JSON 字符串，表单里用键值对数组编辑，这里做一次转换
  await sourceConfigFormApi.setValues({
    sourceConfigHeaders: parseKeyValueJson(data.sourceConfig?.headers),
    sourceConfigParams: parseKeyValueJson(data.sourceConfig?.params),
    sourceConfigPathParams: parseKeyValueJson(data.sourceConfig?.pathParams),
    sourceTarget: data.sourceTarget,
  });
  await printConfigFormApi.setValues(data.printConfig ?? {});
  previewPrintConfig.value = { ...data.printConfig };
}

/** 加载详情（version 为空时加载当前版本） */
async function loadData(id: number, version?: number) {
  if (loading.value) return;
  message.loading($t('common.loadingData'));
  loading.value = true;
  try {
    const data = await getPrintTemplate(id, version);
    await fillData(data);
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  const { id, copyId } = route.query;
  if (id) {
    await loadData(Number(id));
  } else if (copyId) {
    // 复制：加载源模板，清空主键并追加副本后缀
    const data = await getPrintTemplate(Number(copyId));
    data.id = undefined as any;
    data.code = `${data.code ?? ''}${$t('infra.printTemplate.message.copySuffix')}`;
    data.name = `${data.name ?? ''}${$t('infra.printTemplate.message.copySuffix')}`;
    data.versionHistory = {};
    data.currentVersion = 1;
    await fillData(data);
    templateId.value = undefined;
  }
});

// ==================== 操作 ====================
/** 收集表单数据 */
async function collectData(): Promise<PrintTemplateApi.PrintTemplate> {
  const values: any = await formApi.getValues();
  const sourceValues: any = await sourceConfigFormApi.getValues();
  const printConfig =
    (await printConfigFormApi.getValues()) as PrintTemplateApi.PrintConfig;
  // 三项在表单里是键值对数组，后端以 JSON 字符串存储，提交前序列化
  const sourceConfig: PrintTemplateApi.SourceConfig = {
    headers: stringifyKeyValue(sourceValues.sourceConfigHeaders),
    params: stringifyKeyValue(sourceValues.sourceConfigParams),
    pathParams: stringifyKeyValue(sourceValues.sourceConfigPathParams),
  };
  return {
    ...values,
    id: templateId.value as number,
    // 当前查看的版本：在旧版本上编辑保存后，主表的当前版本要更新为该版本
    currentVersion: currentVersion.value,
    fieldConfig: fieldConfigList.value,
    printConfig,
    sourceConfig,
    // 数据源接口在接口配置表单里，不在主表单
    sourceTarget: sourceValues.sourceTarget,
  };
}

/** 保存 */
async function onSubmit() {
  const { valid } = await formApi.validate();
  if (!valid) {
    return;
  }
  const data = await collectData();
  if (templateId.value) {
    await updatePrintTemplate(data);
  } else {
    const id = await createPrintTemplate(data);
    templateId.value = id;
    await router.replace({ query: { id } });
  }
  message.success($t('ui.actionMessage.operationSuccess'));
  if (templateId.value) {
    await loadData(templateId.value);
  }
}

/** 保存版本：必须已保存过模板，同时保存当前页面数据 */
async function onSaveVersion() {
  if (!templateId.value) {
    message.warning($t('infra.printTemplate.message.saveFirstForVersion'));
    return;
  }
  const { valid } = await formApi.validate();
  if (!valid) {
    return;
  }
  const data = await collectData();
  const version = await savePrintTemplateVersion(data);
  message.success($t('infra.printTemplate.message.versionSaved', [version]));
  // 按新版本加载，确保页面展示的就是刚保存的版本
  await loadData(templateId.value, version);
}

/** 切换版本：仅查看该版本数据，不写回主表（只有保存 / 保存版本才更新） */
async function onSwitchVersion(version: any) {
  if (!templateId.value || version === undefined) {
    return;
  }
  await loadData(templateId.value, Number(version));
}

/** 返回列表 */
function onBack() {
  router.push('/infra/print-template');
}
</script>

<template>
  <Page auto-content-height>
    <Card :title="pageTitle">
      <Form class="w-full">
        <template #content>
          <div class="flex w-full items-center gap-2">
            <Input
              :value="contentValue"
              :placeholder="
                $t('ui.placeholder.input', [
                  $t('infra.printTemplate.field.content'),
                ])
              "
              readonly
            />
            <Button type="primary" ghost @click="openTemplateEditor">
              {{ $t('infra.printTemplate.action.editContent') }}
            </Button>
          </div>
        </template>
      </Form>

      <Divider orientation="left">
        {{ $t('infra.printTemplate.field.sourceConfigGroup') }}
      </Divider>
      <SourceConfigForm class="w-full" />
      <div class="flex justify-center">
        <SourceTest
          :values="sourceConfigValues"
          @success="onSourceTestSuccess"
        />
      </div>

      <Divider orientation="left">
        {{ $t('infra.printTemplate.field.printConfig') }}
      </Divider>
      <PrintConfigForm class="w-full" />
      <div class="-mt-2 text-xs text-gray-400">
        {{ $t('infra.printTemplate.field.printConfigHelp') }}
      </div>

      <Divider orientation="left">
        {{ $t('infra.printTemplate.field.fieldConfig') }}
      </Divider>
      <Table
        :columns="fieldColumns"
        :data-source="fieldConfigList"
        :pagination="false"
        row-key="id"
        size="small"
      >
        <template #bodyCell="{ column, index, record }">
          <template v-if="column.key === 'type'">
            <I18nSelect
              v-model:model-value="record.type"
              :options="fieldTypeOptions"
            />
          </template>
          <template v-else-if="column.key === 'id'">
            <Input v-model:value="record.id" placeholder="order.customerName" />
          </template>
          <template v-else-if="column.key === 'name'">
            <Input v-model:value="record.name" />
          </template>
          <template v-else-if="column.key === 'formatter'">
            <I18nSelect
              v-model:model-value="record.formatter"
              :options="formatterOptions"
            />
          </template>
          <template v-else-if="column.key === 'dictType'">
            <Input
              v-if="
                record.formatter ===
                InfraPrintTemplateFiledFormatter.FILED_FORMATTER_DICT
              "
              v-model:value="record.dictType"
              placeholder="common_audit_status"
            />
          </template>
          <template v-else-if="column.key === 'sampleValue'">
            <Input v-model:value="record.sampleValue" />
          </template>
          <template v-else-if="column.key === 'operation'">
            <Button
              type="link"
              danger
              size="small"
              @click="onRemoveField(index)"
            >
              {{ $t('common.delete') }}
            </Button>
          </template>
        </template>
      </Table>
      <div class="mt-3 flex justify-center">
        <Button type="primary" ghost @click="onAddField">
          <template #icon>
            <IconifyIcon icon="lucide:plus" />
          </template>
          {{ $t('infra.printTemplate.action.addField') }}
        </Button>
      </div>

      <Divider orientation="left">
        {{ $t('infra.printTemplate.action.preview') }}
      </Divider>
      <Input.TextArea
        v-model:value="previewDataText"
        :rows="8"
        class="mb-3 font-mono text-xs"
        :placeholder="$t('infra.printTemplate.field.previewData')"
      />
      <PrintTemplateRender
        :content="contentValue"
        :fields="fieldConfigList"
        :data="previewData"
        :print-config="previewPrintConfig"
        :pop-title="templateName"
        :empty-text="$t('infra.printTemplate.message.noSampleValue')"
      />

      <Divider />
      <div class="flex flex-wrap items-center justify-center gap-2">
        <Button @click="onBack">
          {{ $t('infra.printTemplate.action.back') }}
        </Button>
        <Select
          v-if="templateId"
          class="min-w-40"
          :value="currentVersion"
          :options="versionOptions"
          :placeholder="$t('infra.printTemplate.action.switchVersion')"
          @change="onSwitchVersion"
        />
        <Button v-if="templateId" @click="onSaveVersion">
          {{ $t('infra.printTemplate.action.saveVersion') }}
        </Button>
        <Button type="primary" :loading="loading" @click="onSubmit">
          {{ $t('common.save') }}
        </Button>
      </div>
    </Card>

    <TemplateEditorModal
      :field-config="fieldConfigList"
      :module-type="moduleType"
      @confirm="onConfirmContent"
    />
  </Page>
</template>

<style scoped>
.preview-box {
  min-height: 120px;
  white-space: pre-wrap;
}
</style>
