import {NgModule, NO_ERRORS_SCHEMA} from "@angular/core";
import {NativeScriptCommonModule, registerElement} from "@nativescript/angular";
import {QrScannerView} from "./qr-scanner-view";
import {ScannerLayoutComponent} from "./layout/scanner-layout.component";

registerElement("QrScannerView", () => QrScannerView);

@NgModule({
    schemas: [NO_ERRORS_SCHEMA],
    imports: [NativeScriptCommonModule],
    declarations: [ScannerLayoutComponent],
    exports: [ScannerLayoutComponent],
})
export class ScannerModule {
}
