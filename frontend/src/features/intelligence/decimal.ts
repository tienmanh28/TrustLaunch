import {messages} from '../../i18n';

const t = () => messages('research').decimal;
/** Exact decimal arithmetic with BigInt; only division rounds (half away from zero). */
export class Decimal {
  private constructor(
    readonly coefficient: bigint,
    readonly scale: number,
  ) {}
  static parse(value: string): Decimal {
    if (!/^-?\d+(\.\d+)?$/.test(value) || value.length > 200)
      throw new Error(t().invalidDecimal);
    const [whole, fraction = ""] = value.split(".");
    return new Decimal(BigInt(whole + fraction), fraction.length);
  }
  static raw(coefficient: bigint, scale: number) {
    return new Decimal(coefficient, scale);
  }
  add(other: Decimal): Decimal {
    const scale = Math.max(this.scale, other.scale);
    return new Decimal(
      this.coefficient * 10n ** BigInt(scale - this.scale) +
        other.coefficient * 10n ** BigInt(scale - other.scale),
      scale,
    );
  }
  subtract(other: Decimal) {
    return this.add(new Decimal(-other.coefficient, other.scale));
  }
  multiply(other: Decimal) {
    return new Decimal(
      this.coefficient * other.coefficient,
      this.scale + other.scale,
    );
  }
  divide(other: Decimal, digits = 6): string {
    if (!other.coefficient) throw new Error(t().divideByZero);
    if (!Number.isInteger(digits) || digits < 0 || digits > 18)
      throw new Error(t().invalidPrecision);
    const numerator = this.coefficient * 10n ** BigInt(other.scale + digits);
    const denominator = other.coefficient * 10n ** BigInt(this.scale);
    let quotient = numerator / denominator;
    const remainder = numerator % denominator;
    if (
      (remainder < 0 ? -remainder : remainder) * 2n >=
      (denominator < 0 ? -denominator : denominator)
    )
      quotient += numerator < 0n !== denominator < 0n ? -1n : 1n;
    return new Decimal(quotient, digits).toString();
  }
  toString(): string {
    const negative = this.coefficient < 0;
    const raw = (negative ? -this.coefficient : this.coefficient)
      .toString()
      .padStart(this.scale + 1, "0");
    return `${negative ? "-" : ""}${this.scale ? raw.slice(0, -this.scale) + "." + raw.slice(-this.scale) : raw}`;
  }
}
