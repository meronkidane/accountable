import { expectedRevenue, STAGES, STATUSES } from './stages';

describe('stages (STAGE-1, 3.7)', () => {
  it('names, order, probabilities and colors match the spec', () => {
    expect(STAGES.map((s) => [s.key, s.name, s.probability, s.open, s.fill, s.mark, s.tint])).toEqual([
      ['new', 'New', 10, true, '#6A8994', '#6A8994', '#CDD8DB'],
      ['qualified', 'Qualified', 25, true, '#FFC145', '#B48100', '#FFF5E1'],
      ['proposal', 'Proposal', 50, true, '#118AB2', '#118AB2', '#D9ECF3'],
      ['negotiation', 'Negotiation', 75, true, '#F78C6B', '#D46D4D', '#FEEDE7'],
      ['won', 'Won', 100, false, '#06D6A0', '#009D75', '#D7F8F0'],
      ['lost', 'Lost', 0, false, '#EF476F', '#EF476F', '#FCE2E8'],
    ]);
  });
  it('statuses match the stage colors', () => {
    expect(STATUSES.map((s) => [s.key, s.name, s.mark])).toEqual([
      ['lead', 'Lead', '#6A8994'],
      ['qualified', 'Qualified', '#B48100'],
      ['customer', 'Customer', '#009D75'],
    ]);
  });
  it('expected revenue rounds at the end, as the backend does', () => {
    expect(expectedRevenue([{ value: 10_001, probability: 50 }, { value: 10_001, probability: 50 }])).toBe(10_001);
    expect(expectedRevenue([{ value: 1, probability: 50 }])).toBe(1);
  });
});
