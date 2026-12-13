/**
 * Leitura de QR Code no navegador: usa o leitor nativo (BarcodeDetector, no
 * Chrome do Android) e, sem ele (iPhone), a biblioteca jsQR, carregada só
 * quando precisa.
 */

type Detector = { detect: (fonte: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type ConstrutorDetector = new (opcoes: { formats: string[] }) => Detector;

let detectorNativo: Detector | null | undefined;

async function nativo(): Promise<Detector | null> {
  if (detectorNativo !== undefined) return detectorNativo;
  const C = (globalThis as { BarcodeDetector?: ConstrutorDetector & { getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
  try {
    detectorNativo = C && (await C.getSupportedFormats?.())?.includes("qr_code") ? new C({ formats: ["qr_code"] }) : null;
  } catch {
    detectorNativo = null;
  }
  return detectorNativo;
}

/** Lê o QR de um quadro (vídeo ou imagem). `null` = nenhum QR encontrado. */
export async function lerQuadro(
  fonte: HTMLVideoElement | ImageBitmap,
  canvas: HTMLCanvasElement,
  { insistir = false } = {},
): Promise<string | null> {
  const d = await nativo();
  if (d) {
    try {
      const r = await d.detect(fonte);
      if (r[0]?.rawValue) return r[0].rawValue;
      if (!insistir) return null;
    } catch {
      // cai para o jsQR
    }
  }
  const largura = fonte instanceof HTMLVideoElement ? fonte.videoWidth : fonte.width;
  const altura = fonte instanceof HTMLVideoElement ? fonte.videoHeight : fonte.height;
  if (!largura || !altura) return null;
  const jsQR = (await import("jsqr")).default;
  // Tamanhos de leitura: o QR do cupom é pequeno; foto grande ganha uma tentativa maior.
  const lados = insistir ? [1000, 1600] : [800];
  for (const lado of lados) {
    const escala = Math.min(1, lado / Math.max(largura, altura));
    const w = Math.round(largura * escala);
    const h = Math.round(altura * escala);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(fonte, 0, 0, w, h);
    const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, {
      inversionAttempts: insistir ? "attemptBoth" : "dontInvert",
    });
    if (r?.data) return r.data;
  }
  return null;
}

/** Lê o QR de uma foto (câmera do aparelho ou galeria). */
export async function lerQrDaFoto(arquivo: File): Promise<string | null> {
  const imagem = await createImageBitmap(arquivo);
  try {
    return await lerQuadro(imagem, document.createElement("canvas"), { insistir: true });
  } finally {
    imagem.close();
  }
}
