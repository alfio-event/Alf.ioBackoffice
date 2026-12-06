import {ChangeDetectionStrategy, Component, EventEmitter, Input, NgZone, OnDestroy, OnInit, Output} from "@angular/core";
import {Application, EventData, GridLayout} from "@nativescript/core";
import {hasCameraPermission, openAppSettings, requestCameraPermission} from "../camera-permission";
import {DEFAULT_COOLDOWN_MS, QrScannerView, ScannedEventData, ScannerErrorEventData} from "../qr-scanner-view";
import {SplitDirection, splitDirection} from "../logic/split-direction";
import {keepScreenAwake} from "~/app/utils/screenAwake";

type PermissionState = "checking" | "granted" | "denied";

/**
 * Camera (60%) and a panel (40%, the projected content), stacked in rows when the available
 * area is taller than wide and side by side otherwise (sizes adjustable with `stackedRows` / `sideBySideColumns`). Keeps the screen awake while shown.
 */
@Component({
    selector: "scanner-layout",
    templateUrl: "./scanner-layout.html",
    styleUrls: ["./scanner-layout.scss"],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
})
export class ScannerLayoutComponent implements OnInit, OnDestroy {

    /** while paused the camera stays on, but no code is reported */
    @Input() paused = false;
    @Input() cooldownMs = DEFAULT_COOLDOWN_MS;
    /** camera and panel widths when side by side; a page with a wide panel can give the camera less */
    @Input() sideBySideColumns = "6*, 4*";
    /** camera and panel heights when stacked; a page can give the panel more when its content needs it */
    @Input() stackedRows = "6*, 4*";
    @Output() scanned = new EventEmitter<string>();
    /** "columns" when camera and panel are side by side: phones are locked to portrait, so only on tablets */
    @Output() directionChange = new EventEmitter<SplitDirection>();

    permission: PermissionState = "checking";
    direction: SplitDirection = "rows";
    torchOn = false;
    hasTorch = false;
    cameraError?: string;
    frameSize = 0;

    private releaseScreen: () => void;

    constructor(private ngZone: NgZone) {
    }

    ngOnInit(): void {
        this.releaseScreen = keepScreenAwake();
        Application.on(Application.resumeEvent, this.onAppResumed, this);
        this.checkPermission();
    }

    ngOnDestroy(): void {
        Application.off(Application.resumeEvent, this.onAppResumed, this);
        this.releaseScreen?.();
    }

    get rows(): string {
        return this.direction === "rows" ? this.stackedRows : "*";
    }

    get columns(): string {
        return this.direction === "rows" ? "*" : this.sideBySideColumns;
    }

    /** Material Design Iconic Font: flash / flash-off */
    get torchIcon(): string {
        return String.fromCharCode(this.torchOn ? 0xf15c : 0xf15b);
    }

    get panelRow(): number {
        return this.direction === "rows" ? 1 : 0;
    }

    get panelCol(): number {
        return this.direction === "rows" ? 0 : 1;
    }

    onRootLayoutChanged(args: EventData): void {
        const size = (args.object as GridLayout).getActualSize();
        const direction = splitDirection(size.width, size.height);
        if (direction !== this.direction) {
            this.direction = direction;
            this.directionChange.emit(direction);
        }
    }

    onCameraAreaLayoutChanged(args: EventData): void {
        const size = (args.object as GridLayout).getActualSize();
        const frameSize = Math.round(Math.min(size.width, size.height) * 0.7);
        if (frameSize !== this.frameSize) {
            this.frameSize = frameSize;
        }
    }

    onScannerLoaded(args: EventData): void {
        this.hasTorch = (args.object as QrScannerView).hasTorch();
    }

    onScanned(args: ScannedEventData): void {
        this.scanned.emit(args.text);
    }

    onCameraError(args: ScannerErrorEventData): void {
        this.cameraError = args.error;
    }

    toggleTorch(): void {
        this.torchOn = !this.torchOn;
    }

    openSettings(): void {
        openAppSettings();
    }

    private onAppResumed(): void {
        // the permission may have been granted from the Settings app. Only check it: asking again here
        // would show the system prompt right after a denial (on Android closing it resumes the app).
        if (this.permission === "denied" && hasCameraPermission()) {
            this.ngZone.run(() => this.permission = "granted");
        }
    }

    private checkPermission(): void {
        requestCameraPermission()
            .then(granted => this.ngZone.run(() => this.permission = granted ? "granted" : "denied"));
    }
}
