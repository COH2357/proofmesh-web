/**
 * issue #69：命题层级无限制缩进，层级多时最后几级被挤到屏幕边缘。
 *
 * 维护者已明确「只选一个实现维度」，所以这里只验证「限制最大缩进」这一个维度：
 * 前 NODE_INDENT_CAP 级逐级缩进一格，第 NODE_INDENT_CAP + 1 级起物理缩进不再增加，
 * 深度改由一个非几何的「+N」提示承担。
 *
 * vitest 配置是 css: false（样式表不参与 jsdom 的计算样式），所以缩进阶梯断言落在
 * 组件写出的行内 `--indent-step`、`data-indent-level` 和封顶 class 上；真正的像素仍由
 * dashboard.css 决定，测试不写死任何像素值。
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import {
  NODE_INDENT_CAP,
  nodeIndentLevel,
  nodeIndentStep,
} from '@/features/workbench/NodeCard';
import { Nodes } from '@/features/workbench/Nodes';
import type { NodeRow } from '@/features/workbench/types';

vi.mock('@/core/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/session')>();
  /* NodeCard 只在事件回调里用 api，这里给个空壳，测试不需要 Session 上下文。 */
  return { ...actual, useApi: () => ({}) };
});

vi.mock('@/core/ui', () => ({
  useUI: () => ({
    toast: vi.fn(),
    setStatus: vi.fn(),
    prompt: async () => null,
    confirm: async () => false,
  }),
}));

/** 一条单链：n-0 是根命题，n-1 是它的子命题，依此类推。 */
function chain(rowCount: number): NodeRow[] {
  return Array.from({ length: rowCount }, (_, index) => ({
    node_id: `n-${index}`,
    parent_node_id: index === 0 ? null : `n-${index - 1}`,
    status: 'OPEN',
    statement: `命题 ${index}`,
    depends_on: [],
  }));
}

const ALL_OPEN = { value: true, nonce: 1 };
const ALL_CLOSED = { value: false, nonce: 2 };
const DEFAULT_EXPAND = { value: false, nonce: 0 };

function nodesView(
  rowCount: number,
  expandAll: { value: boolean; nonce: number } = DEFAULT_EXPAND,
) {
  return (
    <Nodes
      nodes={chain(rowCount)}
      taskId="L-task-069"
      canManage={false}
      nowSeconds={1_700_000_000}
      visible={() => true}
      onGuidance={() => {}}
      onChanged={() => {}}
      expandAll={expandAll}
      leaseEmpty={false}
      noMatch={false}
      onClearFilter={() => {}}
    />
  );
}

function cardList(container: HTMLElement): HTMLDetailsElement[] {
  return Array.from(container.querySelectorAll<HTMLDetailsElement>('.proof-node'));
}

function renderChain(rowCount: number, expandAll = DEFAULT_EXPAND) {
  const view = render(nodesView(rowCount, expandAll));
  return { ...view, cards: cardList(view.container) };
}

const depthOf = (card: HTMLDetailsElement) => Number(card.dataset.depth);
const levelOf = (card: HTMLDetailsElement) => Number(card.dataset.indentLevel);
/** 行内 --indent-step 就是 dashboard.css 里 calc(var(--indent-step) * var(--indent)) 的输入。 */
const stepOf = (card: HTMLDetailsElement) => card.style.getPropertyValue('--indent-step');

/** 只数本卡片自己的可交互元素，不把嵌套子卡片的算进来。 */
function ownFocusableCount(card: HTMLDetailsElement, selector: string): number {
  return Array.from(card.querySelectorAll(selector)).filter(
    (element) => element.closest('.proof-node') === card,
  ).length;
}

/** 卡片是嵌套的，querySelectorAll 会命中子卡片的元素，这里只取本卡片自己的。 */
function ownMarker(card: HTMLDetailsElement): HTMLElement | null {
  return (
    Array.from(card.querySelectorAll<HTMLElement>('.node-depth-marker')).find(
      (marker) => marker.closest('.proof-node') === card,
    ) ?? null
  );
}

const FOCUSABLE = 'button, a, input, select, textarea, [tabindex], [role="button"]';

afterEach(cleanup);

