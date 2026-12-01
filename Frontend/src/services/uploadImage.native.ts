import { File } from 'expo-file-system';
export type UploadImageAsset = { uri: string; fileName?: string | null; mimeType?: string | null };
export async function appendUploadImage(form: FormData, field: string, asset: UploadImageAsset, _fallbackName: string): Promise<void> {
 const file = new File(asset.uri);
 if (!file.exists) throw new Error('This photo is no longer available. Choose the image again.');
 // Expo fetch consumes File.bytes(); legacy { uri, name, type } parts are unsupported.
 form.append(field, file);
}
