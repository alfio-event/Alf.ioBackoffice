import {ChangeDetectionStrategy, Component, ElementRef, NgZone, OnDestroy, OnInit, ViewChild} from "@angular/core";
import {ActivatedRoute} from "@angular/router";
import {RouterExtensions} from "@nativescript/angular";
import {Application, ItemEventData, ListView, Page} from "@nativescript/core";
import {Subscription} from "rxjs";
import {AccountService} from "~/app/shared/account/account.service";
import {Account, EventConfiguration, supportsAttendeesSearch} from "~/app/shared/account/account";
import {SponsorScanService} from "~/app/shared/scan/sponsor-scan.service";
import {cleanSponsorScan, LabelLayout, ScanResult, SponsorScan} from "~/app/shared/scan/sponsor-scan";
import {VibrateService} from "~/app/shared/notification/vibrate.service";
import {
    highlightedCode,
    initialSponsorPanelState,
    newestFirst,
    SponsorPanelState,
    sponsorPanelReducer,
    SponsorScanOutcome,
    SponsorStatusLine,
    statusLine
} from "~/app/scanner/logic/sponsor-panel-state";
import {appBarClassName} from "~/app/utils/systemUtils";

/**
 * Continuous badge scanning. The panel lists the event's scans as stored by SponsorScanService (the same
 * list as the event detail page, so names appear once synced), with the latest scan marked.
 */
@Component({
    selector: "sponsor-scan",
    templateUrl: "./sponsor-scan.html",
    styleUrls: ["./sponsor-scan.scss"],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
})
export class SponsorScanComponent implements OnInit, OnDestroy {

    account: Account;
    event: EventConfiguration;
    state: SponsorPanelState = initialSponsorPanelState;
    /** the event's scans, newest first */
    scans: SponsorScan[] = [];
    /** codes are read only once the label layout (if the event has one) is known */
    waitingForLabelLayout = false;
    private labelLayout?: LabelLayout;
    private scansSubscription?: Subscription;

    @ViewChild("scanList", {static: false})
    private scanList?: ElementRef<ListView>;

    constructor(private route: ActivatedRoute,
                private routerExtensions: RouterExtensions,
                private accountService: AccountService,
                private sponsorScanService: SponsorScanService,
                private vibrateService: VibrateService,
                private page: Page,
                private ngZone: NgZone) {
    }

    ngOnInit(): void {
        // back from attendee detail: on Android the list may not show the edited notes otherwise
        this.page.on(Page.navigatedToEvent, this.refreshList, this);
        const params = this.route.snapshot.params;
        this.accountService.findAccountById(params["accountId"]).ifPresent(account => {
            this.account = account;
            this.event = account.configurations.filter(c => c.key === params["eventId"])[0];
            if (this.event == null) {
                return;
            }
            // the event detail page (under this one) owns the sync loop: only listen to it here
            this.scans = newestFirst(this.sponsorScanService.loadInitial(this.event.key));
            this.scansSubscription = this.sponsorScanService.getForEvent(this.event.key, account)
                .subscribe(list => this.ngZone.run(() => this.scans = newestFirst(list)));
            if (supportsAttendeesSearch(this.event)) {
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

    ngOnDestroy(): void {
        this.page.off(Page.navigatedToEvent, this.refreshList, this);
        this.scansSubscription?.unsubscribe();
    }

    onBackTap(): void {
        this.routerExtensions.back();
    }

    onScanned(code: string): void {
        if (this.event == null || this.waitingForLabelLayout) {
            return;
        }
        const ticketCode = cleanSponsorScan(code, this.labelLayout);
        // an accepted scan is emitted by the service right away, adding its row to `scans`
        const result = this.sponsorScanService.scan(this.event.key, this.account, ticketCode, code, this.labelLayout);
        this.state = sponsorPanelReducer(this.state, {code: ticketCode, outcome: result as SponsorScanOutcome, at: Date.now()});
        this.scrollToHighlighted();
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

    get status(): SponsorStatusLine {
        return statusLine(this.state);
    }

    /** row class: the latest scan is framed in the colour of its outcome */
    rowClass(scan: SponsorScan): string {
        if (scan.code !== highlightedCode(this.state)) {
            return "sponsor-scan-row";
        }
        return "sponsor-scan-row sponsor-scan-row-latest sponsor-scan-row-" + this.status.kind;
    }

    select(args: ItemEventData): void {
        const scan = this.scans[args.index];
        if (scan?.code != null) {
            // Back from attendee detail pops to this page, so the camera is shown again
            this.routerExtensions.navigate(["/attendee-detail/", this.account.getKey(), this.event.key, scan.code]);
        }
    }

    private scrollToHighlighted(): void {
        const code = highlightedCode(this.state);
        const index = this.scans.findIndex(s => s.code === code);
        if (index >= 0) {
            // after the list has been bound to the new scan
            setTimeout(() => this.scanList?.nativeElement?.scrollToIndex(index));
        }
    }

    private refreshList(): void {
        if (Application.android && this.scanList != null) {
            setTimeout(() => this.scanList?.nativeElement?.refresh());
        }
    }

    protected readonly appBarClassName = appBarClassName;
}
