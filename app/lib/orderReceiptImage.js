import { PDFiumLibrary } from "@hyzyla/pdfium";
import sharp from "sharp";

const A5_PAGE_HEIGHT = 596;
const MAX_IMAGE_HEIGHT = 12_000;

export async function renderOrderReceiptImage(pdf) {
  const library = await PDFiumLibrary.init();
  try {
    const document = await library.loadDocument(pdf);
    try {
      const scale = Math.min(2, MAX_IMAGE_HEIGHT / (document.getPageCount() * A5_PAGE_HEIGHT));
      const layers = [];
      let width = 0;
      let height = 0;
      for (const page of document.pages()) {
        try {
          const image = await page.render({
            scale,
            render: ({ data, width, height }) =>
              sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer(),
          });
          layers.push({ input: Buffer.from(image.data), left: 0, top: height });
          width = Math.max(width, image.width);
          height += image.height;
        } finally {
          page.close();
        }
      }

      if (layers.length === 1) return layers[0].input;
      return await sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
        .composite(layers)
        .png()
        .toBuffer();
    } finally {
      document.destroy();
    }
  } finally {
    library.destroy();
  }
}
