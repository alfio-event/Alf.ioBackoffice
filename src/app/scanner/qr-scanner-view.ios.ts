import {QrScannerViewBase, torchOnProperty} from "./qr-scanner-view.common";

export {ScannedEventData, ScannerErrorEventData, DEFAULT_COOLDOWN_MS} from "./qr-scanner-view.common";

export class QrScannerView extends QrScannerViewBase {
    nativeViewProtected: CameraPreviewView;

    private session: AVCaptureSession;
    private device: AVCaptureDevice;
    private delegate: MetadataDelegate;
    private orientationObserver: any;
    private sessionStartedObserver: any;
    private sessionErrorObserver: any;
    /**
     * Starts and stops the session one after the other, off the main thread (startRunning blocks until
     * the camera is ready). A stop queued while a start is in progress runs after it, so the camera is
     * never left on, and a stop never completes after a later start.
     */
    private sessionQueue: NSOperationQueue;
    /**
     * between onLoaded and onUnloaded: the queued stop may run a little after the view is unloaded,
     * and codes read meanwhile must not be reported
     */
    private active = false;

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
        this.sessionQueue = NSOperationQueue.new();
        this.sessionQueue.maxConcurrentOperationCount = 1;
        this.sessionQueue.qualityOfService = NSQualityOfService.UserInitiated;

        // the torch goes off with the camera: switch it back on when the session (re)starts
        this.sessionStartedObserver = NSNotificationCenter.defaultCenter.addObserverForNameObjectQueueUsingBlock(
            AVCaptureSessionDidStartRunningNotification, session, NSOperationQueue.mainQueue,
            () => this.applyTorch(this.torchOn));
        // e.g. the camera fails to start: show the error instead of a frozen preview
        this.sessionErrorObserver = NSNotificationCenter.defaultCenter.addObserverForNameObjectQueueUsingBlock(
            AVCaptureSessionRuntimeErrorNotification, session, NSOperationQueue.mainQueue, notification => {
                const error = notification.userInfo?.objectForKey(AVCaptureSessionErrorKey) as NSError;
                this.onError(error?.localizedDescription ?? "the camera stopped");
            });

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
        for (const observer of [this.orientationObserver, this.sessionStartedObserver, this.sessionErrorObserver]) {
            if (observer) {
                NSNotificationCenter.defaultCenter.removeObserver(observer);
            }
        }
        this.orientationObserver = null;
        this.sessionStartedObserver = null;
        this.sessionErrorObserver = null;
        // the queued stop keeps a reference to the session
        this.stopSession();
        this.session = null;
        this.sessionQueue = null;
        this.device = null;
        this.delegate = null;
        super.disposeNativeView();
    }

    onLoaded(): void {
        super.onLoaded();
        // the session is interrupted and resumed by iOS when the app goes to background and back
        // (startRunning does nothing if the session is already running)
        this.active = true;
        this.enqueue("startRunning");
    }

    onUnloaded(): void {
        this.active = false;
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
        if (!this.active) {
            return;
        }
        this.onCodeRead(text);
    }

    private applyTorch(on: boolean): void {
        if (!this.hasTorch() || !this.session?.running) {
            return;
        }
        const mode = on ? AVCaptureTorchMode.On : AVCaptureTorchMode.Off;
        if (!this.device.isTorchModeSupported(mode)) {
            return;
        }
        let locked = false;
        try {
            locked = this.device.lockForConfiguration();
            if (locked) {
                this.device.torchMode = mode;
            }
        } catch (e) {
            console.log("cannot change the torch", e);
        } finally {
            if (locked) {
                this.device.unlockForConfiguration();
            }
        }
    }

    private stopSession(): void {
        // not conditional on session.running: a start may still be in progress (stopRunning does nothing
        // if the session isn't running)
        this.enqueue("stopRunning");
    }

    private enqueue(selector: "startRunning" | "stopRunning"): void {
        if (this.session && this.sessionQueue) {
            // a native operation: no JavaScript runs on the queue's thread
            this.sessionQueue.addOperation(NSInvocationOperation.alloc().initWithTargetSelectorObject(this.session, selector, null));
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
