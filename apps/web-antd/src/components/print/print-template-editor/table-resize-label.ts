/**
 * 表格列/行拖拽时实时显示宽高（px）
 *
 * TinyMCE 原生 snooker 手柄（.ephox-snooker-resizer-bar）松手后才把列宽/行高
 * 写进单元格，拖动过程中没有任何数值提示。这里只做展示：按下手柄时记录
 * 所在列/行的初始尺寸与鼠标起点，拖动时按位移实时算出当前 px 并浮标跟随，
 * 松手后隐藏；数值算法与 snooker 的 adjustWidth/adjustHeight 一致
 * （preservetable 时本列变化、邻列补偿，本列新宽 = 旧宽 + 位移）。
 */
interface TableGrid {
  table: HTMLTableElement;
  /** "行,列" -> 该格元素（含被 rowspan/colspan 占用的格不重复建） */
  cells: Map<string, HTMLTableCellElement>;
  /** 单元格 -> 在逻辑网格中的起始行列 */
  starts: Map<HTMLTableCellElement, { col: number; row: number }>;
  rows: HTMLTableRowElement[];
}

interface ResizeDrag {
  type: 'col' | 'row';
  startX: number;
  startY: number;
  startSize: number;
}

/** 把表格展开为逻辑网格，处理 colspan/rowspan 占用 */
function buildGrid(table: HTMLTableElement): TableGrid {
  const cells = new Map<string, HTMLTableCellElement>();
  const starts = new Map<HTMLTableCellElement, { col: number; row: number }>();
  const rows = [...table.rows];
  const occupied = new Set<string>();
  rows.forEach((row, r) => {
    let c = 0;
    [...row.cells].forEach((cell) => {
      while (occupied.has(`${r},${c}`)) c++;
      starts.set(cell, { row: r, col: c });
      const colspan = cell.colSpan || 1;
      const rowspan = cell.rowSpan || 1;
      for (let rr = r; rr < r + rowspan; rr++) {
        for (let cc = c; cc < c + colspan; cc++) {
          occupied.add(`${rr},${cc}`);
          if (!cells.has(`${rr},${cc}`)) cells.set(`${rr},${cc}`, cell);
        }
      }
      c += colspan;
    });
  });
  return { table, cells, starts, rows };
}

/** 找到手柄对应的表格及其列/行当前尺寸：在所有表格中按边框线对齐取最近匹配 */
function findDragTarget(
  doc: Document,
  type: 'col' | 'row',
  index: number,
  barRect: DOMRect,
): undefined | { startSize: number } {
  const barEdge =
    type === 'col'
      ? barRect.x + barRect.width / 2
      : barRect.y + barRect.height / 2;
  let best: undefined | { distance: number; startSize: number };

  const consider = (startSize: number, edge: number) => {
    if (!(startSize > 0)) return;
    const distance = Math.abs(edge - barEdge);
    if (!best || distance < best.distance) best = { startSize, distance };
  };

  for (const table of doc.querySelectorAll('table')) {
    const grid = buildGrid(table);
    if (type === 'col') {
      // data-column=i 是第 i 列右侧边框；colspan>1 时按单列宽比例定位内部边线
      for (let r = 0; r < grid.rows.length; r++) {
        const cell = grid.cells.get(`${r},${index}`);
        if (!cell) continue;
        const start = grid.starts.get(cell);
        if (!start) continue;
        const rect = cell.getBoundingClientRect();
        const colspan = cell.colSpan || 1;
        const width = rect.width / colspan;
        consider(width, rect.left + width * (index - start.col + 1));
        break;
      }
    } else {
      const row = grid.rows[index];
      if (!row) continue;
      const rect = row.getBoundingClientRect();
      consider(rect.height, rect.bottom);
    }
  }
  // 手柄对齐已修复（偏移 0），阈值放宽容忍边框/取整误差；无命中则不显示
  return best && best.distance < 12 ? best : undefined;
}

/** 拖动时实时浮标：跟随鼠标显示当前列宽/行高 */
export function setupTableResizeLabel(editor: any) {
  let label: HTMLDivElement | null = null;
  let drag: null | ResizeDrag = null;

  function ensureLabel(doc: Document): HTMLDivElement {
    if (label && label.isConnected) return label;
    label = doc.createElement('div');
    label.dataset.mceBogus = 'all';
    label.style.cssText = [
      'position:fixed',
      'z-index:2147483647',
      'padding:2px 8px',
      'border-radius:4px',
      'background:rgba(0,0,0,.78)',
      'color:#fff',
      'font-size:12px',
      'line-height:18px',
      'font-family:Helvetica,Arial,sans-serif',
      'pointer-events:none',
      'white-space:nowrap',
      'display:none',
    ].join(';');
    doc.body.append(label);
    return label;
  }

  function show(doc: Document, text: string, clientX: number, clientY: number) {
    const el = ensureLabel(doc);
    el.textContent = text;
    el.style.display = 'block';
    const width = el.offsetWidth || 60;
    const flipX = clientX + width + 24 > doc.documentElement.clientWidth;
    const flipY = clientY + 36 > doc.documentElement.clientHeight;
    el.style.left = `${flipX ? clientX - width - 12 : clientX + 12}px`;
    el.style.top = `${flipY ? clientY - 28 : clientY + 14}px`;
  }

  function hide() {
    if (label) label.style.display = 'none';
    drag = null;
  }

  function isResizerBar(target: EventTarget | null): HTMLElement | undefined {
    const el = target as HTMLElement | null;
    return el?.classList?.contains('ephox-snooker-resizer-bar')
      ? el
      : undefined;
  }

  editor.on('init', () => {
    const doc: Document = editor.getDoc();

    doc.addEventListener('mousedown', (e: MouseEvent) => {
      const bar = isResizerBar(e.target);
      if (!bar || e.button !== 0) return;
      const isRow = Object.hasOwn(bar.dataset, 'row');
      const index = Number.parseInt(
        bar.getAttribute(isRow ? 'data-row' : 'data-column') ?? '',
        10,
      );
      if (Number.isNaN(index)) return;
      const target = findDragTarget(
        doc,
        isRow ? 'row' : 'col',
        index,
        bar.getBoundingClientRect(),
      );
      if (!target) return;
      drag = {
        type: isRow ? 'row' : 'col',
        startX: e.clientX,
        startY: e.clientY,
        startSize: target.startSize,
      };
      show(doc, `${Math.round(target.startSize)}px`, e.clientX, e.clientY);
    });

    doc.addEventListener('mousemove', (e: MouseEvent) => {
      if (!drag) return;
      const delta =
        drag.type === 'col' ? e.clientX - drag.startX : e.clientY - drag.startY;
      const value = Math.max(0, drag.startSize + delta);
      show(doc, `${Math.round(value)}px`, e.clientX, e.clientY);
    });

    doc.addEventListener('mouseup', hide, true);
    doc.addEventListener('mouseout', (e: MouseEvent) => {
      if (!drag) return;
      const related = e.relatedTarget as Node | null;
      if (!related || !doc.contains(related)) hide();
    });

    editor.on('remove', () => {
      label?.remove();
      label = null;
      drag = null;
    });
  });
}
