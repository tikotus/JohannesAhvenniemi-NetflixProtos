export class ExecutersToPayloads<Payload> {
    
}

export type CommandExecuter<payload, model> = (p: payload, model: model) => void;