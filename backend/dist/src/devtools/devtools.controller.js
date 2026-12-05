"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DevtoolsController = void 0;
const common_1 = require("@nestjs/common");
const auth_guard_1 = require("../auth/auth.guard");
const roles_guard_1 = require("../auth/roles.guard");
const roles_decorator_1 = require("../auth/roles.decorator");
const devtools_service_1 = require("./devtools.service");
let DevtoolsController = class DevtoolsController {
    devtoolsService;
    constructor(devtoolsService) {
        this.devtoolsService = devtoolsService;
    }
    assertNotProduction() {
        if (process.env.NODE_ENV === 'production') {
            throw new common_1.ForbiddenException('Devtools endpoints are disabled in production');
        }
    }
    async seed() {
        this.assertNotProduction();
        return this.devtoolsService.seedProducts();
    }
    async seedAdmin() {
        this.assertNotProduction();
        return this.devtoolsService.seedAdmin();
    }
    async seedReports() {
        this.assertNotProduction();
        return this.devtoolsService.seedReports();
    }
};
exports.DevtoolsController = DevtoolsController;
__decorate([
    (0, common_1.Post)('seed'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DevtoolsController.prototype, "seed", null);
__decorate([
    (0, common_1.Post)('seed-admin'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DevtoolsController.prototype, "seedAdmin", null);
__decorate([
    (0, common_1.Post)('seed-reports'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], DevtoolsController.prototype, "seedReports", null);
exports.DevtoolsController = DevtoolsController = __decorate([
    (0, common_1.Controller)('devtools'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard, roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('admin'),
    __metadata("design:paramtypes", [devtools_service_1.DevtoolsService])
], DevtoolsController);
//# sourceMappingURL=devtools.controller.js.map