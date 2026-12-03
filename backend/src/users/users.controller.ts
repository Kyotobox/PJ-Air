import { Controller, Get, Patch, Post, Param, Body, NotFoundException, UseInterceptors, UploadedFile, BadRequestException, Delete, UseGuards, Res } from '@nestjs/common';
import { UsersService } from './users.service';
import { LegalDossierService } from '../auth/legal-dossier.service';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join, resolve } from 'path';
import * as fs from 'fs';
import { UPLOAD_PATH } from '../config';
import { AuthGuard } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ResourceOwnershipGuard } from '../auth/resource-ownership.guard';

@Controller(['users', 'api/users'])
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly legalDossierService: LegalDossierService,
  ) {}

  @Get()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin', 'auditor')
  async findAll() {
    return this.usersService.findAll();
  }

  @Get(':id')
  @UseGuards(AuthGuard, ResourceOwnershipGuard)
  async findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async updateUser(@Param('id') id: string, @Body() data: any) {
    return this.usersService.updateUser(id, data);
  }

  @Patch(':id/profile')
  @UseGuards(AuthGuard, ResourceOwnershipGuard)
  async updateProfile(@Param('id') id: string, @Body() profileData: any) {
    return this.usersService.updateProfile(id, profileData);
  }

  @Patch(':id/b2b-terms')
  @UseGuards(AuthGuard, ResourceOwnershipGuard)
  async updateB2BTerms(@Param('id') id: string, @Body() data: any) {
    return this.usersService.updateB2BTerms(id, data);
  }

  @Patch(':id/role')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async updateRole(@Param('id') id: string, @Body() body: { role: string }) {
    return this.usersService.updateRole(id, body.role);
  }

  @Patch(':id/approve')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async approveAccount(@Param('id') id: string, @Body() body: any) {
    return this.usersService.approveAccount(id, body);
  }

  @Post(':id/avatar')
  @UseGuards(AuthGuard, ResourceOwnershipGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (req, file, cb) => {
          const uploadPath = join(resolve(UPLOAD_PATH), 'avatars');
          if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
          }
          cb(null, uploadPath);
        },
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${extname(file.originalname).toLowerCase()}`);
        },
      }),
      limits: {
        fileSize: 2 * 1024 * 1024, // 2MB
      },
      fileFilter: (req, file, cb) => {
        const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
        const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
        
        const ext = extname(file.originalname).toLowerCase();
        const mime = file.mimetype;

        if (!allowedExtensions.includes(ext) || !allowedMimeTypes.includes(mime)) {
          return cb(new BadRequestException('Only image files (.jpg, .jpeg, .png, .webp, .gif) are allowed'), false);
        }
        cb(null, true);
      }
    }),
  )
  async uploadAvatar(@Param('id') id: string, @UploadedFile() file: Express.Multer.File) {
    console.log('--- Avatar Upload Request ---');
    console.log('User ID:', id);
    if (!file) {
      console.error('No file received in request');
      throw new BadRequestException('No file uploaded or file type not allowed');
    }
    console.log('File Name:', file.filename);
    console.log('File Path:', file.path);
    
    const avatarUrl = `/uploads/avatars/${file.filename}`;
    try {
      const result = await this.usersService.updateAvatar(id, avatarUrl);
      console.log('Profile updated successfully');
      return result;
    } catch (error) {
      console.error('Database update failed:', error.message);
      throw new BadRequestException('Failed to update profile with avatar');
    }
  }

  @Post(':id/st120')
  @UseGuards(AuthGuard, ResourceOwnershipGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: (req, file, cb) => {
          const uploadPath = join(resolve(UPLOAD_PATH), 'st120');
          if (!fs.existsSync(uploadPath)) {
            fs.mkdirSync(uploadPath, { recursive: true });
          }
          cb(null, uploadPath);
        },
        filename: (req, file, cb) => {
          const randomName = Array(32)
            .fill(null)
            .map(() => Math.round(Math.random() * 16).toString(16))
            .join('');
          cb(null, `${randomName}${extname(file.originalname).toLowerCase()}`);
        },
      }),
      limits: {
        fileSize: 5 * 1024 * 1024, // 5MB
      },
      fileFilter: (req, file, cb) => {
        const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png', '.webp'];
        const allowedMimeTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

        const ext = extname(file.originalname).toLowerCase();
        const mime = file.mimetype;

        if (!allowedExtensions.includes(ext) || !allowedMimeTypes.includes(mime)) {
          return cb(new BadRequestException('Only PDF and image files (.pdf, .jpg, .jpeg, .png, .webp) are allowed'), false);
        }
        cb(null, true);
      },
    }),
  )
  async uploadSt120(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('tax_id') taxId?: string,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded or file type not allowed');
    }
    const documentUrl = `/uploads/st120/${file.filename}`;
    return this.usersService.updateSt120Document(id, documentUrl, taxId);
  }

  @Patch(':id/general-discount')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async updateGeneralDiscount(@Param('id') id: string, @Body() body: { discount: number }) {
    return this.usersService.updateGeneralDiscount(id, body.discount);
  }

  @Patch(':id/delivery-fee')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async updateDeliveryFee(@Param('id') id: string, @Body() body: { fee: number }) {
    return this.usersService.updateDeliveryFee(id, body.fee);
  }

  @Patch(':id/min-order-amount')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async updateMinOrderAmount(@Param('id') id: string, @Body() body: { min_order_amount: number | null }) {
    await this.usersService.updateMinOrderAmount(id, body.min_order_amount);
    return { success: true, min_order_amount: body.min_order_amount };
  }

  @Patch(':id/credit')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async updateCredit(
    @Param('id') id: string,
    @Body() body: { account_type?: 'cash' | 'credit'; credit_limit?: number; credit_override?: boolean; check_enabled?: boolean; ach_enabled?: boolean; zelle_enabled?: boolean; free_delivery_enabled?: boolean },
  ) {
    return this.usersService.updateCreditSettings(id, body);
  }

  @Get(':id/credit-summary')
  @UseGuards(AuthGuard, ResourceOwnershipGuard)
  async getCreditSummary(@Param('id') id: string) {
    return this.usersService.getUserCreditSummary(id);
  }

  @Get(':id/product-discounts')
  @UseGuards(AuthGuard, ResourceOwnershipGuard)
  async getProductDiscounts(@Param('id') id: string) {
    return this.usersService.getProductDiscounts(id);
  }

  @Post(':id/product-discounts')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async setProductDiscount(@Param('id') id: string, @Body() body: { productId: number; discount_percentage?: number; special_price?: number }) {
    return this.usersService.setProductDiscount(id, body.productId, {
      discount_percentage: body.discount_percentage,
      special_price: body.special_price
    });
  }

  @Delete('product-discounts/:discountId')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async deleteProductDiscount(@Param('discountId') discountId: string) {
    return this.usersService.deleteProductDiscount(discountId);
  }

  @Get(':id/legal-dossier')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async downloadLegalDossier(@Param('id') id: string, @Res() res: any) {
    const { buffer, filename } = await this.legalDossierService.generateLegalDossierPdf(id);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
