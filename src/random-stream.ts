/**
 * Exact port of Unreal Engine's FRandomStream (LCG)
 * Matches Konsl's RandomStream implementation
 * 
 * LCG constants from Unreal Engine:
 * - Multiplier: 196314165
 * - Increment: 907633515
 */
export class RandomStream {
  private seed: number; // uint32

  constructor(seed: number) {
    // Cast to uint32 (same as Rust's cast_unsigned)
    this.seed = seed >>> 0;
  }

  /**
   * Mutates the internal seed using LCG formula
   * seed = seed * 196314165 + 907633515 (mod 2^32)
   */
  private mutateSeed(): void {
    // Use unsigned 32-bit arithmetic via >>> 0
    this.seed = (Math.imul(this.seed, 196314165) + 907633515) >>> 0;
  }

  /**
   * Returns a float in [0, 1) by interpreting top 23 bits of seed as IEEE 754 mantissa
   * Equivalent to: f32::from_bits(0x3F800000 | (seed >> 9)) - 1.0
   */
  private getFraction(): number {
    this.mutateSeed();
    // Take top 23 bits (seed >> 9), add 0x3F800000 (IEEE 754 exponent for 1.0)
    // Result is in [1.0, 2.0), subtract 1.0 to get [0.0, 1.0)
    const bits = (this.seed >>> 9) | 0x3F800000;
    // Convert bits to float using DataView
    const view = new DataView(new ArrayBuffer(4));
    view.setUint32(0, bits, false); // big-endian
    return view.getFloat32(0, false) - 1.0;
  }

  /** Returns random float in [0, 1) */
  frand(): number {
    return this.getFraction();
  }

  /** Returns random float in [min, max) */
  frandRange(min: number, max: number): number {
    return min + (max - min) * this.frand();
  }

  /** Returns random integer in [min, max) */
  irandRange(min: number, max: number): number {
    return min + Math.floor(this.frand() * (max - min));
  }

  /** Returns random boolean */
  randBool(): boolean {
    return this.frand() < 0.5;
  }

  /** Get current seed (for debugging) */
  getSeed(): number {
    return this.seed;
  }
}