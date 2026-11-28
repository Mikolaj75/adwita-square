/*
 * Adwita Square - Dock Blur Manager
 * Applies background blur behind the GNOME Dash and Dash to Dock / Ubuntu Dock.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const DOCK_EXTENSION_UUIDS = [
    'dash-to-dock@micxgx.gmail.com',
    'ubuntu-dock@ubuntu.com',
];

export class DockBlurManager {
    constructor() {
        this._trackedDocks = new Map();
        this._signals = [];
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

        this._setupListeners();
        this._refreshTrackedDocks();
    }

    findDocks() {
        const docks = [];

        if (Main.overview.dash) {
            const dash = Main.overview.dash;
            const bgActor = dash._background || dash;
            docks.push({
                key: 'overview-dash',
                isOverview: true,
                dashActor: dash,
                bgActor,
                targetActor: bgActor,
            });
        }

        const d2dContainers = new Set();
        for (const child of Main.uiGroup.get_children()) {
            if (child.name === 'dashtodockContainer' ||
                (child instanceof St.Widget && child.has_style_class_name('dashtodockContainer'))) {
                d2dContainers.add(child);
            }
        }

        for (const uuid of DOCK_EXTENSION_UUIDS) {
            const ext = Main.extensionManager.lookup(uuid);
            const stateObj = ext?.stateObj;
            if (!stateObj)
                continue;

            const dockManager = stateObj._dockManager || stateObj.dockManager;
            if (dockManager?._docks) {
                for (const d of dockManager._docks) {
                    const box = d?._box || d?.actor;
                    if (box)
                        d2dContainers.add(box);
                }
            } else if (stateObj._dock?._box) {
                d2dContainers.add(stateObj._dock._box);
            }
        }

        let idx = 0;
        for (const container of d2dContainers) {
            let bgActor = null;
            let dashActor = null;

            const searchBg = (actor) => {
                if (!actor)
                    return;
                if (actor.name === 'dash' || actor._background) {
                    dashActor = actor;
                    if (actor._background)
                        bgActor = actor._background;
                }
                if (!bgActor && actor instanceof St.Widget && actor.has_style_class_name('dash-background'))
                    bgActor = actor;

                for (const child of actor.get_children())
                    searchBg(child);
            };
            searchBg(container);

            const effectiveDash = dashActor || container;
            const effectiveBg = bgActor || dashActor || container;

            docks.push({
                key: `dash-to-dock-${idx++}`,
                isOverview: false,
                dashActor: effectiveDash,
                bgActor: effectiveBg,
                targetActor: effectiveBg,
            });
        }

        return docks;
    }

    destroy() {
        for (const { obj, id } of this._signals)
            obj.disconnect(id);
        this._signals = [];

        for (const targetActor of Array.from(this._trackedDocks.keys()))
            this._untrackDock(targetActor);
        this._trackedDocks.clear();
    }

    _connectListener(obj, signal, callback) {
        if (!obj)
            return;
        this._signals.push({ obj, id: obj.connect(signal, callback) });
    }

    _setupListeners() {
        if (this._signals.length > 0)
            return;

        const refreshIfActive = () => {
            if (this._shouldBlur)
                this._refreshTrackedDocks();
        };

        this._connectListener(Main.extensionManager, 'extension-state-changed', refreshIfActive);
        this._connectListener(Main.layoutManager, 'monitors-changed', refreshIfActive);
        this._connectListener(Main.overview, 'showing', refreshIfActive);
        this._connectListener(Main.overview, 'shown', refreshIfActive);
        this._connectListener(Main.overview, 'hiding', refreshIfActive);
        this._connectListener(Main.overview, 'hidden', refreshIfActive);
        this._connectListener(Main.uiGroup, 'child-added', (_group, actor) => {
            const isDock = actor?.name === 'dashtodockContainer' ||
                (actor instanceof St.Widget && actor.has_style_class_name('dashtodockContainer'));
            if (this._shouldBlur && isDock)
                this._refreshTrackedDocks();
        });
    }

    _refreshTrackedDocks() {
        const docks = this.findDocks();
        const activeTargets = new Set();

        for (const dock of docks) {
            const targetActor = dock.bgActor || dock.targetActor;
            if (targetActor) {
                activeTargets.add(targetActor);
                this._trackDock(dock);
            }
        }

        for (const targetActor of Array.from(this._trackedDocks.keys())) {
            if (!activeTargets.has(targetActor))
                this._untrackDock(targetActor);
        }
    }

    _trackDock(dock) {
        const targetActor = dock.bgActor || dock.targetActor;
        const parentActor = dock.dashActor || targetActor?.get_parent();
        if (!targetActor)
            return;

        let data = this._trackedDocks.get(targetActor);
        if (!data) {
            // GNOME Shell Dash uses OffscreenRedirect.ALWAYS, which isolates it in an FBO
            // where Shell.BlurEffect(BACKGROUND) cannot sample desktop pixels.
            let origOffscreenRedirect = undefined;
            if (parentActor && parentActor.offscreen_redirect !== undefined) {
                origOffscreenRedirect = parentActor.offscreen_redirect;
                if (parentActor.offscreen_redirect === Clutter.OffscreenRedirect.ALWAYS)
                    parentActor.offscreen_redirect = Clutter.OffscreenRedirect.AUTOMATIC_FOR_OPACITY;
            }

            const blurActor = new Clutter.Actor({
                name: 'adwita-square-dock-blur-actor',
                reactive: false,
            });

            const blurEffect = new Shell.BlurEffect({
                name: 'adwita-square-dock-blur-effect',
                mode: Shell.BlurMode.BACKGROUND,
            });
            blurActor.add_effect(blurEffect);

            blurActor.add_constraint(new Clutter.BindConstraint({
                source: targetActor,
                coordinate: Clutter.BindCoordinate.ALL,
            }));

            const targetParent = targetActor.get_parent();
            if (parentActor && targetParent === parentActor)
                parentActor.insert_child_below(blurActor, targetActor);
            else if (targetParent)
                targetParent.insert_child_below(blurActor, targetActor);

            const bindings = [
                targetActor.bind_property('visible', blurActor, 'visible', GObject.BindingFlags.SYNC_CREATE),
                targetActor.bind_property('opacity', blurActor, 'opacity', GObject.BindingFlags.SYNC_CREATE),
            ];

            const signalIds = [
                { obj: targetActor, id: targetActor.connect('destroy', () => this._untrackDock(targetActor)) },
            ];
            if (parentActor && parentActor !== targetActor) {
                signalIds.push({
                    obj: parentActor,
                    id: parentActor.connect('destroy', () => this._untrackDock(targetActor)),
                });
            }

            data = {
                targetActor,
                parentActor,
                blurActor,
                blurEffect,
                bindings,
                signalIds,
                origOffscreenRedirect,
            };
            this._trackedDocks.set(targetActor, data);
        }

        data.blurEffect.radius = Math.max(1, Math.round(this._radius));
    }

    _untrackDock(targetActor) {
        const data = this._trackedDocks.get(targetActor);
        if (!data)
            return;

        for (const { obj, id } of data.signalIds)
            obj.disconnect(id);

        for (const binding of data.bindings)
            binding.unbind();

        if (data.blurActor)
            data.blurActor.destroy();

        if (data.origOffscreenRedirect !== undefined && data.parentActor)
            data.parentActor.offscreen_redirect = data.origOffscreenRedirect;

        this._trackedDocks.delete(targetActor);
    }
}
