/**
 * 打印模板渲染（纯函数）
 *
 * 占位符协议：
 * - mention：`<span data-w-e-type="mention" data-info="{"id":"order.no"}">`
 * - image  ：`<div data-w-e-type="image" data-info="{"src":"/static/logo.png"}">`
 *
 * 明细表格由设计器表格完成：
 * 用编辑器表格插件画好表头，第二行插入 `returnList.receivableList.no` 这类字段，
 * 渲染时按数组（最长数组前缀）自动重复行，行内字段相对数组元素取值。
 *
 * 供预览与打印共用：
 * - 打印：传入接口返回的数据 data；
 * - 预览：不传 data，用字段配置里的 sampleValue（数组字段存整段 JSON）。
 */
import type { PrintRenderField } from './typing';

import { InfraPrintTemplateFieldType } from '#/utils';

import {
  buildValueMap,
  emptyPlaceholder,
  formatPrintValue,
  getByPath,
  isContextFormatter,
} from './formatter';

/** 解析占位符的 data-info（URI 编码的 JSON） */
function parseInfo(dataInfo: string): Record<string, any> | null {
  try {
    return JSON.parse(decodeURIComponent(dataInfo));
  } catch {
    return null;
  }
}

/** 兼容普通对象/单值：行不是对象时包装成 { value } */
function toRow(value: any): Record<string, any> {
  return value === null || value === undefined || typeof value !== 'object'
    ? { value }
    : value;
}

/**
 * 严格点路径取值（表格区域用）：数组不展平，只按结构逐层取。
 *
 * 例如：outList.receivableList 先取 outList 数组，再对每个元素取 receivableList，
 * 结果展平为一条应收单数组。
 */
function getStrictPath(data: any, path: string): any {
  if (data === null || data === undefined || !path) return data;
  const segments = path.split('.');
  let current: any = data;
  for (const segment of segments) {
    if (current === null || current === undefined) return current;
    if (Array.isArray(current)) {
      const list = current.flatMap((item) => {
        const value = item?.[segment];
        return Array.isArray(value) ? value : [value];
      });
      current = list.filter((value) => value !== null && value !== undefined);
      continue;
    }
    if (typeof current !== 'object') return undefined;
    current = current[segment];
  }
  return current;
}

/** 取区域的行数据：打印取接口数据，预览取字段示例值（整段数组 JSON） */
function regionRows(
  region: string,
  fields: PrintRenderField[],
  data?: Record<string, any>,
): Record<string, any>[] {
  if (data) {
    const value = getStrictPath(data, region);
    return Array.isArray(value) ? value.map(toRow) : [];
  }
  const sampleValue = fields.find((item) => item.id === region)?.sampleValue;
  if (!sampleValue) return [];
  try {
    const parsed = JSON.parse(sampleValue);
    return Array.isArray(parsed) ? parsed.map(toRow) : [];
  } catch {
    return [];
  }
}

/** 是否是数组路径（明细区域）：有数据看数据，预览看字段示例值 */
function isArrayPath(
  path: string,
  fields: PrintRenderField[],
  data?: Record<string, any>,
): boolean {
  if (data) return Array.isArray(getStrictPath(data, path));
  return fields.some((field) => {
    if (field.id !== path || !field.sampleValue) return false;
    try {
      return Array.isArray(JSON.parse(field.sampleValue));
    } catch {
      return false;
    }
  });
}

/**
 * 从一串字段路径里找出最长的数组前缀（表格区域）
 *
 * 例如 returnList.receivableList.id -> returnList.receivableList
 */
function findRegion(
  ids: string[],
  fields: PrintRenderField[],
  data?: Record<string, any>,
): string | undefined {
  for (const id of ids) {
    const segments = id.split('.');
    for (let length = segments.length - 1; length > 0; length--) {
      const prefix = segments.slice(0, length).join('.');
      if (isArrayPath(prefix, fields, data)) return prefix;
    }
  }
  return undefined;
}

/** 按字段路径取全局值（打印取数据，预览取示例值） */
function resolveGlobalValue(
  id: string,
  fields: PrintRenderField[],
  data?: Record<string, any>,
): any {
  if (data) return getByPath(data, id);
  return fields.find((item) => item.id === id)?.sampleValue;
}

