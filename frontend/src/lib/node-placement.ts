/**
 * 节点落位：纯函数，便于单测。
 *
 * 目标不是“永不重叠”的全局最优，而是：
 * 1. 优先放在锚点旁边，保持连线短；
 * 2. 冲突时按固定顺序寻找最近空位，结果可复现；
 * 3. 不依赖页面状态，方便在 store 里复用。
 */

export interface PlacementRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type PlacementSide = "right" | "below" | "left" | "above";

export interface PlacementOptions {
  preferred?: PlacementSide;
  /** 新节点与锚点/其它节点之间保留的间距 */
  gap?: number;
  /** 冲突时最多向外搜索多少轮 */
  maxRings?: number;
  /**
   * 允许离锚点最远的轴向距离（世界坐标）。
   * 不设时沿用旧行为无限外扩；设了之后宁可接受轻微重叠，也不把卡片丢到视口外
   * —— 用户看不见的卡片等同于没创建，比重叠更难自查。
   */
  maxDistance?: number;
}

const SIDE_ORDER: PlacementSide[] = ["right", "below", "left", "above"];

function overlaps(a: PlacementRect, b: PlacementRect, gap: number): boolean {
  return (
    a.x < b.x + b.width + gap
    && a.x + a.width + gap > b.x
    && a.y < b.y + b.height + gap
    && a.y + a.height + gap > b.y
  );
}

function clampNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function candidate(anchor: PlacementRect, width: number, height: number, side: PlacementSide, gap: number, ring: number): PlacementRect {
  const stepY = height + gap;
  const stepX = width + gap;
  switch (side) {
    case "right":
      return {
        x: anchor.x + anchor.width + gap,
        y: anchor.y + anchor.height / 2 - height / 2 + ring * stepY,
        width,
        height,
      };
    case "below":
      return {
        x: anchor.x + anchor.width / 2 - width / 2 + ring * stepX,
        y: anchor.y + anchor.height + gap,
        width,
        height,
      };
    case "left":
      return {
        x: anchor.x - width - gap,
        y: anchor.y + anchor.height / 2 - height / 2 + ring * stepY,
        width,
        height,
      };
    case "above":
    default:
      return {
        x: anchor.x + anchor.width / 2 - width / 2 + ring * stepX,
        y: anchor.y - height - gap,
        width,
        height,
      };
  }
}

/**
 * 返回第一个不与 obstacles 冲突的位置。
 * 搜索顺序：preferred → 其余三边；每轮先正向偏移，再反向偏移。
 */
export function findFreeSlot(
  anchor: PlacementRect,
  width: number,
  height: number,
  obstacles: PlacementRect[],
  options: PlacementOptions = {},
): { x: number; y: number } {
  const gap = Math.max(0, clampNumber(options.gap ?? 40, 40));
  const maxRings = Math.max(0, Math.floor(clampNumber(options.maxRings ?? 24, 24)));
  const preferred = options.preferred ?? "right";
  const sides = [preferred, ...SIDE_ORDER.filter((side) => side !== preferred)];
  const safeWidth = Math.max(40, clampNumber(width, 340));
  const safeHeight = Math.max(40, clampNumber(height, 200));
  const rawMaxDistance = options.maxDistance;
  const maxDistance =
    typeof rawMaxDistance === "number" && Number.isFinite(rawMaxDistance) && rawMaxDistance > 0
      ? rawMaxDistance
      : Number.POSITIVE_INFINITY;
  /**
   * 距离按「候选矩形到锚点矩形最近边的轴向间距」算，而不是拿两个原点相减。
   * 多选建任务时锚点是包围盒，可能比 maxDistance 还宽；
   * 用原点相减会把贴边（间距只有 gap）的合法位置误判成超距，逼着算法换方向甚至夹回包围盒内。
   */
  const inRange = (rect: PlacementRect) => {
    if (!Number.isFinite(maxDistance)) return true;
    const dx = Math.max(
      anchor.x - (rect.x + rect.width),
      rect.x - (anchor.x + anchor.width),
      0,
    );
    const dy = Math.max(
      anchor.y - (rect.y + rect.height),
      rect.y - (anchor.y + anchor.height),
      0,
    );
    return dx <= maxDistance && dy <= maxDistance;
  };

  for (const side of sides) {
    const base = candidate(anchor, safeWidth, safeHeight, side, gap, 0);
    if (inRange(base) && !obstacles.some((obstacle) => overlaps(base, obstacle, gap))) {
      return { x: base.x, y: base.y };
    }
    for (let ring = 1; ring <= maxRings; ring += 1) {
      const forward = candidate(anchor, safeWidth, safeHeight, side, gap, ring);
      if (inRange(forward) && !obstacles.some((obstacle) => overlaps(forward, obstacle, gap))) {
        return { x: forward.x, y: forward.y };
      }
      const backward = candidate(anchor, safeWidth, safeHeight, side, gap, -ring);
      if (inRange(backward) && !obstacles.some((obstacle) => overlaps(backward, obstacle, gap))) {
        return { x: backward.x, y: backward.y };
      }
    }
  }

  // 没设 maxDistance 时保持旧行为：退回右侧并一路向下排，至少不落在原点。
  if (!Number.isFinite(maxDistance)) {
    const fallback = candidate(anchor, safeWidth, safeHeight, "right", gap, maxRings + 1);
    return { x: fallback.x, y: fallback.y };
  }

  // 设了 maxDistance：退回 preferred 侧的贴边位。
  // 贴边位的轴向间距恒为 gap（不随锚点尺寸变化），所以它天然落在锚点矩形外面：
  // 既不会像「夹到 anchor ± maxDistance」那样落进宽包围盒内部，
  // 也不会因为锚点比 maxDistance 宽而被判成超距。
  // 宁可轻微重叠，也不要落到视口外——看不见的卡片比压住的更难自查。
  const near = candidate(anchor, safeWidth, safeHeight, preferred, gap, 0);
  return { x: near.x, y: near.y };
}

/** 一组节点的整体包围盒，用于“选中建任务”这类多选场景。 */
export function boundingBox(rects: PlacementRect[]): PlacementRect | null {
  if (rects.length === 0) return null;
  const minX = Math.min(...rects.map((rect) => rect.x));
  const minY = Math.min(...rects.map((rect) => rect.y));
  const maxX = Math.max(...rects.map((rect) => rect.x + rect.width));
  const maxY = Math.max(...rects.map((rect) => rect.y + rect.height));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
