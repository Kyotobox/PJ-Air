import { Controller, Post, Body, Get, Param, Delete, Patch, UseGuards, Req, ForbiddenException, UseInterceptors, UploadedFile, BadRequestException, Optional } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { diskStorage } from 'multer';
import { randomUUID } from 'crypto';
import { extname, join, resolve } from 'path';
import * as fs from 'fs';
import { UPLOAD_PATH } from '../config';
import { AddressesService } from './addresses.service';
import { AddressValidationService } from './address-validation.service';
import { FacadeVisionService } from './facade-vision.service';
import { AuthGuard } from '../auth/auth.guard';
import { ResourceOwnershipGuard } from '../auth/resource-ownership.guard';

export const MAX_ADDRESS_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

export function addressImageFileFilter(
  _req: any,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
) {
  const ext = extname(file.originalname).toLowerCase();
  const mime = file.mimetype;

  if (!ALLOWED_IMAGE_EXTENSIONS.includes(ext) || !ALLOWED_IMAGE_MIME_TYPES.includes(mime)) {
    return cb(
      new BadRequestException('Only image files (.jpg, .jpeg, .png, .webp, .gif) are allowed'),
      false,
    );
  }
  cb(null, true);
}

export function isValidImageMagicBytes(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 3) {
    return false;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return true;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return true;
  }

  // WEBP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return true;
  }

  // GIF: GIF87a or GIF89a
  if (
    buffer.length >= 6 &&
    (buffer.toString('ascii', 0, 6) === 'GIF87a' || buffer.toString('ascii', 0, 6) === 'GIF89a')
  ) {
    return true;
  }

  return false;
}

export const addressImageUploadOptions: MulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      const uploadPath = join(resolve(UPLOAD_PATH), 'addresses');
      if (!fs.existsSync(uploadPath)) {
        fs.mkdirSync(uploadPath, { recursive: true });
      }
      cb(null, uploadPath);
    },
    filename: (_req, file, cb) => {
      cb(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`);
    },
  }),
  limits: {
    fileSize: MAX_ADDRESS_IMAGE_SIZE,
  },
  fileFilter: addressImageFileFilter,
};

@Controller('addresses')
export class AddressesController {
  constructor(
    private readonly addressesService: AddressesService,
    @Optional()
    private readonly addressValidationService?: AddressValidationService,
    @Optional()
    private readonly facadeVisionService?: FacadeVisionService,
  ) {}

  private validateUploadedImage(file: Express.Multer.File): { url: string } {
    if (!file) {
      throw new BadRequestException('No file uploaded or file type not allowed');
    }

    let header: Buffer | null = null;
    if (file.buffer && file.buffer.length > 0) {
      header = file.buffer.subarray(0, 12);
    } else if (file.path && fs.existsSync(file.path)) {
      const fd = fs.openSync(file.path, 'r');
      try {
        const buf = Buffer.alloc(12);
        const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
        header = buf.subarray(0, bytesRead);
      } finally {
        fs.closeSync(fd);
      }
    }

    if (!header || !isValidImageMagicBytes(header)) {
      if (file.path && fs.existsSync(file.path)) {
        try {
          fs.unlinkSync(file.path);
        } catch {
          // Best-effort cleanup of rejected upload
        }
      }
      throw new BadRequestException('Invalid image file signature (magic bytes mismatch)');
    }

    return { url: `/uploads/addresses/${file.filename}` };
  }

  @Post('upload-photo')
  @UseGuards(AuthGuard)
  @UseInterceptors(FileInterceptor('file', addressImageUploadOptions))
  async uploadPhoto(@UploadedFile() file: Express.Multer.File) {
    return this.validateUploadedImage(file);
  }

  @Post('upload-facade')
  @UseGuards(AuthGuard)
  @UseInterceptors(FileInterceptor('file', addressImageUploadOptions))
  async uploadFacade(@UploadedFile() file: Express.Multer.File) {
    return this.validateUploadedImage(file);
  }

  @Post('validate-facade')
  @UseGuards(AuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_ADDRESS_IMAGE_SIZE },
      fileFilter: addressImageFileFilter,
    }),
  )
  async validateFacade(
    @UploadedFile() file?: Express.Multer.File,
    @Body() body?: any,
  ) {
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

    let buffer: Buffer | null = null;
    let mimeType = 'image/jpeg';

    if (file && file.buffer) {
      buffer = file.buffer;
      mimeType = file.mimetype || 'image/jpeg';
    } else if (body?.image_url) {
      const resolved = this.facadeVisionService.resolveBufferFromUrlOrPath(body.image_url);
      buffer = resolved.buffer;
      mimeType = resolved.mimeType;
    } else if (body?.file_base64) {
      const resolved = this.facadeVisionService.resolveBufferFromUrlOrPath(body.file_base64);
      buffer = resolved.buffer;
      mimeType = resolved.mimeType;
    }

    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('Debe proporcionar un archivo de imagen o image_url para validar la fachada.');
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

  @Post('validate')
  async validateAddress(@Body() body: any) {
    if (!body?.address) {
      throw new BadRequestException('El campo "address" es obligatorio para la validación.');
    }
    if (!this.addressValidationService) {
      return { valid: true, address: body.address };
    }
    const result = await this.addressValidationService.validateAndGeocode(
      body.address,
      body.lat,
      body.lng,
    );
    return { valid: true, ...result };
  }

  @Post()
  @UseGuards(AuthGuard)
  async create(@Body() body: any, @Req() req: any) {
    const targetUserId = (req.user?.role === 'admin' && body.userId) ? body.userId : req.user.id;
    const { userId, ...addressData } = body;
    return this.addressesService.create(targetUserId, addressData);
  }

  @Get('user/:userId')
  @UseGuards(AuthGuard, ResourceOwnershipGuard)
  async findByUser(@Param('userId') userId: string, @Req() req: any) {
    if (req.user?.role !== 'admin' && req.user?.id !== userId) {
      throw new ForbiddenException('Cannot access other user addresses');
    }
    return this.addressesService.findByUser(userId);
  }

  @Get(':id/photos')
  @UseGuards(AuthGuard)
  async findPhotos(@Param('id') id: string, @Req() req: any) {
    const photoRecord = await this.addressesService.findPhotos(id);
    const allowedStaff = ['admin', 'delivery', 'auditor'].includes(req.user?.role);
    if (!allowedStaff && photoRecord.user_id !== req.user?.id) {
      throw new ForbiddenException('Cannot access other user address photos');
    }
    return {
      id: photoRecord.id,
      delivery_photos_json: photoRecord.delivery_photos_json,
    };
  }

  @Patch(':id')
  @UseGuards(AuthGuard)
  async update(@Param('id') id: string, @Body() body: any, @Req() req: any) {
    const address = await this.addressesService.findOne(id);
    if (req.user?.role !== 'admin' && address.user_id !== req.user.id) {
      throw new ForbiddenException('Cannot modify other user addresses');
    }
    const { userId, ...addressData } = body;
    return this.addressesService.update(id, addressData);
  }

  @Delete(':id')
  @UseGuards(AuthGuard)
  async delete(@Param('id') id: string, @Req() req: any) {
    const address = await this.addressesService.findOne(id);
    if (req.user?.role !== 'admin' && address.user_id !== req.user.id) {
      throw new ForbiddenException('Cannot delete other user addresses');
    }
    return this.addressesService.delete(id);
  }
}
