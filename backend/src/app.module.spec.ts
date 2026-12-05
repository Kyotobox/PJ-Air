import { ExecutionContext, HttpException } from '@nestjs/common';
import { RateLimitGuard } from './app.module';

describe('RateLimitGuard (TASK-107-02)', () => {
  const createCtx = (url: string, ip = '10.0.0.1'): ExecutionContext => {
    const headers: Record<string, string> = {};
    return {
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => ({ url, originalUrl: url, ip, headers: {} }),
        getResponse: () => ({
          setHeader: (k: string, v: string) => {
            headers[k] = v;
          },
        }),
      }),
    } as unknown as ExecutionContext;
  };

  it('should enforce strict 5 req/min limit on recover-password and throw 429 on 6th attempt (Sad Path)', () => {
    const guard = new RateLimitGuard();
    for (let i = 0; i < 5; i++) {
      expect(guard.canActivate(createCtx('/api/auth/recover-password', '203.0.113.10'))).toBe(true);
    }
    expect(() => guard.canActivate(createCtx('/api/auth/recover-password', '203.0.113.10'))).toThrow(HttpException);
  });

  it('should enforce strict 5 req/min limit on reset-password independently from general auth', () => {
    const guard = new RateLimitGuard();
    for (let i = 0; i < 5; i++) {
      expect(guard.canActivate(createCtx('/api/auth/reset-password', '203.0.113.11'))).toBe(true);
    }
    expect(() => guard.canActivate(createCtx('/api/auth/reset-password', '203.0.113.11'))).toThrow(HttpException);
    expect(guard.canActivate(createCtx('/api/auth/login', '203.0.113.11'))).toBe(true);
  });
});
