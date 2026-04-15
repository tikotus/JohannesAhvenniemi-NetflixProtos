import { CommandExecuter } from 'host/abstractions/SubgameCommand';
import VwlssModel from './game';

export type GuessWordPayload = {
    index: number;
    word: string;
};

export const GuessWordCommandExecuter: CommandExecuter<GuessWordPayload, VwlssModel> = (payload, game) => {
    game.guessWord(payload.index, payload.word);
};
