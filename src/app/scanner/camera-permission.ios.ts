import {Utils} from "@nativescript/core";

export function requestCameraPermission(): Promise<boolean> {
    switch (AVCaptureDevice.authorizationStatusForMediaType(AVMediaTypeVideo)) {
        case AVAuthorizationStatus.Authorized:
            return Promise.resolve(true);
        case AVAuthorizationStatus.NotDetermined:
            return new Promise(resolve =>
                AVCaptureDevice.requestAccessForMediaTypeCompletionHandler(AVMediaTypeVideo,
                    granted => Utils.executeOnMainThread(() => resolve(granted))));
        default:
            // Denied or Restricted: only the Settings app can change it
            return Promise.resolve(false);
    }
}

export function hasCameraPermission(): boolean {
    return AVCaptureDevice.authorizationStatusForMediaType(AVMediaTypeVideo) === AVAuthorizationStatus.Authorized;
}

export function openAppSettings(): void {
    UIApplication.sharedApplication.openURLOptionsCompletionHandler(
        NSURL.URLWithString(UIApplicationOpenSettingsURLString), NSDictionary.dictionary(), null);
}
