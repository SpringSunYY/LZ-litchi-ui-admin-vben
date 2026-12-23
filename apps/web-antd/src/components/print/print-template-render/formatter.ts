import type { PrintRenderField } from './typing';

import { useUserStore } from '@vben/stores';
import {
  formatDate,
  formatDateTime,
  formatePercent,
  formateToYuan,
} from '@vben/utils';

import dayjs from 'dayjs';

import { $t } from '#/locales';
import { getDictLabel, InfraPrintTemplateFiledFormatter } from '#/utils';

/**
 * 格式化器注册表：与字典 infra_print_template_filed_formatter 一一对应
 *
 * 值格式化器（依赖字段值），值 = 实际调用的方法名：
 * - text：原样输出（默认）
 * - formateToYuan：金额（元）
 * - formatePercent：百分比
 * - formatDate：日期
 * - formatDateTime：时间
 * - dict：字典（getDictLabel，配合 dictType）
 *
 * 上下文格式化器（不依赖字段值）：
 * - currentUser：当前用户
 * - currentTime：当前时间
 * - currentDate：当前日期
 *
 * 图片不是格式化器，由字段类型 image 决定渲染方式。
 */
type ValueFormatter = (value: any, dictType?: string) => string;

/**
 * 时间值归一：后端可能返回数字时间戳，也可能返回字符串形式的毫秒时间戳
 * （如 "1796802487000"，dayjs 会把字符串当 1802 年），统一转成数字
 */
function toTimeValue(value: any): any {
  if (typeof value === 'string' && /^\d{10,}$/.test(value.trim())) {
    return Number(value.trim());
  }
  return value;
}

const VALUE_FORMATTERS: Record<string, ValueFormatter> = {
  [InfraPrintTemplateFiledFormatter.FILED_FORMATTER_TEXT]: (value) =>
    value === null || value === undefined ? '' : String(value),
  [InfraPrintTemplateFiledFormatter.FILED_FORMATTER_FORMATE_TO_YUAN]: (value) =>
    formateToYuan(value, $t),
  [InfraPrintTemplateFiledFormatter.FILED_FORMATTER_FORMATE_PERCENT]: (value) =>
    formatePercent(value),
  [InfraPrintTemplateFiledFormatter.FILED_FORMATTER_FORMAT_DATE]: (value) =>
    (formatDate(toTimeValue(value)) as string) ?? '',
  [InfraPrintTemplateFiledFormatter.FILED_FORMATTER_FORMAT_DATE_TIME]: (
    value,
  ) => (formatDateTime(toTimeValue(value)) as string) ?? '',
  [InfraPrintTemplateFiledFormatter.FILED_FORMATTER_DICT]: (value, dictType) =>
    value === null || value === undefined
      ? ''
      : (dictType
        ? getDictLabel(dictType, value) || String(value)
        : String(value)),
};

/** 上下文格式化器：取当前环境，不依赖字段值 */
const CONTEXT_FORMATTERS: Record<string, () => string> = {
  [InfraPrintTemplateFiledFormatter.FILED_FORMATTER_CURRENT_USER]: () =>
    useUserStore().userInfo?.nickname ?? '',
  [InfraPrintTemplateFiledFormatter.FILED_FORMATTER_CURRENT_TIME]: () =>
    dayjs().format('YYYY-MM-DD HH:mm:ss'),
  [InfraPrintTemplateFiledFormatter.FILED_FORMATTER_CURRENT_DATE]: () =>
    dayjs().format('YYYY-MM-DD'),
};

/** 是否是上下文格式化器（不依赖字段值） */
export function isContextFormatter(formatter?: string): boolean {
  return !!formatter && formatter in CONTEXT_FORMATTERS;
}

/**
 * 拆解格式化器：兼容 `dict:{dictType}` 写法
 *
 * 例如：{ formatter: 'dict:common_audit_status' }
 *    -> { formatter: 'dict', dictType: 'common_audit_status' }
 */