describe('issue #69 · 命题层级缩进封顶', () => {
  it('前 NODE_INDENT_CAP 级逐级递增，之后物理缩进不再增加', () => {
    /* 维护者要求上限取 3 或 4；实现取这是常量，不是魔法数字。 */
    expect([3, 4]).toContain(NODE_INDENT_CAP);

    /* 深度 8 的链条（0…7），远超上限。 */
    const { cards } = renderChain(8);
    expect(cards.map(depthOf)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);

    /* 缩进格数：第 1…CAP 级各加一格，第 CAP 级之后恒为 CAP。 */
    const expectedLevels = [0, 1, 2, 3, 4, 5, 6, 7].map((depth) =>
      Math.min(depth, NODE_INDENT_CAP),
    );
    expect(cards.map(levelOf)).toEqual(expectedLevels);

    /* 行内缩进步长：1 表示这一级再缩进一格，0 表示不再追加。根节点不缩进。 */
    const expectedSteps = [0, 1, 2, 3, 4, 5, 6, 7].map((depth) =>
      depth >= 1 && depth <= NODE_INDENT_CAP ? '1' : '0',
    );
    expect(cards.map(stepOf)).toEqual(expectedSteps);

    for (let depth = 1; depth <= NODE_INDENT_CAP; depth += 1) {
      expect(stepOf(cards[depth])).toBe('1');
      expect(levelOf(cards[depth])).toBe(levelOf(cards[depth - 1]) + 1);
    }
    for (let depth = NODE_INDENT_CAP + 1; depth < cards.length; depth += 1) {
      expect(stepOf(cards[depth])).toBe('0');
      expect(levelOf(cards[depth])).toBe(NODE_INDENT_CAP);
      /* 超过上限后，每一级的缩进步长都相同（恒为 0）→ 物理缩进不再增加。 */
      expect(stepOf(cards[depth])).toBe(stepOf(cards[cards.length - 1]));
    }

    /* 纯函数在更深的层级上同样封顶。 */
    expect(nodeIndentLevel(NODE_INDENT_CAP + 5)).toBe(NODE_INDENT_CAP);
    expect(nodeIndentStep(NODE_INDENT_CAP + 5)).toBe(0);
  });

  it('封顶层级带 is-indent-capped class，CSS 只抵消父级竖条', () => {
    const { cards } = renderChain(8);
    const cappedDepths = [0, 1, 2, 3, 4, 5, 6, 7].filter((depth) => depth > NODE_INDENT_CAP);

    const capped = cards.filter((card) => card.classList.contains('is-indent-capped'));
    expect(capped.map(depthOf)).toEqual(cappedDepths);
    for (const card of capped) {
      expect(stepOf(card)).toBe('0');
      expect(levelOf(card)).toBe(NODE_INDENT_CAP);
    }

    for (const card of cards.filter((item) => depthOf(item) <= NODE_INDENT_CAP)) {
      expect(card.classList.contains('is-indent-capped')).toBe(false);
    }
  });

  it('深层级用非几何的「+N」提示区分，且文案可读', () => {
    const { cards } = renderChain(8);
    let markerCount = 0;

    for (const card of cards) {
      const depth = depthOf(card);
      const marker = ownMarker(card);

      if (depth <= NODE_INDENT_CAP) {
        expect(marker).toBeNull();
        continue;
      }

      expect(marker).not.toBeNull();
      markerCount += 1;
      const overflow = depth - NODE_INDENT_CAP;
      /* 可见文本：+N（比上限深几级）。 */
      expect(marker!.textContent).toContain(`+${overflow}`);
      /* 读屏文本：完整句子，说明绝对层级与超出量。 */
      expect(marker!.textContent).toContain(`超出缩进上限 ${overflow} 级（第 ${depth} 级）`);
      /* 鼠标悬停也能读到层级。 */
      expect(marker!.getAttribute('title')).toContain(`第 ${depth} 级`);

      /* 提示挂在 summary 里，聚焦该节点时就能读到。 */
      expect(marker!.closest('summary')).toBe(card.querySelector('summary'));
      /* 深层节点自身的信息照旧完整呈现，不是只剩一个标记。 */
      expect(card.querySelector('summary')!.textContent).toContain(`父节点 n-${depth - 1}`);
    }

    expect(markerCount).toBe(8 - (NODE_INDENT_CAP + 1));
  });

  it('「+N」提示没有引入新的点击目标', () => {
    const { cards } = renderChain(8);
    const deep = cards.filter((card) => depthOf(card) > NODE_INDENT_CAP);
    expect(deep.length).toBeGreaterThan(0);

    /* 每个节点自己的可交互元素数量一致：深浅节点的可操作性不能因缩进提示而改变。 */
    const shallowCount = ownFocusableCount(cards[1], FOCUSABLE);
    for (const card of cards) {
      expect(ownFocusableCount(card, FOCUSABLE)).toBe(shallowCount);
    }

    for (const card of deep) {
      const marker = ownMarker(card);
      expect(marker).not.toBeNull();
      expect(marker!.tagName).toBe('SPAN');
      expect(marker!.hasAttribute('tabindex')).toBe(false);
      expect(marker!.getAttribute('role')).toBeNull();
      expect(marker!.closest('button, a, [role="button"]')).toBeNull();
      expect(marker!.querySelectorAll(FOCUSABLE)).toHaveLength(0);
    }
  });

  it('展开/折叠与键盘契约没有回归', () => {
    const view = renderChain(8);

    /* 仍是原生 <details>/<summary>：默认只展开根节点，键盘靠原生 summary 切换。 */
    for (const card of view.cards) {
      expect(card.tagName).toBe('DETAILS');
      expect(card.firstElementChild?.tagName).toBe('SUMMARY');
      expect(card.hasAttribute('tabindex')).toBe(false);
    }
    expect(view.cards[0].hasAttribute('open')).toBe(true);
    expect(view.cards.slice(1).every((card) => !card.hasAttribute('open'))).toBe(true);

    /* expandAll 仍然能把整棵树展开/收起（封顶不参与这部分逻辑）。 */
    view.rerender(nodesView(8, ALL_OPEN));
    expect(cardList(view.container).every((card) => card.hasAttribute('open'))).toBe(true);

    view.rerender(nodesView(8, ALL_CLOSED));
    expect(cardList(view.container).every((card) => !card.hasAttribute('open'))).toBe(true);
  });
});
