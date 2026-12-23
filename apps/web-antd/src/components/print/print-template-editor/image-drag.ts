/**
 * 图片自由拖动定位
 *
 * 查证：TinyMCE 官方 image 插件与 object_resizing 只支持对齐与缩放，
 * 没有「拖到任意坐标」的原生能力（见 tiny.cloud 文档及 tinymce/tinymce#2464）。
 * 这里在编辑区内接管图片拖拽：拖动超过阈值后改为绝对定位并记录 left/top，
 * 实现「拖到指定位置」；打印端保留绝对定位，可用于套打。
 */
interface DragState {
  img: HTMLImageElement;
  startX: number;
  startY: number;
  left: number;
  top: number;
  moved: boolean;
}

/** 超过该像素才算拖动，避免点选图片就被移动 */
const DRAG_THRESHOLD = 3;

export function setupImageFreeDrag(editor: any) {
  let drag: DragState | null = null;

  function onMove(e: MouseEvent) {
    if (!drag) {
      return;
    }
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) {
      return;
    }
    drag.moved = true;
    const { img } = drag;
    img.style.position = 'absolute';
    img.style.margin = '0';
    img.style.left = `${drag.left + dx}px`;
    img.style.top = `${drag.top + dy}px`;
  }

  function onUp() {
    if (!drag) {
      return;
    }
    const moved = drag.moved;
    drag = null;
    if (moved) {
      // 同步到撤销栈与 v-model
      editor.undoManager?.add?.();
      editor.fire?.('change');
    }
  }

  function onDragStart(e: DragEvent) {
    // 禁用浏览器原生图片拖拽，避免与自定义拖拽冲突
    if ((e.target as HTMLElement)?.nodeName === 'IMG') {
      e.preventDefault();
    }
  }

  editor.on('init', () => {
    // 绝对定位以编辑区为参照
    const body = editor.getBody();
    if (body && getComputedStyle(body).position === 'static') {
      body.style.position = 'relative';
    }

    const doc = editor.getDoc();
    doc.addEventListener('mousemove', onMove);
    doc.addEventListener('mouseup', onUp);
    doc.addEventListener('dragstart', onDragStart);

    editor.on('remove', () => {
      doc.removeEventListener('mousemove', onMove);
      doc.removeEventListener('mouseup', onUp);
      doc.removeEventListener('dragstart', onDragStart);
    });

    // 选中图片时的浮动工具：清除自由定位
    editor.ui.registry.addContextToolbar('printImagePosition', {
      predicate: (node: HTMLElement) => node.nodeName === 'IMG',
      items: 'printimageclear',
      position: 'node',
      scope: 'node',
    });
    editor.ui.registry.addButton('printimageclear', {
      text: '清除定位',
      tooltip: '清除图片自由定位，恢复文字流',
      onAction: () => {
        const img = editor.selection.getNode();
        if (img?.nodeName !== 'IMG') {
          return;
        }
        editor.undoManager.transact(() => {
          img.style.position = '';
          img.style.left = '';
          img.style.top = '';
        });
        editor.fire?.('change');
      },
    });
  });

  // 按住图片开始拖动
  editor.on('mousedown', (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (!target || target.nodeName !== 'IMG' || e.button !== 0) {
      return;
    }
    // 缩放控制点交给 TinyMCE
    if (target.closest?.('.mce-resizehandle')) {
      return;
    }
    const img = target as HTMLImageElement;
    const body = editor.getBody();
    const bodyRect = body.getBoundingClientRect();
    const rect = img.getBoundingClientRect();
    const isAbsolute = img.style.position === 'absolute';
    drag = {
      img,
      startX: e.clientX,
      startY: e.clientY,
      left:
        isAbsolute && img.style.left
          ? Number.parseFloat(img.style.left)
          : rect.left - bodyRect.left,
      top:
        isAbsolute && img.style.top
          ? Number.parseFloat(img.style.top)
          : rect.top - bodyRect.top,
      moved: false,
    };
    e.preventDefault();
  });
}
