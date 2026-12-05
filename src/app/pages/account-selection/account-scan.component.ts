import {ChangeDetectionStrategy, Component} from "@angular/core";
import {ModalDialogParams} from "@nativescript/angular";
import {parseScannedAccount, ScannedAccount} from "~/app/shared/account/account";
import {VibrateService} from "~/app/shared/notification/vibrate.service";

/**
 * Modal scanner for an account QR code. Closes with the scanned account,
 * or with nothing when the user taps Close.
 */
@Component({
    selector: "account-scan",
    templateUrl: "./account-scan.html",
    styleUrls: ["./account-scan.scss"],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
})
export class AccountScanComponent {

    error?: string;
    private done = false;

    constructor(private params: ModalDialogParams,
                private vibrateService: VibrateService) {
    }

    onScanned(text: string): void {
        if (this.done) {
            return;
        }
        const account = parseScannedAccount(text);
        if (account.isPresent()) {
            this.done = true;
            this.vibrateService.success();
            this.params.closeCallback(account.value);
        } else {
            this.vibrateService.error();
            this.error = "This is not an account QR code. Please scan the QR code of an account.";
        }
    }

    close(): void {
        this.done = true;
        this.params.closeCallback(null as ScannedAccount);
    }
}