/** 保留 mention 元素自身的 style / class（编辑器里对字段加粗、改字体时会合并到该 span 上） */
function preserveSpanAttrs(match: string, html: string): string {
  const openTag = match.slice(0, match.indexOf('>') + 1);
  const style = /style="([^"]*)"/.exec(openTag)?.[1];
  const className = /class="([^"]*)"/.exec(openTag)?.[1];
  if (!style && !className) return html;
  const attrs = [
    className ? `class="${className}"` : '',
    style ? `style="${style}"` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<span ${attrs}>${html}</span>`;
}

/** 图片：值是文件地址（或逗号分隔的多个地址），按字段类型 image 渲染为 img */
function renderImageValue(value: any): string {
  if (value === null || value === undefined || value === '') return '';
  return String(value)
    .split(',')
    .map((src) => src.trim())
    .filter(Boolean)
    .map(
      (src) =>
        `<img src="${src}" style="max-width:120px;max-height:120px;object-fit:contain;vertical-align:middle;" />`,
    )
    .join(' ');
}

/** 渲染单个 mention span（保留其 style/class） */
function renderMentionSpan(
  match: string,
  info: Record<string, any>,
  value: any,
  fields: PrintRenderField[],
  emptyText: string,
): string {
  const field = fields.find((item) => item.id === info.id);
  const type = info.type ?? field?.type;
  // 图片：按字段类型渲染，与格式化器无关
  if (type === InfraPrintTemplateFieldType.FIELD_TYPE_IMAGE) {
    const html = renderImageValue(value);
    return preserveSpanAttrs(
      match,
      html || emptyPlaceholder(info.id, emptyText),
    );
  }
  const formatter = info.formatter ?? field?.formatter;
  const isEmpty = value === null || value === undefined || value === '';
  // 上下文格式化器（当前用户/当前时间）不依赖字段值
  if (isContextFormatter(formatter)) {
    return preserveSpanAttrs(match, formatPrintValue(undefined, formatter));
  }
  const formatted = formatPrintValue(
    value,
    formatter,
    info.dictType ?? field?.dictType,
  );
  // 字段已配置、只是值为空（如备注）→ 渲染空，不要回显占位符；
  // 只有「模板里引用了字段配置中不存在的 id」才用占位符提示
  const html = isEmpty || formatted === '' ? '' : formatted;
  return preserveSpanAttrs(
    match,
    field ? html : emptyPlaceholder(info.id, emptyText),
  );
}

/**
 * 设计器表格：把「表头 + 一行字段」的普通表格按数组重复成多行
 *
 * 编辑器里用表格插件画好表头，第二行插入 returnList.receivableList.id 等字段，
 * 渲染时按最长的数组前缀（returnList.receivableList）取数组，每项重复一行，
 * 行内字段相对数组元素取值（id -> element.id）。
 */
function renderDesignerTables(
  content: string,
  fields: PrintRenderField[],
  data: Record<string, any> | undefined,
  emptyText: string,
): string {
  return content.replaceAll(/<table[^>]*>[\s\S]*?<\/table>/g, (tableHtml) => {
    let table = tableHtml;
    const rows = tableHtml.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) ?? [];
    for (const row of rows) {
      const infos = [
        ...row.matchAll(/data-w-e-type="mention"[^>]*data-info="([^"]*)"/g),
      ]
        .map((matched) => parseInfo(matched[1] ?? ''))
        .filter((info): info is Record<string, any> => !!info?.id);
      if (infos.length === 0) continue;
      const region = findRegion(
        infos.map((info) => info.id as string),
        fields,
        data,
      );
      if (!region) continue;
      const elements = regionRows(region, fields, data);
      // 无数据时保留一行模板行（空列）：直接走下面的 map 会拼出空字符串导致整行消失，
      // 故用一个空元素兜底渲染一行，行内相对字段渲染为空单元格，全局字段仍走全局值
      const rowElements = elements.length > 0 ? elements : [{}];
      // 同一行元素重复：行内字段相对元素取值，其余字段走全局值
      const rendered = rowElements
        .map((element) =>
          row.replaceAll(
            /<span[^>]*data-w-e-type="mention"[^>]*data-info="([^"]*)"[^>]*>[\s\S]*?<\/span>/g,
            (match: string, dataInfo: string) => {
              const info = parseInfo(dataInfo);
              if (!info?.id) return match;
              const relative = info.id.startsWith(`${region}.`)
                ? info.id.slice(region.length + 1)
                : undefined;
              const value =
                relative === undefined
                  ? resolveGlobalValue(info.id, fields, data)
                  : getByPath(element, relative);
              return renderMentionSpan(match, info, value, fields, emptyText);
            },
          ),
        )
        .join('');
      table = table.replace(
        row,
        elements.length === 0 ? applyEmptyRowHeight(rendered, row) : rendered,
      );
    }
    return table;
  });
}

/** 从一段 HTML 的开标签 style / height 属性里取显式高度（px 数值字符串） */
function parseExplicitHeight(openTag: string): string | undefined {
  return (
    /height\s*:\s*([\d.]+)px/i.exec(openTag)?.[1] ??
    /height\s*=\s*"([\d.]+)"|height\s*=\s*'([\d.]+)'/
      .exec(openTag)
      ?.slice(1)
      .find(Boolean)
  );
}

/** 单元格是否为空（去掉标签、空白与 &nbsp; 后无文字） */
function isEmptyCell(inner: string): boolean {
  return (
    inner
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;|&#160;/gi, '')
      .trim() === ''
  );
}

/**
 * 空数据兜底行：把高度补齐到与模板行一致
 *
 * 模板行靠内容（文字行）或 <tr style="height:..."> 给出行高；mention 被替换成空值后
 * 单元格只剩 padding，行高就塌成一个与模板无关的高度。处理：
 * - 空单元格补 &nbsp;，撑出与有数据时一致的文本行高；
 * - 模板行（<tr> 或单元格）上显式设定的 height 补到 <tr> 上，
 *   避免只写在单元格上又被空内容忽略。
 */
function applyEmptyRowHeight(renderedRow: string, templateRow: string): string {
  const filled = renderedRow.replace(
    /<(td|th)(\s[^>]*)?>([\s\S]*?)<\/\1>/g,
    (_match, tag: string, attrs: string | undefined, inner: string) =>
      `<${tag}${attrs ?? ''}>${isEmptyCell(inner) ? '&nbsp;' : inner}</${tag}>`,
  );
  const trOpen = /<tr[^>]*>/i.exec(templateRow)?.[0] ?? '';
  const firstCellOpen = /<t[dh][^>]*>/i.exec(templateRow)?.[0] ?? '';
  const height =
    parseExplicitHeight(trOpen) ?? parseExplicitHeight(firstCellOpen);
  if (!height) return filled;
  return filled.replace(/<tr([^>]*)>/i, (_match, attrs: string) => {
    if (/height\s*:/i.test(attrs)) return _match;
    const styleMatch = /style\s*=\s*"(.*?)"/i.exec(attrs);
    if (styleMatch) {
      const merged = attrs.replace(
        styleMatch[0],
        `style="${styleMatch[1]}height: ${height}px;"`,
      );
      return `<tr${merged}>`;
    }
    return `<tr${attrs} style="height: ${height}px;">`;
  });
}

/** 渲染图片占位符 */
export function renderImage(dataInfo: string): string {
  const info = parseInfo(dataInfo);
  if (!info?.src) return '';
  const width = info.width ? `width:${info.width}px;` : '';
  const height = info.height ? `height:${info.height}px;` : '';
  const fit = info.fit ? `object-fit:${info.fit};` : '';
  return `<img src="${info.src}" style="${width}${height}${fit}" />`;
}

/** 渲染模板 HTML：设计器表格 → 图片 → mention */
export function renderPrintHtml(
  content: string,
  fields: PrintRenderField[] = [],
  data?: Record<string, any>,
  emptyText = '',
): string {
  if (!content) return '';
  const valueMap = buildValueMap(fields, data);
  // 先处理设计器表格（表头 + 一行字段 → 按数组重复成多行），再替换其余占位符
  const expandedContent = renderDesignerTables(content, fields, data, emptyText);
  return expandedContent
    .replaceAll(
      /<div[^>]*data-w-e-type="image"[^>]*data-info="([^"]*)"[^>]*>[\s\S]*?<\/div>/g,
      (_match: string, dataInfo: string) => renderImage(dataInfo),
    )
    .replaceAll(
      /<span[^>]*data-w-e-type="mention"[^>]*data-info="([^"]*)"[^>]*>[\s\S]*?<\/span>/g,
      (match: string, dataInfo: string) => {
        const info = parseInfo(dataInfo);
        if (!info) return match;
        const field = valueMap.get(info.id);
        return renderMentionSpan(
          match,
          {
            ...info,
            formatter: info.formatter ?? field?.formatter,
            dictType: info.dictType ?? field?.dictType,
          },
          field?.value,
          fields,
          emptyText,
        );
      },
    );
}
