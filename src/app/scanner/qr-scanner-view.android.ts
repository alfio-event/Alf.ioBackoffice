import {AndroidApplication, Application, ApplicationEventData} from "@nativescript/core";
import {QrScannerViewBase, torchOnProperty} from "./qr-scanner-view.common";

export {ScannedEventData, ScannerErrorEventData, DEFAULT_COOLDOWN_MS} from "./qr-scanner-view.common";

export class QrScannerView extends QrScannerViewBase {
    nativeViewProtected: com.journeyapps.barcodescanner.BarcodeView;

    private cameraActive = false;

    createNativeView(): com.journeyapps.barcodescanner.BarcodeView {
        const view = new com.journeyapps.barcodescanner.BarcodeView(this._context);
        const formats = new java.util.ArrayList<com.google.zxing.BarcodeFormat>();
        formats.add(com.google.zxing.BarcodeFormat.QR_CODE);
        view.setDecoderFactory(new com.journeyapps.barcodescanner.DefaultDecoderFactory(formats));
        // fill the available area (cropping the camera image) and decode almost all of it
        view.setPreviewScalingStrategy(new com.journeyapps.barcodescanner.camera.CenterCropStrategy());
        view.setMarginFraction(0.05);
        return view;
    }

    initNativeView(): void {
        super.initNativeView();
        const owner = new WeakRef(this);
        this.nativeViewProtected.decodeContinuous(new com.journeyapps.barcodescanner.BarcodeCallback({
            barcodeResult(result: com.journeyapps.barcodescanner.BarcodeResult): void {
                owner.deref()?.codeRead(result.getText());
            },
            possibleResultPoints(): void {
            },
        }));
        this.nativeViewProtected.addStateListener(new com.journeyapps.barcodescanner.CameraPreview.StateListener({
            previewSized(): void {
            },
            previewStarted(): void {
                // the torch can only be switched on once the camera is open
                const view = owner.deref();
                if (view?.torchOn) {
                    view.nativeViewProtected?.setTorch(true);
                }
            },
            previewStopped(): void {
            },
            cameraError(error: java.lang.Exception): void {
                owner.deref()?.cameraError(`${error}`);
            },
            cameraClosed(): void {
            },
        }));
    }

    disposeNativeView(): void {
        this.pauseCamera();
        this.nativeViewProtected?.stopDecoding();
        super.disposeNativeView();
    }

    onLoaded(): void {
        super.onLoaded();
        Application.on(Application.suspendEvent, this.onSuspend, this);
        Application.on(Application.resumeEvent, this.onResume, this);
        this.resumeCamera();
    }

    onUnloaded(): void {
        Application.off(Application.suspendEvent, this.onSuspend, this);
        Application.off(Application.resumeEvent, this.onResume, this);
        // the torch goes off with the camera, and comes back on in previewStarted
        this.pauseCamera();
        super.onUnloaded();
    }

    hasTorch(): boolean {
        return this._context.getPackageManager().hasSystemFeature(android.content.pm.PackageManager.FEATURE_CAMERA_FLASH);
    }

    [torchOnProperty.setNative](on: boolean) {
        if (this.cameraActive && this.hasTorch()) {
            this.nativeViewProtected.setTorch(on);
        }
    }

    /** called by the decoder callback */
    codeRead(text: string): void {
        // a decode in progress when the camera was paused may still deliver its result
        if (!this.cameraActive) {
            return;
        }
        this.onCodeRead(text);
    }

    /** called by the camera state listener */
    cameraError(error: string): void {
        this.onError(error);
    }

    private onSuspend(args: ApplicationEventData): void {
        this.pauseCamera();
    }

    private onResume(args: ApplicationEventData): void {
        this.resumeCamera();
    }

    private resumeCamera(): void {
        if (!this.cameraActive && this.nativeViewProtected) {
            this.nativeViewProtected.resume();
            this.cameraActive = true;
        }
    }

    private pauseCamera(): void {
        if (this.cameraActive && this.nativeViewProtected) {
            this.nativeViewProtected.pause();
            this.cameraActive = false;
        }
    }
}
