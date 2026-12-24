// SPDX-License-Identifier: Apache-2.0
// Telegraph direct miner requests: signing, the 402 escrow handshake, transport labelling and fallbacks.
import test from "node:test";
import assert from "node:assert/strict";
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { keccak_256 } from "@noble/hashes/sha3.js";
import { personalSign, addressOf, escrowChallenge, escrowHeader, transport, ask } from "../api/_lib/telegraph.js";

const PK = "0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01a3f362318"; // public test key, never funded
const MESSAGE = "Telegraph Escrow Payment\n\nWallet: x\nNonce: 0x01";
// Produced by viem's account.signMessage for the same key and message.
const VIEM_SIGNATURE =
  "0xdbecc43e42c17f565d262d0a8194cb47c978ee87d405779b0fb6b8537ffab2ed258fe57cef4ac1a6a81411a4c1f1ec11e7e04d3df1ca8acef6e0cae9ed5951e31b";

const CHALLENGE = {
  accepts: [
    { scheme: "exact", price: "$0.01", network: "eip155:84532", payTo: "0xC0A3FB6d3F1f4B54617d29ffbdA4663Af5F96e2e" },
    {
      scheme: "escrow",
      price: "$0.01",
      network: "eip155:11155111",
      payTo: "0x72a70e949362670bf8bcead24efc5b8f950aa08b",
      extra: {
        message:
          "Telegraph Escrow Payment\n\nWallet: {from}\nPay To: 0x72a70e949362670bf8bcead24efc5b8f950aa08b\nNetwork: eip155:11155111\nAmount: 10000 uUSDC\nResource: /v1/ask/7039\nNonce: {nonce}\nValid After: {validAfter}\nValid Before: {validBefore}",
        resource: "/v1/ask/7039",
      },
    },
  ],
};
const MINER = { id: "7039", slug: "osuwon-footing", name: "Osuwon", intent: "DNS_RECORD_LOOKUP_GENERAL", endpoint: "/footing", method: "GET", direct: "https://miner.example/footing" };

function recover(message, signature) {
  const enc = new TextEncoder();
  const body = enc.encode(message);
  const prefix = enc.encode(`\x19Ethereum Signed Message:\n${body.length}`);
  const all = new Uint8Array(prefix.length + body.length);
  all.set(prefix);
  all.set(body, prefix.length);
  const raw = Buffer.from(signature.slice(2), "hex");
  const sig = secp256k1.Signature.fromBytes(raw.subarray(0, 64), "compact").addRecoveryBit(raw[64] - 27);
  const pub = sig.recoverPublicKey(keccak_256(all)).toBytes(false);
  return "0x" + Buffer.from(keccak_256(pub.slice(1)).slice(-20)).toString("hex");
}

function withFetch(router, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = async (url, opts = {}) => router(String(url), opts);
  return fn().finally(() => (globalThis.fetch = original));
}
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const registry = (url) =>
  url.includes("/api/miners/")
    ? json({ miner: { registration_id: 7039, slug: "osuwon-footing", activation_status: "active", validation: [{ routable: true }] } })
    : url.endsWith("/api/epoch")
      ? json({ current_epoch: 265 })
      : null;

test("EIP-191 signatures match viem byte for byte and recover to the signer", () => {
  assert.equal(personalSign(MESSAGE, PK), VIEM_SIGNATURE);
  assert.equal(addressOf(PK), "0x2c7536E3605D9C16a7a3D7b1898e529396a65c23");
  assert.equal(recover(MESSAGE, VIEM_SIGNATURE), addressOf(PK).toLowerCase());
});

test("The escrow header signs the node's own message with the wallet lowercased", () => {
  const ch = escrowChallenge(new Headers(), CHALLENGE);
  assert.equal(ch.scheme, "escrow");
  assert.equal(ch.amount, "10000");
  const env = JSON.parse(Buffer.from(escrowHeader(ch, PK, 1_800_000_000), "base64").toString());
  assert.equal(env.scheme, "escrow");
  assert.equal(env.network, "eip155:11155111");
  const a = env.payload.authorization;
  assert.equal(a.value, "10000");
  assert.equal(Number(a.validBefore) - Number(a.validAfter), 70);
  const message = CHALLENGE.accepts[1].extra.message
    .replace("{from}", a.from.toLowerCase())
    .replace("{nonce}", a.nonce)
    .replace("{validAfter}", a.validAfter)
    .replace("{validBefore}", a.validBefore);
  assert.equal(recover(message, env.payload.signature), addressOf(PK).toLowerCase());
});

