export interface LevelConfig {
  id: string;
  width: number;
  height: number;
  numberLocations: number[];
  word:string|undefined;
  fences:[number,number][];
}

export interface Level {
  config: LevelConfig;
  path: number[];
}

export interface Model {
    currentLevel?: Level;
    currentLevelIndex: number;
}