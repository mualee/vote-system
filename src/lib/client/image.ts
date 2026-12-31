const MAX_SIDE = 640;

/** ຫຍໍ້ຮູບໃນ browser ແລ້ວຄືນເປັນ base64 JPEG. ການຫຍໍ້ຍັງລຶບ GPS ແລະ EXIF ອອກນຳ */
export async function shrinkImage(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("ເປີດຮູບນີ້ບໍ່ໄດ້. ໃຫ້ໃຊ້ JPG, PNG ຫຼື WebP");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // JPEG ບໍ່ມີຄວາມໂປ່ງໃສ
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82).split(",")[1];
}
