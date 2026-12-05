import crypto from "node:crypto";

interface CborDecodeResult {
  value: unknown;
  offset: number;
}

function readUint(buf: Uint8Array, offset: number, additional: number): { val: number; next: number } {
  if (additional < 24) return { val: additional, next: offset };
  if (additional === 24) {
    if (offset + 1 > buf.length) throw new Error("Truncated CBOR uint8");
    return { val: buf[offset]!, next: offset + 1 };
  }
  if (additional === 25) {
    if (offset + 2 > buf.length) throw new Error("Truncated CBOR uint16");
    return { val: (buf[offset]! << 8) | buf[offset + 1]!, next: offset + 2 };
  }
  if (additional === 26) {
    if (offset + 4 > buf.length) throw new Error("Truncated CBOR uint32");
    const dv = new DataView(buf.buffer, buf.byteOffset + offset, 4);
    return { val: dv.getUint32(0, false), next: offset + 4 };
  }
  throw new Error(`Unsupported CBOR length encoding: ${additional}`);
}

export function decodeCbor(buf: Uint8Array, offset = 0): CborDecodeResult {
  if (offset >= buf.length) throw new Error("Unexpected end of CBOR input");
  const initial = buf[offset++]!;
  const major = initial >> 5;
  const additional = initial & 0x1f;

  if (major === 0) {
    const { val, next } = readUint(buf, offset, additional);
    return { value: val, offset: next };
  }
  if (major === 1) {
    const { val, next } = readUint(buf, offset, additional);
    return { value: -1 - val, offset: next };
  }
  if (major === 2) {
    const { val: len, next } = readUint(buf, offset, additional);
    if (next + len > buf.length) throw new Error("Truncated CBOR bytes");
    return { value: buf.slice(next, next + len), offset: next + len };
  }
  if (major === 3) {
    const { val: len, next } = readUint(buf, offset, additional);
    if (next + len > buf.length) throw new Error("Truncated CBOR text");
    return {
      value: new TextDecoder().decode(buf.slice(next, next + len)),
      offset: next + len,
    };
  }
  if (major === 4) {
    const { val: len, next } = readUint(buf, offset, additional);
    let cursor = next;
    const arr: unknown[] = [];
    for (let i = 0; i < len; i++) {
      const item = decodeCbor(buf, cursor);
      arr.push(item.value);
      cursor = item.offset;
    }
    return { value: arr, offset: cursor };
  }
  if (major === 5) {
    const { val: len, next } = readUint(buf, offset, additional);
    let cursor = next;
    const map = new Map<unknown, unknown>();
    for (let i = 0; i < len; i++) {
      const k = decodeCbor(buf, cursor);
      const v = decodeCbor(buf, k.offset);
      map.set(k.value, v.value);
      cursor = v.offset;
    }
    return { value: map, offset: cursor };
  }
  if (major === 7) {
    if (additional === 20) return { value: false, offset };
    if (additional === 21) return { value: true, offset };
    if (additional === 22) return { value: null, offset };
  }

  throw new Error(`Unsupported CBOR major type ${major} / additional ${additional}`);
}

export interface ParsedAuthenticatorData {
  rpIdHash: Buffer;
  flags: number;
  userPresent: boolean;
  userVerified: boolean;
  attestedDataIncluded: boolean;
  signCount: number;
  credentialId?: Buffer;
  cosePublicKey?: Map<unknown, unknown>;
}

export function parseAuthenticatorData(rawAuthData: Uint8Array): ParsedAuthenticatorData {
  if (rawAuthData.length < 37) {
    throw new Error("Invalid authenticatorData: too short");
  }
  const buf = Buffer.from(rawAuthData);
  const rpIdHash = buf.subarray(0, 32);
  const flags = buf[32]!;
  const signCount = buf.readUInt32BE(33);

  const userPresent = Boolean(flags & 0x01);
  const userVerified = Boolean(flags & 0x04);
  const attestedDataIncluded = Boolean(flags & 0x40);

  if (!attestedDataIncluded) {
    return { rpIdHash, flags, userPresent, userVerified, attestedDataIncluded, signCount };
  }

  if (buf.length < 55) {
    throw new Error("Invalid attestedCredentialData: too short");
  }

  const credIdLen = buf.readUInt16BE(53);
  const credEnd = 55 + credIdLen;
  if (buf.length < credEnd) {
    throw new Error("Invalid credentialId length in authenticatorData");
  }

  const credentialId = buf.subarray(55, credEnd);
  const decodedKey = decodeCbor(buf.subarray(credEnd));
  if (!(decodedKey.value instanceof Map)) {
    throw new Error("Invalid COSE public key format");
  }

  return {
    rpIdHash,
    flags,
    userPresent,
    userVerified,
    attestedDataIncluded,
    signCount,
    credentialId,
    cosePublicKey: decodedKey.value,
  };
}

