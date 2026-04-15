import { CancellationToken } from "./utils";
import * as Utils from "./utils";
import * as PIXI from "pixi.js";
import * as Tween from "./tween";
import { Model, Level, BlockPosition, Block } from "./model";
import { lerp, lerp2d } from "./ExtraMath";
import * as Mesh from "./mesh";

const vertexShader = `
  attribute vec2 aVertexPosition;
  attribute vec2 aUV;
  uniform mat3 uProjectionMatrix;
  uniform mat3 uTransformMatrix;
  uniform mat3 uWorldTransformMatrix;
  
  out vec4 vColor;
  out vec2 vUV;

  void main(void) {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    vUV = aUV;
    gl_Position = vec4((mvp * vec3(aVertexPosition, 1.0)).xy, 0.0, 1.0);
}
`;

const fragmentShader = `
  precision mediump float;

  in vec2 vUV;
  uniform sampler2D uTexture;
  uniform vec4 uColor;

  void main() {
    // gl_FragColor = vec4(1.0, 1.0, 1.0, 1.0);
    gl_FragColor = texture2D(uTexture, vUV) * uColor;
  }
`;


export interface BlockVisual {
  block: PIXI.Container;
  preview: PIXI.Graphics;
  polygon: Mesh.Polygon;
  centroids: [number, number, number][];
  textured: PIXI.Container|undefined;
}

function drawPolygonShape(
  polygon: Mesh.Poly,
  result: PIXI.Graphics | null = null
) {
  result = result ?? new PIXI.Graphics();
  // TODO: This is wrong! A polygon has multiple rings if it has holes, e.g. a donut. Donuts won't show the hole now.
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
      .fill({ color: 0xffffff })
      .stroke({ color: 0xc8cac0, width: 0.02, alignment: 0, alpha: 0.1 });
    container.addChild(result);
  }
  return container;
}

function isMobile() {
  return /Mobi|Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
}

async function drag(
  block: BlockVisual,
  areaBlocks: Block[],
  originalShape: Mesh.MultiPoly,
  placedBlocks: BlockVisual[],
  event: Utils.PointerEvent,
  ct: CancellationToken
) {
  const pivot = Mesh.getCentroid([block.polygon]);
  // Low pass filter for block position
  let targetPos = block.block.position.clone();
  targetPos.x += event.localX;
  targetPos.y += event.localY;

  if (isMobile()) targetPos.y -= 15; // Move the piece up so it's not under the user's finger
  (async function () {
    while (true) {
      try {
        await Utils.delay(0.0, ct);
      } catch (e) {
        return;
      }
      block.block.position = lerp2d(block.block.position, targetPos, 0.8);
    }
  })();

  block.block.parent.setChildIndex(
    block.block,
    block.block.parent.children.length - 1
  );

  const availalbeCentroids = Mesh.removeCentroids(
    areaBlocks.flatMap((v) => v.centroids),
    placedBlocks.flatMap((block) =>
      block.centroids.map((cent): [number, number, number] => [
        cent[0] + block.block.position.x,
        cent[1] + block.block.position.y,
        cent[2],
      ])
    )
  );
  const debug = block.block.parent.addChild(new PIXI.Graphics());
  let snappingSegments;
  try {
    snappingSegments = Mesh.createGridSnappingPoints(pivot, block.centroids, availalbeCentroids);
  } catch (e) {
    console.error("Failed to create snapping segments:" + e);
  }

  let previousX = event.localX + block.block.position.x;
  let previousY = event.localY + block.block.position.y;
  event = await Utils.pointerMove(block.block.parent, event.pointerId, ct);

  let snappingOffset = null;

  try {
    while (true) {
      const dragEvent = await Utils.pointerMove(
        block.block.parent,
        event.pointerId,
        ct
      );
      block.preview.visible = true;
      targetPos.x += dragEvent.localX - previousX;
      targetPos.y += dragEvent.localY - previousY;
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
        ) > 20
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
      targetPos.x = snappingOffset.x; // block.block.position.x = snappingOffset.x;
      targetPos.y = snappingOffset.y; // block.block.position.y = snappingOffset.y;
      // targetPos = block.block.position;
      placedBlocks.push(block);
      const fromPos = block.block.position;
      (async function () {
        await Tween.atween(0.1, (t) =>
          block.block.position.copyFrom(lerp2d(fromPos, targetPos, t))
        );
        block.preview.visible = false;
      })();
    }

    debug.destroy();
  }
}

