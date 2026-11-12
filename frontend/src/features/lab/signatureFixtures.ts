/** Public fixtures copied verbatim from the independently verified P6-SIG-01 vectors.
 * Mail: https://eips.ethereum.org/EIPS/eip-712#test-cases
 * Authorization: Python/cast reference and reproducible script in signatureLab.test.ts.
 * Decimal uint256 strings preserve exact values in JSON. No private key or signing.
 */
export const SIGNATURE_FIXTURES = [
  {
    "id": "mail",
    "title": "Ether Mail · EIP-712",
    "document": {
      "domain": {
        "name": "Ether Mail",
        "version": "1",
        "chainId": "1",
        "verifyingContract": "0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC"
      },
      "types": {
        "EIP712Domain": [
          {
            "name": "name",
            "type": "string"
          },
          {
            "name": "version",
            "type": "string"
          },
          {
            "name": "chainId",
            "type": "uint256"
          },
          {
            "name": "verifyingContract",
            "type": "address"
          }
        ],
        "Person": [
          {
            "name": "name",
            "type": "string"
          },
          {
            "name": "wallet",
            "type": "address"
          }
        ],
        "Mail": [
          {
            "name": "from",
            "type": "Person"
          },
          {
            "name": "to",
            "type": "Person"
          },
          {
            "name": "contents",
            "type": "string"
          }
        ]
      },
      "primaryType": "Mail",
      "message": {
        "from": {
          "name": "Cow",
          "wallet": "0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826"
        },
        "to": {
          "name": "Bob",
          "wallet": "0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB"
        },
        "contents": "Hello, Bob!"
      }
    },
    "signature": "0x4355c47d63924e8a72e509b65029052eb6c299d53a04e167c5775fd466751c9d07299936d304c153f6443dfa05f40ff007d72911b6f72307f996231605b915621c",
    "expectedSigner": "0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826",
    "hashes": {
      "domainSeparator": "0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f",
      "messageHash": "0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e",
      "signingDigest": "0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2"
    }
  },
  {
    "id": "authorization",
    "title": "Authorization · nonce & deadline",
    "document": {
      "domain": {
        "name": "TrustLaunch Signature Lab",
        "version": "1",
        "chainId": "11155111",
        "verifyingContract": "0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC"
      },
      "types": {
        "EIP712Domain": [
          {
            "name": "name",
            "type": "string"
          },
          {
            "name": "version",
            "type": "string"
          },
          {
            "name": "chainId",
            "type": "uint256"
          },
          {
            "name": "verifyingContract",
            "type": "address"
          }
        ],
        "LabAuthorization": [
          {
            "name": "action",
            "type": "string"
          },
          {
            "name": "nonce",
            "type": "uint256"
          },
          {
            "name": "deadline",
            "type": "uint256"
          }
        ]
      },
      "primaryType": "LabAuthorization",
      "message": {
        "action": "Học chữ ký 🚀",
        "nonce": "7",
        "deadline": "2000000000"
      }
    },
    "signature": "0x87a1976a7fcb8b391fdfbde466b19ff0808a78e51b625db0cbc5e294c42b68e51aa5b43cfa7f317447124479a9c5c6237c30af5c53571345044e3b0b1cfd5ade1c",
    "expectedSigner": "0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826",
    "hashes": {
      "domainSeparator": "0x2356636cc7956efa8dd93c4ea601238fcf1ddeaa4cda888c125baeb849829f77",
      "messageHash": "0x0313b0e44582d1d7b09e26a0ff06983f1943f804af8bd5f4814342e150bdddeb",
      "signingDigest": "0x6a7830f794adf038313292e0a48c549b94f68e241dccc2beda60f05a17e0f5ed"
    }
  }
] as const;
export type SignatureFixtureId = typeof SIGNATURE_FIXTURES[number]['id'];
export const MAX_SIGNATURE_JSON_CHARS = 16_384;
export interface SignatureForm {
  fixtureId: SignatureFixtureId;
  name: string; version: string; chainId: string; verifyingContract: string;
  messageJson: string; signature: string; expectedSigner: string; expectedNonce: string; now: string;
}
export function signatureFixture(id: SignatureFixtureId) {return SIGNATURE_FIXTURES.find(f => f.id === id)!;}
export function createSignatureForm(id: SignatureFixtureId = 'mail'): SignatureForm {
  const fixture = signatureFixture(id);
  return {fixtureId: id, ...fixture.document.domain, messageJson: JSON.stringify(fixture.document.message, null, 2),
    signature: fixture.signature, expectedSigner: fixture.expectedSigner, expectedNonce: '7', now: '1999999999'};
}
