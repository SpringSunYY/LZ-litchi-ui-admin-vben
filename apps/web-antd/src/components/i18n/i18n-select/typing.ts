import type { DictDataType } from '#/utils';

export interface I18nSelectProps<T = boolean | number | string> {
  modelValue?: T | T[];
  options?: DictDataType[];
  disabled?: boolean;
  allowClear?: boolean;
  placeholder?: string;
  /**
   * 模式：multiple 多选、tags 标签模式、默认单选
   */
  mode?: 'multiple' | 'tags';
}
