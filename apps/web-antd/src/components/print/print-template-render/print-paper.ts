/**
 * 打印配置（print_config）→ 打印样式：让浏览器按模板配置打印
 *
 * 只保留浏览器**能可靠控制**的项：纸张、朝向、边距、套打偏移。
 * 页眉 / 页脚 / 页码已移除 —— 它们只能写成 `@page` 页边距盒子，
 * 而浏览器自带的页眉页脚只要该方向有 margin 就会同时画上去，
 * 页面无法通过 JS/CSS 取消那个勾选，结果必然重复，属于不可控项。
 *
 * Chromium 的实际规则（已核实）：
 * - `@page { size / margin }` 会被采纳（打印对话框「边距」需保持「默认」）；
 * - 浏览器自带的页眉页脚画在页边距里，`@page { margin: 0 }` 时才不画。
 *
 * ⚠️ 为什么不用 `margin: 0` + padding 彻底屏蔽页眉页脚：
 * padding 只作用在元素首尾，**第 2 页起顶部不会重复留白**，内容会贴到纸张边缘
 * 甚至被打印机不可打印区域裁掉。多页单据必须靠 `@page { margin }` 才能每页生效。
 *
 * ⚠️ CSS 必须放在打印区域元素内部：vue3-print-nb 打印时只克隆该元素 outerHTML，
 * 元素外的样式带不进去；它的 extraHead 会吃掉逗号（`replace(/([^,]+)/g)`）。
 */
import type { PrintRenderConfig } from './typing';

/**
 * 纸张预设
 *
 * `keyword` 有值时输出 `size: <keyword> <orientation>`，浏览器会去匹配打印机真实纸型；
 * 无 keyword（自定义尺寸 / 票据）时输出 `size: <width>mm <height>mm`。
 */
export interface PaperPreset {
  /** 纸张高度（mm）；自定义纸张留空 */
  height?: number;
  /** `@page size` 的标准纸型关键字，标准纸张才有 */
  keyword?: string;
  /** 显示名（i18n key） */
  labelKey: string;
  /** 纸张宽度（mm）；自定义纸张留空 */
  width?: number;
}

/** 默认纸张 */
export const DEFAULT_PAPER = 'A4';

/** 自定义纸张的存储值 */
export const CUSTOM_PAPER = 'CUSTOM';

/** 纸张宽度 / 高度允许范围（mm） */
const MIN_PAPER_SIZE = 10;
const MAX_PAPER_SIZE = 2000;

/** 默认边距（mm）：与 data.ts 保持一致 */
const DEFAULT_MARGIN = 10;

/**
 * 纸张预设表：key 即 `print_config.paper` 的存储值
 *
 * 标准纸型用 keyword，走浏览器 / 打印机原生纸型，避免生成「打印机没有的纸」；
 * 票据类（针式打印纸、增值税发票）打印机只认尺寸，用长度值。
 */
export const PAPER_PRESETS: Record<string, PaperPreset> = {
  A3: {
    height: 420,
    keyword: 'A3',
    labelKey: 'infra.printTemplate.field.paperA3',
    width: 297,
  },
  A4: {
    height: 297,
    keyword: 'A4',
    labelKey: 'infra.printTemplate.field.paperA4',
    width: 210,
  },
  A5: {
    height: 210,
    keyword: 'A5',
    labelKey: 'infra.printTemplate.field.paperA5',
    width: 148,
  },
  A6: {
    height: 148,
    keyword: 'A6',
    labelKey: 'infra.printTemplate.field.paperA6',
    width: 105,
  },
  B4: {
    height: 353,
    keyword: 'B4',
    labelKey: 'infra.printTemplate.field.paperB4',
    width: 250,
  },
  B5: {
    height: 250,
    keyword: 'B5',
    labelKey: 'infra.printTemplate.field.paperB5',
    width: 176,
  },
  B6: {
    height: 176,
    keyword: 'B6',
    labelKey: 'infra.printTemplate.field.paperB6',
    width: 125,
  },
  // 针式打印机连续打印纸（三联单 / 送货单）
  CONTINUOUS: {
    height: 279,
    labelKey: 'infra.printTemplate.field.paperContinuous',
    width: 241,
  },
  // 自定义宽高
  CUSTOM: {
    labelKey: 'infra.printTemplate.field.paperCustom',
  },
  // 增值税发票 / 平推票据
  INVOICE: {
    height: 140,
    labelKey: 'infra.printTemplate.field.paperInvoice',
    width: 241,
  },
  // 北美常用
  LEGAL: {
    height: 355.6,
    keyword: 'legal',
    labelKey: 'infra.printTemplate.field.paperLegal',
    width: 215.9,
  },
  LETTER: {
    height: 279.4,
    keyword: 'letter',
    labelKey: 'infra.printTemplate.field.paperLetter',
    width: 215.9,
  },
};

/** A4 兜底预设：纸张名非法时使用 */
const A4_PRESET = PAPER_PRESETS.A4 as PaperPreset;

/** 数值夹在合法区间内，非法时取兜底 */
function clampSize(
  value: number | undefined,
  fallback: number,
  min = MIN_PAPER_SIZE,
  max = MAX_PAPER_SIZE,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(value, min), max);
}

