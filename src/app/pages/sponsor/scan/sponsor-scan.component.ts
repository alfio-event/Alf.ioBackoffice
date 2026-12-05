import {ChangeDetectionStrategy, Component, OnInit} from "@angular/core";
import {ActivatedRoute} from "@angular/router";
import {RouterExtensions} from "@nativescript/angular";
import {AccountService} from "~/app/shared/account/account.service";
import {Account, EventConfiguration, supportsAttendeesSearch} from "~/app/shared/account/account";
import {SponsorScanService} from "~/app/shared/scan/sponsor-scan.service";
import {cleanSponsorScan, LabelLayout, ScanResult} from "~/app/shared/scan/sponsor-scan";
import {VibrateService} from "~/app/shared/notification/vibrate.service";
import {
    initialSponsorPanelState,
    SponsorPanelEntry,
    SponsorPanelState,
    sponsorPanelReducer,
    SponsorScanOutcome
} from "~/app/scanner/logic/sponsor-panel-state";
import {appBarClassName} from "~/app/utils/systemUtils";

/** Continuous badge scanning: each scan is recorded and shown next to the camera. */
@Component({
    selector: "sponsor-scan",
    templateUrl: "./sponsor-scan.html",
    styleUrls: ["./sponsor-scan.scss"],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
})
export class SponsorScanComponent implements OnInit {

    account: Account;
    event: EventConfiguration;
    state: SponsorPanelState = initialSponsorPanelState;
    /** codes are read only once the label layout (if the event has one) is known */
    waitingForLabelLayout = false;
    private labelLayout?: LabelLayout;

    constructor(private route: ActivatedRoute,
                private routerExtensions: RouterExtensions,
                private accountService: AccountService,
                private sponsorScanService: SponsorScanService,
                private vibrateService: VibrateService) {
    }

    ngOnInit(): void {
        const params = this.route.snapshot.params;
        this.accountService.findAccountById(params["accountId"]).ifPresent(account => {
            this.account = account;
            this.event = account.configurations.filter(c => c.key === params["eventId"])[0];
            if (this.event && supportsAttendeesSearch(this.event)) {
                // a badge may carry extra info after the ticket code: the layout says how to strip it
                this.labelLayout = this.sponsorScanService.savedLabelLayout(this.event.key, account);
                this.waitingForLabelLayout = this.labelLayout == null;
                this.sponsorScanService.loadLabelLayout(this.event.key, account).subscribe({
                    next: labelLayout => this.labelLayout = labelLayout ?? this.labelLayout,
                    complete: () => this.waitingForLabelLayout = false,
                    error: () => this.waitingForLabelLayout = false,
                });
            }
        });
    }

    onBackTap(): void {
        this.routerExtensions.back();
    }

    onScanned(code: string): void {
        if (this.event == null || this.waitingForLabelLayout) {
            return;
        }
        const ticketCode = cleanSponsorScan(code, this.labelLayout);
        const result = this.sponsorScanService.scan(this.event.key, this.account, ticketCode, code, this.labelLayout);
        this.state = sponsorPanelReducer(this.state, {code: ticketCode, outcome: result as SponsorScanOutcome, at: Date.now()});
        switch (result) {
            case ScanResult.OK:
                this.vibrateService.success();
                break;
            case ScanResult.DUPLICATE:
                this.vibrateService.warning();
                break;
            default:
                this.vibrateService.error();
        }
    }

    describe(entry: SponsorPanelEntry): string {
        return OUTCOME_DESCRIPTIONS[entry.outcome];
    }

    outcomeClass(entry: SponsorPanelEntry): string {
        return "sponsor-scan-" + entry.outcome.toLowerCase();
    }

    protected readonly appBarClassName = appBarClassName;
}

const OUTCOME_DESCRIPTIONS: { [outcome in SponsorScanOutcome]: string } = {
    OK: "Scan successful!",
    DUPLICATE: "Already scanned",
    INVALID: "Invalid code",
};
