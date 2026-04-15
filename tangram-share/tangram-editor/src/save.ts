import { Model } from "./model";

export function save(model:Model)
{
    const saveString = JSON.stringify(model);
    localStorage.setItem('crossy.save', saveString);
}

export function load()
{
    const saveString = localStorage.getItem('crossy.save');
    if (saveString) {
        return JSON.parse(saveString) as Model;
    }
    return {
        currentLevel: undefined,
        currentLevelIndex: 0,
    }; // Return default model if no saved state exists
;
}