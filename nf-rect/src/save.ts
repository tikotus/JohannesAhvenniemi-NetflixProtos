import { Model } from "./model";

const saveName = "fill-8.save"
export function save(model:Model)
{
    const saveString = JSON.stringify(model);
    localStorage.setItem(saveName, saveString);
}

export function load()
{
    const saveString = localStorage.getItem(saveName);
    if (saveString) {
        return JSON.parse(saveString) as Model;
    }
    return {
        currentLevel: undefined,
        currentLevelIndex: 0,
    }; // Return default model if no saved state exists
;
}