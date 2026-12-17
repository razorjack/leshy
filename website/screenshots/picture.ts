import fs from "node:fs";
import path from "node:path";
import type { Locator } from "playwright";
import { type AppSession, photographWindow, type WindowSize } from "./app.ts";
import type { PictureSize, SceneSizes } from "./manifest.ts";

/**
 * One scene's pictures: the window in two widths, and a close-up for phones, where a whole window
 * is too small to read. The page draws the shadow.
 */

const DETAIL_WIDTH = 960;
const WEBP_QUALITY = 0.9;

/** A part of the window, in points. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Output {
  file: string;
  rect: Rect;
  width: number;
}

interface Capture {
  folder: string;
  name: string;
  window: WindowSize;
  detail: Rect;
}

/** Writes `<name>.webp`, `<name>-small.webp` and `<name>-detail.webp` into the folder. */
export const capturePictures = async (
  session: AppSession,
  { folder, name, window, detail }: Capture,
): Promise<SceneSizes> => {
  const png = await photographWindow(session, path.join(folder, `${name}.png`));
  const whole = { x: 0, y: 0, ...window };
  const large = { file: `${name}.webp`, rect: whole, width: window.width * 2 };
  const small = { file: `${name}-small.webp`, rect: whole, width: window.width };
  const closeUp = { file: `${name}-detail.webp`, rect: detail, width: DETAIL_WIDTH };
  const outputs: Output[] = [large, small, closeUp];

  const settings = { png: png.toString("base64"), window, outputs, quality: WEBP_QUALITY };
  const pictures = await session.page.evaluate<string[]>(
    `(${ENCODE_IN_PAGE})(${JSON.stringify(settings)})`,
  );
  for (const [index, { file }] of outputs.entries())
    fs.writeFileSync(path.join(folder, file), Buffer.from(pictures[index]!, "base64"));
  return { window: sizeOf(large), detail: sizeOf(closeUp) };
};

const sizeOf = ({ rect, width }: Output): PictureSize => ({
  width,
  height: Math.round((width * rect.height) / rect.width),
});

/** The element's place in the window, with some ground around it. */
export const around = async (element: Locator, margin: number): Promise<Rect> => {
  const box = await element.boundingBox();
  if (!box) throw new Error("the close-up's element is not on the page");
  return {
    x: Math.max(0, Math.round(box.x - margin)),
    y: Math.max(0, Math.round(box.y - margin)),
    width: Math.round(box.width + 2 * margin),
    height: Math.round(box.height + 2 * margin),
  };
};

/**
 * Chromium scales and encodes the pictures, so the run needs no image library. The page's origin
 * is the window's top left corner, because Leshy draws its own title bar.
 */
const ENCODE_IN_PAGE = `async ({ png, window: size, outputs, quality }) => {
  const bytes = Uint8Array.from(atob(png), (character) => character.charCodeAt(0));
  const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const scale = image.width / size.width;
  if (Math.abs(image.height / scale - size.height) > 1)
    throw new Error("the capture is " + image.width + "×" + image.height + " pixels");
  const pictures = [];
  for (const { rect, width } of outputs) {
    const canvas = new OffscreenCanvas(width, Math.round((width * rect.height) / rect.width));
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, rect.x * scale, rect.y * scale, rect.width * scale,
      rect.height * scale, 0, 0, canvas.width, canvas.height);
    const blob = await canvas.convertToBlob({ type: "image/webp", quality });
    const encoded = new Uint8Array(await blob.arrayBuffer());
    let text = "";
    for (let index = 0; index < encoded.length; index += 0x8000)
      text += String.fromCharCode(...encoded.subarray(index, index + 0x8000));
    pictures.push(btoa(text));
  }
  return pictures;
}`;
