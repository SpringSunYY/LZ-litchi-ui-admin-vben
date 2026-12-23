import type { PageParam, PageResult } from '@vben/request';

import { RequestClient } from '@vben/request';

import { requestClient } from '#/api/request';

export namespace PrintTemplateApi {
  /** 打印配置 */
  export interface PrintConfig {
    paper?: string; // 纸张
    paperWidth?: number; // 自定义纸张宽度
    paperHeight?: number; // 自定义纸张高度
    orientation?: string; // 朝向
    marginTop?: number; // 上边距
    marginBottom?: number; // 下边距
    marginLeft?: number; // 左边距
    marginRight?: number; // 右边距
    offsetX?: number; // 套打横向偏移
    offsetY?: number; // 套打纵向偏移
  }

  /** 字段加载配置项 */
  export interface FieldConfig {
    type?: string; // 字段类型：field 表单字段 / tableColumn 表格列 / image 图片
    id?: string; // 字段标识（点路径）；数组字段即明细区域路径，如 outList
    name?: string; // 字段名称
    formatter?: string; // 格式化器
    dictType?: string; // 字典类型（formatter 为字典时使用）
    sampleValue?: string; // 示例值：普通字段为单个值，数组字段存整段数组 JSON
  }

  /** 数据源配置 */
  export interface SourceConfig {
    params?: string; // query 参数（JSON）
    pathParams?: string; // 路径插槽（JSON）
    headers?: string; // 请求头（JSON）
  }

  /** 键值对：表单里用数组编辑，提交时序列化为 JSON 字符串 */
  export interface KeyValueItem {
    key: string;
    value: string;
  }

  /** 数据源试请求结果 */
  export interface SourceTestResult {
    /** 格式化后的数据（已拆掉 {code,data,msg} 包装） */
    data: unknown;
    /** 实际请求的地址 */
    url: string;
    /** 耗时（ms） */
    duration: number;
  }

  /** 版本快照 */
  export interface VersionHistory {
    version?: number; // 版本号
    content?: string; // 模板内容
    printConfig?: PrintConfig; // 打印配置
    fieldConfig?: FieldConfig[]; // 字段配置
    sourceTarget?: string; // 数据源接口
    sourceConfig?: SourceConfig; // 数据源配置
    remark?: string; // 备注
    creator?: string; // 操作人
    createTime?: string; // 时间
  }

  /** 打印模板精简信息（打印时选择模板用） */
  export interface PrintTemplateSimple {
    id: number; // 模板编号
    name?: string; // 模板名称
    code?: string; // 模板编码
    isDefault?: number; // 是否默认
  }

  /** 打印模板信息 */
  export interface PrintTemplate {
    id: number; // 模板编号
    systemModuleType?: string; // 模块
    name?: string; // 模板名称
    code?: string; // 模板编码
    bizType?: number; // 业务类型
    content?: string; // 模板内容
    fieldConfig?: FieldConfig[]; // 字段加载配置
    printConfig?: PrintConfig; // 打印配置
    status?: number; // 状态
    sourceTarget?: string; // 数据源接口
    sourceConfig?: SourceConfig; // 数据源配置
    currentVersion?: number; // 当前版本
    versionHistory?: Record<number, VersionHistory>; // 版本历史
    isDefault?: number; // 是否默认
    remark?: string; // 备注
    createTime?: Date; // 创建时间
  }
}

/** 查询打印模板分页 */
export function getPrintTemplatePage(params: PageParam) {
  return requestClient.get<PageResult<PrintTemplateApi.PrintTemplate>>(
    '/infra/print-template/page',
    { params },
  );
}

/** 查询打印模板详情（version 为空时返回当前版本） */
export function getPrintTemplate(id: number, version?: number) {
  return requestClient.get<PrintTemplateApi.PrintTemplate>(
    '/infra/print-template/get',
    {
      params: version === undefined ? { id } : { id, version },
    },
  );
}

/**
 * 查询打印模板精简列表（打印时选择模板用）
 *
 * 只返回编号、名称、编码、是否默认，不返回模板内容等大字段；选中后再调 getPrintTemplate 取详情。
 */
