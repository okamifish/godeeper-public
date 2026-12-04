import { api } from "@/lib/api";
import { isAuthenticated } from "@/lib/auth";

const IMAGE_MIME = /^image\/(png|jpeg|jpg|webp|gif|avif)$/i;
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;

export const IMAGE_MAX_EDGE = 1280;

export function isImageFile(file: File): boolean {
  return IMAGE_MIME.test(file.type) || IMAGE_EXT.test(file.name);
}

/** 等比缩放到最长边不超过 maxEdge；小图不放大 */
export function fitImageSize(width: number, height: number, maxEdge = IMAGE_MAX_EDGE) {
  const longest = Math.max(width, height);
  if (!Number.isFinite(longest) || longest <= 0) {
    return { width: 0, height: 0 };
  }
  const scale = longest > maxEdge ? maxEdge / longest : 1;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image decode failed"));
    image.src = src;
  });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("image read failed"));
    reader.readAsDataURL(file);
  });
}

export interface ImportedImage {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * 画布图片只保存对象存储 URL；上传失败或未登录时回退为 data URL，
 * 保证离线/本地模式仍能添加图片。
 */
export const STORAGE_REF_PREFIX = "gdstorage://";

export async function persistImageUrl(dataUrl: string): Promise<string> {
  if (!isAuthenticated()) return dataUrl;
  try {
    const path = await api.uploadImage(dataUrl);
    return `${STORAGE_REF_PREFIX}${path}`;
  } catch {
    return dataUrl;
  }
}

/** 读取图片并压缩到最长边 1280px，避免画布快照被原图撑爆 */
export async function readImageFile(file: File, maxEdge = IMAGE_MAX_EDGE): Promise<ImportedImage> {
  // GIF 动图不走 canvas，避免丢失动画
  if (file.type === "image/gif") {
    return { dataUrl: await readAsDataUrl(file), width: 0, height: 0 };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    const naturalWidth = image.naturalWidth || image.width;
    const naturalHeight = image.naturalHeight || image.height;
    const fitted = fitImageSize(naturalWidth, naturalHeight, maxEdge);

    if (!fitted.width || !fitted.height) {
      return { dataUrl: await readAsDataUrl(file), width: naturalWidth, height: naturalHeight };
    }

    const canvas = document.createElement("canvas");
    canvas.width = fitted.width;
    canvas.height = fitted.height;
    const context = canvas.getContext("2d");
    if (!context) {
      return { dataUrl: await readAsDataUrl(file), width: naturalWidth, height: naturalHeight };
    }

    context.drawImage(image, 0, 0, fitted.width, fitted.height);
    const mime = file.type === "image/png" ? "image/png" : "image/jpeg";
    return {
      dataUrl: canvas.toDataURL(mime, 0.86),
      width: fitted.width,
      height: fitted.height,
    };
  } catch (error) {
    // 解码失败说明这不是一张能显示的图片。以前这里回退成 data URL，
    // 结果是画布上多出一张裂图、还弹「已添加图片节点」，比直接报错更误导用户。
    throw new Error(`IMAGE_DECODE_FAILED: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
