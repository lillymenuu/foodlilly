/**
 * Reduz a foto no navegador antes de enviar: lado maior até `maximo` px, em WebP
 * (ou JPEG, se o navegador não gerar WebP). Uma foto de celular de 5 MB fica com
 * uns 150–300 KB. A orientação da câmera (EXIF) é aplicada.
 */
export async function reduzirFoto(
  arquivo: File,
  maximo = 1200,
  qualidade = 0.82,
): Promise<Blob> {
  const imagem = await abrir(arquivo);
  const escala = Math.min(1, maximo / Math.max(imagem.width, imagem.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(imagem.width * escala));
  canvas.height = Math.max(1, Math.round(imagem.height * escala));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Sem canvas");
  // Fundo branco: PNG transparente não fica preto no JPEG.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);
  if ("close" in imagem) imagem.close();

  const webp = await paraBlob(canvas, "image/webp", qualidade);
  if (webp?.type === "image/webp") return webp;
  const jpeg = await paraBlob(canvas, "image/jpeg", qualidade);
  if (!jpeg) throw new Error("Não gerou a imagem");
  return jpeg;
}

async function abrir(arquivo: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  } catch {
    // Navegadores antigos: pela tag <img>.
    const url = URL.createObjectURL(arquivo);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

const paraBlob = (canvas: HTMLCanvasElement, tipo: string, qualidade: number) =>
  new Promise<Blob | null>((ok) => canvas.toBlob(ok, tipo, qualidade));
