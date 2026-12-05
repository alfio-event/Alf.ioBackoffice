import { EventHeaderComponent } from './pages/event-header/event-header.component';
import { NgModule, NO_ERRORS_SCHEMA } from "@angular/core";
import {
    NativeScriptFormsModule,
    NativeScriptAnimationsModule,
    NativeScriptHttpClientModule,
    NativeScriptModule,
    NativeScriptRouterModule,
    registerElement
} from "@nativescript/angular";
import { AccountModule } from "./shared/account/account.module";
import { AppComponent } from "./app.component";
import { routes, navigatableComponents } from "./app.routing";
import { CurrencyPipe } from "@angular/common";
import { StatisticsModule } from './shared/statistics/statistics.module';
import { CheckInStatsComponent } from './pages/checkin-stats/checkin-stats.component';
import { StorageModule } from './shared/storage/storage.module';
import { VibrateService } from './shared/notification/vibrate.service';
import { FeedbackService } from './shared/notification/feedback.service';
import { IfAndroidDirective, IfIosDirective } from './utils/if-platform.directive';
import { SponsorModule } from './shared/scan/sponsor.module';
import { SponsorScanBadgeComponent } from './pages/sponsor-scan-badge/sponsor-scan-badge.component';
import { NativeScriptUIDataFormModule } from "nativescript-ui-dataform/angular";
import { OrientationService } from './shared/orientation.service';
import { SearchAttendeesResultComponent } from './pages/staff/search-attendees/search-attendees-result.component';
import { AttendeeDetailComponent } from "~/app/pages/staff/attendee-detail/attendee-detail.component";
import { PullToRefresh } from "@nativescript-community/ui-pulltorefresh";
import {NativeScriptUIListViewModule} from "nativescript-ui-listview/angular";
import { ScannerModule } from "./scanner/scanner.module";
import { AccountScanComponent } from "./pages/account-selection/account-scan.component";
import { CheckInResultComponent } from "./pages/staff/check-in-result/check-in-result.component";

registerElement("PullToRefresh", () => PullToRefresh);

@NgModule({
    schemas: [NO_ERRORS_SCHEMA],
    imports: [
        NativeScriptModule,
        NativeScriptFormsModule,
        NativeScriptRouterModule,
        NativeScriptRouterModule.forRoot(routes),
        NativeScriptAnimationsModule,
        NativeScriptHttpClientModule,
        NativeScriptUIListViewModule,
        NativeScriptUIDataFormModule,
        AccountModule,
        StatisticsModule,
        StorageModule,
        SponsorModule,
        ScannerModule
    ],
    declarations: [
        AppComponent,
        EventHeaderComponent,
        CheckInStatsComponent,
        IfAndroidDirective,
        IfIosDirective,
        SponsorScanBadgeComponent,
        SearchAttendeesResultComponent,
        AttendeeDetailComponent,
        AccountScanComponent,
        CheckInResultComponent,
        ...navigatableComponents
    ],
    providers: [
        CurrencyPipe,
        VibrateService,
        FeedbackService,
        OrientationService
    ],
    bootstrap: [AppComponent]
})
export class AppModule {}
