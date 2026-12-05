import {QrScannerViewBase, torchOnProperty} from "./qr-scanner-view.common";

export {ScannedEventData, ScannerErrorEventData, DEFAULT_COOLDOWN_MS} from "./qr-scanner-view.common";

export class QrScannerView extends QrScannerViewBase {
    nativeViewProtected: CameraPreviewView;

    private session: AVCaptureSession;
    private device: AVCaptureDevice;
    private delegate: MetadataDelegate;
    private orientationObserver: any;
    private sessionStartedObserver: any;

    createNativeView(): CameraPreviewView {
        return CameraPreviewView.new() as CameraPreviewView;
    }

    initNativeView(): void {
        super.initNativeView();
        this.device = AVCaptureDevice.defaultDeviceWithMediaType(AVMediaTypeVideo);
        if (this.device == null) {
            this.onError("no camera available");
            return;
        }
        let input: AVCaptureDeviceInput;
        try {
            input = AVCaptureDeviceInput.deviceInputWithDeviceError(this.device);
        } catch (e) {
            this.onError(`cannot open the camera: ${e}`);
            return;
        }
        const session = AVCaptureSession.new();
        if (!session.canAddInput(input)) {
            this.onError("cannot use the camera");
            return;
        }
        session.addInput(input);

        const output = AVCaptureMetadataOutput.new();
        if (!session.canAddOutput(output)) {
            this.onError("cannot read codes from the camera");
            return;
        }
        session.addOutput(output);
        this.delegate = MetadataDelegate.initWithOwner(new WeakRef(this));
        // initNativeView runs on the main thread, so this is the main queue (same approach as @nativescript/core)
        output.setMetadataObjectsDelegateQueue(this.delegate, dispatch_get_current_queue());
        // only valid after the output has been added to the session
        output.metadataObjectTypes = NSArray.arrayWithObject(AVMetadataObjectTypeQRCode);

        const previewLayer = AVCaptureVideoPreviewLayer.layerWithSession(session);
        previewLayer.videoGravity = AVLayerVideoGravityResizeAspectFill;
        this.nativeViewProtected.setPreviewLayer(previewLayer);
        this.session = session;

        // the torch goes off with the camera: switch it back on when the session (re)starts
        this.sessionStartedObserver = NSNotificationCenter.defaultCenter.addObserverForNameObjectQueueUsingBlock(
            AVCaptureSessionDidStartRunningNotification, session, NSOperationQueue.mainQueue,
            () => this.applyTorch(this.torchOn));

        // a 180° rotation (e.g. landscape left → right) doesn't change the size, so layoutSubviews
        // isn't called: follow the device orientation too. The scene updates its orientation
        // during the rotation animation, hence the second update.
        this.orientationObserver = NSNotificationCenter.defaultCenter.addObserverForNameObjectQueueUsingBlock(
            UIDeviceOrientationDidChangeNotification, null, NSOperationQueue.mainQueue, () => {
                this.nativeViewProtected?.updateOrientation();
                setTimeout(() => this.nativeViewProtected?.updateOrientation(), 500);
            });
    }

    disposeNativeView(): void {
        for (const observer of [this.orientationObserver, this.sessionStartedObserver]) {
            if (observer) {
                NSNotificationCenter.defaultCenter.removeObserver(observer);
            }
        }
        this.orientationObserver = null;
        this.sessionStartedObserver = null;
        this.stopSession();
        this.session = null;
        this.device = null;
        this.delegate = null;
        super.disposeNativeView();
    }

    onLoaded(): void {
        super.onLoaded();
        // the session is interrupted and resumed by iOS when the app goes to background and back
        // startRunning blocks until the camera is ready: keep it off the main thread
        // (it does nothing if the session is already running)
        this.session?.performSelectorInBackgroundWithObject("startRunning", null);
    }

    onUnloaded(): void {
        this.stopSession();
        super.onUnloaded();
    }

    hasTorch(): boolean {
        return !!this.device?.hasTorch;
    }

