/**
 * This file contains the model, state, of the game. 
 * It contains everything needed to reconstruct a game state, for example by save/load.
 * It can be thought of as the Model in MVC. It's just pure data.
 */


export interface LevelConfig {
  id: string;
  width: number;
  height: number;
  grid: number[];
  startIndex: number; // for walkables
  endIndex: number; // for button
  // startIndices: number[]; // for lasers
}

export interface Level {
  config: LevelConfig;
  connections: [number,number][];
  // rotations:number[];
}

export interface Model {
    currentLevel: Level;
    currentLevelIndex: number;
}