test("The PAYMENT-REQUIRED header is preferred over the JSON body", () => {
  const header = Buffer.from(JSON.stringify({ accepts: [{ scheme: "escrow", amount: "20000", network: "eip155:11155111", payTo: "0x1", extra: { message: "m {from}" } }] })).toString("base64");
  const ch = escrowChallenge(new Headers({ "payment-required": header }), CHALLENGE);
  assert.equal(ch.amount, "20000");
  assert.equal(ch.priceUsd, 0.02);
});

test("Transport follows server configuration only", () => {
  assert.equal(transport({}), "direct-endpoint");
  assert.equal(transport({ CASCADE_ALLOW_DIRECT: "0" }), "none");
  assert.equal(transport({ TELEGRAPH_PRIVATE_KEY: PK }), "telegraph-escrow");
  assert.equal(transport({ TELEGRAPH_API_KEY: "anjoman_" + "x".repeat(24) }), "telegraph-key");
  assert.equal(transport({ TELEGRAPH_PRIVATE_KEY: "not-a-key" }), "direct-endpoint");
});

test("A Telegraph ask pays the 402 escrow challenge and records the receipt", () =>
  withFetch(async (url, opts) => {
    const r = registry(url);
    if (r) return r;
    assert.ok(url.endsWith("/engine/v1/ask/7039"), url);
    const body = JSON.parse(opts.body);
    assert.deepEqual(body, { method: "GET", endpoint: "/footing", payload: { organisation: "Coles", depth: 3 } });
    if (!opts.headers["X-PAYMENT"]) return json(CHALLENGE, 402);
    const receipt = Buffer.from(JSON.stringify({ receipt_hash: "0xabc", epoch_id: 265 })).toString("base64");
    return json({ result: { ok: 1 }, miner_id: "7039", miner_name: "Osuwon Footing", cost_usd: 0.01 }, 200, { "x-payment-response": receipt });
  }, async () => {
    const r = await ask(MINER, { organisation: "Coles", depth: 3 }, { env: { TELEGRAPH_PRIVATE_KEY: PK }, useCache: false });
    assert.equal(r.ok, true);
    assert.deepEqual(r.data, { ok: 1 });
    assert.equal(r.provenance.transport, "telegraph-escrow");
    assert.equal(r.provenance.routedThroughTelegraph, true);
    assert.equal(r.provenance.receipt.receipt_hash, "0xabc");
    assert.equal(r.provenance.costUsd, 0.01);
    assert.equal(r.provenance.telegraphEpoch, 265);
    assert.equal(r.provenance.answeredBy.id, "7039");
  }));

test("A refused payment is a failure, never a silent direct call, when the miner is routable", () =>
  withFetch(async (url) => {
    const r = registry(url);
    if (r) return r;
    if (url.includes("miner.example")) throw Error("must not call the miner directly");
    return json({ ...CHALLENGE, reason: "insufficient escrow" }, 402);
  }, async () => {
    const r = await ask(MINER, { organisation: "Coles" }, { env: { TELEGRAPH_PRIVATE_KEY: PK }, useCache: false });
    assert.equal(r.ok, false);
    assert.equal(r.provenance.transport, "telegraph-escrow");
    assert.match(r.provenance.error, /HTTP 402|insufficient|payment/i);
  }));

test("Without Telegraph credentials the miner endpoint is used and labelled as such", () =>
  withFetch(async (url) => registry(url) || json({ result: { answer: "ok" } }), async () => {
    const r = await ask(MINER, { organisation: "Coles", depth: 3 }, { env: {}, useCache: false });
    assert.equal(r.ok, true);
    assert.equal(r.provenance.transport, "direct-endpoint");
    assert.equal(r.provenance.routedThroughTelegraph, false);
    assert.equal(r.provenance.url, "https://miner.example/footing");
    assert.equal(r.provenance.registration.activation, "active");
  }));