    [torchOnProperty.setNative](on: boolean) {
        this.applyTorch(on);
    }

    /** called by the metadata delegate */
    codeRead(text: string): void {
        this.onCodeRead(text);
    }

    private applyTorch(on: boolean): void {
        if (!this.hasTorch() || !this.session?.running) {
            return;
        }
        try {
            this.device.lockForConfiguration();
            this.device.torchMode = on ? AVCaptureTorchMode.On : AVCaptureTorchMode.Off;
            this.device.unlockForConfiguration();
        } catch (e) {
            console.log("cannot change the torch", e);
        }
    }

    private stopSession(): void {
        // synchronous on purpose: a stop running in the background could complete after
        // the next startRunning and leave the camera off. Stopping is quick.
        if (this.session?.running) {
            this.session.stopRunning();
        }
    }
}

@NativeClass()
class CameraPreviewView extends UIView {
    private previewLayer: AVCaptureVideoPreviewLayer;

    setPreviewLayer(previewLayer: AVCaptureVideoPreviewLayer): void {
        this.previewLayer = previewLayer;
        this.clipsToBounds = true;
        this.backgroundColor = UIColor.blackColor;
        this.layer.addSublayer(previewLayer);
        this.setNeedsLayout();
    }

    layoutSubviews(): void {
        super.layoutSubviews();
        if (this.previewLayer) {
            this.previewLayer.frame = this.bounds;
            this.updateOrientation();
        }
    }

    didMoveToWindow(): void {
        super.didMoveToWindow();
        this.updateOrientation();
    }

    /**
     * Rotates the camera image to match the interface. The orientation is read from the window scene:
     * UIApplication.statusBarOrientation is not reliable since the app uses the scene lifecycle.
     */
    updateOrientation(): void {
        const connection = this.previewLayer?.connection;
        const orientation = this.window?.windowScene?.interfaceOrientation;
        if (connection == null || orientation == null) {
            return;
        }
        const angle = ROTATION_ANGLES[orientation];
        if (angle === undefined) {
            return;
        }
        if (typeof connection.isVideoRotationAngleSupported === "function") {
            // iOS 17+
            if (connection.isVideoRotationAngleSupported(angle) && connection.videoRotationAngle !== angle) {
                connection.videoRotationAngle = angle;
            }
        } else if (connection.supportsVideoOrientation) {
            // UIInterfaceOrientation and AVCaptureVideoOrientation share the same raw values
            connection.videoOrientation = orientation as number;
        }
    }
}

/** camera rotation (degrees) for each interface orientation */
const ROTATION_ANGLES: { [orientation: number]: number } = {
    [UIInterfaceOrientation.Portrait]: 90,
    [UIInterfaceOrientation.PortraitUpsideDown]: 270,
    [UIInterfaceOrientation.LandscapeRight]: 0,
    [UIInterfaceOrientation.LandscapeLeft]: 180,
};

@NativeClass()
class MetadataDelegate extends NSObject implements AVCaptureMetadataOutputObjectsDelegate {
    static ObjCProtocols = [AVCaptureMetadataOutputObjectsDelegate];

    private owner: WeakRef<QrScannerView>;

    static initWithOwner(owner: WeakRef<QrScannerView>): MetadataDelegate {
        const delegate = MetadataDelegate.new() as MetadataDelegate;
        delegate.owner = owner;
        return delegate;
    }

    captureOutputDidOutputMetadataObjectsFromConnection(output: AVCaptureOutput, metadataObjects: NSArray<AVMetadataObject>, connection: AVCaptureConnection): void {
        const owner = this.owner?.deref();
        if (owner == null) {
            return;
        }
        for (let i = 0; i < metadataObjects.count; i++) {
            const object = metadataObjects.objectAtIndex(i);
            if (object instanceof AVMetadataMachineReadableCodeObject && object.stringValue) {
                owner.codeRead(object.stringValue);
            }
        }
    }
}
