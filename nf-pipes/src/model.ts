/**
 * This file contains the model, state, of the game. 
 * It contains everything needed to reconstruct a game state, for example by save/load.
 * It can be thought of as the Model in MVC. It's just pure data.
 */



export interface LevelConfig {
  id: string;
  width: number;
  height: number;
  pointy: boolean;
  grid: [number,number,number][];
}

export interface Level {
  config: LevelConfig;
  rotations: number[];
}

export interface Model {
    currentLevel: Level;
    currentLevelIndex: number;
}