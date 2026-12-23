import type { AnyPromiseFunction, Recordable } from '@vben/types';

/** 搜索选择器选项 */
export interface SearchSelectOption {
  [key: string]: any;
  label?: string;
  value?: number | string;
}

export interface SearchSelectProps {
  /** 绑定值（表单通过 v-model:value 传入；编辑回显时详情后到，靠它触发首次按 valueField 查询） */
  value?: any;
  /** 获取选项数据的接口，参数为 { pageNo, pageSize, [keywordField], ...params/联动参数 } */
  api?: (arg?: any) => Promise<any>;
  /** 结果字段名（分页结果里列表的字段名） */
  resultField?: string;
  /** label 字段名 */
  labelField?: string;
  /** value 字段名 */
  valueField?: string;
  /**
   * 关键词字段名
   *
   * 传给后端的搜索关键词参数名，需与后端接口的模糊查询字段一致。
   * 例如：用户搜索传 'nickname'，客户/商机搜索传 'name'。
   */
  keywordField?: string;
  /**
   * 默认筛选条件
   *
   * 每次请求都会带上这些参数，可用于附加固定的查询条件。
   */
  params?: Recordable<any>;
  /**
   * 联动的表单字段名
   *
   * 这些字段在表单中的值会作为筛选条件传给接口，
   * 字段值变化时自动重新查询。
   */
  filterFields?: string[];
  /** 占位符 */
  placeholder?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** 允许清空 */
  allowClear?: boolean;
  /** 请求前回调，可用于修改参数 */
  beforeFetch?: AnyPromiseFunction<any, any>;
  /** 请求后回调，可用于加工结果 */
  afterFetch?: AnyPromiseFunction<any, any>;
  /** 每页条数 */
  pageSize?: number;
  /**
   * 是否首次查询时根据 valueField 用已绑定值查询，默认 true
   * 如 valueField=id 且已绑定值=1024，首次请求参数带 { id: 1024 }，
   * 保证编辑回显时该条数据必定在结果中；后续搜索不再带该条件。
   * 后端分页接口需支持按该字段过滤（如 id 精确匹配）。
   */
  firstQueryByValueField?: boolean;
  /**
   * 自定义选项渲染
   *
   * 参数为下拉选项的数据（包含 label、value 以及接口返回的其他字段）。
   */
  optionRender?: (option: any) => any;
}

export interface SearchSelectEmits {
  /** 绑定值变化 */
  'update:value': [value: any];
  /** 选项变化 */
  optionsChange: [options: SearchSelectOption[]];
  /** 选中值变化 */
  change: [value: any];
  /** 搜索关键词变化 */
  search: [keyword: string];
}
