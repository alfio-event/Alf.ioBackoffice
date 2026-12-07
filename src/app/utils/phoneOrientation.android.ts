import {AndroidActivityBundleEventData, AndroidApplication, Application, Device} from "@nativescript/core";

export function lockPhonesToPortrait(): void {
    Application.android.on(AndroidApplication.activityCreatedEvent, (args: AndroidActivityBundleEventData) => {
        // deviceType is "Tablet" when the smallest screen width is at least 600dp
        if (Device.deviceType !== "Tablet") {
            args.activity.setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        }
    });
}
