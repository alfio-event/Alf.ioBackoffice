// Minimal typings for com.journeyapps:zxing-android-embedded (see App_Resources/Android/app.gradle).
// Only the API used by src/app/scanner/qr-scanner-view.android.ts is declared here.

declare namespace com {
    namespace google {
        namespace zxing {
            class BarcodeFormat extends java.lang.Enum<com.google.zxing.BarcodeFormat> {
                static QR_CODE: com.google.zxing.BarcodeFormat;
            }

            class ResultPoint extends java.lang.Object {
                getX(): number;
                getY(): number;
            }
        }
    }

    namespace journeyapps {
        namespace barcodescanner {
            interface DecoderFactory {
            }

            class DefaultDecoderFactory extends java.lang.Object implements DecoderFactory {
                constructor();
                constructor(decodeFormats: java.util.Collection<com.google.zxing.BarcodeFormat>);
            }

            class BarcodeResult extends java.lang.Object {
                getText(): string;
                getBarcodeFormat(): com.google.zxing.BarcodeFormat;
            }

            class BarcodeCallback extends java.lang.Object {
                constructor(implementation: {
                    barcodeResult(result: com.journeyapps.barcodescanner.BarcodeResult): void;
                    possibleResultPoints(resultPoints: java.util.List<com.google.zxing.ResultPoint>): void;
                });
                barcodeResult(result: com.journeyapps.barcodescanner.BarcodeResult): void;
                possibleResultPoints(resultPoints: java.util.List<com.google.zxing.ResultPoint>): void;
            }

            class CameraPreview extends android.view.ViewGroup {
                constructor(context: android.content.Context);
                setPreviewScalingStrategy(strategy: com.journeyapps.barcodescanner.camera.PreviewScalingStrategy): void;
                setMarginFraction(marginFraction: number): void;
                setTorch(on: boolean): void;
                addStateListener(listener: com.journeyapps.barcodescanner.CameraPreview.StateListener): void;
                resume(): void;
                pause(): void;
                isPreviewActive(): boolean;
            }

            namespace CameraPreview {
                class StateListener extends java.lang.Object {
                    constructor(implementation: {
                        previewSized(): void;
                        previewStarted(): void;
                        previewStopped(): void;
                        cameraError(error: java.lang.Exception): void;
                        cameraClosed(): void;
                    });
                    previewSized(): void;
                    previewStarted(): void;
                    previewStopped(): void;
                    cameraError(error: java.lang.Exception): void;
                    cameraClosed(): void;
                }
            }

            class BarcodeView extends com.journeyapps.barcodescanner.CameraPreview {
                constructor(context: android.content.Context);
                setDecoderFactory(decoderFactory: com.journeyapps.barcodescanner.DecoderFactory): void;
                decodeContinuous(callback: com.journeyapps.barcodescanner.BarcodeCallback): void;
                decodeSingle(callback: com.journeyapps.barcodescanner.BarcodeCallback): void;
                stopDecoding(): void;
            }

            namespace camera {
                abstract class PreviewScalingStrategy extends java.lang.Object {
                }

                class CenterCropStrategy extends com.journeyapps.barcodescanner.camera.PreviewScalingStrategy {
                    constructor();
                }
            }
        }
    }
}
