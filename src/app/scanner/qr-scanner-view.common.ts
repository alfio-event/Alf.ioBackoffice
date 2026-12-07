import {booleanConverter, EventData, Property, View} from "@nativescript/core";
import {CooldownFilter} from "./logic/cooldown-filter";

export interface ScannedEventData extends EventData {
    text: string;
}

export interface ScannerErrorEventData extends EventData {
    error: string;
}

/**
 * Camera preview that reads QR codes continuously.
 * The camera permission must be granted before this view is created (see camera-permission).
 */
export abstract class QrScannerViewBase extends View {
    static scannedEvent = "scanned";
    static errorEvent = "error";

    /** turns the torch on or off, ignored on devices without torch */
    torchOn: boolean;
    /** while paused the camera keeps running, but no `scanned` event is emitted */
    paused: boolean;
    /** a code is reported again only after it has been out of sight for this long */
    cooldownMs: number;

    private filter = new CooldownFilter(DEFAULT_COOLDOWN_MS);

    abstract hasTorch(): boolean;

    /** called by the platform implementations for every code read by the camera */
    protected onCodeRead(text: string): void {
        if (!text) {
            return;
        }
        const now = Date.now();
        if (this.paused) {
            this.filter.observe(text, now);
        } else if (this.filter.accept(text, now)) {
            this.notify(<ScannedEventData>{eventName: QrScannerViewBase.scannedEvent, object: this, text});
        }
    }

    protected onError(error: string): void {
        console.log("QR scanner error:", error);
        this.notify(<ScannerErrorEventData>{eventName: QrScannerViewBase.errorEvent, object: this, error});
    }

    /** cooldownMs changed */
    protected resetCooldown(cooldownMs: number): void {
        this.filter = new CooldownFilter(cooldownMs);
    }
}

export const DEFAULT_COOLDOWN_MS = 2000;

export const torchOnProperty = new Property<QrScannerViewBase, boolean>({
    name: "torchOn",
    defaultValue: false,
    valueConverter: booleanConverter,
});
torchOnProperty.register(QrScannerViewBase);

export const pausedProperty = new Property<QrScannerViewBase, boolean>({
    name: "paused",
    defaultValue: false,
    valueConverter: booleanConverter,
});
pausedProperty.register(QrScannerViewBase);

export const cooldownMsProperty = new Property<QrScannerViewBase, number>({
    name: "cooldownMs",
    defaultValue: DEFAULT_COOLDOWN_MS,
    valueConverter: v => +v,
    valueChanged: (view, oldValue, newValue) => (view as any).resetCooldown(newValue),
});
cooldownMsProperty.register(QrScannerViewBase);
