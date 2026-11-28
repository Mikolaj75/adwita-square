/*
 * Adwita Square - Top Panel Blur Manager
 * Applies background blur behind the GNOME Shell top panel.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export class PanelBlurManager {
    constructor() {
        this._blurActor = null;
        this._blurEffect = null;
        this._overviewShowingId = 0;
        this._overviewHidingId = 0;
        this._suppressed = false;
    }

    setSuppressed(suppressed) {
        this._suppressed = Boolean(suppressed);
        if (this._blurActor)
            this._blurActor.visible = !this._suppressed && !Main.overview.visible;
    }

    apply(blurRadius) {
        if (blurRadius <= 0) {
            this.destroy();
            return;
        }

        if (!this._blurActor) {
            this._blurActor = new Clutter.Actor({
                name: 'adwita-square-panel-blur-actor',
                reactive: false,
            });

            this._blurActor.add_constraint(new Clutter.BindConstraint({
                source: Main.layoutManager.panelBox,
                coordinate: Clutter.BindCoordinate.ALL,
            }));

            this._blurEffect = new Shell.BlurEffect({
                mode: Shell.BlurMode.BACKGROUND,
            });
            this._blurActor.add_effect(this._blurEffect);

            Main.uiGroup.insert_child_below(this._blurActor, Main.layoutManager.panelBox);

            this._overviewShowingId = Main.overview.connect('showing', () => {
                if (this._blurActor)
                    this._blurActor.visible = false;
            });
            this._overviewHidingId = Main.overview.connect('hiding', () => {
                if (this._blurActor)
                    this._blurActor.visible = !this._suppressed;
            });
        }

        this._blurEffect.radius = Math.max(1, Math.round(blurRadius));
        this._blurActor.visible = !this._suppressed && !Main.overview.visible;
    }

    destroy() {
        if (this._overviewShowingId) {
            Main.overview.disconnect(this._overviewShowingId);
            this._overviewShowingId = 0;
        }
        if (this._overviewHidingId) {
            Main.overview.disconnect(this._overviewHidingId);
            this._overviewHidingId = 0;
        }
        if (this._blurActor) {
            this._blurActor.destroy();
            this._blurActor = null;
            this._blurEffect = null;
        }
    }
}
