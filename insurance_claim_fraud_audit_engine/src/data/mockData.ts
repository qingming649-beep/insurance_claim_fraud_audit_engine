import { PolicyHolder, BankAccount, Policy, HistoricalClaim } from '../types';
import { v4 as uuidv4 } from 'uuid';

export const mockPolicyHolders: PolicyHolder[] = [
  {
    id: 'ph-001',
    name: '张三',
    idCard: '110101199001011234',
    phone: '13800138001',
    createdAt: new Date('2023-01-15')
  },
  {
    id: 'ph-002',
    name: '李四',
    idCard: '110101199001012345',
    phone: '13800138002',
    createdAt: new Date('2023-02-20')
  },
  {
    id: 'ph-003',
    name: '王五',
    idCard: '110101198505053456',
    phone: '13800138003',
    createdAt: new Date('2022-06-10')
  }
];

export const mockBankAccounts: BankAccount[] = [
  {
    id: 'ba-001',
    accountNumber: '6222021234567890123',
    bankName: '中国工商银行',
    holderName: '张三',
    policyHolderId: 'ph-001',
    createdAt: new Date('2023-01-15')
  },
  {
    id: 'ba-002',
    accountNumber: '6222021234567890123',
    bankName: '中国工商银行',
    holderName: '李四',
    policyHolderId: 'ph-002',
    createdAt: new Date('2023-02-20')
  },
  {
    id: 'ba-003',
    accountNumber: '6228489876543210987',
    bankName: '中国农业银行',
    holderName: '王五',
    policyHolderId: 'ph-003',
    createdAt: new Date('2022-06-10')
  }
];

export const mockPolicies: Policy[] = [
  {
    id: 'pol-001',
    policyNumber: 'POL202401010001',
    policyHolderId: 'ph-001',
    policyType: 'auto',
    effectiveDate: new Date('2024-01-01'),
    expiryDate: new Date('2025-01-01'),
    coverageAmount: 200000,
    premium: 5000,
    status: 'active',
    createdAt: new Date('2023-12-15')
  },
  {
    id: 'pol-002',
    policyNumber: 'POL202402010002',
    policyHolderId: 'ph-002',
    policyType: 'health',
    effectiveDate: new Date('2024-02-01'),
    expiryDate: new Date('2025-02-01'),
    coverageAmount: 500000,
    premium: 8000,
    status: 'active',
    createdAt: new Date('2024-01-10')
  },
  {
    id: 'pol-003',
    policyNumber: 'POL202306010003',
    policyHolderId: 'ph-003',
    policyType: 'auto',
    effectiveDate: new Date('2023-06-01'),
    expiryDate: new Date('2024-06-01'),
    coverageAmount: 300000,
    premium: 6500,
    status: 'expired',
    createdAt: new Date('2023-05-15')
  }
];

export const mockHistoricalClaims: HistoricalClaim[] = [
  {
    id: 'hc-001',
    policyHolderId: 'ph-003',
    policyId: 'pol-003',
    claimDate: new Date('2023-07-15'),
    claimAmount: 5000,
    claimType: 'vehicle_damage',
    status: 'approved',
    riskScore: 15,
    riskLevel: 'low',
    hitRules: [],
    settlementAmount: 4500,
    settlementDate: new Date('2023-07-25'),
    createdAt: new Date('2023-07-15')
  },
  {
    id: 'hc-002',
    policyHolderId: 'ph-003',
    policyId: 'pol-003',
    claimDate: new Date('2023-08-20'),
    claimAmount: 8000,
    claimType: 'vehicle_damage',
    status: 'approved',
    riskScore: 25,
    riskLevel: 'medium',
    hitRules: ['short_term_repeat_claim'],
    settlementAmount: 7200,
    settlementDate: new Date('2023-09-05'),
    createdAt: new Date('2023-08-20')
  },
  {
    id: 'hc-003',
    policyHolderId: 'ph-003',
    policyId: 'pol-003',
    claimDate: new Date('2023-10-10'),
    claimAmount: 12000,
    claimType: 'vehicle_damage',
    status: 'approved',
    riskScore: 45,
    riskLevel: 'high',
    hitRules: ['short_term_repeat_claim', 'high_claim_frequency'],
    settlementAmount: 10800,
    settlementDate: new Date('2023-10-25'),
    createdAt: new Date('2023-10-10')
  },
  {
    id: 'hc-004',
    policyHolderId: 'ph-001',
    policyId: 'pol-001',
    claimDate: new Date('2024-02-10'),
    claimAmount: 3000,
    claimType: 'vehicle_damage',
    status: 'approved',
    riskScore: 10,
    riskLevel: 'low',
    hitRules: [],
    settlementAmount: 2700,
    settlementDate: new Date('2024-02-20'),
    createdAt: new Date('2024-02-10')
  }
];
