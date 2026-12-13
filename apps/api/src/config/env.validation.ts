import { plainToInstance } from 'class-transformer';
import {
  IsBooleanString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

class EnvironmentVariables {
  @IsString()
  DATABASE_URL!: string;

  @IsString()
  @MinLength(32)
  JWT_ACCESS_SECRET!: string;

  @IsString()
  @MinLength(32)
  JWT_REFRESH_SECRET!: string;

  /** 32 random bytes, base64: encrypts the national IDs and phones. Keep a copy apart from the backups. */
  @IsString()
  @Matches(/^[A-Za-z0-9+/]{43}=$/, { message: 'FIELD_ENCRYPTION_KEY must be 32 bytes of base64 (update.bat makes one)' })
  FIELD_ENCRYPTION_KEY!: string;

  @IsOptional()
  @IsInt()
  @Min(60)
  ACCESS_TOKEN_TTL_SECONDS: number = 900;

  @IsOptional()
  @IsInt()
  @Min(1)
  REFRESH_TOKEN_TTL_DAYS: number = 7;

  @IsOptional()
  @IsString()
  WEB_ORIGIN: string = 'http://localhost:5173';

  @IsOptional()
  @IsBooleanString()
  COOKIE_SECURE: string = 'false';

  @IsOptional()
  @IsInt()
  PORT: number = 3000;

  /** Proxies in front of the API in production (Vercel rewrite + host load balancer). */
  @IsOptional()
  @IsInt()
  @Min(0)
  TRUST_PROXY_HOPS: number = 0;

  /** cloudinary://API_KEY:API_SECRET@CLOUD_NAME — needed only for document uploads. */
  @IsOptional()
  @IsString()
  CLOUDINARY_URL?: string;

  /** Without CLOUDINARY_URL, uploads are kept on this server's disk, in this folder. */
  @IsOptional()
  @IsString()
  UPLOAD_DIR: string = 'uploads';

  /** Where the linked WhatsApp session is kept (secret: never commit it). */
  @IsOptional()
  @IsString()
  WA_AUTH_DIR: string = 'whatsapp-auth';

  /** Where the database backups are kept. */
  @IsOptional()
  @IsString()
  BACKUP_DIR: string = 'backups';

  /** How many backups to keep. */
  @IsOptional()
  @IsInt()
  @Min(3)
  BACKUP_KEEP: number = 30;

  /** A second folder every backup is copied to (a USB stick, OneDrive...). */
  @IsOptional()
  @IsString()
  BACKUP_COPY_DIR?: string;

  /** How pg_dump runs: on this machine, inside the docker database, or whichever works. */
  @IsOptional()
  @IsIn(['auto', 'local', 'docker'])
  BACKUP_PG: 'auto' | 'local' | 'docker' = 'auto';

  /** The storage off this server for the backups (Cloudflare R2): its S3 endpoint. */
  @IsOptional()
  @IsString()
  BACKUP_S3_ENDPOINT?: string;

  @IsOptional()
  @IsString()
  BACKUP_S3_BUCKET?: string;

  @IsOptional()
  @IsString()
  BACKUP_S3_ACCESS_KEY_ID?: string;

  @IsOptional()
  @IsString()
  BACKUP_S3_SECRET_ACCESS_KEY?: string;

  /** R2: auto. */
  @IsOptional()
  @IsString()
  BACKUP_S3_REGION?: string;

  /** The passphrase the copies off the server are encrypted with (a long sentence). */
  @IsOptional()
  @IsString()
  BACKUP_ENCRYPTION_KEY?: string;

  /** The docker compose file of the database (docker mode). */
  @IsOptional()
  @IsString()
  BACKUP_COMPOSE_FILE?: string;

  /**
   * The tax portal (e-invoice): the test portal (preprod, default) or the real one
   * (prod). The keys of the account the companies delegated are ETA_CLIENT_ID and
   * ETA_CLIENT_SECRET (it signs in on behalf of each company); a company's own ERP keys,
   * ETA_CLIENT_ID_<its tax number> and ETA_CLIENT_SECRET_<its tax number>, come first.
   */
  @IsOptional()
  @IsIn(['preprod', 'prod'])
  ETA_ENV?: 'preprod' | 'prod';

  /** The signing service on the computer the USB tokens are in (e-invoice 1.0). */
  @IsOptional()
  @IsString()
  ETA_SIGNER_URL?: string;
}

export type AppConfig = EnvironmentVariables;

export function validateEnv(config: Record<string, unknown>): AppConfig {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, { skipMissingProperties: false });
  if (errors.length > 0) {
    throw new Error(
      `Invalid environment: ${errors.map((e) => Object.values(e.constraints ?? {}).join(', ')).join('; ')}`,
    );
  }
  return validated;
}
