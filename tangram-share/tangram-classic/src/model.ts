/**
 * This file contains the model, state, of the game. 
 * It contains everything needed to reconstruct a game state, for example by save/load.
 * It can be thought of as the Model in MVC. It's just pure data.
 */

import { Polygon, Point } from "./mesh";

export interface LevelConfig {
  id: string;
  areas: Polygon[][];
}

export interface BlockPosition {
  rotation:number; 
  position:Point;
}

export interface Level {
  config: LevelConfig;
  blocks: BlockPosition[];
}

export interface Model {
    currentLevel: Level | undefined;
    currentLevelIndex: number;
}