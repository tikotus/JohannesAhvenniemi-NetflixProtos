import { CancellationToken } from "./utils";
import * as Utils from "./utils";
import * as PIXI from "pixi.js";
import * as Tween from "./tween";
import { Model, Level, BlockPosition } from "./model";
import { lerp } from "./ExtraMath";
import * as Mesh from "./mesh";
import * as CLIP from "polyclip-ts";

interface Block {
  block: PIXI.Graphics;
  preview: PIXI.Graphics;
  polygon: Mesh.Polygon;
}

function drawPolygonShape(
  polygon: Mesh.Poly,
  result: PIXI.Graphics | null = null
) {
  result = result ?? new PIXI.Graphics();
  for (let ring of polygon) {
    result.moveTo(ring[0][0], ring[0][1]);
    for (let point of ring) {
      result.lineTo(point[0], point[1]);
    }
    result.closePath();
  }
  return result;
}

export function drawHull(hulls: Mesh.MultiPoly) {
  const container = new PIXI.Container();
  for (let polygon of hulls) {
    const result = drawPolygonShape(polygon)
      .fill({ color: 0xd8dad0 })
      .stroke({ color: 0xc8cac0, width: 0.02, alignment: 0, alpha: 0.1 });
    container.addChild(result);
  }
  return container;
}

async function drag(
  block: Block,
  originalShape: Mesh.MultiPoly,
  placedBlocks: Block[],
  event: Utils.PointerEvent,
  ct: CancellationToken
) {
  block.block.parent.setChildIndex(
    block.block,
    block.block.parent.children.length - 1
  );

  // Remove the area covered by placed bocks from the initial level shape
  let shape;
  try {
    shape = CLIP.difference(
      originalShape,
      CLIP.union(
        placedBlocks.map((v) =>
          Mesh.translate(Mesh.toClippingFormat(v.polygon), v.block.position)
        )
      )
    );
  } catch (e) {
    console.error("Failed to create union shape:" + e);
  }

  const previewPolygon = Mesh.toClippingFormat(
    block.polygon.map((v) => ({
      x: v.x, //  + block.block.position.x,
      y: v.y, //  + block.block.position.y,
    }))
  );

  const debug = block.block.parent.addChild(new PIXI.Graphics());
  let snappingSegments;
  try {
    snappingSegments =
      shape && Mesh.createSnappingPoints(previewPolygon, shape, debug);
  } catch (e) {
    console.error("Failed to create snapping segments:" + e);
  }

  event = await Utils.pointerMove(block.block.parent, event.pointerId, ct);
  let previousX = event.localX;
  let previousY = event.localY;

  let snappingOffset = null;

  try {
    while (true) {
      const dragEvent = await Utils.pointerMove(
        block.block.parent,
        event.pointerId,
        ct
      );
      block.preview.visible = true;
      block.block.position.x += dragEvent.localX - previousX;
      block.block.position.y += dragEvent.localY - previousY;
      previousX = dragEvent.localX;
      previousY = dragEvent.localY;

      snappingOffset =
        snappingSegments &&
        Mesh.findTranslation(snappingSegments, {
          x: block.block.position.x,
          y: block.block.position.y,
        });
      if (
        snappingOffset &&
        Math.hypot(
          snappingOffset.x - block.block.position.x,
          snappingOffset.y - block.block.position.y
        ) > 0.5
      ) {
        snappingOffset = null;
      }
      // console.log(previewPosOffset)
      if (snappingOffset) {
        block.preview.visible = true;
        block.preview.position.x = snappingOffset.x;
        block.preview.position.y = snappingOffset.y;
      } else {
        block.preview.visible = false;
      }
    }
  } finally {
    if (snappingOffset) {
      snappingOffset = Mesh.round(snappingOffset); // HACK: Rounding offset seems to fix some epsilon issues. Not a great solution, not even sure why it works.
      block.block.position.x = snappingOffset.x;
      block.block.position.y = snappingOffset.y;
      placedBlocks.push(block);
    }
    block.preview.visible = false;
    debug.destroy();
  }
}

