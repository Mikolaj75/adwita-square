/*
 * Adwita Square - Dock Preferences Tab
 * Controls for GNOME Dash and Dash to Dock appearance.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import {
    createCard,
    createCardHeader,
    createSliderControl,
    createTabBox,
} from './uiHelpers.js';

export function buildDockTab(ctx) {
    const { state } = ctx;
    const container = createTabBox();

    const card = createCard(12);
    card.append(createCardHeader('Dock (Dock / Dash)'));

    const opacitySlider = createSliderControl({
        formatLabel: val => {
            const extra = val === 0 ? ' (Opaque)' : (val === 100 ? ' (Fully transparent)' : '');
            return `Dock opacity: ${val}%${extra}`;
        },
        min: 0,
        max: 100,
        step: 1,
        value: state.dockOpacity,
        onChanged: val => {
            state.dockOpacity = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(opacitySlider.box);

    const blurSlider = createSliderControl({
        formatLabel: val => `Dock background blur: ${val}px${val === 0 ? ' (Disabled)' : ''}`,
        min: 0,
        max: 40,
        step: 1,
        value: state.dockBlur,
        onChanged: val => {
            state.dockBlur = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(blurSlider.box);

    const borderSlider = createSliderControl({
        formatLabel: val => {
            const extra = val === 0 ? ' (No border)' : (val === 1 ? ' (Default: 1px)' : '');
            return `Dock border width: ${val}px${extra}`;
        },
        min: 0,
        max: 5,
        step: 1,
        value: state.borderWidth,
        onChanged: val => {
            state.borderWidth = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(borderSlider.box);

    const cornerSlider = createSliderControl({
        formatLabel: val => {
            const extra = val === 0 ? ' (Sharp corners)' : (val === 3 ? ' (Default: 3px)' : '');
            return `Dock corner radius: ${val}px${extra}`;
        },
        min: 0,
        max: 35,
        step: 1,
        value: state.dockCornerRadius,
        marginBottom: 8,
        onChanged: val => {
            state.dockCornerRadius = val;
            ctx.scheduleLiveSettingsSync();
            ctx.updatePreview();
        },
    });
    card.append(cornerSlider.box);

    container.append(card);
    return container;
}
