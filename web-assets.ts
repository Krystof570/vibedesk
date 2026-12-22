import { z } from "zod";
import { safePath } from "./project-files";

const rasterTypes: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

export const maxAssetBytes = 2_000_000;
export const encodedAssetLength = (bytes: number) => Math.ceil(bytes / 3) * 4;
const maxBase64Length = encodedAssetLength(maxAssetBytes);
export const maxTotalBase64Length = 6_000_000;

export function rasterMime(path: string) {
  const extension = path.split(".").at(-1)?.toLowerCase() ?? "";
  return path.includes(".") && Object.hasOwn(rasterTypes, extension)
    ? rasterTypes[extension]
    : undefined;
}

function rasterHeader(path: string, header: string) {
  switch (rasterMime(path)) {
    case "image/png":
      return header.startsWith("\x89PNG\r\n\x1a\n");
    case "image/jpeg":
      return header.startsWith("\xff\xd8\xff");
    case "image/webp":
      return header.startsWith("RIFF") && header.slice(8, 12) === "WEBP";
    case "image/gif":
      return /^GIF8[79]a/.test(header);
    default:
      return false;
  }
}

export const webAssets = z
  .record(
    z.string().refine((path) => safePath(path) && !!rasterMime(path)),
    z
      .string()
      .min(16)
      .max(maxBase64Length)
      .refine(
        (data) => data.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(data),
      ),
  )
  .refine((assets) => {
    const entries = Object.entries(assets);
    const bytes = entries.reduce((sum, [, data]) => sum + data.length, 0);
    return (
      entries.length <= 64 &&
      bytes <= maxTotalBase64Length &&
      entries.every(([path, data]) =>
        rasterHeader(path, atob(data.slice(0, 16))),
      )
    );
  }, "Neplatné obrázky nebo překročený limit projektu");

export type WebAssets = z.infer<typeof webAssets>;

export function encodeRaster(path: string, data: Uint8Array) {
  if (
    data.length < 12 ||
    data.length > maxAssetBytes ||
    !rasterHeader(path, String.fromCharCode(...data.subarray(0, 12)))
  )
    throw Error("Neplatný obrázek nebo velikost nad 2 MB: " + path);
  // Keep the argument count bounded on browsers without Uint8Array.toBase64.
  let binary = "";
  for (let offset = 0; offset < data.length; offset += 16384) {
    binary += String.fromCharCode(...data.subarray(offset, offset + 16384));
  }
  return btoa(binary);
}

export function rasterUrl(path: string, assets: WebAssets) {
  if (Object.hasOwn(assets, path))
    return "data:" + rasterMime(path) + ";base64," + assets[path];
}
