/*
 * Adwita Square - Popup Blur Manager
 * Applies background blur behind GNOME Shell panel popovers and menus.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const BOX_POINTER_PROPS = [
    'notify::allocation',
    'notify::x',
    'notify::y',
    'notify::width',
    'notify::height',
    'notify::translation-x',
    'notify::translation-y',
    'notify::scale-x',
    'notify::scale-y',
    'notify::visible',
    'notify::mapped',
];

const TARGET_ACTOR_PROPS = [
    'notify::allocation',
    'notify::x',
    'notify::y',
    'notify::width',
    'notify::height',
];

export class PopupBlurManager {
    constructor() {
        this._trackedMenus = new Map();
        this._radius = 0;
        this._shouldBlur = false;
    }

    apply(blurRadius, opacity) {
        this._radius = Math.max(1, Math.round(blurRadius));
        this._shouldBlur = opacity > 0 && blurRadius > 0;

        if (!this._shouldBlur) {
            this.destroy();
            return;
        }

        const menus = this._collectPanelMenus();
        for (const menu of menus) {
            this._removeLegacyEffect(menu.box);
            this._removeLegacyEffect(menu.actor);
            this._trackMenu(menu);
        }
    }

    destroy() {
        for (const menu of Array.from(this._trackedMenus.keys()))
            this._untrackMenu(menu);
        this._trackedMenus.clear();
    }

    _collectPanelMenus() {
        const menus = new Set();
        if (Main.panel.menuManager?._menus) {
            for (const menu of Main.panel.menuManager._menus) {
                if (menu)
                    menus.add(menu);
            }
        }
        if (Main.panel.statusArea) {
            for (const item of Object.values(Main.panel.statusArea)) {
                if (item?.menu)
                    menus.add(item.menu);
            }
        }
        return menus;
    }

    _removeLegacyEffect(actor) {
        if (!actor)
            return;
        const effect = actor.get_effect('adwita-square-popup-blur');
        if (effect)
            actor.remove_effect(effect);
    }

    _trackMenu(menu) {
        const boxPointer = menu._boxPointer;
        if (!boxPointer || !menu.actor)
            return;

        let data = this._trackedMenus.get(menu);
        if (!data) {
            const targetActor = menu.box || boxPointer;

            const blurActor = new Clutter.Actor({
                name: 'adwita-square-popup-blur-actor',
                reactive: false,
                visible: false,
            });

            // Bind only opacity; position and size are tracked in stage coordinates
            // because BindConstraint overrides allocation before BoxPointer moves.
            const opacityBinding = boxPointer.bind_property(
                'opacity',
                blurActor,
                'opacity',
                GObject.BindingFlags.SYNC_CREATE
            );

            const blurEffect = new Shell.BlurEffect({
                name: 'adwita-square-popup-blur-effect',
                mode: Shell.BlurMode.BACKGROUND,
            });
            blurActor.add_effect(blurEffect);

            const ensureInUiGroup = () => {
                let uiChild = menu.actor;
                while (uiChild && uiChild.get_parent() !== Main.uiGroup)
                    uiChild = uiChild.get_parent();
                if (!uiChild)
                    return false;

                const parent = blurActor.get_parent();
                if (parent !== Main.uiGroup) {
                    if (parent)
                        parent.remove_child(blurActor);
                    Main.uiGroup.insert_child_below(blurActor, uiChild);
                } else {
                    Main.uiGroup.set_child_below_sibling(blurActor, uiChild);
                }
                return true;
            };

            const syncGeometry = () => {
                const isShowing = this._shouldBlur &&
                    boxPointer.visible &&
                    (menu.isOpen || boxPointer.opacity > 0);

                if (!isShowing || !boxPointer.has_allocation() || !targetActor.has_allocation()) {
                    blurActor.visible = false;
                    return;
                }

                const [absX, absY] = targetActor.get_transformed_position();
                const [w, h] = targetActor.get_transformed_size();
                if (w > 1 && h > 1 && !Number.isNaN(absX) && !Number.isNaN(absY)) {
                    if (ensureInUiGroup()) {
                        const rx = Math.round(absX);
                        const ry = Math.round(absY);
                        const rw = Math.round(w);
                        const rh = Math.round(h);
                        if (blurActor.x !== rx || blurActor.y !== ry)
                            blurActor.set_position(rx, ry);
                        if (blurActor.width !== rw || blurActor.height !== rh)
                            blurActor.set_size(rw, rh);
                        blurActor.visible = true;
                    }
                } else {
                    blurActor.visible = false;
                }
            };

            data = {
                blurActor,
                blurEffect,
                signalIds: [],
                bindings: [opacityBinding],
                laterId: 0,
                scheduleSync: null,
            };

            const scheduleSync = () => {
                syncGeometry();
                if (!data.laterId) {
                    const laters = global.compositor.get_laters();
                    data.laterId = laters.add(Meta.LaterType.BEFORE_REDRAW, () => {
                        data.laterId = 0;
                        syncGeometry();
                        return GLib.SOURCE_REMOVE;
                    });
                }
            };
            data.scheduleSync = scheduleSync;

            const connectSignal = (obj, sig, handler) => {
                data.signalIds.push({ obj, id: obj.connect(sig, handler) });
            };

            connectSignal(menu, 'open-state-changed', scheduleSync);
            connectSignal(menu, 'menu-closed', () => {
                blurActor.visible = false;
            });
            connectSignal(menu, 'destroy', () => {
                this._untrackMenu(menu);
            });

            for (const prop of BOX_POINTER_PROPS)
                connectSignal(boxPointer, prop, scheduleSync);

            if (targetActor !== boxPointer) {
                for (const prop of TARGET_ACTOR_PROPS)
                    connectSignal(targetActor, prop, scheduleSync);
            }

            this._trackedMenus.set(menu, data);
        }

        data.blurEffect.radius = this._radius;
        data.scheduleSync();
    }

    _untrackMenu(menu) {
        const data = this._trackedMenus.get(menu);
        if (!data)
            return;

        if (data.laterId) {
            global.compositor.get_laters().remove(data.laterId);
            data.laterId = 0;
        }

        for (const { obj, id } of data.signalIds)
            obj.disconnect(id);

        for (const binding of data.bindings)
            binding.unbind();

        if (data.blurActor)
            data.blurActor.destroy();

        this._trackedMenus.delete(menu);
    }
}
