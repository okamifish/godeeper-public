import { describe, expect, it } from "vitest";
import { boundingBox, findFreeSlot, type PlacementRect } from "@/lib/node-placement";

function overlaps(a: PlacementRect, b: PlacementRect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

describe("findFreeSlot", () => {
  it("places the new node to the right when there is room", () => {
    const slot = findFreeSlot({ x: 100, y: 100, width: 200, height: 120 }, 180, 100, [], { gap: 20 });
    expect(slot).toEqual({ x: 320, y: 110 });
  });

  it("moves down when the preferred side is blocked", () => {
    const blocker: PlacementRect = { x: 320, y: 80, width: 200, height: 160 };
    const slot = findFreeSlot({ x: 100, y: 100, width: 200, height: 120 }, 180, 100, [blocker], { gap: 20 });
    expect(overlaps({ ...slot, width: 180, height: 100 }, blocker)).toBe(false);
    expect(slot.y).toBeGreaterThan(blocker.y);
  });

  it("never overlaps any obstacle", () => {
    const obstacles: PlacementRect[] = [
      { x: 320, y: 80, width: 200, height: 160 },
      { x: 320, y: 260, width: 200, height: 160 },
      { x: 540, y: 80, width: 200, height: 340 },
    ];
    const slot = findFreeSlot({ x: 100, y: 100, width: 200, height: 120 }, 180, 100, obstacles, { gap: 20 });
    const placed = { ...slot, width: 180, height: 100 };
    expect(obstacles.some((obstacle) => overlaps(placed, obstacle))).toBe(false);
  });
});

describe("findFreeSlot maxDistance", () => {
  const anchor: PlacementRect = { x: 0, y: 0, width: 200, height: 120 };
  // 把右侧一整列铺满，逼着算法只能往远处扩
  const wall: PlacementRect[] = Array.from({ length: 40 }, (_, i) => ({
    x: 240,
    y: -2000 + i * 160,
    width: 200,
    height: 150,
  }));

  it("keeps the card near the anchor instead of pushing it out of view", () => {
    const slot = findFreeSlot(anchor, 180, 100, wall, { gap: 20, maxDistance: 900 });
    expect(Math.abs(slot.x - anchor.x)).toBeLessThanOrEqual(900);
    expect(Math.abs(slot.y - anchor.y)).toBeLessThanOrEqual(900);
  });

  it("still prefers a free slot inside the limit when one exists", () => {
    const slot = findFreeSlot(anchor, 180, 100, [], { gap: 20, maxDistance: 900 });
    expect(slot).toEqual({ x: 220, y: 10 });
  });

  it("behaves as before when maxDistance is omitted", () => {
    const slot = findFreeSlot(anchor, 180, 100, wall, { gap: 20 });
    expect(Math.abs(slot.y - anchor.y)).toBeGreaterThan(900);
  });

  it("keeps the edge slot of an anchor that is wider than maxDistance", () => {
    // 多选建任务时锚点是包围盒，可能比 maxDistance 还宽。
    // 用原点相减会把「紧贴右边、间距只有 gap」的合法位置判成超距，逼着算法改走左边。
    const wide: PlacementRect = { x: 0, y: 0, width: 2400, height: 200 };
    const slot = findFreeSlot(wide, 180, 100, [], { gap: 20, maxDistance: 900 });
    expect(slot).toEqual({ x: 2420, y: 50 });
  });

  it("falls back outside the anchor instead of inside a wide bounding box", () => {
    // 四面全堵死，只剩兜底路径。兜底位必须贴着锚点外沿，
    // 不能像「夹到 anchor ± maxDistance」那样被拉进包围盒内部（那是压在选中的卡片上）。
    const wide: PlacementRect = { x: 0, y: 0, width: 2400, height: 200 };
    const blanket: PlacementRect[] = [{ x: -4000, y: -4000, width: 12000, height: 12000 }];
    const slot = findFreeSlot(wide, 180, 100, blanket, { gap: 20, maxDistance: 900 });
    const placed = { ...slot, width: 180, height: 100 };
    const insideAnchor =
      placed.x < wide.x + wide.width
      && placed.x + placed.width > wide.x
      && placed.y < wide.y + wide.height
      && placed.y + placed.height > wide.y;
    expect(insideAnchor).toBe(false);
  });
});

describe("boundingBox", () => {
  it("returns the union of selected nodes", () => {
    const box = boundingBox([
      { x: 10, y: 20, width: 100, height: 50 },
      { x: 200, y: 80, width: 80, height: 60 },
    ]);
    expect(box).toEqual({ x: 10, y: 20, width: 270, height: 120 });
  });

  it("returns null for an empty selection", () => {
    expect(boundingBox([])).toBeNull();
  });
});
