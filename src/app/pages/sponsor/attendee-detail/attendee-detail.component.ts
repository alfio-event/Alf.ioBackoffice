import {ChangeDetectionStrategy, Component, OnDestroy, OnInit} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {RouterExtensions} from '@nativescript/angular';
import {EventData, isIOS, Page, TextView} from '@nativescript/core';
import {SponsorScanService} from '~/app/shared/scan/sponsor-scan.service';
import {AccountService} from '~/app/shared/account/account.service';
import {LeadStatus, ScanStatus, SponsorScan} from '~/app/shared/scan/sponsor-scan';
import {appBarClassName} from "~/app/utils/systemUtils";

interface LeadOption {
    status: LeadStatus;
    label: string;
    description: string;
    /** Material Design Iconic Font, same icons as the scan list */
    icon: string;
}

const LEAD_OPTIONS: LeadOption[] = [
    {status: LeadStatus.COLD, label: "Cold", description: "Low interest", icon: String.fromCharCode(0xf163)},
    {status: LeadStatus.WARM, label: "Warm", description: "Moderate interest", icon: String.fromCharCode(0xf1d6)},
    {status: LeadStatus.HOT, label: "Hot", description: "High interest", icon: String.fromCharCode(0xf161)},
];

/** A collected lead: who it is, the interest level and free notes. Changes are saved when the page is left. */
@Component({
    selector: "attendee-detail-component",
    templateUrl: "./attendee-detail.html",
    styleUrls: ["./attendee-detail.scss"],
    standalone: false,
    changeDetection: ChangeDetectionStrategy.Eager,
})
export class AttendeeDetailComponent implements OnInit, OnDestroy {

    readonly leadOptions = LEAD_OPTIONS;
    readonly maxChars = 2000;
    isLoading = true;
    scan?: SponsorScan;
    private eventId: string;
    private initialNotes = "";
    private initialLeadStatus?: LeadStatus;

    constructor(private sponsorScanService: SponsorScanService,
                private route: ActivatedRoute,
                private accountService: AccountService,
                private routerExtensions: RouterExtensions,
                private page: Page) {
    }

    ngOnInit(): void {
        this.page.on(Page.navigatingFromEvent, this.save, this);
        const params = this.route.snapshot.params;
        this.eventId = params['eventId'];
        if (this.accountService.findAccountById(params['accountId']).isPresent()) {
            // the service's own object: edits apply to the stored scan, update() schedules the upload
            this.scan = this.sponsorScanService.loadInitial(this.eventId).find(s => s.code === params['code']);
            this.initialNotes = this.scan?.notes ?? "";
            this.initialLeadStatus = this.scan?.leadStatus;
        }
        this.isLoading = false;
    }

    ngOnDestroy(): void {
        this.page.off(Page.navigatingFromEvent, this.save, this);
    }

    get fullName(): string {
        return this.hasTicket ? this.scan.ticket.fullName : "Synchronizing…";
    }

    get category(): string | undefined {
        return this.hasTicket ? this.scan.ticket.categoryName : undefined;
    }

    get shortCode(): string {
        const uuid = this.hasTicket ? this.scan.ticket.uuid : this.scan.code;
        return uuid.slice(0, 8).toUpperCase();
    }

    get syncText(): string {
        switch (this.scan.status) {
            case ScanStatus.DONE:
                return "Synced";
            case ScanStatus.ERROR:
                return "Not synced yet";
            default:
                return "Waiting to sync";
        }
    }

    get syncClass(): string {
        return this.scan.status === ScanStatus.DONE ? "lead-sync-done" : "lead-sync-pending";
    }

    get selectedOption(): LeadOption | undefined {
        return LEAD_OPTIONS.find(o => o.status === this.scan.leadStatus);
    }

    get charCount(): number {
        return this.scan?.notes?.length ?? 0;
    }

    optionClass(option: LeadOption): string {
        const base = "lead-option lead-option-" + option.status.toLowerCase();
        return option.status === this.scan.leadStatus ? base + " lead-option-selected" : base;
    }

    onNotesLoaded(args: EventData): void {
        if (!isIOS) {
            return;
        }
        const textView = args.object as TextView;
        // the text set from code and the end of editing (which sets the text again)
        for (const eventName of ["textChange", TextView.blurEvent]) {
            textView.off(eventName, this.repaintNotesLater, this);
            textView.on(eventName, this.repaintNotesLater, this);
        }
        this.repaintNotesLater(args);
    }

    selectLeadStatus(status: LeadStatus): void {
        this.scan.leadStatus = status;
    }

    onBackTap(): void {
        this.routerExtensions.back();
    }

    private get hasTicket(): boolean {
        return this.scan.ticket != null && SponsorScanService.isNotTemporary(this.scan.ticket);
    }

    /**
     * iOS: NativeScript stores a text set from code (the saved notes) as attributed text without a colour, so
     * UIKit draws it black. On the first setup the text is even built after the colour has been applied
     * (TextBase.onResumeNativeUpdates). The native textColor then reports that black, so the colour is taken
     * from the style (the theme) and applied again once the text is in place.
     * Still the case in @nativescript/core 9.2.0-next.4; an older variant was NativeScript#8764.
     */
    private repaintNotesLater(args: EventData): void {
        // after the native text has been set: a text change is notified before that while updates are suspended,
        // and the end of editing sets the text after the blur event
        setTimeout(() => this.repaintNotes(args.object as TextView));
    }

    private repaintNotes(textView: TextView): void {
        const nativeView = textView.ios as UITextView;
        // empty: NativeScript shows the hint, in the placeholder colour
        if (nativeView == null || !textView.text) {
            return;
        }
        const color = textView.style.color?.ios ?? UIColor.labelColor;
        nativeView.textColor = null;
        nativeView.textColor = color;
    }

    private save(): void {
        if (this.scan == null) {
            return;
        }
        // update() marks the scan for upload again: only when something changed
        if ((this.scan.notes ?? "") !== this.initialNotes || this.scan.leadStatus !== this.initialLeadStatus) {
            this.sponsorScanService.update(this.eventId, this.scan);
            this.initialNotes = this.scan.notes ?? "";
            this.initialLeadStatus = this.scan.leadStatus;
        }
    }

    protected readonly appBarClassName = appBarClassName;
}
