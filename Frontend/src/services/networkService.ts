import { API_BASE_URL } from './api';

type NetworkListener = (isOnline: boolean) => void;

class NetworkService {
  private isOnlineState = true;
  private listeners: Set<NetworkListener> = new Set();
  private pingInterval: any = null;
  private isChecking = false;

  constructor() {
    this.startMonitoring();
  }

  public isOnline(): boolean {
    return this.isOnlineState;
  }

  public subscribe(listener: NetworkListener): () => void {
    this.listeners.add(listener);
    listener(this.isOnlineState);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(status: boolean) {
    if (this.isOnlineState !== status) {
      this.isOnlineState = status;
      this.listeners.forEach((cb) => {
        try {
          cb(status);
        } catch (e) {
          console.warn('[NetworkService] listener error:', e);
        }
      });
    }
  }

  public async checkConnectivity(): Promise<boolean> {
    if (this.isChecking) return this.isOnlineState;
    this.isChecking = true;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      // Ping backend health check
      const response = await fetch(`${API_BASE_URL}/health`, {
        method: 'GET',
        headers: { 'Cache-Control': 'no-cache' },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const ok = response.ok;
      this.notify(ok);
      this.isChecking = false;
      return ok;
    } catch  {
      this.notify(false);
      this.isChecking = false;
      return false;
    }
  }

  public startMonitoring(intervalMs = 15000) {
    if (this.pingInterval) clearInterval(this.pingInterval);
    this.checkConnectivity();
    this.pingInterval = setInterval(() => {
      this.checkConnectivity();
    }, intervalMs);
  }

  public stopMonitoring() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }
}

export const networkService = new NetworkService();
export default networkService;
