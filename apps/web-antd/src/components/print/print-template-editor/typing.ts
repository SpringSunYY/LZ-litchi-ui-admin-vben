/** 编辑器可插入的字段（来自字段加载配置） */
export interface PrintTemplateEditorField {
  /** 字段标识，支持点路径，如 order.customerName；数组字段为区域路径 */
  id?: string;
  /** 字段显示名 */
  name?: string;
  /** 格式化器 */
  formatter?: string;
  /** 字典类型（格式化器为字典时使用） */
  dictType?: string;
  /** 示例值：普通字段为单个值，数组字段为整段数组 JSON（据此识别明细区域） */
  sampleValue?: string;
  /** 字段类型（字典 infra_print_template_field_type）：field / tableColumn / image */
  type?: string;
}

/** @ 自动补全选项 */
export interface MentionItem {
  id: string;
  name: string;
  formatter?: string;
  dictType?: string;
  /** 字段类型（字典 infra_print_template_field_type）：field / tableColumn / image */
  type?: string;
}

export interface PrintTemplateEditorProps {
  /** 模板 HTML 内容 */
  modelValue?: string;
  /** 可插入字段 */
  fieldConfig?: PrintTemplateEditorField[];
  /** 编辑器高度 */
  height?: number;
  /** TinyMCE 脚本地址 */
  tinymceScriptSrc?: string;
  /** 模块类型（图片上传用），默认 infra */
  moduleType?: string;
  /** 工具栏 */
  toolbar?: string;
  /** 编辑区样式 */
  contentStyle?: string;
  /** 图片高级选项 */
  imageAdvtab?: boolean;
  /** 图片说明 */
  imageCaption?: boolean;
  /** 图片可拖动、可缩放 */
  objectResizing?: boolean;
  /** 粘贴图片时上传而不是写入 base64 */
  pasteDataImages?: boolean;
  /** 自动上传图片 */
  automaticUploads?: boolean;
  /** 图片上传页签 */
  imageUploadtab?: boolean;
  /** 表格列/行拖拽改宽高（默认启用） */
  tableResize?: boolean;
  /** 列宽拖拽策略，默认 preservetable（表格总宽不变） */
  tableColumnResizing?: 'preservetable' | 'resizetable';
}
