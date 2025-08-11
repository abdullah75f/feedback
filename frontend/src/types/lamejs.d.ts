declare module 'lamejs' {
    class Mp3Encoder {
      constructor(channels: number, sampleRate: number, kbps: number);
      encodeBuffer(buffer: Int16Array): Uint8Array | number[];
      flush(): Uint8Array | number[];
    }
  
    const lamejs: { Mp3Encoder: typeof Mp3Encoder };
    export { Mp3Encoder };
    export default lamejs;
  }