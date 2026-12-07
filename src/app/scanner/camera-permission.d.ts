/**
 * Asks for the camera permission if it hasn't been asked yet.
 * Resolves to true if the camera can be used.
 */
export declare function requestCameraPermission(): Promise<boolean>;

/** Whether the camera can be used, without asking for the permission. */
export declare function hasCameraPermission(): boolean;

/** Opens this app's page in the system settings, where the camera permission can be granted. */
export declare function openAppSettings(): void;
