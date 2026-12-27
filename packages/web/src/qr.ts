import qrcode from 'qrcode-generator';

/** The empty border a QR code needs around it, in modules. */
const QUIET_ZONE = 4;

/** An SVG path with one square per dark module, and the size of its square view box. */
export function qrPath(content: string): { path: string; size: number } {
  const code = qrcode(0, 'M');
  code.addData(content);
  code.make();

  const modules = code.getModuleCount();
  let path = '';
  for (let row = 0; row < modules; row += 1) {
    for (let column = 0; column < modules; column += 1) {
      if (code.isDark(row, column)) {
        path += `M${column + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
      }
    }
  }
  return { path, size: modules + 2 * QUIET_ZONE };
}
