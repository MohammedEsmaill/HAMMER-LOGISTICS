import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';

const PAGE = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>HAMMER LINE</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f5f1ea;font-family:system-ui,sans-serif;color:#1a1a1a}
main{background:#fff;border:1px solid #e6dccb;border-radius:16px;padding:32px 40px;text-align:center;max-width:360px;margin:16px}
h1{font-size:20px;margin:0 0 8px}p{color:#6b6253;margin:0 0 20px}
a{display:inline-block;background:#a8781e;color:#fff;text-decoration:none;padding:10px 24px;border-radius:10px}
</style></head>
<body><main><h1>سجّل الدخول لفتح هذا الملف</h1>
<p>ملفات النظام تُفتح من داخله فقط، لمن له صلاحية عليها.</p>
<a href="/login">تسجيل الدخول</a></main></body></html>`;

/**
 * A stored file's link opened in a browser outside the system (no token): a page that
 * says to sign in, rather than the API's JSON. Calls from the app get the JSON as before.
 */
@Catch(HttpException)
export class FileSignInFilter implements ExceptionFilter {
  catch(exception: HttpException, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const status = exception.getStatus();
    if (
      exception instanceof UnauthorizedException &&
      (req.headers.accept ?? '').includes('text/html')
    ) {
      res.status(status).type('html').send(PAGE);
      return;
    }
    res.status(status).json(exception.getResponse());
  }
}
