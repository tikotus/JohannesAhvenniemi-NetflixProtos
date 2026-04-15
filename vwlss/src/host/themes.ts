import { makeAutoObservable } from 'mobx';
import { injectable, singleton } from 'tsyringe';

export const themeKeys = ['default', 'second'] as const;
export type ThemeKey = (typeof themeKeys)[number];

export type ThemeVariant = 'dark' | 'light';

type Nested<T> = T | { [key: string]: Nested<T> };
type ThemePrimitive = string | number;
export type Theme = {
    light: Nested<ThemePrimitive>;
    dark: Nested<ThemePrimitive>;
};

export interface IThemeStore {
    readonly parsedTheme: Theme[keyof Theme];
}

@singleton()
@injectable()
export class ThemeManager implements IThemeStore {
    parsedTheme: Theme['dark' | 'light'] = {};

    constructor() {
        makeAutoObservable(this);
    }
    setTheme = (themes: Record<ThemeKey, Theme>, themeKey: ThemeKey, darkMode: boolean) => {
        const variant = darkMode ? 'dark' : 'light';
        document.body.className = `${themeKey}  ${variant}  theme`;

        this.parsedTheme = parseTheme(themes[themeKey][variant]);
    };
}

export const parseTheme = (theme: Theme['dark' | 'light']): Theme[keyof Theme] => {
    const style = getComputedStyle(document.body);

    function resolveValue(value: string | number): number {
        if (typeof value === 'string' && value.startsWith('--')) {
            const computedValue = style.getPropertyValue(value).trim();
            return computedValue ? parseInt(computedValue.replace('#', ''), 16) : 0;
        }
        return value as number;
    }

    function traverse(obj: Nested<ThemePrimitive>): Nested<ThemePrimitive> {
        if (typeof obj === 'object' && obj !== null)
            return Object.fromEntries(Object.entries(obj).map(([key, value]) => [key, traverse(value)]));

        return resolveValue(obj);
    }

    return traverse(theme);
};
