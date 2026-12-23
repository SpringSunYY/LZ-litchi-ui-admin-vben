/** 渲染时可插入的字段（来自字段加载配置） */
export interface PrintRenderField {
  /** 字段标识，支持点路径，如 order.customerName；表格区域为数组路径，如 outList */
  id?: string;
  /** 字段显示名 */
  name?: string;
  /** 格式化器 */
  formatter?: string;
  /** 字典类型（格式化器为字典时使用） */
  dictType?: string;
  /**
   * 示例值（预览用）：
   * - 普通字段：单个值
   * - 数组字段（明细区域）：整段数组的 JSON 字符串，表格按它渲染多行
   */
  sampleValue?: string;
  /** 字段类型（字典 infra_print_template_field_type）：field 表单字段 / tableColumn 表格列 / image 图片 */
  type?: string;
}

/**
 * 打印配置（对应 infra_print_template.print_config）
 *
 * 只保留浏览器 **能可靠控制** 的项，由 {@link buildPrintStyle} 转成 `@page` + 纸张容器样式。
 * 页眉 / 页脚 / 页码不在此列：它们只能写成 `@page` 页边距盒子，
 * 而浏览器自带的页眉页脚只要该方向有边距就会同时画上去，页面无法取消那个勾选。
 */
export interface PrintRenderConfig {
  /** 下边距（mm） */
  marginBottom?: number;
  /** 左边距（mm） */
  marginLeft?: number;
  /** 右边距（mm） */
  marginRight?: number;
  /** 上边距（mm） */
  marginTop?: number;
  /** 套打横向偏移（mm），正数右移 */
  offsetX?: number;
  /** 套打纵向偏移（mm），正数下移 */
  offsetY?: number;
  /** 朝向：portrait 纵向 / landscape 横向 */
  orientation?: string;
  /** 纸张：见 PAPER_PRESETS（A3/A4/A5/A6/B4/B5/B6/LETTER/LEGAL/INVOICE/CONTINUOUS/CUSTOM） */
  paper?: string;
  /** 自定义纸张高度（mm），仅 paper = CUSTOM 时生效 */
  paperHeight?: number;
  /** 自定义纸张宽度（mm），仅 paper = CUSTOM 时生效 */
  paperWidth?: number;
}
