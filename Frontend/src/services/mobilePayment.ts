// Web preview deliberately has no native payment UI.
export type PaymentDetails = { name?: string; email?: string; phone?: string; merchantDisplayName?: string };
export type MobilePaymentResult = { paid: boolean; cancelled?: boolean; paymentIntentId?: string };
export async function ensureMobilePaymentAvailable(): Promise<void> {
 throw new Error('In-app card payment is available on Android and iOS. Open the mobile app to pay, or use cash on delivery in this browser preview.');
}
export async function payForOrder(_orderId: string, _details: PaymentDetails = {}): Promise<MobilePaymentResult> {
 await ensureMobilePaymentAvailable();
 return { paid: false };
}
