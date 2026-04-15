import { CancellationToken } from "./utils";
import * as Utils from "./utils";
import * as PIXI from "pixi.js";
import { Model, Level, SelectionType } from "./model";

export function drawGrid(
  state: Model,
  graphics: PIXI.Graphics,
  ct: CancellationToken
) {
  const directions = [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: -1 },
    { x: 0, y: 1 },
  ];

  function getCellSelection(x: number, y: number, level: Level) {
    const index = x + y * levelConfig.size;
    if (level.selections.length > index) {
      return level.selections[index];
    } else {
      return SelectionType.None;
    }
  }

  const colors = [0xdbf2ff, 0xffe3c2, 0xffdcf1, 0xc2ffdd, 0xf4fab3, 0xAFFFFF];
  const colorsDark = [0x9FD5FF, 0xF7C48F, 0xF5B9E3, 0x9CE1B8, 0xCFD590, 0x83E0E8];
  const level = state.currentLevel!;
  const levelConfig = state.currentLevel!.config;

  graphics.clear();
  graphics.translateTransform(-levelConfig.size / 2 + 0.5);
  graphics.scaleTransform(800 / levelConfig.size);
  // graphics.scaleTransform(20);

  for (let x = 0; x < levelConfig.size; ++x) {
    for (let y = 0; y < levelConfig.size; ++y) {

      let cellArea = levelConfig.areas[x + y * levelConfig.size];
      graphics
        .rect(x - 0.5, y - 0.5, 1, 1)
        .fill(colors[cellArea])
        .stroke({ width: 2, color: "black", alpha: 0.8 });

      const selection = getCellSelection(x, y, level);
      switch(selection)
      {
        case SelectionType.Cross:
          // graphics.star(x, y, 4, 0.2, 0.15).stroke({ width: 8, color: "black", alpha: 0.35 }).fill(colorsDark[cellArea])
          // graphics.star(x, y, 4, 0.15, 0.06, 3.142/4).stroke({ width: 2, color: "black", alpha: 0.5 }).fill(colorsDark[cellArea])
          break;
        case SelectionType.Star:
          // graphics.star(x, y, 4, 0.2, 0.15).stroke({ width: 8, color: "black", alpha: 0.35 }).fill(colorsDark[cellArea])
          break;
        default: 
          graphics.star(x, y, 4, 0.2, 0.15).stroke({ width: 8, color: "black", alpha: 0.35 }).fill(colorsDark[cellArea])
          break;
      }
      for (let dir of directions) {
        const cx = x + dir.x;
        const cy = y + dir.y;
        const neighborArea =
          cx < 0 || cx >= levelConfig.size || cy < 0 || cy >= levelConfig.size
            ? -1
            : levelConfig.areas[cx + cy * levelConfig.size];

        if (cellArea != neighborArea) {
          graphics.beginPath();
          graphics.moveTo(
            x + dir.x * 0.5 - dir.y * 0.5,
            y + dir.y * 0.5 - dir.x * 0.5
          );
          graphics.lineTo(
            x + dir.x * 0.5 + dir.y * 0.5,
            y + dir.y * 0.5 + dir.x * 0.5
          );
          graphics.stroke({ width: 12, color: "black" });
          graphics.closePath();
        }
        let neighbor = levelConfig.areas[x + y * levelConfig.size];
      }
    }
  }
}
