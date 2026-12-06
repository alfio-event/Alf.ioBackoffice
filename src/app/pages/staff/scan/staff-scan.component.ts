import {ChangeDetectionStrategy, Component, NgZone, OnDestroy, OnInit} from "@angular/core";
import {ActivatedRoute} from "@angular/router";
import {RouterExtensions} from "@nativescript/angular";
import {Observable, Subscription} from "rxjs";
import {timeout} from "rxjs/operators";
import {AccountService} from "~/app/shared/account/account.service";
import {ScanService} from "~/app/shared/scan/scan.service";
import {Account, EventConfiguration} from "~/app/shared/account/account";
import {TicketAndCheckInResult, UnexpectedError} from "~/app/shared/scan/scan-common";
import {VibrateService} from "~/app/shared/notification/vibrate.service";
import {
    CheckedInEntry,
    initialStaffPanelState,
    isSuccess,
    previousScans,
    StaffPanelEvent,
    StaffPanelState,
    staffPanelReducer
} from "~/app/scanner/logic/staff-panel-state";
import {SplitDirection} from "~/app/scanner/logic/split-direction";
import {ContentFit, nextPanelSize, PanelSize} from "~/app/scanner/logic/panel-size";
import {appBarClassName} from "~/app/utils/systemUtils";

/** a check-in that takes longer is reported as an error, so scanning can resume */
const CHECK_IN_TIMEOUT_MS = 15_000;

/** Continuous check-in: every ticket scanned is checked in, and the result is shown next to the camera. */
@Component({
    selector: "staff-scan",
    providers: [AccountService, ScanService],
    templateUrl: "./staff-scan.html",
    styleUrls: ["./staff-scan.scss"],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
})
export class StaffScanComponent implements OnInit, OnDestroy {

    account: Account;
    event: EventConfiguration;
    state: StaffPanelState = initialStaffPanelState;
    /** camera and panel side by side (tablets in landscape): the previous scans get their own scrollable column */
    expanded = false;
    /** successful check-ins before the current one */
    previous: CheckedInEntry[] = [];
    /** stacked layout: the panel grows when the result doesn't fit */
    panelSize: PanelSize = "normal";
    /** height of the result area last measured with the normal panel */
    private normalViewport?: number;
    private request?: Subscription;

    constructor(private route: ActivatedRoute,
                private routerExtensions: RouterExtensions,
                private accountService: AccountService,
                private scanService: ScanService,
                private vibrateService: VibrateService,
                private ngZone: NgZone) {
    }

    ngOnInit(): void {
        const params = this.route.snapshot.params;
        this.accountService.findAccountById(params["accountId"]).ifPresent(account => {
            this.account = account;
            this.event = account.configurations.filter(c => c.key === params["eventId"])[0];
        });
    }

    ngOnDestroy(): void {
        this.request?.unsubscribe();
    }

    onBackTap(): void {
        this.routerExtensions.back();
    }

    onDirectionChange(direction: SplitDirection): void {
        this.expanded = direction === "columns";
        this.previous = previousScans(this.state, this.expanded);
    }

    onResultFit(fit: ContentFit): void {
        if (this.expanded) {
            return;
        }
        if (this.panelSize === "normal") {
            this.normalViewport = fit.viewport;
        }
        this.panelSize = nextPanelSize(this.panelSize, fit, this.normalViewport);
    }

    onScanned(code: string): void {
        if (!this.state.scanning || this.event == null) {
            return;
        }
        this.dispatch({type: "scanned", code});
        this.handle(this.scanService.checkIn(this.event.key, this.account, code));
    }

    confirmPayment(): void {
        this.dispatch({type: "paymentConfirmationStarted"});
        this.handle(this.scanService.confirmPayment(this.event.key, this.account, this.state.code));
    }

    dismiss(): void {
        this.dispatch({type: "dismissed"});
    }

    private handle(request: Observable<TicketAndCheckInResult>): void {
        this.request?.unsubscribe();
        this.request = request.pipe(timeout(CHECK_IN_TIMEOUT_MS)).subscribe({
            next: result => this.completed(result),
            // ScanService reports a known failure as a TicketAndCheckInResult
            error: err => this.completed(err instanceof TicketAndCheckInResult ? err : new UnexpectedError(err)),
        });
    }

    private completed(result: TicketAndCheckInResult): void {
        this.ngZone.run(() => {
            this.dispatch({type: "checkInCompleted", result});
            if (isSuccess(result)) {
                this.vibrateService.success();
            } else {
                this.vibrateService.error();
            }
        });
    }

    private dispatch(event: StaffPanelEvent): void {
        this.state = staffPanelReducer(this.state, event);
        this.previous = previousScans(this.state, this.expanded);
        if (this.state.result == null && !this.state.checkingIn) {
            // back to the scan prompt: the camera gets its space back
            this.panelSize = "normal";
        }
    }

    protected readonly appBarClassName = appBarClassName;
}
