import 'reflect-metadata';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import Vwlss from './view/Vwlss';
import VwlssModel from './model/game';
import { PresentationContext } from 'host/PresentationContext';
import { Theme, ThemeKey, ThemeManager } from 'host/themes';

export const themes: Record<ThemeKey, Theme> = {
    default: { light: { style: 'default light' }, dark: { style: 'default dark' } },
    second: { light: { style: 'second light' }, dark: { style: 'second dark' } },
};

const model = new VwlssModel();
(() => {
    const themeStore = new ThemeManager();
    themeStore.setTheme(themes, 'default', false);
    return themeStore;
})();

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Vwlss model={model} presentationContext={new PresentationContext(model)} />
    </StrictMode>,
);
