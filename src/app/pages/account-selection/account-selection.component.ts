import {ChangeDetectionStrategy, Component, Inject, NgZone, OnInit, ViewContainerRef} from "@angular/core";
import {DEVICE, ModalDialogService, RouterExtensions} from "@nativescript/angular";
import {Account, AccountResponse, ScannedAccount} from "../../shared/account/account";
import {AccountService} from "../../shared/account/account.service";
import {FeedbackService} from "../../shared/notification/feedback.service";
import {AccountScanComponent} from "./account-scan.component";
import {ItemEventData, ObservableArray, Page} from "@nativescript/core";
import {OrientationService} from "~/app/shared/orientation.service";
import {Subscription} from "rxjs";
import {IDevice, platformNames} from "@nativescript/core/platform";
import {appBarClassName} from "~/app/utils/systemUtils";

@Component({
    selector: "account-selection",
    templateUrl: "./account-selection.html",
    styleUrls: ["./account-selection.scss"],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
    providers: [ModalDialogService],
})
export class AccountSelectionComponent implements OnInit {
    accounts: ObservableArray<Account> = new ObservableArray<Account>();
    isLoading: boolean;
    editModeEnabled: boolean = false;
    isIos: boolean;
    private orientationSubscription?: Subscription;

    constructor(private accountService: AccountService,
        private routerExtensions: RouterExtensions,
        private modalService: ModalDialogService,
        private vcRef: ViewContainerRef,
        private ngZone: NgZone,
        private feedbackService: FeedbackService,
        private orientationService: OrientationService,
        private page: Page,
        @Inject(DEVICE) device: IDevice) {
        this.isIos = device.os === platformNames.ios;
    }

    ngOnInit(): void {
        console.log("ngOnInit AccountSelection");
        const newLength = this.accounts.push(...this.accountService.getRegisteredAccounts());
        console.log("accounts", newLength);
        this.isLoading = false;
        this.page.on('navigatingTo', () => {
            if (this.orientationSubscription == null) {
                this.orientationSubscription = this.orientationService.orientationChange().subscribe(data => {
                    console.log('Orientation changed', data);
                    // orientation changed. Force re-rendering to avoid stale objects
                    // on screen
                    this.isLoading = true;
                    setTimeout(() => this.isLoading = false);
                });
            }
        });
        this.page.on('navigatingFrom', () => {
            this.orientationSubscription?.unsubscribe();
            this.orientationSubscription = null;
        });
    }

    get hasAccounts(): boolean {
        return this.accounts.length > 0;
    }

    requestQrScan(): void {
        if (this.editModeEnabled) {
            return;
        }
        this.modalService.showModal(AccountScanComponent, {
            viewContainerRef: this.vcRef,
            fullscreen: true,
            cancelable: true,
        }).then((account: ScannedAccount) => {
            if (account) {
                this.accountService.notifyAccountScan(account);
                this.registerNewAccount(account);
            }
        });
    }

    refreshAccounts(args: {object: {refreshing: boolean}}): void {
        this.accountService.refreshAccounts()
            .subscribe({
                next: result => {
                    if (result) {
                        this.accounts.splice(0, this.accounts.length, ...this.accountService.getRegisteredAccounts());
                    }
                    args.object.refreshing = false;
                },
                error: () => {
                    args.object.refreshing = false;
                }
            })
    }

    private registerNewAccount(account: ScannedAccount): void {
        try {
            this.isLoading = true;
            this.accountService.registerNewAccount(account)
                .subscribe({
                    next: resp => this.ngZone.run(() => {
                        this.processResponse(resp);
                    }),
                    error: (err: Error) => this.ngZone.run(() => {
                        console.log(err);
                        this.feedbackService.error(err.message);
                        this.isLoading = false;
                    })
                });
        } catch (e) {
            console.log("error", e);
            this.feedbackService.error('Cannot register a new Account. Please re-scan the QR-Code(s).');
            this.isLoading = false;
        }
    }

    select(account: Account, index: number): void {
        if (this.editModeEnabled) {
            // deleting the element
            const accountToDelete = this.accounts.getItem(index);
            this.accountService.deleteAccount(accountToDelete);
            this.accounts.splice(index, 1);
            this.editModeEnabled = false;
        } else {
            this.routerExtensions.navigate(['/manage-account/', account.getKey()]);
        }
    }

    private processResponse(accountResponse: AccountResponse) {
        console.log("success!");
        if (!accountResponse.isExisting()) {
            console.log("pushing itemResult");
            this.accounts.push(accountResponse.getAccount());
            console.log("done. current list size: " + this.accounts.length);
        }
        this.isLoading = false;
    }

    get itemLayout(): string {
        return this.editModeEnabled ? "60, *" : "40, *, 35";
    }

    toggleEditMode(): void {
        this.editModeEnabled = !this.editModeEnabled;
    }

    toggleLongPress() {
        if (!this.isIos) {
            this.toggleEditMode();
        }
    }

    protected readonly appBarClassName = appBarClassName;
}
