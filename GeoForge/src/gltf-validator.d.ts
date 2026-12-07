declare module 'gltf-validator' {
  const validator: { validateBytes(bytes: Uint8Array, options?: Record<string, unknown>): Promise<{ issues: { numErrors: number; [key: string]: unknown } }> };
  export default validator;
}
