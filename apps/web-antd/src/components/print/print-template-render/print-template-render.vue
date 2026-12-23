<script lang="ts" setup>
import type { PrintRenderConfig, PrintRenderField } from './typing';

import { computed } from 'vue';

import { formatDateTime } from '@vben/utils';
import { Button } from 'ant-design-vue';
// @ts-expect-error - 局部注册 vue3-print-nb 的 v-print 指令
import vPrintDirective from 'vue3-print-nb';

import { $t } from '#/locales';

import { buildPrintStyle } from './print-paper';
import { renderPrintHtml } from './render';

defineOptions({ name: 'PrintTemplateView' });

const props = withDefaults(
  defineProps<{
    /** 模板内容（含 mention / table / image 占位符） */
    content?: string;
    /** 真实打印数据（按字段 id / 表格 region 取值），传入后优先于示例值 */
    data?: Record<string, any>;
    /** 占位符取不到值时的文案 */
    emptyText?: string;
    /** 打印时附加的 CSS（如分页、表头重复样式） */
    extraCss?: string;
    /** 字段加载配置（预览时提供示例值） */
    fields?: PrintRenderField[];
    /** 打印弹窗标题（浏览器打印标题，传空则不显示） */
    popTitle?: string;
    /** 是否显示打印按钮 */
    printable?: boolean;
    /** 打印配置（纸张 / 朝向 / 边距 / 套打偏移 / 页眉页脚 / 页码），预览与打印共用 */
    printConfig?: PrintRenderConfig;
    /** 打印区域 id（同页多个实例需唯一） */
    printId?: string;
  }>(),
  {
    content: '',
    fields: () => [],
    data: undefined,
    emptyText: '',
    printConfig: undefined,
    printable: true,
    printId: 'printTemplateView',
    popTitle: '&nbsp;',
    // 默认加载 public/print.css（vue3-print-nb 的 extraCss 是要加载的 CSS 文件路径）；
    // 不传时会先构建默认样式表、再拼接这个具名 CSS
    extraCss: '/print.css',
  },
);

// 模板中使用 v-print 指令
const vPrint = vPrintDirective;

/** 渲染后的 HTML（内容） */
const html = computed(() =>
  renderPrintHtml(props.content, props.fields, props.data, props.emptyText),
);

/** 打印区域样式：纸张尺寸、朝向、边距、套打偏移 */
const printStyle = computed(() =>
  buildPrintStyle(props.printConfig, props.printId),
);

/**
 * 打印区域最终 HTML：把打印配置样式前置到内容里。
 *
 * 这样 vue3-print-nb 克隆打印区域 outerHTML 时，样式会跟着进新窗口，
 * `@page` 的纸张 / 边距在真实打印时才生效。
 */
const renderedHtml = computed(() =>
  printStyle.value
    ? `<style>${printStyle.value}</style>${html.value}`
    : html.value,
);

/** 打印配置：复用 BPM 打印的 vue3-print-nb */
const printObj = computed(() => ({
  id: props.printId,
  extraCss: props.extraCss,
  extraHead: '',
  zIndex: 20_003,
  // getter：点击打印时才取时间，保证是「打印那一刻」的时分秒
  get popTitle() {
    const fileName = props.popTitle?.trim();
    const time = formatDateTime(new Date());
    return fileName ? `${fileName}-${time}` : time;
  },
}));
</script>

<template>
  <div class="print-template-view">
    <div v-if="printable" class="mb-2 flex justify-end">
      <Button v-print="printObj" type="primary">
        {{ $t('ui.printTemplateRender.print') }}
      </Button>
    </div>
    <div :id="printId" class="print-area">
      <!-- 内容前置一段 <style>：打印配置样式必须放在打印区域内，vue3-print-nb 只克隆该元素 -->
      <div class="print-content" v-html="renderedHtml"></div>
    </div>
  </div>
</template>

<style scoped>
/*
 * 纸张尺寸、页边距、套打偏移等由 buildPrintStyle 生成（写在打印区域内部的 <style> 里，
 * 打印时会跟着克隆到新窗口），这里只放不随打印配置变化的外观。
 */
.print-area {
  background: #fff;
}

/*
 * 编辑器内容区的默认排版（TinyMCE content_style 自带标题加粗、字号层级），
 * 预览/打印区没有这层 CSS，标题会被 antd 重置成常规字重，导致「编辑器里加粗、预览没反应」。
 * 这里补齐与编辑器一致的标题/强调样式。
 */
.print-area :deep(h1) {
  margin: 0.67em 0;
  font-size: 2em;
  font-weight: bold;
}

.print-area :deep(h2) {
  margin: 0.75em 0;
  font-size: 1.5em;
  font-weight: bold;
}

.print-area :deep(h3) {
  margin: 0.83em 0;
  font-size: 1.17em;
  font-weight: bold;
}

.print-area :deep(h4) {
  margin: 1em 0;
  font-size: 1em;
  font-weight: bold;
}

.print-area :deep(h5) {
  margin: 1.33em 0;
  font-size: 0.83em;
  font-weight: bold;
}

.print-area :deep(h6) {
  margin: 1.67em 0;
  font-size: 0.67em;
  font-weight: bold;
}

.print-area :deep(b),
.print-area :deep(strong) {
  font-weight: bold;
}

.print-area :deep(i),
.print-area :deep(em) {
  font-style: italic;
}

.print-area :deep(u) {
  text-decoration: underline;
}

/*
 * TinyMCE 官方规则：content_css / content_style 只在编辑器 iframe 内生效，
 * 不会写进 HTML，渲染到页面上必须自行加载同一份内容 CSS。
 * 这里复刻 skin content/default/content.min.css 的表格规则，否则
 * `border="1"` 在宿主页面（Tailwind/antd reset 会清掉 border、padding）
 * 下完全无边框 —— 编辑器里看得见、预览/打印看不见。
 * 规则与编辑器侧保持一致：table[border] 才有边框，border="0" 不画，
 * table 自带 border-width/style/color 时不覆盖（尊重模板里自设的边框）。
 * 因为用 :deep()，选择器需在目标元素上再加 .print-area 前缀。
 */
.print-area :deep(table) {
  border-collapse: collapse;
}

.print-area :deep(table:not([cellpadding]) td),
.print-area :deep(table:not([cellpadding]) th) {
  padding: 0.4rem;
}

.print-area
  :deep(table[border]:not([border='0']):not([style*='border-width']) td),
.print-area
  :deep(table[border]:not([border='0']):not([style*='border-width']) th) {
  border-width: 1px;
}

.print-area
  :deep(table[border]:not([border='0']):not([style*='border-style']) td),
.print-area
  :deep(table[border]:not([border='0']):not([style*='border-style']) th) {
  border-style: solid;
}

.print-area
  :deep(table[border]:not([border='0']):not([style*='border-color']) td),
.print-area
  :deep(table[border]:not([border='0']):not([style*='border-color']) th) {
  border-color: #ccc;
}

.print-area :deep(p) {
  margin: 1em 0;
}
</style>
