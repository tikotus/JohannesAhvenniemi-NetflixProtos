/**
 * This file contains the model, state, of the game. 
 * It contains everything needed to reconstruct a game state, for example by save/load.
 * It can be thought of as the Model in MVC. It's just pure data.
 */



export interface LevelConfig {
  id: string;
  size: number;
  areas: number[];
  stars: number[];
}

export enum SelectionType { None, Cross, Star };
export interface Level {
  config: LevelConfig;
  selections: SelectionType[];
}

export interface Model {
    currentLevel: Level | undefined;
    currentLevelIndex: number;
}