export async function startCustomerPush(_token: string, onStatus: (status: string) => void): Promise<() => void> {
 onStatus('Push notifications are available in the installed Android and iOS app.'); return () => {};
}
export async function unregisterCurrentPushDevice(): Promise<void> {}