export function getPrintTemplateSimpleList(params: {
  code?: string;
  systemModuleType?: string;
}) {
  return requestClient.get<PrintTemplateApi.PrintTemplateSimple[]>(
    '/infra/print-template/simple-list',
    { params },
  );
}

/** 新增打印模板 */
export function createPrintTemplate(data: PrintTemplateApi.PrintTemplate) {
  return requestClient.post('/infra/print-template/create', data);
}

/** 修改打印模板 */
export function updatePrintTemplate(data: PrintTemplateApi.PrintTemplate) {
  return requestClient.put('/infra/print-template/update', data);
}

/** 保存打印模板新版本（同时保存当前数据） */
export function savePrintTemplateVersion(data: PrintTemplateApi.PrintTemplate) {
  return requestClient.post<number>('/infra/print-template/save-version', data);
}

/** 删除打印模板 */
export function deletePrintTemplate(id: number) {
  return requestClient.delete(`/infra/print-template/delete?id=${id}`);
}

/** 批量删除打印模板 */
export function deletePrintTemplateList(ids: number[]) {
  return requestClient.delete(
    `/infra/print-template/delete-list?ids=${ids.join(',')}`,
  );
}

/** 导出打印模板 */
export function exportPrintTemplate(params: PrintTemplateApi.PrintTemplate) {
  return requestClient.download('/infra/print-template/export-excel', {
    params,
    timeout: 300_000,
  });
}

// ==================== 数据源（source_target + source_config） ====================

/** 数据源地址的合法前缀：内部接口 `/`，外部接口 `http(s)://` */
const INTERNAL_PREFIX = '/';
const EXTERNAL_PREFIXES = ['http://', 'https://'];

/** 路径插槽占位符：`{0}` / `{1}` … */
const PATH_SLOT_REGEX = /\{(\d+)\}/g;

/**
 * 校验数据源地址
 *
 * 只允许两种：
 * - `/` 开头：调用本系统内部接口（走 requestClient，自动带登录态、自动拆 {code,data,msg}）；
 * - `http://` / `https://` 开头：调用外部接口（走裸 axios，不带任何登录凭证）。
 */
export function validateSourceTarget(target?: string): string {
  const value = (target ?? '').trim();
  if (!value) return 'empty';
  // `//host/x` 是协议相对地址，浏览器会当成外部域名访问，不能算内部接口
  if (value.startsWith(INTERNAL_PREFIX) && !value.startsWith('//')) {
    return 'internal';
  }
  return EXTERNAL_PREFIXES.some((prefix) => value.startsWith(prefix))
    ? 'external'
    : 'invalid';
}

/** 解析键值对 JSON（后端存的是 JSON 字符串）→ 表单用的数组 */
export function parseKeyValueJson(
  json?: string,
): PrintTemplateApi.KeyValueItem[] {
  const text = (json ?? '').trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return [];
    }
    return Object.entries(parsed).map(([key, value]) => ({
      key,
      value: value === null || value === undefined ? '' : String(value),
    }));
  } catch {
    // 历史数据可能是非法 JSON，按空处理而不是抛错，避免打不开模板
    return [];
  }
}

/** 表单数组 → 后端要求的 JSON 字符串（空数组存空串） */
export function stringifyKeyValue(
  items?: PrintTemplateApi.KeyValueItem[],
): string {
  const entries = (items ?? []).filter((item) => item?.key);
  if (entries.length === 0) return '';
  const obj: Record<string, string> = {};
  for (const item of entries) {
    obj[item.key] = item.value ?? '';
  }
  return JSON.stringify(obj);
}

/** 数组形式键值对 → 普通对象（请求时使用） */
function toPlainObject(
  items?: PrintTemplateApi.KeyValueItem[],
): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const item of items ?? []) {
    if (item?.key) obj[item.key] = item.value ?? '';
  }
  return obj;
}