export async function placePieces(
  area: Block[],
  blockTransforms: BlockPosition[],
  levelShape: Mesh.MultiPoly,
  parent: PIXI.Container,
  ct: CancellationToken
) {
  const shapeContainer = drawHull(levelShape);
  shapeContainer.tint = 0xd8dad0;
  parent.addChild(shapeContainer);

  const container = new PIXI.Container();
  parent.addChild(container);

  // container.addChild(drawTangramGrid(20, 0.25, 0xff0000, 0.02));
  // This was for an iteration that revealed an image at the end of the solution
  /*
  const texture = await PIXI.Assets.load<PIXI.Texture>("fox.png");
  console.log(texture);
  const shader = PIXI.Shader.from({
    gl: { vertex: vertexShader, fragment: fragmentShader },
    resources: {
      uTexture: texture.source,
    },
  });
  */
  

  const colors = [
    0xdc95ba, 0x686cba, 0xa1c4df, 0x7ba6bf, 0xd38381, 0x8fb8f7, 0x955979,
  ];

  const blocks = area.map((block, i): BlockVisual => {
    let polygon = block.polygon;
    // Placement preview visual
    const sum = polygon.reduce(
      (acc, curr) => ({
        x: acc.x + curr.point.x,
        y: acc.y + curr.point.y,
      }),
      { x: 0, y: 0 }
    );
    const pivot = Mesh.round({
      x: sum.x / polygon.length,
      y: sum.y / polygon.length,
    });
    const originalPolygon = [...polygon];
    polygon = polygon.map((v) => ({
      color: v.color,
      point: { x: v.point.x - pivot.x, y: v.point.y - pivot.y },
    }));
    const centroids = block.centroids.map((v): [number, number, number] => [
      v[0] - pivot.x,
      v[1] - pivot.y,
      v[2],
    ]);

    const preview = drawPolygonShape(Mesh.toClippingFormat(polygon)).fill({
      color: 0xa8aaa0,
    });
    preview.visible = false;
    container.addChild(preview);

    // Block visual
    const blockVisual = container.addChild(new PIXI.Container());
    const blockShape = drawPolygonShape(Mesh.toClippingFormat(polygon))
      .fill({ color: 0xffffff, alpha: 1.0 })
      .stroke({
        color: Utils.adjustHsv(0xfafafa, 1.0, 0.98, 0.98),
        width: 0.5,
        alignment: 1,
      });
    blockVisual.addChild(blockShape);
    blockShape.tint = colors[i % colors.length];
    blockShape.label = "flat";

    const positioning = blockTransforms[i];
    blockVisual.position = positioning.position;
    blockVisual.rotation = positioning.rotation;

    // This was for an iteration that revealed an image at the end of the solution
    const finalMesh = undefined;
    /*
    const mesh = createPolygonGeometry(
      originalPolygon,
      originalPolygon,
      shader
    );
    mesh.alpha = 0.0;
    mesh.label = "textured";
    container.addChild(mesh);
    */

    return { block: blockVisual, preview, polygon, textured: finalMesh, centroids };
  });

  for (let block of blocks) {
    container.setChildIndex(block.preview, 0);
  }

  const placedBlocks: BlockVisual[] = [];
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
      drag(block, area, levelShape, placedBlocks, event, cts.token()),
    ]);
    cts.cancel();
    
    await Utils.delay(0, ct); // HACK: Cancellation happens asynchronously in JavaScript, so block isn't "snapped" yet. Wait for one frame.

    // Finish area once all blocks are placed
    if (placedBlocks.length == blocks.length) {
      const hullColorFrom = shapeContainer.tint;
      const color = Utils.numberToRgb(shapeContainer.tint);
      const hullHsl = Utils.rgbToHsl(color.r, color.g, color.b);
      shapeContainer.tint = Utils.tweenHsv(hullColorFrom, 0.5, 0.8, 0.5, 0);
      Tween.atween(0.5, (t) => {
        for (let block of placedBlocks) {
          block.block.alpha = 1.0 - t;
        }
        shapeContainer.tint = Utils.tweenHsv(hullColorFrom, 0.3, 0.2, 0.6, t);
      });
      return placedBlocks;
    }
    // console.log(event)
  }
}
