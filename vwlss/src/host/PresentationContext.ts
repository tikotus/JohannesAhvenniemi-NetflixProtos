import VwlssModel from '../vwlss/model/game';
import { LevelConfig, Word } from '../vwlss/model/types';

function fromBase64(base64:string) {
  const binaryStr = atob(base64);
  const bytes = Uint8Array.from(binaryStr, char => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function getLevelConfigFromUrl(): any | null {
    const defaultLevel: LevelConfig = {
        theme: 'Flower names',
        words: [
            { clue: 'For Valentine', answer: 'ROSE', alternatives:['RASE'] },
            { clue: 'Feeling blue', answer: 'VIOLET' },
            { clue: 'Princess in bloom', answer: 'JASMINE' },
            { clue: 'Of the valley', answer: 'LILY' },
            { clue: 'Fields of purple', answer: 'HEATHER' },
        ],
    };
    const params = new URLSearchParams(window.location.search);
    const encodedLevel = params.get('level');
    if (!encodedLevel) return defaultLevel;

    try {
        console.log(encodedLevel);
        const json = fromBase64(encodedLevel);
        const config = JSON.parse(json) as LevelConfig;
        config.words = config.words.map((word) => {
            try {
                return {...word, answer: word.answer.toUpperCase()};
            }
            catch (e) {
                return null;
            }
        }).filter(word => word != null);
        return config;
    } catch (e) {
        console.error('Failed to parse level from URL:', e);
        return defaultLevel;
    }
}

export class PresentationContext<Model> {
    model: VwlssModel;
    constructor(model: VwlssModel) {
        this.model = model;
        // @ts-ignore
        this.model.load('level-1', undefined, getLevelConfigFromUrl());
    }

    executeCommand(str: string, data: any) {
        const entries = Object.entries(this.model.commandExecuters);
        const executor = entries.find((v) => v[0] == str);
        if (executor) executor[1](data, this.model);
    }
}
