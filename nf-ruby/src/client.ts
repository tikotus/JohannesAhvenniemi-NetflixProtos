import { CancellationToken } from "./utils";
import * as Utils from "./utils";
import * as PIXI from "pixi.js";
import * as Tween from "./tween";
import { Model, Level } from "./model";
import { lerp } from "./ExtraMath";

export function positionToCoord(x: number, y: number) {
  return { x: Math.floor(x), y: Math.floor(y) };
}

type Tile = PIXI.Container & { numbers:PIXI.Container[]};

function createTile(x: number, y: number, rotation: number, symbols: string[]) {
  const container = new PIXI.Container();

  const result = new PIXI.Graphics()
      .rect(-0.5, -0.5, 1, 1)
      .fill(0x555555);
    container.addChild(result);

  const offsets = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [-0.5, 0.5],
    [0.5, 0.5],
  ];
  const numbers = [];
  for (let i = 0; i < offsets.length; ++i) {
    const number = new PIXI.Text({
      text: symbols[i],
      style: {
        fontSize: "60px",
        fontFamily: '"Arial Rounded MT Bold", Arial, sans-serif',
        fill: 0xffccdb,
        dropShadow: { distance: 2.5, alpha: 0.2, angle: Math.PI / 2, blur: 3 },
      },
    });
    number.scale.set(1 / 60.0 / 3);
    number.anchor.set(0.5, 0.5);
    number.position.set(offsets[i][0], offsets[i][1]);
    number.rotation = ((-rotation * Math.PI) / 4) * 2;
    container.addChild(number);
    numbers.push(number);
  }

  container.scale.set(0.6);
  const parent = new PIXI.Container() as Tile;
  parent.position.set(x + 0.5, y + 0.5);
  parent.rotation = ((rotation * Math.PI) / 4) * 2;
  parent.addChild(container);
  parent.numbers = numbers;

  return parent;
}

let tiles: Tile[] = [];

export function drawGrid(
  state: Model,
  root: PIXI.Container,
  ct: CancellationToken
) {
  const cols = state.currentLevel!.config.width;
  const rows = state.currentLevel!.config.height;
  const grid = state.currentLevel!.config.grid;
  const container = root.addChild(new PIXI.Container());
  container.position.set(-cols / 2, -rows / 2);
  for (let y = 0; y < rows; ++y) {
    for (let x = 0; x < cols; ++x) {
      const w = cols * 2;
      const symbols = [
        grid[x * 2 + 0 + y * w * 2],
        grid[x * 2 + 1 + y * w * 2],
        grid[x * 2 + y * w * 2 + w],
        grid[x * 2 + 1 + y * w * 2  + w],
      ];
      tiles[x + y * cols] = container.addChild(
        createTile(x, y, state.currentLevel!.rotations[x + y * cols], symbols)
      );
    }
  }

  return container;
}

export function rotateTile(i: number, target: number) {
  const tile = tiles[i];
  if (tile) {
    const from = tile.rotation;
    Tween.atween(0.15, (t) => {
      tile.rotation = lerp(from, (target / 4) * 2 * Math.PI, t);
      tile.scale.set(lerp(lerp(1.0, 0.5, t), lerp(0.9, 1.0, t), t));

      for (const num of tile.numbers) {
        num.rotation = -tile.rotation;
      }
    });
  }
}
