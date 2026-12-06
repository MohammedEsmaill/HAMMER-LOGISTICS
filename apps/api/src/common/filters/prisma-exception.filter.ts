import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

/** Arabic messages for the CHECK constraints in the migrations, by constraint name. */
const CHECK_MESSAGES: Record<string, string> = {
  employees_national_id_format: 'يجب أن يكون الرقم القومي 14 رقماً',
  clearers_national_id_format: 'يجب أن يكون الرقم القومي 14 رقماً',
  users_email_domain: 'يجب أن ينتهي الإيميل بـ @hammerline.com',
  users_account_owner: 'يجب أن يكون الحساب لموظف واحد أو لمستخلص واحد فقط',
  clients_mobile_format: 'رقم الموبايل غير صحيح',
  factories_tax_number_format: 'يجب أن يكون الرقم الضريبي 9 أرقام',
  money_accounts_balance_not_negative: 'الرصيد غير كافٍ لهذه العملية',
  money_movements_balance_not_negative: 'الرصيد غير كافٍ لهذه العملية',
  money_accounts_bank_details:
    'اسم البنك ورقم الحساب مطلوبان للحساب البنكي فقط',
  transfers_different_accounts: 'يجب أن يكون التحويل بين حسابين مختلفين',
  custodies_beneficiary: 'يجب أن يكون التحويل البنكي لمستفيد',
  beneficiaries_clearer: 'يجب أن يكون حساب المستخلص مرتبطاً بالمستخلص',
  other_movements_kind_direction:
    'التمويل دائمًا دخول، والمصاريف البنكية دائمًا خروج',
};

/**
 * Arabic messages for unique violations. Prisma reports them as model + fields
 * (for the partial indexes too), so they are keyed "Model.field".
 */
const UNIQUE_MESSAGES: Record<string, string> = {
  'Employee.code': 'كود الموظف (رقم البصمة) مسجّل لموظف آخر',
  'Employee.national_id': 'الرقم القومي مسجّل لموظف آخر',
  'Clearer.national_id': 'الرقم القومي مسجّل لمستخلص آخر',
  'Employee.national_id_hash': 'الرقم القومي مسجّل لموظف آخر',
  'Employee.phone_hash': 'رقم الموبايل مسجّل لموظف آخر',
  'Clearer.national_id_hash': 'الرقم القومي مسجّل لمستخلص آخر',
  'Clearer.phone_hash': 'رقم الموبايل مسجّل لمستخلص آخر',
  'User.email': 'الإيميل مسجّل لمستخدم آخر',
  'User.employee_id': 'هذا الموظف لديه حساب بالفعل',
  'User.clearer_id': 'هذا المستخلص لديه حساب بالفعل',
  'Client.name': 'اسم العميل مسجّل من قبل',
  'Factory.tax_number': 'الرقم الضريبي مسجّل لمصنع آخر',
  'Role.name': 'اسم الدور مسجّل من قبل',
  'MoneyAccount.currency': 'توجد خزنة بهذه العملة بالفعل',
  'MoneyAccount.account_number': 'هذا الحساب البنكي مسجّل من قبل',
  'Beneficiary.account_number': 'هذا الحساب مسجّل لمستفيد من قبل',
};

@Catch(
  Prisma.PrismaClientKnownRequestError,
  Prisma.PrismaClientUnknownRequestError,
)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(
    exception:
      | Prisma.PrismaClientKnownRequestError
      | Prisma.PrismaClientUnknownRequestError,
    host: ArgumentsHost,
  ) {
    const res = host.switchToHttp().getResponse<Response>();
    const { status, message } = this.map(exception);
    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(exception.message);
    }
    res.status(status).json({ statusCode: status, message });
  }

  private map(
    e:
      | Prisma.PrismaClientKnownRequestError
      | Prisma.PrismaClientUnknownRequestError,
  ): { status: HttpStatus; message: string } {
    const constraint = /constraint "([^"]+)"/.exec(e.message)?.[1];
    const known = constraint ? CHECK_MESSAGES[constraint] : undefined;

    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      switch (e.code) {
        case 'P2002':
          return {
            status: HttpStatus.CONFLICT,
            message: this.uniqueMessage(e) ?? 'هذه القيمة مسجّلة من قبل',
          };
        case 'P2003':
          return {
            status: HttpStatus.CONFLICT,
            message: 'العملية مرفوضة: البيان مرتبط ببيانات أخرى',
          };
        case 'P2025':
          return { status: HttpStatus.NOT_FOUND, message: 'غير موجود' };
      }
    }
    if (constraint && /check constraint|unique/i.test(e.message)) {
      return {
        status: HttpStatus.BAD_REQUEST,
        message: known ?? `البيانات مخالفة لقواعد النظام (${constraint})`,
      };
    }
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'حدث خطأ غير متوقع',
    };
  }

  private uniqueMessage(
    e: Prisma.PrismaClientKnownRequestError,
  ): string | undefined {
    const meta = e.meta as { modelName?: string; target?: unknown } | undefined;
    const fields = Array.isArray(meta?.target) ? meta.target : [];
    for (const field of fields) {
      const message = UNIQUE_MESSAGES[`${meta?.modelName}.${String(field)}`];
      if (message) return message;
    }
    return undefined;
  }
}