/** 从地址里提取路径插槽序号，如 `/erp/order/{0}/detail-info/{1}` → [0, 1] */
export function extractPathSlots(target = ''): number[] {
  const indexes = new Set<number>();
  for (const match of target.matchAll(PATH_SLOT_REGEX)) {
    const index = Number(match[1]);
    if (Number.isInteger(index)) indexes.add(index);
  }
  return [...indexes].sort((a, b) => a - b);
}

/** 把示例值按 `{0}` / `{1}` 顺序填入地址 */
export function resolveSourceUrl(
  target: string,
  pathValues?: string[],
): string {
  return target.replaceAll(PATH_SLOT_REGEX, (_raw, index: string) => {
    const value = pathValues?.[Number(index)];
    return value === undefined || value === '' ? `{${index}}` : String(value);
  });
}

/**
 * 响应格式化：统一拆掉 `{ code, data, msg }` 包装
 *
 * 后端规范返回 `{"code":0,"data":...,"msg":""}`：
 * - 命中包装 → 取 `data`；
 * - `code` 非 0 → 抛出 `msg`，让调用方提示；
 * - 不是包装结构（外部接口可能直接返回数组 / 对象）→ 原样返回。
 */
export function formatSourceResponse(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const body = raw as { code?: unknown; data?: unknown; msg?: unknown };
  // code 必须是数字，才算我们约定的包装体
  if (typeof body.code !== 'number') return raw;
  if (body.code !== 0) {
    const message =
      typeof body.msg === 'string' && body.msg ? body.msg : `code=${body.code}`;
    throw new Error(message);
  }
  return body.data;
}

/** 试请求入参（与 print_config 分开，仅前端的示例值） */
export interface SourceRequestOptions {
  /** 数据源地址 */
  target?: string;
  /** query 参数（键值对数组） */
  params?: PrintTemplateApi.KeyValueItem[];
  /** 路径插槽示例值，按 {0} {1} 顺序 */
  pathParams?: string[];
  /** 请求头（键值对数组） */
  headers?: PrintTemplateApi.KeyValueItem[];
  /** 超时（ms） */
  timeout?: number;
}

/** 外部接口客户端：不挂任何拦截器，因此不会带登录凭证、也不会套用 {code,data,msg} 拆包规则 */
const externalClient = new RequestClient({
  responseReturn: 'raw',
  timeout: 10_000,
});

/**
 * 发起一次数据源请求（供「示例」按钮与将来的通用打印取数使用）
 *
 * - `/` 开头 → `requestClient`：自动带登录态与租户头、自动拆包、失败自动提示；
 * - `http(s)://` 开头 → 裸 axios：**不带任何登录凭证**，只用配置里手填的请求头。
 *
 * 外部接口若未开放 CORS，浏览器会直接拦截，这属于对方服务器的配置限制，前端无法绕过。
 */
export async function requestDataSource(
  options: SourceRequestOptions,
): Promise<PrintTemplateApi.SourceTestResult> {
  const kind = validateSourceTarget(options.target);
  if (kind !== 'internal' && kind !== 'external') {
    throw new Error('invalid-target');
  }
  const target = (options.target ?? '').trim();
  const url = resolveSourceUrl(target, options.pathParams);
  const params = toPlainObject(options.params);
  const headers = toPlainObject(options.headers);
  const startedAt = Date.now();

  // 内部：requestClient 已配置 codeField/dataField/successCode，成功时直接返回 data
  if (kind === 'internal') {
    const data = await requestClient.get<unknown>(url, {
      headers: Object.keys(headers).length > 0 ? headers : undefined,
      params: Object.keys(params).length > 0 ? params : undefined,
      timeout: options.timeout ?? 10_000,
    });
    return {
      data: formatSourceResponse(data),
      duration: Date.now() - startedAt,
      url,
    };
  }

  // 外部：独立客户端，不带 Authorization / tenant-id 等登录凭证
  const response = await externalClient.get<any>(url, {
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    params: Object.keys(params).length > 0 ? params : undefined,
    timeout: options.timeout ?? 10_000,
  });
  return {
    data: formatSourceResponse(response.data),
    duration: Date.now() - startedAt,
    url,
  };
}
