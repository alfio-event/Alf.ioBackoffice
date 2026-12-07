import {AndroidActivityRequestPermissionsEventData, AndroidApplication, Application, Utils} from "@nativescript/core";

const CAMERA = android.Manifest.permission.CAMERA;
const REQUEST_CODE = 4242;

export function hasCameraPermission(): boolean {
    const context = Utils.android.getApplicationContext() as android.content.Context;
    return context.checkSelfPermission(CAMERA) === android.content.pm.PackageManager.PERMISSION_GRANTED;
}

export function requestCameraPermission(): Promise<boolean> {
    if (hasCameraPermission()) {
        return Promise.resolve(true);
    }
    const activity = Application.android.foregroundActivity || Application.android.startActivity;
    if (activity == null) {
        return Promise.resolve(false);
    }
    return new Promise(resolve => {
        const onResult = (args: AndroidActivityRequestPermissionsEventData) => {
            if (args.requestCode !== REQUEST_CODE) {
                return;
            }
            Application.android.off(AndroidApplication.activityRequestPermissionsEvent, onResult);
            // the request is answered: ask the system for the current state instead of reading the native result arrays
            resolve(hasCameraPermission());
        };
        Application.android.on(AndroidApplication.activityRequestPermissionsEvent, onResult);
        // once denied permanently, Android answers immediately with "denied"
        const permissions = Array.create(java.lang.String, 1);
        permissions[0] = CAMERA;
        activity.requestPermissions(permissions, REQUEST_CODE);
    });
}

export function openAppSettings(): void {
    const context = Utils.android.getApplicationContext() as android.content.Context;
    const intent = new android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
    intent.setData(android.net.Uri.fromParts("package", context.getPackageName(), null));
    intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
    context.startActivity(intent);
}
