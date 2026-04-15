// import { CounterDefinition } from 'host/abstractions/CounterDefinition';
import { SubgameModelBase } from 'host/abstractions/SubgameModel';

import { GuessWordCommandExecuter } from './commands';
import { ExecutersToPayloads } from 'host/abstractions/SubgameCommand';
import ModelFactory from 'host/model/ModelFactory';
import { LevelConfig } from './types';

const commandTypes = { GuessWordCommand: GuessWordCommandExecuter };
type VwlssPayloads = ExecutersToPayloads<typeof commandTypes>;

export type SaveState = {
    failedAttemptsCounter: number;
    completedWordIndices: number[];
};

export default class VwlssModel extends SubgameModelBase<VwlssPayloads> {
    commandExecuters = commandTypes;
    levelConfig!: LevelConfig;

    saveState: SaveState = { failedAttemptsCounter: 0, completedWordIndices: [] };
    stateChanged = (state: SaveState) => console.log(JSON.stringify(state));
    onIncorrectGuess = (index: number, word:string) => console.log("Incorrect guess: " + index + ": " + word);

    /*
    getCounters(): CounterDefinition[] {
        return [{ id: 'FailedAttemptsCounter', behavior: 'Incremental' }];
    }
    */

    setListener = (listener: (state: SaveState) => void) => {
        this.stateChanged = listener;
    };

    sanitize(word: string) {
        return word.trim().replace(' ', '').toLowerCase();
    }

    guessWord(index: number, word: string) {
        if (
            index >= 0 &&
            index < this.levelConfig.words.length &&
            this.saveState.completedWordIndices.indexOf(index) == -1
        ) {
            const wordConfig = this.levelConfig.words[index];
            if ([wordConfig.answer, ...(wordConfig.alternatives ?? [])].some(v => this.sanitize(v) == this.sanitize(word)))
                this.saveState.completedWordIndices.push(index);
            else {
                ++this.saveState.failedAttemptsCounter;
                this.onIncorrectGuess(index, word);
            }

            this.stateChanged(this.saveState);
            const progress = Math.round(
                (this.saveState.completedWordIndices.length / this.levelConfig.words.length) * 100,
            );
            this._context.meta.setProgress(progress);
        } else {
            // Invalid input.
            // TODO: Why are we here? What should we do?
        }
    }

    load(levelId: string, saveState: SaveState | null, levelConfig: LevelConfig) {
        this.levelConfig = levelConfig || {
            theme: 'In a Restaurant',
            words: [
                {
                    clue: 'The route a ship charts',
                    answer: 'COURSE',
                },
                {
                    clue: 'A herb that goes well on something flat',
                    answer: 'OREGANO',
                },
                {
                    clue: 'Reply to an argument',
                    answer: 'COUNTER',
                },
                {
                    clue: 'Some love it smelly',
                    answer: 'CHEESE',
                },
                {
                    clue: 'A mix favored by herbivores',
                    answer: 'SALAD',
                },
            ],
        };

        console.log(`Loading game state: ${saveState ? JSON.stringify(saveState) : 'null'}`);

        this.saveState = saveState ?? this.saveState;

        // HACK: Reset progress when loading a completed level.
        if (this.saveState.completedWordIndices.length == this.levelConfig.words.length)
            this.saveState.completedWordIndices = [];
    }

    save() {
        console.log('Saving game state');

        return this.saveState;
    }
}

ModelFactory.registerModel('vwlss', VwlssModel);
