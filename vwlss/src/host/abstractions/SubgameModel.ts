class Meta {
    setProgress(progress:number) {
        
    }
}

class Context {
    meta:Meta;
    constructor() {
        this.meta = new Meta();
    }
}

export class SubgameModelBase<Payload> {
    _context:Context;
    constructor() {
        this._context = new Context();
    }
}