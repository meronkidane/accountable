const contact = (id: number, name: string, orgId: number, orgName: string) => ({
  id,
  name,
  status: 'lead' as const,
  organization: { id: orgId, name: orgName },
  job_title: null,
  email: null,
  phone: null,
});

export const fixtures = {
  today: '2026-12-03',
  organizations: [
    { id: 1, name: 'Northfield Freight', website: null, industry: 'Logistics', contacts: 2, open_deals: 0, open_value: 0 },
    { id: 2, name: 'Harbor Dental', website: null, industry: 'Healthcare', contacts: 1, open_deals: 0, open_value: 0 },
    { id: 3, name: 'Empty Co', website: null, industry: null, contacts: 0, open_deals: 0, open_value: 0 },
  ],
  contacts: [
    contact(10, 'Dana Whitfield', 1, 'Northfield Freight'),
    contact(11, 'Omar Hale', 1, 'Northfield Freight'),
    contact(20, 'Priya Raman', 2, 'Harbor Dental'),
  ],
};
