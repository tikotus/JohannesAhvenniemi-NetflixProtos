/**
 * This file contains the model, state, of the game. 
 * It contains everything needed to reconstruct a game state, for example by save/load.
 * It can be thought of as the Model in MVC. It's just pure data.
 */

export enum Tool {
  Fill,
  Cross,
  Erase
}

export interface LevelConfig {
  cells:[number, number][];
  numbers:[number, number, number][];
}

export interface Level {
  config: LevelConfig;
  areas:[[number,number], [number,number]][];
  tool:Tool;
}

export interface Model {
    currentLevel: Level;
    currentLevelIndex: number;
}