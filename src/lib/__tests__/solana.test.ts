import { describe, expect, it } from 'vitest';
import { base58Decode } from '../base58';
import {
  USDC_DEVNET_MINT,
  USDC_MAINNET_MINT,
  solanaExplorerTx,
  toBaseUnits,
} from '../solana';

/**
 * These constants come from Circle's official USDC contract address list.
 * If either string changes, this test must fail before anything is paid to the
 * wrong mint.
 */
describe('USDC mint constants', () => {
  it('uses Circle’s mainnet USDC mint', () => {
    expect(USDC_MAINNET_MINT).toBe(
      'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    );
  });

  it('uses Circle’s devnet test USDC mint', () => {
    expect(USDC_DEVNET_MINT).toBe(
      '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
    );
  });

  it('keeps the two mints distinct and valid', () => {
    expect(USDC_MAINNET_MINT).not.toBe(USDC_DEVNET_MINT);
    expect(base58Decode(USDC_MAINNET_MINT)?.length).toBe(32);
    expect(base58Decode(USDC_DEVNET_MINT)?.length).toBe(32);
  });
});

describe('token base units', () => {
  it('converts USDC with 6 decimals and SOL with 9', () => {
    expect(toBaseUnits(1, 'USDC')).toBe(1_000_000n);
    expect(toBaseUnits(0.25, 'USDC')).toBe(250_000n);
    expect(toBaseUnits(1, 'SOL')).toBe(1_000_000_000n);
    expect(toBaseUnits(0.0125, 'SOL')).toBe(12_500_000n);
  });

  it('never converts a non-positive amount', () => {
    expect(toBaseUnits(0, 'SOL')).toBe(0n);
    expect(toBaseUnits(-1, 'USDC')).toBe(0n);
    expect(toBaseUnits(Number.NaN, 'USDC')).toBe(0n);
  });
});

describe('explorer links', () => {
  it('always points at devnet', () => {
    expect(solanaExplorerTx('abc123')).toContain('cluster=devnet');
    expect(solanaExplorerTx('abc123')).toContain('/tx/abc123');
  });
});
