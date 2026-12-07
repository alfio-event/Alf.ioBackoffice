import { AccountSelectionComponent } from "./pages/account-selection/account-selection.component";
import { AccountManageComponent } from "./pages/account-manage/account-manage.component";
import { SponsorEventDetailComponent } from "./pages/sponsor/event-detail/event-detail.component";
import { StaffEventDetailComponent } from "./pages/staff/event-detail/event-detail.component";
import { AttendeeDetailComponent } from "./pages/sponsor/attendee-detail/attendee-detail.component";
import { SearchAttendeesComponent } from "./pages/staff/search-attendees/search-attendees.component";
import { StaffScanComponent } from "./pages/staff/scan/staff-scan.component";
import { SponsorScanComponent } from "./pages/sponsor/scan/sponsor-scan.component";


export const routes = [
  { path: "", component: AccountSelectionComponent },
  { path: "manage-account/:accountId", component: AccountManageComponent },
  { path: "event-detail/:accountId/SPONSOR/:eventId", component: SponsorEventDetailComponent },
  { path: "event-detail/:accountId/SPONSOR/:eventId/scan", component: SponsorScanComponent },
  { path: "attendee-detail/:accountId/:eventId/:code", component: AttendeeDetailComponent },
  { path: "event-detail/:accountId/STAFF/:eventId", component: StaffEventDetailComponent },
  { path: "event-detail/:accountId/STAFF/:eventId/search", component: SearchAttendeesComponent },
  { path: "event-detail/:accountId/STAFF/:eventId/scan", component: StaffScanComponent }
];

export const navigatableComponents = [
  AccountSelectionComponent,
  AccountManageComponent,
  SponsorEventDetailComponent,
  StaffEventDetailComponent,
  AttendeeDetailComponent,
  SearchAttendeesComponent,
  StaffScanComponent,
  SponsorScanComponent
];
