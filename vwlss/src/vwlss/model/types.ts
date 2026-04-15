export type Word = {
    clue: string;
    answer: string;
    alternatives?: string[];
};

export type LevelConfig = {
    theme: string;
    themeClue: string;
    words: Word[];
};
