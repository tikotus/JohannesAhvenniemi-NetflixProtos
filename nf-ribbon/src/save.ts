import { Model } from "./model";

const SAVE_ID = "ribbon.save.5";

export function save(model:any)
{
    const saveString = JSON.stringify(model);
    localStorage.setItem(SAVE_ID, saveString);
}

export function load()
{
    const saveString = localStorage.getItem(SAVE_ID);
    if (saveString) {
        return JSON.parse(saveString) as Model;
    }
    return {currentLevelIndex:0};
;
}