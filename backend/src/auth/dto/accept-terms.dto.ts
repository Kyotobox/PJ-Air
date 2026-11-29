import { IsNotEmpty, IsString, IsOptional, IsBoolean } from 'class-validator';

export class AcceptUpdatedTermsDto {
  @IsNotEmpty({ message: 'El tipo de entidad comercial (business_type) es obligatorio' })
  @IsString({ message: 'business_type debe ser una cadena de texto' })
  business_type: string;

  @IsNotEmpty({ message: 'Los nombres de los propietarios (owner_names) son obligatorios' })
  @IsString({ message: 'owner_names debe ser una cadena de texto' })
  owner_names: string;

  @IsNotEmpty({ message: 'La firma electrónica escrita (signature_text) es obligatoria' })
  @IsString({ message: 'signature_text debe ser una cadena de texto' })
  signature_text: string;

  @IsOptional()
  @IsBoolean()
  terms_consent_1?: boolean;

  @IsOptional()
  @IsBoolean()
  terms_consent_2?: boolean;

  @IsOptional()
  @IsBoolean()
  terms_consent_3?: boolean;

  @IsOptional()
  @IsBoolean()
  terms_consent_4?: boolean;

  @IsOptional()
  @IsBoolean()
  accept_terms?: boolean;

  @IsOptional()
  @IsBoolean()
  registered_business?: boolean;

  @IsOptional()
  @IsBoolean()
  charge_authorization?: boolean;

  @IsOptional()
  @IsBoolean()
  electronic_signature?: boolean;

  @IsOptional()
  consents?: Record<string, boolean> | boolean[];

  @IsOptional()
  @IsString()
  signer_name?: string;

  @IsOptional()
  @IsString()
  signer_title?: string;

  @IsOptional()
  @IsString()
  signer_phone?: string;

  @IsOptional()
  @IsString()
  signer_email?: string;

  @IsOptional()
  @IsString()
  terms_version?: string;

  @IsOptional()
  @IsString()
  full_legal_text?: string;

  @IsOptional()
  @IsString()
  locale?: string;

  @IsOptional()
  @IsString()
  ip_address?: string;

  @IsOptional()
  @IsString()
  user_agent?: string;

  @IsOptional()
  @IsString()
  userId?: string;
}

export class SignPersonalGuarantyDto {
  @IsOptional()
  @IsString()
  guarantor_name?: string;

  @IsOptional()
  @IsString()
  signer_name?: string;

  @IsNotEmpty({ message: 'La dirección residencial del garante (guarantor_home_address) es obligatoria' })
  @IsString({ message: 'guarantor_home_address debe ser una cadena de texto' })
  guarantor_home_address?: string;

  @IsOptional()
  @IsString()
  residential_address?: string;

  @IsOptional()
  @IsString()
  guarantor_phone?: string;

  @IsOptional()
  @IsString()
  signer_phone?: string;

  @IsOptional()
  @IsString()
  guarantor_email?: string;

  @IsOptional()
  @IsString()
  signer_email?: string;

  @IsOptional()
  @IsBoolean()
  clause_4_9_consent?: boolean;

  @IsOptional()
  @IsBoolean()
  personal_guaranty_clause_4_9?: boolean;

  @IsOptional()
  consents?: Record<string, boolean>;

  @IsNotEmpty({ message: 'La firma electrónica del garante es obligatoria' })
  @IsString({ message: 'signature_text debe ser una cadena de texto' })
  signature_text: string;

  @IsOptional()
  @IsString()
  signer_title?: string;

  @IsOptional()
  @IsString()
  business_type?: string;

  @IsOptional()
  @IsString()
  owner_names?: string;

  @IsOptional()
  @IsString()
  terms_version?: string;

  @IsOptional()
  @IsString()
  full_legal_text?: string;

  @IsOptional()
  @IsString()
  locale?: string;

  @IsOptional()
  @IsString()
  ip_address?: string;

  @IsOptional()
  @IsString()
  user_agent?: string;

  @IsOptional()
  @IsString()
  userId?: string;
}