export async function placePieces(
  area: Mesh.Polygon[],
  areaBlocks: BlockPosition[],
  shape: Mesh.MultiPoly,
  parent: PIXI.Container,
  ct: CancellationToken
) {
  const container = new PIXI.Container();
  parent.addChild(container);

  // container.addChild(drawTangramGrid(20, 0.25, 0xff0000, 0.02));

  const colors = [
    0xdc95ba, 0x686cba, 0xa1c4df, 0x7ba6bf, 0xd38381, 0x8fb8f7, 0x955979,
  ];

  const blocks = area.map((polygon, i) => {
    // Placement preview visual
    const sum = polygon.reduce((acc, curr) => ({
      x: acc.x + curr.x,
      y: acc.y + curr.y,
    }));
    const pivot = Mesh.round({
      x: sum.x / polygon.length,
      y: sum.y / polygon.length,
    });
    polygon = polygon.map((v) => ({ x: v.x - pivot.x, y: v.y - pivot.y }));
    const preview = drawPolygonShape(Mesh.toClippingFormat(polygon)).fill({
      color: 0xa8aaa0,
    });
    preview.visible = false;
    container.addChild(preview);

    // Block visual
    const block = drawPolygonShape(Mesh.toClippingFormat(polygon))
      .fill({ color: 0xffffff })
      .stroke({
        color: Utils.adjustHsv(0xfafafa, 1.0, 0.98, 0.98),
        width: 0.02,
        alignment: 1,
      });
    block.tint = colors[i % colors.length];
    const positioning = areaBlocks[i];
    block.position = positioning.position;
    block.rotation = positioning.rotation;
    container.addChild(block);

    return { block, preview, polygon };
  });

  for (let block of blocks) {
    container.setChildIndex(block.preview, 0);
  }

  const placedBlocks: Block[] = [];
  while (true) {
    const event = await Promise.race(
      blocks.map((v) => Utils.pointerDown(v.block, ct))
    );
    const block = blocks.find((v) => v.block == event.container)!;

    // Remove from placed blocks
    const placedIndex = placedBlocks.indexOf(block);
    if (placedIndex != -1) {
      placedBlocks.splice(placedIndex, 1);
    }

    const cts = ct.link();
    await Promise.race([
      Utils.pointerUp(event.container, event.pointerId, cts.token()),
      drag(block, shape, placedBlocks, event, cts.token()),
    ]);

    cts.cancel();
    await Utils.delay(0, ct); // HACK: Cancellation happens asynchronously, so block isn't "snapped" yet.

    if (placedBlocks.length == blocks.length) {
      Tween.atween(5.0, (t) => {
        for (let block of blocks) {
          const visual = block.block;
          visual.tint = Utils.tweenHsv(visual.tint, 0.5, 0.0, 0.7, 0.05);
        }
      });
      return true;
    }
    // console.log(event)
  }
}

function drawTangramGrid(
  cellCount: number,
  cellSize: number,
  lineColor: number,
  lineWidth: number
) {
  const graphics = new PIXI.Graphics();

  const gridPixelSize = cellCount * cellSize;

  // Draw square grid
  for (let i = 0; i <= cellCount; i++) {
    // Vertical lines
    graphics
      .moveTo(i * cellSize, 0)
      .lineTo(i * cellSize, gridPixelSize)
      .stroke({ color: lineColor, width: lineWidth });

    // Horizontal lines
    graphics
      .moveTo(0, i * cellSize)
      .lineTo(gridPixelSize, i * cellSize)
      .stroke({ color: lineColor, width: lineWidth });
  }

  // Draw diagonal grid (45-degree lines)
  for (let i = 0; i <= cellCount; i++) {
    // Diagonal lines from top-left to bottom-right
    graphics
      .moveTo(i * cellSize, 0)
      .lineTo(0, i * cellSize)
      .stroke({ color: lineColor, width: lineWidth });

    graphics
      .moveTo(i * cellSize, gridPixelSize)
      .lineTo(gridPixelSize, i * cellSize)
      .stroke({ color: lineColor, width: lineWidth });

    // Diagonal lines from bottom-left to top-right
    graphics
      .moveTo(0, i * cellSize)
      .lineTo(i * cellSize, gridPixelSize)
      .stroke({ color: lineColor, width: lineWidth });

    graphics
      .moveTo(i * cellSize, 0)
      .lineTo(gridPixelSize, cellSize * (cellCount - i))
      .stroke({ color: lineColor, width: lineWidth });
  }

  graphics.position.set(-3.0, -3);
  return graphics;
}
