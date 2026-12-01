import { describe, expect, it } from 'vitest';
import { verifyApiContract } from '../../scripts/verify-api-contract.js';

describe('OpenAPI route contract', () => {
  it('documents every registered route operation without stale operations', () => {
    const result = verifyApiContract();
    expect(result.undocumented).toEqual([]);
    expect(result.staleDocumentation).toEqual([]);
  });

  it('documents operation metadata, path parameters and response schemas', () => {
    const result = verifyApiContract();
    expect(result.missingSummaries).toEqual([]);
    expect(result.missingOperationIds).toEqual([]);
    expect(result.duplicateOperationIds).toEqual([]);
    expect(result.missingTags).toEqual([]);
    expect(result.missingResponses).toEqual([]);
    expect(result.missingPathParameters).toEqual([]);
    expect(result.missingSuccessSchemas).toEqual([]);
    expect(result.missingErrorSchemas).toEqual([]);
  });
});
