<script lang="ts" setup>
import type { PrintTemplateEditorProps } from './typing';

import { computed, onBeforeUnmount, shallowRef } from 'vue';

import { usePreferences } from '@vben/preferences';

import Editor from '@tinymce/tinymce-vue';
import { Alert } from 'ant-design-vue';

import { plugins as defaultPlugins } from '#/components/tinymce/tinymce';
import { useUpload } from '#/components/upload/use-upload';
import { $t } from '#/locales';
import { MODULE_TYPE_ENUM } from '#/utils';

import { setupImageFreeDrag } from './image-drag';
import { setupMentionPlugin } from './mention-plugin';
import { setupTableResizeLabel } from './table-resize-label';

defineOptions({ name: 'PrintTemplateEditor' });

const props = withDefaults(defineProps<PrintTemplateEditorProps>(), {
  modelValue: '',
  fieldConfig: () => [],
  height: 800,
  tinymceScriptSrc: `${import.meta.env.VITE_BASE}tinymce/tinymce.min.js`,
  moduleType: MODULE_TYPE_ENUM.INFRA,
  toolbar:
    'undo redo | blocks fontfamily fontsize | bold italic underline strikethrough | alignleft aligncenter alignright | link image media table | bullist numlist outdent indent | forecolor backcolor removeformat | charmap emoticons | code fullscreen preview',
  contentStyle:
    'body { font-family:Helvetica,Arial,sans-serif; font-size:16px }',
  imageAdvtab: true,
  imageCaption: true,
  objectResizing: true,
  pasteDataImages: true,
  automaticUploads: true,
  imageUploadtab: true,
  tableResize: true,
  tableColumnResizing: 'preservetable',
});

const emits = defineEmits<{
  'update:modelValue': [value: string];
}>();

const editorRef = shallowRef<any>();

/** 当前内容：v-model 双向绑定 */
const valueHtml = computed({
  get: () => props.modelValue,
  set: (value: string) => emits('update:modelValue', value),
});

/**
 * 语言：跟随系统当前语言设置
 * TinyMCE 语言码见 https://www.tiny.cloud/docs/tinymce/latest/localize-ui/
 * 注意：TinyMCE 8 的中文注册码是 `zh-CN`（`zh_CN` 已废弃）；英文为 `en`
 */
const { locale } = usePreferences();
const TINYMCE_LANG_MAP: Record<string, string> = {
  'en-US': 'en',
  'zh-CN': 'zh-CN',
};
const langName = computed(() => TINYMCE_LANG_MAP[locale.value] ?? locale.value);

/** @ 自动补全可选字段 */
const mentionList = computed(() =>
  (props.fieldConfig || [])
    .filter((item) => item.id)
    .map((item) => ({
      id: item.id as string,
      name: item.name || (item.id as string),
      formatter: item.formatter,
      dictType: item.dictType,
      type: item.type,
    })),
);

const tinyInit = computed(() => ({
  height: props.height,
  width: 'auto',
  menubar: false,
  // 复用项目统一的 TinyMCE 插件集（含 image / table / media / fullscreen 等）
  plugins: `${defaultPlugins} quickbars`,
  toolbar: props.toolbar,
  language: langName.value,
  branding: false,
  statusbar: true,
  // 表格列/行拖拽手柄官方默认透明（opacity:0）；鼠标悬停到边框上手柄高亮，提示可以拖动。
  // body 边距改用 padding：TinyMCE 按 margin=0 计算手柄原点，默认 1em margin 会让手柄偏离边框 16px
  content_style: `${props.contentStyle} body { position: relative; margin: 0; padding: 16px; } .ephox-snooker-resizer-bar:hover{opacity:1}`,
  image_advtab: props.imageAdvtab,
  image_caption: props.imageCaption,
  // 图片可拖动、可缩放；DOM model 仅当 object_resizing 含 table 时启用原生列/行拖拽手柄，故显式带 table
  object_resizing: props.objectResizing
    ? 'table,img,figure.image,div,video,iframe'
    : false,
  // 粘贴/拖放图片时直接上传，而不是写入 base64
  paste_data_images: props.pasteDataImages,
  automatic_uploads: props.automaticUploads,
  // 图片（条形码等）走项目统一的图片上传接口，上传后回填 URL
  images_upload_handler: (blobInfo: { blob: () => Blob }) => {
    return new Promise((resolve, reject) => {
      const file = blobInfo.blob() as File;
      const { httpRequest } = useUpload(undefined, props.moduleType);
      httpRequest(file)
        .then((url) => resolve(url))
        .catch((error) => {
          console.error('tinymce 上传图片失败:', error);
          reject(error.message);
        });
    });
  },
  image_uploadtab: props.imageUploadtab,
  // TinyMCE DOM model 原生表格拖拽：object_resizing 含 table 且 table_resize_bars=true 时启用列/行边框手柄
  table_resize_bars: props.tableResize,
  table_column_resizing: props.tableColumnResizing,
  setup(editor: any) {
    editorRef.value = editor;
    setupMentionPlugin(editor, () => mentionList.value);
    setupImageFreeDrag(editor);
    setupTableResizeLabel(editor);
  },
}));

onBeforeUnmount(() => {
  editorRef.value?.destroy?.();
});
</script>

<template>
  <div class="flex flex-col gap-3">
    <Alert
      :message="$t('ui.printTemplateEditor.editorTip')"
      type="info"
      show-icon
    />
    <Editor
      v-model="valueHtml"
      :init="tinyInit"
      :tinymce-script-src="tinymceScriptSrc"
      license-key="gpl"
    />
  </div>
</template>

<style lang="scss">
/**
 * TinyMCE 的全部浮层（工具栏下拉 / 悬浮提示 / 右键菜单 / 对话框 + 遮罩）都挂在
 * `.tox-tinymce-aux` 这个容器里，容器本身是 body 的直接子节点。
 *
 * ⚠️ 两个必须处理的点（缺一个都会「菜单弹不出来 / 弹出来点不动」）：
 *
 * 1) z-index：vben modal / drawer 的 --popup-z-index = 2000，
 *    容器默认 1300 会被整个盖住，抬到 3000。
 *
 * 2) pointer-events：radix-vue 的 Dialog（vben modal 底层）在 modal 模式下会给
 *    body 设 `pointer-events: none`（scroll lock），只对自己 portal 里的内容恢复
 *    auto。TinyMCE 的 aux 容器挂在 body 下、不在 portal 内，于是继承到 none ——
 *    浮层看得见却完全点不动（下拉菜单、对话框按钮全部失效）。
 *    这里显式恢复 auto。容器是 width:100% / height:0 的 relative 空壳，
 *    不会拦住页面其它点击。
 *
 * ⚠️ 不要再单独给 .tox-dialog-wrap 或 .tox-menu 写 z-index，
 *    皮肤内部顺序是 dialog-wrap 1100 < menu 1150，改了就重现「对齐下拉被白遮罩压住」。
 */
.tox.tox-silver-sink.tox-tinymce-aux {
  z-index: 3000 !important;
  pointer-events: auto !important;
}
</style>
