import QRCode from 'qrcode';

/**
 * Returns an SVG <path> fragment (plus the module count) for embedding inline
 * inside another SVG document, rather than a standalone <svg> wrapper.
 */
export async function qrPathFragment(url: string): Promise<{ path: string; size: number }> {
  const data = QRCode.create(url, { errorCorrectionLevel: 'M' });
  const size = data.modules.size;
  const modules = data.modules.data;

  let path = '';
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (modules[row * size + col]) {
        path += `M${col},${row}h1v1h-1z`;
      }
    }
  }

  return { path, size };
}
