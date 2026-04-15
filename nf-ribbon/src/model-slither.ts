export interface LevelConfig {
  id: string;
  width: number;
  height: number;
  numbers: {index:number,count:number}[];
  startIndex:number;
  endIndex:number;
}

export interface Level {
  config: LevelConfig;
  path: number[];
}

export interface Model {
    currentLevel?: Level;
    currentLevelIndex: number;
}