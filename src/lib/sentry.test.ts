import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { version as appVersion } from '../../package.json';

const { initMock } = vi.hoisted(() => ({ initMock: vi.fn() }));
vi.mock('@sentry/react', () => ({ init: initMock }));

const TEST_DSN = 'https://examplePublicKey@o0.ingest.sentry.io/0';

beforeEach(() => {
  vi.resetModules();
  initMock.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Sentry 初期化基盤', () => {
  it('DSN が未設定なら未設定扱いで、初期化は行われない', async () => {
    const mod = await import('./sentry');
    expect(mod.isSentryConfigured()).toBe(false);
    await expect(mod.initSentry()).resolves.toBe(false);
    expect(initMock).not.toHaveBeenCalled();
  });

  it('DSN が空文字なら未設定扱いになる', async () => {
    vi.stubEnv('VITE_SENTRY_DSN', '');
    const mod = await import('./sentry');
    expect(mod.isSentryConfigured()).toBe(false);
    await expect(mod.initSentry()).resolves.toBe(false);
    expect(initMock).not.toHaveBeenCalled();
  });

  it('初期化オプションは DSN とアプリのバージョンを持ち、トレースは無効（サンプルレート0）', async () => {
    const mod = await import('./sentry');
    const options = mod.buildSentryOptions(TEST_DSN);
    expect(options.dsn).toBe(TEST_DSN);
    expect(options.release).toBe(appVersion);
    expect(options.tracesSampleRate).toBe(0);
  });

  it('初期化オプションにセッションリプレイの設定は含まれない', async () => {
    const mod = await import('./sentry');
    const options = mod.buildSentryOptions(TEST_DSN) as unknown as Record<string, unknown>;
    expect(options.replaysSessionSampleRate).toBeUndefined();
    expect(options.replaysOnErrorSampleRate).toBeUndefined();
  });

  it('DSN が設定されていれば、その DSN で初期化される', async () => {
    vi.stubEnv('VITE_SENTRY_DSN', TEST_DSN);
    const mod = await import('./sentry');
    expect(mod.isSentryConfigured()).toBe(true);
    await expect(mod.initSentry()).resolves.toBe(true);
    expect(initMock).toHaveBeenCalledTimes(1);
    expect(initMock).toHaveBeenCalledWith(
      expect.objectContaining({ dsn: TEST_DSN, release: appVersion, tracesSampleRate: 0 }),
    );
  });

  it('初期化は1回だけ行われ、2回目以降は再初期化しない', async () => {
    vi.stubEnv('VITE_SENTRY_DSN', TEST_DSN);
    const mod = await import('./sentry');
    await expect(mod.initSentry()).resolves.toBe(true);
    await expect(mod.initSentry()).resolves.toBe(true);
    expect(initMock).toHaveBeenCalledTimes(1);
  });

  it('読み込みに失敗した場合は false が返り、次回の呼び出しで再試行できる', async () => {
    vi.stubEnv('VITE_SENTRY_DSN', TEST_DSN);
    initMock.mockImplementation(() => {
      throw new Error('init failed');
    });
    const mod = await import('./sentry');
    await expect(mod.initSentry()).resolves.toBe(false);
    initMock.mockReset();
    await expect(mod.initSentry()).resolves.toBe(true);
    expect(initMock).toHaveBeenCalledTimes(1);
  });
});
