export const JXL_MAX_PIXELS = 40_000_000;
export const JXL_MAX_BYTES = 50 * 1024 * 1024;
const invalid = () => new Error('O arquivo JPEG XL está inválido ou incompleto.');
export function validateJxlDimensions(width: number, height: number) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 32767 || height > 32767 || width * height > JXL_MAX_PIXELS)
    throw new Error('O JPEG XL deve ter até 40 megapixels e 32.767 pixels por lado.');
}
/** Raw codestream and ISO/IEC 18181-2 container: only collect the small size header. */
function codestreamPrefix(bytes: Uint8Array): Uint8Array {
  if (bytes[0] === 0xff && bytes[1] === 0x0a) return bytes.subarray(0, 32);
  const signature = [0,0,0,12,74,88,76,32,13,10,135,10];
  if (!signature.every((value,index) => bytes[index] === value)) throw invalid();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const prefix: number[] = [];
  let expectedPart = 0;
  let boxes = 0;
  for (let offset = 12; offset < bytes.length;) {
    if (++boxes > 4096) throw invalid();
    if (offset + 8 > bytes.length) throw invalid();
    let size = view.getUint32(offset); let header = 8;
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    if (size === 1) {
      if (offset + 16 > bytes.length) throw invalid();
      size = view.getUint32(offset + 8) * 2 ** 32 + view.getUint32(offset + 12); header = 16;
    } else if (size === 0) size = bytes.length - offset;
    if (!Number.isSafeInteger(size) || size < header || offset + size > bytes.length) throw invalid();
    let start = offset + header;
    if (type === 'jxlc') {
      if (prefix.length) throw invalid();
      return bytes.subarray(start, Math.min(start + 32, offset + size));
    }
    if (type === 'jxlp') {
      if (size < header + 4) throw invalid();
      const part = view.getUint32(start);
      if ((part & 0x7fffffff) !== expectedPart++) throw invalid();
      start += 4;
      prefix.push(...bytes.subarray(start, Math.min(start + 32 - prefix.length, offset + size)));
      if (prefix.length >= 32 || (part & 0x80000000)) return Uint8Array.from(prefix);
    }
    offset += size;
  }
  if (prefix.length) return Uint8Array.from(prefix);
  throw invalid();
}
/** SizeHeader follows libjxl lib/jxl/headers.cc; all bit fields are little-endian. */
export function readJxlDimensions(buffer: ArrayBuffer): {width: number; height: number} {
  if (!buffer.byteLength || buffer.byteLength > JXL_MAX_BYTES) throw new Error('O JPEG XL deve ter até 50 MB.');
  const prefix = codestreamPrefix(new Uint8Array(buffer));
  if (prefix[0] !== 0xff || prefix[1] !== 0x0a) throw invalid();
  let position = 16;
  const bits = (count: number) => {
    if (position + count > prefix.length * 8) throw invalid();
    let value = 0;
    for(let i=0;i<count;i++,position++) value += ((prefix[position >> 3] >> (position & 7)) & 1) * 2 ** i;
    return value;
  };
  const dimension = () => 1 + bits([9,13,18,30][bits(2)]);
  const small = bits(1) === 1;
  const height = small ? (bits(5) + 1) * 8 : dimension();
  const ratio = bits(3);
  const ratios = [[1,1],[12,10],[4,3],[3,2],[16,9],[5,4],[2,1]];
  const width = ratio ? Math.floor(height * ratios[ratio-1][0] / ratios[ratio-1][1]) : small ? (bits(5) + 1) * 8 : dimension();
  validateJxlDimensions(width,height);
  return {width,height};
}
