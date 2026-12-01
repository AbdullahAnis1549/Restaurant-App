export type UploadImageAsset = { uri: string; fileName?: string | null; mimeType?: string | null };
export async function appendUploadImage(form: FormData, field: string, asset: UploadImageAsset, fallbackName: string): Promise<void> {
 const response = await fetch(asset.uri);
 if (!response.ok) throw new Error('Could not read the selected photo. Choose the image again.');
 const blob = await response.blob();
 form.append(field, blob, asset.fileName || fallbackName);
}