function toUint8Array(val: unknown): Uint8Array | null {
  if (val instanceof Uint8Array) return val;
  if (ArrayBuffer.isView(val)) {
    return new Uint8Array(val.buffer, val.byteOffset, val.byteLength);
  }
  return null;
}

export function coseKeyToSpkiPem(coseKey: Map<unknown, unknown>): {
  spkiPem: string;
  algorithm: number;
} {
  const kty = coseKey.get(1);
  const alg = coseKey.get(3);

  // EC2 P-256 (ES256, alg = -7)
  if (kty === 2 && alg === -7) {
    const crv = coseKey.get(-1);
    const x = toUint8Array(coseKey.get(-2));
    const y = toUint8Array(coseKey.get(-3));
    if (crv !== 1 || !x || !y) {
      throw new Error("Unsupported EC2 curve or coordinates in WebAuthn key");
    }
    const keyObj = crypto.createPublicKey({
      key: {
        kty: "EC",
        crv: "P-256",
        x: Buffer.from(x).toString("base64url"),
        y: Buffer.from(y).toString("base64url"),
      },
      format: "jwk",
    });
    const spkiPem = keyObj.export({ type: "spki", format: "pem" }) as string;
    return { spkiPem, algorithm: -7 };
  }

  // RSA (RS256, alg = -257)
  if (kty === 3 && alg === -257) {
    const n = toUint8Array(coseKey.get(-1));
    const e = toUint8Array(coseKey.get(-2));
    if (!n || !e) {
      throw new Error("Invalid RSA modulus/exponent in WebAuthn key");
    }
    const keyObj = crypto.createPublicKey({
      key: {
        kty: "RSA",
        n: Buffer.from(n).toString("base64url"),
        e: Buffer.from(e).toString("base64url"),
      },
      format: "jwk",
    });
    const spkiPem = keyObj.export({ type: "spki", format: "pem" }) as string;
    return { spkiPem, algorithm: -257 };
  }

  throw new Error(`Unsupported WebAuthn key algorithm (kty=${String(kty)}, alg=${String(alg)})`);
}

export function extractSpkiFromAttestationObject(attestationObjectB64Url: string): {
  authData: ParsedAuthenticatorData;
  credentialIdB64Url: string;
  spkiPem: string;
  algorithm: number;
} {
  const attBytes = Buffer.from(attestationObjectB64Url, "base64url");
  const decoded = decodeCbor(attBytes);
  if (!(decoded.value instanceof Map)) {
    throw new Error("Invalid WebAuthn attestationObject CBOR");
  }
  const rawAuthData = decoded.value.get("authData");
  if (!(rawAuthData instanceof Uint8Array)) {
    throw new Error("Missing authData in attestationObject");
  }
  const authData = parseAuthenticatorData(rawAuthData);
  if (!authData.credentialId || !authData.cosePublicKey) {
    throw new Error("Missing attested credential data");
  }
  const { spkiPem, algorithm } = coseKeyToSpkiPem(authData.cosePublicKey);
  return {
    authData,
    credentialIdB64Url: authData.credentialId.toString("base64url"),
    spkiPem,
    algorithm,
  };
}

export function verifyWebAuthnSignature(params: {
  spkiPem: string;
  algorithm: number;
  authenticatorData: Uint8Array;
  clientDataJSON: Uint8Array;
  signature: Uint8Array;
}): boolean {
  const clientDataHash = crypto.createHash("sha256").update(params.clientDataJSON).digest();
  const signedData = Buffer.concat([Buffer.from(params.authenticatorData), clientDataHash]);
  const publicKey = crypto.createPublicKey(params.spkiPem);

  if (params.algorithm === -7 || params.algorithm === -257) {
    return crypto.verify("sha256", signedData, publicKey, Buffer.from(params.signature));
  }
  return false;
}
