// Use UMD global injected in index.html; resolve lazily inside functions
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g: any = (globalThis as any);

export function downsampleTo16k(input: Float32Array, inputSampleRate: number): Int16Array {
  if (inputSampleRate === 16000) return floatTo16BitPCM(input);
  const ratio = inputSampleRate / 16000;
  const newLen = Math.round(input.length / ratio);
  const result = new Float32Array(newLen);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0, count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
      accum += input[i];
      count++;
    }
    result[offsetResult] = count ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return floatTo16BitPCM(result);
}

export function encodeMp3FromInt16(mono16k: Int16Array, kbps = 64): Uint8Array {
  const Mp3EncoderLocal: any = g?.lamejs?.Mp3Encoder || g?.Lame?.Mp3Encoder;
  if (!Mp3EncoderLocal) {
    throw new Error('LameJS not loaded (Mp3Encoder missing). Ensure lame.min.js is included before app bootstrap.');
  }
  const mp3encoder = new Mp3EncoderLocal(1, 16000, kbps);
  const samplesPerFrame = 1152;
  const out: number[] = [];
  for (let i = 0; i < mono16k.length; i += samplesPerFrame) {
    const frame = mono16k.subarray(i, i + samplesPerFrame);
    const buf = mp3encoder.encodeBuffer(frame);
    if (buf.length) out.push(...buf);
  }
  const end = mp3encoder.flush();
  if (end.length) out.push(...end);
  return new Uint8Array(out);
}

export function uint8ToBase64(u8: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < u8.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + chunkSize)));
  }
  return btoa(binary);
}

function floatTo16BitPCM(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  return out;
}