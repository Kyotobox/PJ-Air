import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { User } from './user.entity';
import { Profile } from './profile.entity';
import { ProductDiscount } from './product-discount.entity';
import { LegalAgreement } from '../auth/legal-agreement.entity';
import { LegalDossierService } from '../auth/legal-dossier.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Profile, ProductDiscount, LegalAgreement])],
  controllers: [UsersController],
  providers: [UsersService, LegalDossierService],
  exports: [UsersService, LegalDossierService],
})
export class UsersModule {}
