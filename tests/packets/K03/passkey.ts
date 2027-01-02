// A passkey, made and used in the test: what a phone or a laptop does when it's asked for one (WebAuthn level 3, ES256, no attestation).
import { createHash, createSign, generateKeyPairSync, type KeyObject, randomBytes } from 'node:crypto';

type MakeOptions = { challenge: string; rp: { id?: string } };
type UseOptions = { challenge: string; rpId?: string };

const sha256 = (data: string | Buffer): Buffer => createHash('sha256').update(data).digest();

/** Just enough CBOR for a key and its envelope: small whole numbers, short texts, bytes and maps. */
const head = (kind: number, size: number): Buffer => {
  if (size < 24) return Buffer.from([(kind << 5) | size]);
  return size < 256 ? Buffer.from([(kind << 5) | 24, size]) : Buffer.from([(kind << 5) | 25, size >> 8, size & 255]);
};
type Value = number | string | Buffer | Map<number | string, Value>;
const cbor = (value: Value): Buffer => {
  if (typeof value === 'number') return value < 0 ? head(1, -1 - value) : head(0, value);
  if (typeof value === 'string') return Buffer.concat([head(3, Buffer.byteLength(value)), Buffer.from(value)]);
  if (Buffer.isBuffer(value)) return Buffer.concat([head(2, value.length), value]);
  return Buffer.concat([head(5, value.size), ...[...value].flatMap(([key, item]) => [cbor(key), cbor(item)])]);
};

// The person is there, and the device knows who they are.
const PRESENT_AND_KNOWN = 0x05;
const WITH_A_NEW_KEY = 0x40;

export class Passkey {
  readonly #id = randomBytes(32);
  readonly #privateKey: KeyObject;
  readonly #publicKey: Buffer;
  readonly #origin: string;
  #rpId = '';

  constructor(origin: string) {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const { x = '', y = '' } = publicKey.export({ format: 'jwk' });
    this.#privateKey = privateKey;
    this.#origin = origin;
    const point = (part: string): Buffer => Buffer.from(part, 'base64url');
    this.#publicKey = cbor(
      new Map<number, Value>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, point(x)],
        [-3, point(y)],
      ]),
    );
  }

  make(options: MakeOptions): object {
    this.#rpId = options.rp.id ?? new URL(this.#origin).hostname;
    const idLength = Buffer.from([0, this.#id.length]);
    const key = Buffer.concat([Buffer.alloc(16), idLength, this.#id, this.#publicKey]);
    const data = Buffer.concat([this.#about(PRESENT_AND_KNOWN | WITH_A_NEW_KEY), key]);
    const envelope = cbor(
      new Map<string, Value>([
        ['fmt', 'none'],
        ['attStmt', new Map()],
        ['authData', data],
      ]),
    );
    return this.#answer({
      clientDataJSON: this.#asked('webauthn.create', options.challenge).toString('base64url'),
      attestationObject: envelope.toString('base64url'),
      transports: ['internal'],
    });
  }

  use(options: UseOptions): object {
    const asked = this.#asked('webauthn.get', options.challenge);
    const data = this.#about(PRESENT_AND_KNOWN);
    const signature = createSign('sha256').update(data).update(sha256(asked)).sign(this.#privateKey);
    return this.#answer({
      clientDataJSON: asked.toString('base64url'),
      authenticatorData: data.toString('base64url'),
      signature: signature.toString('base64url'),
    });
  }

  #asked(type: string, challenge: string): Buffer {
    return Buffer.from(JSON.stringify({ type, challenge, origin: this.#origin, crossOrigin: false }));
  }

  #about(flags: number): Buffer {
    return Buffer.concat([sha256(this.#rpId || new URL(this.#origin).hostname), Buffer.from([flags, 0, 0, 0, 0])]);
  }

  #answer(response: object): object {
    const id = this.#id.toString('base64url');
    return {
      id,
      rawId: id,
      type: 'public-key',
      authenticatorAttachment: 'platform',
      clientExtensionResults: {},
      response,
    };
  }
}
