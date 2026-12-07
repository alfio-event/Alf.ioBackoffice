import {QrScannerViewBase} from "./qr-scanner-view.common";

export {ScannedEventData, ScannerErrorEventData, DEFAULT_COOLDOWN_MS} from "./qr-scanner-view.common";

/**
 * Camera preview that reads QR codes continuously, registered as `QrScannerView`.
 *
 * Events:
 * - `scanned` (ScannedEventData): a code was read, at most once per code within `cooldownMs`
 * - `error` (ScannerErrorEventData): the camera could not be started
 *
 * The camera permission must be granted before the view is created (see camera-permission).
 */
export declare class QrScannerView extends QrScannerViewBase {
    hasTorch(): boolean;
}
