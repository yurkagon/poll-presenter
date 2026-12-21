interface TelegramWebApp {
  initData: string;
  ready(): void;
  expand(): void;
  setHeaderColor(color: string): void;
  setBackgroundColor(color: string): void;
  isVersionAtLeast(version: string): boolean;
  openTelegramLink?(url: string): void;
  downloadFile?(params: { url: string; file_name: string }, callback?: (accepted: boolean) => void): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

export function telegramWebApp() {
  return window.Telegram?.WebApp;
}

let sdk: Promise<TelegramWebApp | undefined> | undefined;

export function loadTelegramWebApp() {
  if (telegramWebApp()) return Promise.resolve(telegramWebApp());
  sdk ??= new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-web-app.js?62';
    script.onload = () => resolve(telegramWebApp());
    script.onerror = () => {
      sdk = undefined;
      resolve(undefined);
    };
    document.head.append(script);
  });
  return sdk;
}
