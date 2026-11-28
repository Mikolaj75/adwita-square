/*
 * Adwita Square - Live Preview CSS Generator
 * Generates scoped CSS for the mock Adwaita window in preferences.
 *
 * Copyright (C) 2024-2026 g-mobile.eu
 * Licensed under the GNU Lesser General Public License version 2.1 or later (LGPL-2.1-or-later).
 */

import { ACCENT_PRESETS, hexToRgba, adjustBrightness, mixColors } from './colorUtils.js';

export function generatePreviewCss(options) {
    const isDark = options.variant === 'dark';
    const accentPreset = ACCENT_PRESETS[options.accentColor] || ACCENT_PRESETS.blue;
    const accentHex = accentPreset.hex;
    // Inverted transparency: 0 = opaque (opacity 1.0), 100 = fully transparent (0.0)
    const transparency = Math.max(0, Math.min(100, options.opacity !== undefined ? options.opacity : 0));
    const opacityVal = (1.0 - (transparency / 100)).toFixed(2);
    const blurVal = Math.max(0, Math.min(50, options.blur !== undefined ? options.blur : 0));
    const accentStrength = Math.max(0, Math.min(100, options.accentStrength ?? 15));
    const cornerVal = Math.max(0, Math.min(20, options.cornerRadius !== undefined ? options.cornerRadius : 3));
    const btnSize = Math.max(20, Math.min(48, options.buttonSize ?? 24));
    const btnInnerW = btnSize - 2;
    const closeInnerSize = btnSize - 2;
    const topOuterH = Math.floor(btnSize / 2);
    const bottomOuterH = btnSize - topOuterH;
    const topH = Math.max(1, topOuterH - 2);
    const bottomH = Math.max(1, bottomOuterH - 2);
    const restCenterY = Math.round(bottomOuterH / 2);
    const smallIconSize = Math.max(9, Math.min(22, topOuterH - 3));
    const restIconSize = Math.max(14, Math.min(24, Math.round(btnSize * 0.42)));
    const enableControlButtons = options.controlButtons ?? false;
    const iconBorderWidth = Math.max(0, Math.min(5, options.iconBorderWidth ?? 1));
    const iconShapeSize = Math.max(40, Math.min(72, options.iconShapeSize ?? 52));

    const windowBaseHex = isDark ? '#000000' : '#fafafa';
    const headerBaseHex = isDark ? '#000000' : '#ffffff';
    const sidebarBaseHex = isDark ? '#1e1e1e' : '#f0f0f0';

    const textFg = isDark ? '#ffffff' : '#000000';
    const btnFg = isDark ? '#ffffff' : '#000000';
    const borderColor = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.18)';
    const headerBorder = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.10)';

    const btnBorderColor = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.16)';
    const btnBgColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.05)';
    const btnHoverBorderColor = isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(0, 0, 0, 0.26)';
    const btnHoverBgColor = isDark ? 'rgba(255, 255, 255, 0.15)' : 'rgba(0, 0, 0, 0.10)';

    const headerBgCss = headerBaseHex;
    const sidebarBaseCss = transparency === 0
        ? sidebarBaseHex
        : (transparency === 100 ? 'transparent' : hexToRgba(sidebarBaseHex, parseFloat(opacityVal)));

    const accentColorWithAlpha = transparency === 0
        ? accentHex
        : (transparency === 100 ? 'transparent' : hexToRgba(accentHex, parseFloat(opacityVal)));
    const sidebarBgCss = accentStrength > 0
        ? (transparency === 100
            ? 'transparent'
            : `color-mix(in srgb, ${accentColorWithAlpha} ${accentStrength}%, ${sidebarBaseCss})`)
        : sidebarBaseCss;

    const iconShapeScale = Math.max(40, Math.min(95, options.iconShapeScale ?? 68));
    const iconPixelSize = Math.round(iconShapeSize * iconShapeScale / 100);
    const iconBaseHex = isDark ? '#1e1e22' : '#f6f6f8';
    const iconTransparency = Math.max(0, Math.min(100, options.iconOpacity !== undefined ? options.iconOpacity : (options.opacity !== undefined ? options.opacity : 0)));
    const iconOpacityVal = (1.0 - (iconTransparency / 100)).toFixed(2);
    const iconEffAlpha = iconTransparency === 100 ? 0 : (iconTransparency === 0 ? 1.0 : parseFloat(iconOpacityVal));
    const iconBgCss = iconTransparency === 100
        ? 'transparent'
        : mixColors(accentHex, iconBaseHex, accentStrength, iconEffAlpha);
    const iconSquircleRadius = options.iconSquircleRadius !== undefined ? options.iconSquircleRadius : 24;
    const iconCornerRadius = options.forceIconShape !== false
        ? Math.max(2, Math.round(iconSquircleRadius * (iconShapeSize / 128)))
        : 12;
    const iconBlurVal = Math.max(0, Math.min(50, options.iconBlur !== undefined ? options.iconBlur : 0));
    const iconBorderColor = options.iconPaletteMode === 'accent' && accentHex
        ? hexToRgba(accentHex, 0.6)
        : (isDark ? '#7a7a82' : '#484850');
    const iconBorderHoverColor = options.iconPaletteMode === 'accent' && accentHex
        ? hexToRgba(accentHex, 0.9)
        : (isDark ? '#9e9ea6' : '#2e2e36');
    const iconBorderCss = options.forceIconShape !== false
        ? (iconBorderWidth === 0 ? 'none' : `${iconBorderWidth}px solid ${iconBorderColor}`)
        : '1.5px solid transparent';

    const accentDark = adjustBrightness(accentHex, -0.15);
    const accentDarker = adjustBrightness(accentHex, -0.25);

    return `
    .preview-desktop-card {
        background: ${isDark
            ? 'linear-gradient(135deg, #0f2027 0%, #203a43 40%, #2c5364 75%, #e67e22 100%)'
            : 'linear-gradient(135deg, #1e3c72 0%, #2a5298 35%, #e67e22 80%, #f39c12 100%)'};
        border-radius: 8px;
        padding: 10px;
    }
    #adwita-square-preview {
        background-color: transparent;
        color: ${textFg};
        border-radius: ${cornerVal}px;
        border: 1px solid ${borderColor};
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
        ${blurVal > 0 ? `backdrop-filter: blur(${blurVal}px);` : ''}
    }
    #adwita-square-preview .preview-header {
        background-color: ${headerBgCss};
        border-bottom: 1px solid ${headerBorder};
        border-top-left-radius: ${cornerVal}px;
        border-top-right-radius: ${cornerVal}px;
        color: ${textFg};
        padding: 4px 8px;
    }
    #adwita-square-preview .preview-title {
        font-weight: bold;
        font-size: 12px;
        color: ${textFg};
    }
    #adwita-square-preview .preview-subtitle {
        font-size: 10px;
        opacity: 0.7;
        color: ${textFg};
    }
    #adwita-square-preview .preview-content,
    #adwita-square-preview .preview-body {
        background: transparent;
        border-bottom-left-radius: ${cornerVal}px;
        border-bottom-right-radius: ${cornerVal}px;
        padding: 0;
    }
    #adwita-square-preview .preview-sidebar {
        background-color: ${sidebarBgCss};
        border-right: 1px solid ${headerBorder};
        border-bottom-left-radius: ${cornerVal}px;
        padding: 6px 4px;
        color: #ffffff;
        ${blurVal > 0 ? `backdrop-filter: blur(${blurVal}px);` : ''}
    }
    #adwita-square-preview .preview-sidebar-item {
        padding: 4px 6px;
        font-size: 11px;
        border-radius: ${cornerVal}px;
        color: #ffffff;
        background: transparent;
    }
    #adwita-square-preview .preview-sidebar-item:hover:not(.selected) {
        background-color: rgba(255, 255, 255, 0.18);
    }
    #adwita-square-preview .preview-sidebar-item.selected {
        background-color: ${accentStrength >= 40
            ? `color-mix(in srgb, #ffffff 28%, ${accentHex})`
            : accentHex};
        color: #ffffff;
        font-weight: bold;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25), inset 0 0 0 1px ${accentStrength >= 40 ? 'rgba(255, 255, 255, 0.40)' : 'rgba(255, 255, 255, 0.25)'};
    }
    #adwita-square-preview .preview-main-content {
        background-color: ${windowBaseHex};
        color: ${textFg};
        border-bottom-right-radius: ${cornerVal}px;
        padding: 8px;
    }
    #adwita-square-preview button {
        border-radius: ${cornerVal}px;
        border: 1px solid ${btnBorderColor};
        background-color: ${btnBgColor};
        color: ${btnFg};
        padding: 2px 8px;
        font-size: 11px;
    }
    #adwita-square-preview button label,
    #adwita-square-preview button image {
        color: ${btnFg};
    }
    #adwita-square-preview button:hover {
        background-color: ${btnHoverBgColor};
        border-color: ${btnHoverBorderColor};
    }
    #adwita-square-preview button.suggested-action {
        background-color: ${accentHex};
        border-color: ${accentHex};
        color: #ffffff;
        border-radius: ${cornerVal}px;
    }
    #adwita-square-preview button.suggested-action label {
        color: #ffffff;
    }
    #adwita-square-preview button.destructive-action {
        background-color: #e01b24;
        border-color: #c01c28;
        color: #ffffff;
        border-radius: ${cornerVal}px;
    }
    #adwita-square-preview button.destructive-action label {
        color: #ffffff;
    }
    #adwita-square-preview entry {
        background-color: ${isDark ? 'rgba(255, 255, 255, 0.08)' : '#ffffff'};
        color: ${textFg};
        border: 1px solid ${btnBorderColor};
        border-radius: ${cornerVal}px;
        padding: 2px 6px;
        font-size: 11px;
    }
    #adwita-square-preview entry:focus-within {
        border-color: ${accentHex};
    }
    #adwita-square-preview .card {
        background-color: ${isDark ? 'rgba(255, 255, 255, 0.06)' : '#ffffff'};
        border: 1px solid ${isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)'};
        border-radius: ${cornerVal}px;
        color: ${textFg};
        padding: 6px 8px;
    }
    #adwita-square-preview switch:checked {
        background-color: ${accentHex};
    }
    #adwita-square-preview scale > trough > highlight {
        background-color: ${accentHex};
    }
    #adwita-square-preview check:checked,
    #adwita-square-preview checkbutton check:checked {
        background-color: ${accentHex};
        color: #ffffff;
    }
    #adwita-square-preview .preview-header button:not(.window-btn-maximize):not(.window-btn-minimize) {
        min-height: ${closeInnerSize}px;
        min-width: ${btnInnerW}px;
        padding: 0;
        border-radius: ${cornerVal}px;
        border: 1px solid ${btnBorderColor};
        background: transparent;
        background-color: transparent;
        background-image: none;
        color: ${btnFg};
    }
    ${enableControlButtons ? `
    /* Split Window Controls (Stacked Maximize and Minimize) */
    #adwita-square-preview .split-window-controls {
        border: 1px solid ${btnBorderColor};
        border-radius: ${cornerVal}px;
        padding: 0;
        margin: 0;
        min-width: ${btnInnerW}px;
        min-height: ${closeInnerSize}px;
        background: transparent;
        background-color: transparent;
        background-image: none;
    }
    #adwita-square-preview .split-window-controls button {
        border: none;
        border-radius: 0;
        margin: 0;
        padding: 0;
        min-width: ${btnInnerW}px;
        box-shadow: none;
        background: transparent;
        background-color: transparent;
        background-image: none;
        color: ${btnFg};
    }
    #adwita-square-preview .split-window-controls button label {
        color: ${btnFg};
        font-size: ${smallIconSize}px;
        line-height: 1;
        font-weight: bold;
        margin: 0;
        padding: 0;
    }
    /* Position 1: Rest state (single square with standard-size icon inside, transparent background) */
    #adwita-square-preview .split-window-controls button:first-child {
        min-height: ${closeInnerSize}px;
        background: transparent;
        background-color: transparent;
        background-image: none;
        border-radius: ${cornerVal}px;
        border: none;
    }
    #adwita-square-preview .split-window-controls button:first-child label {
        margin: 0;
        padding: 0;
        font-size: ${restIconSize}px;
        font-weight: bold;
        transform: none;
    }
    #adwita-square-preview .split-window-controls button:last-child {
        min-height: 0px;
        background: transparent;
        background-color: transparent;
        border: none;
        opacity: 0;
    }
    #adwita-square-preview .split-window-controls button:last-child label {
        margin: 0;
        padding: 0;
        opacity: 0;
        color: transparent;
        font-size: 0px;
    }

    /* Position 2: Top button hover (only top button is visible) */
    #adwita-square-preview .split-window-controls.hover-top button:first-child,
    #adwita-square-preview .split-window-controls button:first-child:hover {
        min-height: ${topH}px;
        border: 1px solid ${btnBorderColor};
        border-radius: ${Math.max(0, cornerVal - 1)}px ${Math.max(0, cornerVal - 1)}px 0 0;
        background-color: ${btnHoverBgColor};
        opacity: 1;
    }
    #adwita-square-preview .split-window-controls.hover-top button:first-child label,
    #adwita-square-preview .split-window-controls button:first-child:hover label {
        font-size: ${smallIconSize}px;
        margin-bottom: 1px;
        transform: none;
        opacity: 1;
        color: ${btnFg};
    }
    #adwita-square-preview .split-window-controls.hover-top button:last-child {
        min-height: 0px;
        border: none;
        opacity: 0;
    }
    #adwita-square-preview .split-window-controls.hover-top button:last-child label {
        opacity: 0;
        font-size: 0px;
    }

    /* Position 2: Bottom button hover (only bottom button is visible) */
    #adwita-square-preview .split-window-controls.hover-bottom button:last-child,
    #adwita-square-preview .split-window-controls button:last-child:hover {
        min-height: ${bottomH}px;
        border: 1px solid ${btnBorderColor};
        border-radius: 0 0 ${Math.max(0, cornerVal - 1)}px ${Math.max(0, cornerVal - 1)}px;
        background-color: ${btnHoverBgColor};
        opacity: 1;
    }
    #adwita-square-preview .split-window-controls.hover-bottom button:last-child label,
    #adwita-square-preview .split-window-controls button:last-child:hover label {
        font-size: ${smallIconSize}px;
        opacity: 1;
        color: ${btnFg};
        margin-top: 1px;
    }
    #adwita-square-preview .split-window-controls.hover-bottom button:first-child {
        min-height: 0px;
        border: none;
        opacity: 0;
    }
    #adwita-square-preview .split-window-controls.hover-bottom button:first-child label {
        opacity: 0;
        font-size: 0px;
    }

    /* Position 3: Active state (active button highlighted in accent color, other hidden) */
    #adwita-square-preview .split-window-controls button:first-child:active {
        min-height: ${topH}px;
        background-color: ${accentHex};
        border: 1px solid ${accentDark};
        border-radius: ${Math.max(0, cornerVal - 1)}px ${Math.max(0, cornerVal - 1)}px 0 0;
        opacity: 1;
    }
    #adwita-square-preview .split-window-controls button:first-child:active label {
        color: #ffffff;
        font-size: ${smallIconSize}px;
        transform: none;
        opacity: 1;
    }
    #adwita-square-preview .split-window-controls button:last-child:active {
        min-height: ${bottomH}px;
        background-color: ${accentHex};
        border: 1px solid ${accentDark};
        border-radius: 0 0 ${Math.max(0, cornerVal - 1)}px ${Math.max(0, cornerVal - 1)}px;
        opacity: 1;
    }
    #adwita-square-preview .split-window-controls button:last-child:active label {
        color: #ffffff;
        font-size: ${smallIconSize}px;
        opacity: 1;
    }

    /* Close Button (3 states: rest = frame with dark/btnFg X, hover = red with white X, active = darker red with white X) */
    #adwita-square-preview button.window-btn-close {
        background: transparent;
        background-color: transparent;
        background-image: none;
        border: 1px solid ${btnBorderColor};
        color: ${btnFg};
        min-width: ${closeInnerSize}px;
        min-height: ${closeInnerSize}px;
        border-radius: ${cornerVal}px;
        padding: 0;
        margin: 0;
    }
    #adwita-square-preview button.window-btn-close label {
        color: ${btnFg};
        font-size: ${restIconSize}px;
        font-weight: bold;
        margin: 0;
        padding: 0;
        background: transparent;
        background-color: transparent;
    }
    #adwita-square-preview button.window-btn-close:hover {
        background: rgb(249, 55, 0);
        background-color: rgb(249, 55, 0);
        background-image: none;
        border: 1px solid #d92e00;
        color: #ffffff;
    }
    #adwita-square-preview button.window-btn-close:hover label {
        color: #ffffff;
        background: transparent;
        background-color: transparent;
    }
    #adwita-square-preview button.window-btn-close:active {
        background: #d92e00;
        background-color: #d92e00;
        background-image: none;
        border: 1px solid #b52600;
        color: #ffffff;
    }
    #adwita-square-preview button.window-btn-close:active label {
        color: #ffffff;
        background: transparent;
        background-color: transparent;
    }

    #adwita-square-preview button.window-btn:not(.window-btn-close) {
        min-width: ${btnSize}px;
        min-height: ${btnSize}px;
        font-size: ${restIconSize}px;
        font-weight: bold;
        border-radius: ${cornerVal}px;
        padding: 0;
        margin: 1px;
        border: 1px solid ${btnBorderColor};
        background-color: ${btnBgColor};
        color: ${btnFg};
    }
    #adwita-square-preview button.window-btn:not(.window-btn-close):hover {
        background-color: ${btnHoverBgColor};
    }
    ` : `
    #adwita-square-preview button.window-btn {
        min-width: ${btnSize}px;
        min-height: ${btnSize}px;
        font-size: ${restIconSize}px;
        font-weight: bold;
        border-radius: ${cornerVal}px;
        padding: 0;
        margin: 1px;
        border: 1px solid ${btnBorderColor};
        background-color: ${btnBgColor};
        color: ${btnFg};
    }
    #adwita-square-preview button.window-btn:hover {
        background-color: ${btnHoverBgColor};
    }
    #adwita-square-preview button.window-btn-close:hover {
        background-color: rgb(249, 55, 0);
        border-color: #d92e00;
        color: #ffffff;
    }
    #adwita-square-preview button.window-btn-close:hover label {
        color: #ffffff;
    }
    #adwita-square-preview button.window-btn-close:active {
        background-color: #d92e00;
        border-color: #b52600;
        color: #ffffff;
    }
    #adwita-square-preview button.window-btn-minimize:hover,
    #adwita-square-preview button.window-btn-maximize:hover {
        background-color: ${accentHex};
        border-color: ${accentDark};
        color: #ffffff;
    }
    #adwita-square-preview button.window-btn-minimize:hover label,
    #adwita-square-preview button.window-btn-maximize:hover label {
        color: #ffffff;
    }
    #adwita-square-preview button.window-btn-minimize:active,
    #adwita-square-preview button.window-btn-maximize:active {
        background-color: ${accentDark};
        border-color: ${accentDarker};
        color: #ffffff;
    }
    `}

    /* Icon Shape Preview (Adaptive Square Style) */
    .icon-preview-desktop-card {
        background: ${isDark
            ? 'linear-gradient(135deg, #0f2027 0%, #203a43 40%, #2c5364 75%, #e67e22 100%)'
            : 'linear-gradient(135deg, #1e3c72 0%, #2a5298 35%, #e67e22 80%, #f39c12 100%)'};
        border-radius: 8px;
        padding: 12px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
    }
    .icon-preview-title {
        font-weight: bold;
        font-size: 12px;
        color: #ffffff;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
    }
    .icon-preview-badge {
        font-size: 10px;
        font-weight: 600;
        padding: 2px 6px;
        border-radius: 4px;
        background-color: ${accentHex};
        color: #ffffff;
    }
    .icon-shape-item-box {
        padding: 2px;
    }
    .icon-shape-container {
        min-width: ${iconShapeSize}px;
        min-height: ${iconShapeSize}px;
        border-radius: ${iconCornerRadius}px;
        background: transparent;
        background-color: transparent;
        border: none;
        box-shadow: none;
        transition: transform 150ms ease;
    }
    .icon-shape-container:hover {
        transform: scale(1.08);
    }
    .icon-shape-container image {
        min-width: ${iconShapeSize}px;
        min-height: ${iconShapeSize}px;
        margin: 0;
    }
    .icon-shape-label {
        font-size: 10px;
        font-weight: 500;
        color: #ffffff;
        margin-top: 3px;
        text-shadow: 0 1px 3px rgba(0, 0, 0, 0.7);
        opacity: 0.95;
    }
    `;
}
