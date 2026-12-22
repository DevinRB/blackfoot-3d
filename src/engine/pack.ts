/** Reader for pipeline/tiles.py containers: gzip(u32 jsonLength | json | buffers). */
const TYPES: Record<string, new (b: ArrayBuffer, o: number, n: number) => ArrayLike<number>> = {
  i2: Int16Array, u2: Uint16Array, u4: Uint32Array, u1: Uint8Array, f4: Float32Array,
};

export interface Packed<T> { js: T; buf: Record<string, any> }

export function unpack<T>(ab: ArrayBuffer): Packed<T> {
  const n = new DataView(ab).getUint32(0, true);
  const js = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 4, n)));
  const buf: Record<string, any> = {};
  for (const [name, type, off, len] of js.buf) buf[name] = new TYPES[type](ab, 4 + n + off, len);
  return { js, buf };
}

export async function fetchPack<T>(url: string, signal?: AbortSignal): Promise<Packed<T>> {
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  const raw = await r.arrayBuffer();
  const b = new Uint8Array(raw, 0, 2);
  // Some hosts add Content-Encoding for .bin and the browser has already unzipped it.
  if (b[0] !== 0x1f || b[1] !== 0x8b) return unpack<T>(raw);
  const s = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
  return unpack<T>(await new Response(s).arrayBuffer());
}
