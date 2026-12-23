import type { PrintTemplateApi } from '#/api/infra/print';

/**
 * 打开「选择模板」弹窗的参数
 *
 * 打印流程：先选模板 → 跳转打印页 → 按模板取数 → 预览 / 打印。
 */
export interface PrintOptions {
  /** 模块（MODULE_TYPE_ENUM） */
  moduleType: string;
  /** 模板编码（InfraPrintTemplateCode） */
  code: string;
  /** 业务单号：用于页面标题、接口参数 */
  bizNo?: number | string;
  /** 业务编号：接口取数时替换 $bizId */
  bizId?: number | string;
  /**
   * 指定数据：传了就直接打印这份数据（打印页不再请求接口）
   *
   * 适用场景：详情页已经把多个接口的数据合并好了（如销售订单详情 + 合同信息）。
   * 数据不拼进 URL，而是经 setPendingData 按目标页面路径暂存，刷新后仍可读取。
   */
  data?: Record<string, any>;
}

/** 模板选择结果 */
export type PrintTemplateSelectData = PrintTemplateApi.PrintTemplateSimple;

/** 打印选择器组件暴露的方法 */
export interface PrintTemplateSelectExpose {
  open: (options: PrintOptions) => void;
}