/** 补齐默认值后的打印配置 */
export interface NormalizedPrintConfig {
  /** 标准纸型关键字；自定义 / 票据为空 */
  keyword?: string;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
  marginTop: number;
  offsetX: number;
  offsetY: number;
  orientation: string;
  paper: string;
  /** 纸张高度（mm），纵向尺寸 */
  paperHeight: number;
  /** 纸张宽度（mm），纵向尺寸 */
  paperWidth: number;
}

/** 打印配置补默认值（历史数据可能缺字段） */
export function normalizePrintConfig(
  config?: PrintRenderConfig,
): NormalizedPrintConfig {
  const paper =
    config?.paper && config.paper in PAPER_PRESETS
      ? config.paper
      : DEFAULT_PAPER;
  const preset = PAPER_PRESETS[paper] ?? A4_PRESET;
  return {
    keyword: preset.keyword,
    marginBottom: config?.marginBottom ?? DEFAULT_MARGIN,
    marginLeft: config?.marginLeft ?? DEFAULT_MARGIN,
    marginRight: config?.marginRight ?? DEFAULT_MARGIN,
    marginTop: config?.marginTop ?? DEFAULT_MARGIN,
    offsetX: config?.offsetX ?? 0,
    offsetY: config?.offsetY ?? 0,
    orientation: config?.orientation ?? 'portrait',
    paper,
    paperHeight: clampSize(
      preset.height ?? config?.paperHeight,
      A4_PRESET.height ?? 297,
    ),
    paperWidth: clampSize(
      preset.width ?? config?.paperWidth,
      A4_PRESET.width ?? 210,
    ),
  };
}

/** 纸张页面尺寸（mm），横向时宽高互换 */
export function getPaperSize(config?: PrintRenderConfig) {
  const cfg = normalizePrintConfig(config);
  const landscape = cfg.orientation === 'landscape';
  return {
    height: landscape ? cfg.paperWidth : cfg.paperHeight,
    landscape,
    width: landscape ? cfg.paperHeight : cfg.paperWidth,
  };
}

/**
 * 生成打印区域样式
 *
 * @param config  打印配置
 * @param printId 打印区域 id（同页多个实例需各自唯一）
 */
export function buildPrintStyle(
  config: PrintRenderConfig | undefined,
  printId: string,
): string {
  if (!printId) return '';
  const cfg = normalizePrintConfig(config);
  const { height, landscape, width } = getPaperSize(cfg);
  const selector = `#${printId}`;

  /**
   * 套打偏移直接叠加到 @page 边距上。
   *
   * 为什么不给元素加 padding / margin / transform：
   * 元素跨页时，padding 只作用在流首尾，第 2 页起不会重复；transform 在分页处行为不可靠。
   * 只有 `@page { margin }` 是**每页都生效**的，所以偏移量合并进边距最稳。
   * 正数右移 / 下移 ⇒ 左边距 +X、右边距 −X、上边距 +Y、下边距 −Y。
   */
  const left = Math.max(cfg.marginLeft + cfg.offsetX, 0);
  const right = Math.max(cfg.marginRight - cfg.offsetX, 0);
  const top = Math.max(cfg.marginTop + cfg.offsetY, 0);
  const bottom = Math.max(cfg.marginBottom - cfg.offsetY, 0);
  const margins = `${top}mm ${right}mm ${bottom}mm ${left}mm`;

  /**
   * 纸张：标准纸型带关键字（对齐打印机原生纸型），
   * 票据 / 自定义用长度值 —— 长度值不能再叠加 landscape，方向已由宽高互换表达。
   */
  const size = cfg.keyword
    ? `${cfg.keyword} ${landscape ? 'landscape' : 'portrait'}`
    : `${width}mm ${height}mm`;

  // ===== @page：纸张 + 朝向 + 每页边距（浏览器打印对话框「边距=默认」时生效） =====
  const pageRules = [`size: ${size};`, `margin: ${margins};`];

  // ===== 屏幕预览：把打印区域画成对应尺寸的一张纸，所见即所得 =====
  const screenRules = [
    'box-sizing: border-box;',
    `width: ${width}mm;`,
    `min-height: ${height}mm;`,
    'max-width: 100%;',
    `padding: ${margins};`,
    'margin: 0 auto;',
    'background: #fff;',
    'box-shadow: 0 1px 8px rgb(0 0 0 / 15%);',
  ];

  // ===== 打印：清掉屏幕预览的纸张外观，边距全部交给 @page =====
  const printRules = [
    'print-color-adjust: exact;',
    '-webkit-print-color-adjust: exact;',
    'width: auto !important;',
    'min-height: 0 !important;',
    'padding: 0 !important;',
    'margin: 0 !important;',
    'box-shadow: none !important;',
  ];

  return [
    `@page { ${pageRules.join(' ')} }`,
    `@media screen { ${selector} { ${screenRules.join(' ')} } }`,
    `@media print { ${selector} { ${printRules.join(' ')} } }`,
  ].join('\n');
}
