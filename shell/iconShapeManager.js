/*
 * Adwita Square - Icon Shape Manager
 * Aligns icon containers and applies background blur in the shell overview and app grid.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import * as IconGrid from 'resource:///org/gnome/shell/ui/iconGrid.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const BLUR_EFFECT_NAME = 'adwita-square-icon-blur';

export class IconShapeManager {
    constructor() {
        this._origBaseIconInit = null;
        this._iconBlur = 0;
        this._iconOpacity = 0;
    }

    enable(iconBlur = 0, iconOpacity = 0) {
        this._iconBlur = iconBlur;
        this._iconOpacity = iconOpacity;

        if (this._origBaseIconInit) {
            this._refreshEffects();
            return;
        }

        this._origBaseIconInit = IconGrid.BaseIcon.prototype._init;
        const manager = this;
        IconGrid.BaseIcon.prototype._init = function (label, params) {
            manager._origBaseIconInit.call(this, label, params);
            if (this._iconBin) {
                this._iconBin.x_align = Clutter.ActorAlign.CENTER;
                this._iconBin.y_align = Clutter.ActorAlign.CENTER;
                manager._applyBlurToBin(this._iconBin);
            }
        };

        this._updateExistingIcons(Clutter.ActorAlign.CENTER);
        this._refreshEffects();
    }

    disable() {
        if (!this._origBaseIconInit)
            return;

        IconGrid.BaseIcon.prototype._init = this._origBaseIconInit;
        this._origBaseIconInit = null;

        this._iconBlur = 0;
        this._iconOpacity = 0;
        this._refreshEffects();
        this._updateExistingIcons(Clutter.ActorAlign.FILL);
    }

    _applyBlurToBin(iconBin) {
        if (!iconBin)
            return;

        let effect = iconBin.get_effect(BLUR_EFFECT_NAME);
        if (this._iconBlur > 0 && this._iconOpacity > 0) {
            if (!effect) {
                effect = new Shell.BlurEffect({
                    name: BLUR_EFFECT_NAME,
                    mode: Shell.BlurMode.BACKGROUND,
                });
                iconBin.add_effect(effect);
            }
            effect.radius = Math.max(1, Math.round(this._iconBlur));
        } else if (effect) {
            iconBin.remove_effect(effect);
        }
    }

    _forEachIconBin(callback) {
        const visit = (actor) => {
            if (!actor)
                return;
            if (actor.icon?._iconBin)
                callback(actor.icon._iconBin);
            if (actor._delegate?.icon?._iconBin)
                callback(actor._delegate.icon._iconBin);
            for (const child of actor.get_children())
                visit(child);
        };

        const appDisplay = Main.overview._overview?.controls?.appDisplay;
        if (appDisplay)
            visit(appDisplay);
        if (Main.overview.dash)
            visit(Main.overview.dash);
    }

    _refreshEffects() {
        this._forEachIconBin(bin => this._applyBlurToBin(bin));
    }

    _updateExistingIcons(align) {
        this._forEachIconBin(bin => {
            bin.x_align = Clutter.ActorAlign.CENTER;
            bin.y_align = align;
        });
    }
}
