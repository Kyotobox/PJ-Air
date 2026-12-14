"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.XeroTestingOnlyGuard = void 0;
const common_1 = require("@nestjs/common");
let XeroTestingOnlyGuard = class XeroTestingOnlyGuard {
    canActivate(_context) {
        if (process.env.ENABLE_XERO_INTEGRATION !== 'true') {
            throw new common_1.ForbiddenException('Xero integration is disabled in this environment (testing-only).');
        }
        return true;
    }
};
exports.XeroTestingOnlyGuard = XeroTestingOnlyGuard;
exports.XeroTestingOnlyGuard = XeroTestingOnlyGuard = __decorate([
    (0, common_1.Injectable)()
], XeroTestingOnlyGuard);
//# sourceMappingURL=xero-testing-only.guard.js.map