export function parseFormatter(
  formatter?: string,
  dictType?: string,
): { dictType?: string; formatter?: string } {
  const dictPrefix = `${InfraPrintTemplateFiledFormatter.FILED_FORMATTER_DICT}:`;
  if (formatter?.startsWith(dictPrefix)) {
    return {
      dictType: formatter.slice(dictPrefix.length),
      formatter: InfraPrintTemplateFiledFormatter.FILED_FORMATTER_DICT,
    };
  }
  return { dictType, formatter };
}

/** 格式化器是否为「字典」 */
export function isDictFormatter(formatter?: string): boolean {
  return (
    parseFormatter(formatter).formatter ===
    InfraPrintTemplateFiledFormatter.FILED_FORMATTER_DICT
  );
}

/** 按格式化器格式化字段值（与详情页/列表页的展示保持一致） */
export function formatPrintValue(
  value: any,
  formatter?: string,
  dictType?: string,
): string {
  // 数组（点路径取到多个值）：用顿号拼接
  if (Array.isArray(value)) {
    value = value.join('，');
  }
  const parsed = parseFormatter(formatter, dictType);
  // 上下文格式化器优先：忽略字段值
  if (parsed.formatter && isContextFormatter(parsed.formatter)) {
    return CONTEXT_FORMATTERS[parsed.formatter]!();
  }
  // 未配置格式化器：原样输出
  if (!parsed.formatter) {
    return value === null || value === undefined ? '' : String(value);
  }
  const format = VALUE_FORMATTERS[parsed.formatter];
  if (!format) {
    return value === null || value === undefined ? '' : String(value);
  }
  return format(value, parsed.dictType);
}

export interface FieldValue {
  dictType?: string;
  formatter?: string;
  value: any;
}

/**
 * 字段值映射：id -> 原始值 + 格式化器 + 字典类型
 *
 * 预览取 sampleValue，打印取 data[id]；字段配置作为默认，
 * 占位符 data-info 自带的 formatter / dictType 在使用处优先。
 */
export function buildValueMap(
  fields: PrintRenderField[] = [],
  data?: Record<string, any>,
): Map<string, FieldValue> {
  const map = new Map<string, FieldValue>();
  for (const field of fields) {
    if (!field.id) continue;
    map.set(field.id, {
      dictType: field.dictType,
      formatter: field.formatter,
      value: data ? getByPath(data, field.id) : field.sampleValue,
    });
  }
  return map;
}

/** 空值占位文案 */
export function emptyPlaceholder(id: string, emptyText = ''): string {
  return emptyText || `@${id}`;
}

/**
 * 按点路径取值，支持数组（数组会自动映射并展平），
 * 并兼容数据被包装的情况（如 outList 每项是 { out: {...}, receivableList: [...] }，
 * 路径 outList.no 会继续到子对象 out 里找 no）。
 *
 * 例如：
 * - order.customerName -> 演示线索
 * - outList.out.no      -> ["XSCK...0001", "XSCK...0002"]
 * - outList.no          -> 同上（在 out 子对象里找到）
 * - outList.out.items.productName -> 所有出库明细的产品名（展平）
 */
export function getByPath(data: any, path: string): any {
  if (data === null || data === undefined || !path) return data;
  const segments = path.split('.');
  let current: any = data;
  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index];
    if (segment === undefined) return undefined;
    if (current === null || current === undefined) return current;
    if (Array.isArray(current)) {
      // 数组：逐个元素取剩余路径并展平
      const rest = segments.slice(index).join('.');
      const values = current.flatMap((item) => {
        const value = getByPath(item, rest);
        return Array.isArray(value) ? value : [value];
      });
      return values.filter((value) => value !== null && value !== undefined);
    }
    if (typeof current === 'object' && !(segment in current)) {
      // 兼容包装结构：当前对象没有该字段时，到子对象里继续找
      const rest = segments.slice(index).join('.');
      for (const child of Object.values(current)) {
        if (child && typeof child === 'object' && !Array.isArray(child)) {
          const value = getByPath(child, rest);
          if (value !== null && value !== undefined) {
            return value;
          }
        }
      }
      return undefined;
    }
    current = current[segment];
  }
  return current;
}
