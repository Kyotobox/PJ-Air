"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AddressesController = exports.addressImageUploadOptions = exports.ALLOWED_IMAGE_MIME_TYPES = exports.ALLOWED_IMAGE_EXTENSIONS = exports.MAX_ADDRESS_IMAGE_SIZE = void 0;
exports.addressImageFileFilter = addressImageFileFilter;
exports.isValidImageMagicBytes = isValidImageMagicBytes;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const crypto_1 = require("crypto");
const path_1 = require("path");
const fs = __importStar(require("fs"));
const config_1 = require("../config");
const addresses_service_1 = require("./addresses.service");
const address_validation_service_1 = require("./address-validation.service");
const facade_vision_service_1 = require("./facade-vision.service");
const auth_guard_1 = require("../auth/auth.guard");
const resource_ownership_guard_1 = require("../auth/resource-ownership.guard");
exports.MAX_ADDRESS_IMAGE_SIZE = 5 * 1024 * 1024;
exports.ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
exports.ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
function addressImageFileFilter(_req, file, cb) {
    const ext = (0, path_1.extname)(file.originalname).toLowerCase();
    const mime = file.mimetype;
    if (!exports.ALLOWED_IMAGE_EXTENSIONS.includes(ext) || !exports.ALLOWED_IMAGE_MIME_TYPES.includes(mime)) {
        return cb(new common_1.BadRequestException('Only image files (.jpg, .jpeg, .png, .webp, .gif) are allowed'), false);
    }
    cb(null, true);
}
function isValidImageMagicBytes(buffer) {
    if (!buffer || buffer.length < 3) {
        return false;
    }
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return true;
    }
    if (buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a) {
        return true;
    }
    if (buffer.length >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP') {
        return true;
    }
    if (buffer.length >= 6 &&
        (buffer.toString('ascii', 0, 6) === 'GIF87a' || buffer.toString('ascii', 0, 6) === 'GIF89a')) {
        return true;
    }
    return false;
}
exports.addressImageUploadOptions = {
    storage: (0, multer_1.diskStorage)({
        destination: (_req, _file, cb) => {
            const uploadPath = (0, path_1.join)((0, path_1.resolve)(config_1.UPLOAD_PATH), 'addresses');
            if (!fs.existsSync(uploadPath)) {
                fs.mkdirSync(uploadPath, { recursive: true });
            }
            cb(null, uploadPath);
        },
        filename: (_req, file, cb) => {
            cb(null, `${(0, crypto_1.randomUUID)()}${(0, path_1.extname)(file.originalname).toLowerCase()}`);
        },
    }),
    limits: {
        fileSize: exports.MAX_ADDRESS_IMAGE_SIZE,
    },
    fileFilter: addressImageFileFilter,
};
let AddressesController = class AddressesController {
    addressesService;
    addressValidationService;
    facadeVisionService;
    constructor(addressesService, addressValidationService, facadeVisionService) {
        this.addressesService = addressesService;
        this.addressValidationService = addressValidationService;
        this.facadeVisionService = facadeVisionService;
    }
    validateUploadedImage(file) {
        if (!file) {
            throw new common_1.BadRequestException('No file uploaded or file type not allowed');
        }
        let header = null;
        if (file.buffer && file.buffer.length > 0) {
            header = file.buffer.subarray(0, 12);
        }
        else if (file.path && fs.existsSync(file.path)) {
            const fd = fs.openSync(file.path, 'r');
            try {
                const buf = Buffer.alloc(12);
                const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
                header = buf.subarray(0, bytesRead);
            }
            finally {
                fs.closeSync(fd);
            }
        }
        if (!header || !isValidImageMagicBytes(header)) {
            if (file.path && fs.existsSync(file.path)) {
                try {
                    fs.unlinkSync(file.path);
                }
                catch {
                }
            }
            throw new common_1.BadRequestException('Invalid image file signature (magic bytes mismatch)');
        }
        return { url: `/uploads/addresses/${file.filename}` };
    }
    async uploadPhoto(file) {
        return this.validateUploadedImage(file);
    }
    async uploadFacade(file) {
        return this.validateUploadedImage(file);
    }
    async validateFacade(file, body) {
        if (!this.facadeVisionService) {
            return {
                success: true,
                isValid: true,
                category: 'STOREFRONT',
                confidence: 0.5,
                status: 'PENDING_AUDIT',
                message: 'Servicio de visión no configurado, encolado para auditoría manual.',
            };
        }
        let buffer = null;
        let mimeType = 'image/jpeg';
        if (file && file.buffer) {
            buffer = file.buffer;
            mimeType = file.mimetype || 'image/jpeg';
        }
        else if (body?.image_url) {
            const resolved = this.facadeVisionService.resolveBufferFromUrlOrPath(body.image_url);
            buffer = resolved.buffer;
            mimeType = resolved.mimeType;
        }
        else if (body?.file_base64) {
            const resolved = this.facadeVisionService.resolveBufferFromUrlOrPath(body.file_base64);
            buffer = resolved.buffer;
            mimeType = resolved.mimeType;
        }
        if (!buffer || buffer.length === 0) {
            throw new common_1.BadRequestException('Debe proporcionar un archivo de imagen o image_url para validar la fachada.');
        }
        const result = await this.facadeVisionService.validateFacade(buffer, mimeType);
        return {
            success: true,
            isValid: result.isValid,
            category: result.category,
            confidence: result.confidence,
            status: result.status,
            message: result.reason || (result.isValid ? 'Fachada válida' : 'Fachada no válida'),
        };
    }
    async validateAddress(body) {
        if (!body?.address) {
            throw new common_1.BadRequestException('El campo "address" es obligatorio para la validación.');
        }
        if (!this.addressValidationService) {
            return { valid: true, address: body.address };
        }
        const result = await this.addressValidationService.validateAndGeocode(body.address, body.lat, body.lng);
        return { valid: true, ...result };
    }
    async create(body, req) {
        const targetUserId = (req.user?.role === 'admin' && body.userId) ? body.userId : req.user.id;
        const { userId, ...addressData } = body;
        return this.addressesService.create(targetUserId, addressData);
    }
    async findByUser(userId, req) {
        if (req.user?.role !== 'admin' && req.user?.id !== userId) {
            throw new common_1.ForbiddenException('Cannot access other user addresses');
        }
        return this.addressesService.findByUser(userId);
    }
    async findPhotos(id, req) {
        const photoRecord = await this.addressesService.findPhotos(id);
        const allowedStaff = ['admin', 'delivery', 'auditor'].includes(req.user?.role);
        if (!allowedStaff && photoRecord.user_id !== req.user?.id) {
            throw new common_1.ForbiddenException('Cannot access other user address photos');
        }
        return {
            id: photoRecord.id,
            delivery_photos_json: photoRecord.delivery_photos_json,
        };
    }
    async update(id, body, req) {
        const address = await this.addressesService.findOne(id);
        if (req.user?.role !== 'admin' && address.user_id !== req.user.id) {
            throw new common_1.ForbiddenException('Cannot modify other user addresses');
        }
        const { userId, ...addressData } = body;
        return this.addressesService.update(id, addressData);
    }
    async delete(id, req) {
        const address = await this.addressesService.findOne(id);
        if (req.user?.role !== 'admin' && address.user_id !== req.user.id) {
            throw new common_1.ForbiddenException('Cannot delete other user addresses');
        }
        return this.addressesService.delete(id);
    }
};
exports.AddressesController = AddressesController;
__decorate([
    (0, common_1.Post)('upload-photo'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', exports.addressImageUploadOptions)),
    __param(0, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AddressesController.prototype, "uploadPhoto", null);
__decorate([
    (0, common_1.Post)('upload-facade'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', exports.addressImageUploadOptions)),
    __param(0, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AddressesController.prototype, "uploadFacade", null);
__decorate([
    (0, common_1.Post)('validate-facade'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file', {
        limits: { fileSize: exports.MAX_ADDRESS_IMAGE_SIZE },
        fileFilter: addressImageFileFilter,
    })),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AddressesController.prototype, "validateFacade", null);
__decorate([
    (0, common_1.Post)('validate'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AddressesController.prototype, "validateAddress", null);
__decorate([
    (0, common_1.Post)(),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AddressesController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('user/:userId'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard, resource_ownership_guard_1.ResourceOwnershipGuard),
    __param(0, (0, common_1.Param)('userId')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AddressesController.prototype, "findByUser", null);
__decorate([
    (0, common_1.Get)(':id/photos'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AddressesController.prototype, "findPhotos", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], AddressesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, common_1.UseGuards)(auth_guard_1.AuthGuard),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AddressesController.prototype, "delete", null);
exports.AddressesController = AddressesController = __decorate([
    (0, common_1.Controller)('addresses'),
    __param(1, (0, common_1.Optional)()),
    __param(2, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [addresses_service_1.AddressesService,
        address_validation_service_1.AddressValidationService,
        facade_vision_service_1.FacadeVisionService])
], AddressesController);
//# sourceMappingURL=addresses.controller.js.map