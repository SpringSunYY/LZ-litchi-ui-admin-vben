// ========== INFRA 模块 ==========
/**
 * 代码生成模板类型
 */
export const InfraCodegenTemplateTypeEnum = {
  CRUD: 1, // 基础 CRUD
  TREE: 2, // 树形 CRUD
  SUB: 15, // 主子表 CRUD
};

/**
 * 任务状态的枚举
 */
export const InfraJobStatusEnum = {
  INIT: 0, // 初始化中
  NORMAL: 1, // 运行中
  STOP: 2, // 暂停运行
};

/**
 * API 异常数据的处理状态
 */
export const InfraApiErrorLogProcessStatusEnum = {
  INIT: 0, // 未处理
  DONE: 1, // 已处理
  IGNORE: 2, // 已忽略
};

/**
 * 打印模板业务类型
 */
export const InfraPrintTemplateBizType = {
  /** ERP采购订单 */
  BIZ_TYPE_1: '1',

  /** ERP销售订单 */
  BIZ_TYPE_2: '2',

  /** ERP采购入库单 */
  BIZ_TYPE_3: '3',

  /** ERP采购退货单 */
  BIZ_TYPE_4: '4',

  /** ERP销售出库单 */
  BIZ_TYPE_5: '5',

  /** ERP销售退货单 */
  BIZ_TYPE_6: '6',

  /** ERP发货通知单 */
  BIZ_TYPE_7: '7',

  /** ERP应付单 */
  BIZ_TYPE_8: '8',

  /** ERP应收单 */
  BIZ_TYPE_9: '9',

  /** ERP付款单 */
  BIZ_TYPE_10: '10',

  /** ERP其它入库单 */
  BIZ_TYPE_11: '11',

  /** ERP其它出库单 */
  BIZ_TYPE_12: '12',

  /** ERP库存调拨单 */
  BIZ_TYPE_13: '13',

  /** ERP库存盘点单 */
  BIZ_TYPE_14: '14',
} as const;

/**
 * 打印模板业务编码（对应 infra_print_template.code）
 *
 * 打印时按「模块 MODULE_TYPE_ENUM + 这里的编码」查询该业务启用的模板。
 */
export const InfraPrintTemplateCode = {
  /** ERP 采购订单 */
  ERP_PURCHASE_ORDER: 'erp_purchase_order',

  /** ERP 采购入库 */
  ERP_PURCHASE_IN: 'erp_purchase_in',

  /** ERP 采购退货 */
  ERP_PURCHASE_RETURN: 'erp_purchase_return',

  /** ERP 销售订单 */
  ERP_SALE_ORDER: 'erp_sale_order',

  /** ERP 发货通知单（销售订单明细） */
  ERP_SALE_ORDER_ITEMS: 'erp_sale_order_items',

  /** ERP 销售出库 */
  ERP_SALE_OUT: 'erp_sale_out',

  /** ERP 销售退货 */
  ERP_SALE_RETURN: 'erp_sale_return',

  /** ERP 应付单 */
  ERP_FINANCE_PAYABLE: 'erp_finance_payable',

  /** ERP 应收单 */
  ERP_FINANCE_RECEIVABLE: 'erp_finance_receivable',

  /** ERP 付款单 */
  ERP_FINANCE_PAYMENT: 'erp_finance_payment',

  /** ERP 收款单 */
  ERP_FINANCE_RECEIPT: 'erp_finance_receipt',

  /** ERP 其它入库 */
  ERP_STOCK_IN: 'erp_stock_in',

  /** ERP 其它出库 */
  ERP_STOCK_OUT: 'erp_stock_out',

  /** ERP 库存调拨 */
  ERP_STOCK_MOVE: 'erp_stock_move',

  /** ERP 库存盘点 */
  ERP_STOCK_CHECK: 'erp_stock_check',
} as const;

/**
 * 打印模板格式化，有关代码，不可修改
 *
 * 命名规则：值 = 实际调用的格式化方法名（便于见名知意），字典类固定为 dict。
 */
export const InfraPrintTemplateFiledFormatter = {
  /** 文本（原样输出） */
  FILED_FORMATTER_TEXT: 'text',

  /** 金额（formateToYuan） */
  FILED_FORMATTER_FORMATE_TO_YUAN: 'formateToYuan',

  /** 百分比（formatePercent） */
  FILED_FORMATTER_FORMATE_PERCENT: 'formatePercent',

  /** 日期（formatDate） */
  FILED_FORMATTER_FORMAT_DATE: 'formatDate',

  /** 时间（formatDateTime） */
  FILED_FORMATTER_FORMAT_DATE_TIME: 'formatDateTime',

  /** 字典（getDictLabel，配合字典类型使用） */
  FILED_FORMATTER_DICT: 'dict',

  /** 当前用户 */
  FILED_FORMATTER_CURRENT_USER: 'currentUser',

  /** 当前时间 */
  FILED_FORMATTER_CURRENT_TIME: 'currentTime',

  /** 当前日期 */
  FILED_FORMATTER_CURRENT_DATE: 'currentDate',
} as const;

/**
 * 打印模板字段类型
 */
export const InfraPrintTemplateFieldType = {
  /** 表单 */
  FIELD_TYPE_FIELD: 'field',

  /** 表格列 */
  FIELD_TYPE_TABLE_COLUMN: 'tableColumn',

  /** 图片 */
  FIELD_TYPE_IMAGE: 'image',
} as const;
