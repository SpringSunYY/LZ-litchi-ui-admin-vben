import type { Editor } from 'tinymce';

import type { MentionItem } from './typing';

/**
 * 注册 @ 自动补全：选中字段后插入 mention 占位元素
 * 占位协议：<span data-w-e-type="mention" data-info="{id}">@字段标识</span>
 * 显示文本跟随字段标识（id），改标识后重新插入应显示新标识，而不是字段名称
 */
export function setupMentionPlugin(
  editor: Editor,
  getMentionList: () => MentionItem[],
) {
  editor.ui.registry.addAutocompleter('printMention', {
    trigger: '@',
    minChars: 0,
    columns: 1,
    fetch: (
      pattern: string,
      _maxResults: number,
      _fetchOptions: Record<string, any>,
    ) => {
      const list = getMentionList();
      const keyword = (pattern || '').toLowerCase().trim();
      const data = list
        .filter(
          (i) =>
            i.name.toLowerCase().includes(keyword) ||
            i.id.toLowerCase().includes(keyword),
        )
        .map((i) => ({
          value: i.id,
          // 下拉同时展示字段名称与标识，方便辨认；选中后占位符只显示标识（见 onAction）
          text: i.name && i.name !== i.id ? `${i.name} (@${i.id})` : i.name,
        }));
      return Promise.resolve(data);
    },
    onAction: (
      autoCompleteApi: any,
      rng: Range,
      value: string,
      _meta: Record<string, any>,
    ) => {
      const item = getMentionList().find((i) => i.id === value);
      // 显示文本跟随字段标识：改标识后重新插入应显示新标识（如 @moveTime），
      // 不能再用字段名称（name 没改时显示就不变，看起来像没生效）
      const name = value;
      // data-info 携带字段类型 / 格式化器 / 字典类型，渲染时无需再依赖字段配置
      const info = encodeURIComponent(
        JSON.stringify({
          id: value,
          type: item?.type,
          formatter: item?.formatter,
          dictType: item?.dictType,
        }),
      );
      editor.selection.setRng(rng);
      // 光标落在已有 mention 内部时先解包它，否则新 span 会被套进旧 span 里层层嵌套
      const node = rng.startContainer;
      const mentionEl =
        node.nodeType === 1
          ? (node as Element).closest?.('span[data-w-e-type="mention"]')
          : node.parentElement?.closest?.(
              'span[data-w-e-type="mention"]',
            );
      if (mentionEl && mentionEl.parentNode) {
        const parent = mentionEl.parentNode;
        while (mentionEl.firstChild) {
          parent.insertBefore(mentionEl.firstChild, mentionEl);
        }
        parent.removeChild(mentionEl);
        editor.selection.setRng(rng);
      }
      editor.insertContent(
        `<span data-w-e-type="mention" data-info="${info}">@${name}</span>`,
      );
      autoCompleteApi.hide();
    },
  });
}
