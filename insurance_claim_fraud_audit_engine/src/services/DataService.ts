import { 
  PolicyHolder, 
  BankAccount, 
  Policy, 
  HistoricalClaim,
  ClaimRequest
} from '../types';
import { v4 as uuidv4 } from 'uuid';
import { 
  mockPolicyHolders, 
  mockBankAccounts, 
  mockPolicies, 
  mockHistoricalClaims 
} from '../data/mockData';

export class DataService {
  private policyHolders: PolicyHolder[];
  private bankAccounts: BankAccount[];
  private policies: Policy[];
  private historicalClaims: HistoricalClaim[];
  private submittedClaims: ClaimRequest[];

  constructor() {
    this.policyHolders = [...mockPolicyHolders];
    this.bankAccounts = [...mockBankAccounts];
    this.policies = [...mockPolicies];
    this.historicalClaims = [...mockHistoricalClaims];
    this.submittedClaims = [];
  }

  async getPolicyHolderById(id: string): Promise<PolicyHolder | undefined> {
    return this.policyHolders.find(ph => ph.id === id);
  }

  async getPolicyById(id: string): Promise<Policy | undefined> {
    return this.policies.find(p => p.id === id);
  }

  async getBankAccountById(id: string): Promise<BankAccount | undefined> {
    return this.bankAccounts.find(ba => ba.id === id);
  }

  async getAllBankAccounts(): Promise<BankAccount[]> {
    return [...this.bankAccounts];
  }

  async getHistoricalClaimsByPolicyHolder(policyHolderId: string): Promise<HistoricalClaim[]> {
    return this.historicalClaims.filter(hc => hc.policyHolderId === policyHolderId);
  }

  async saveSubmittedClaim(claim: ClaimRequest): Promise<ClaimRequest> {
    const existingIndex = this.submittedClaims.findIndex(c => c.id === claim.id);
    if (existingIndex >= 0) {
      this.submittedClaims[existingIndex] = claim;
    } else {
      this.submittedClaims.push(claim);
    }
    return claim;
  }

  async saveHistoricalClaim(claim: HistoricalClaim): Promise<HistoricalClaim> {
    const existingIndex = this.historicalClaims.findIndex(c => c.id === claim.id);
    if (existingIndex >= 0) {
      this.historicalClaims[existingIndex] = claim;
    } else {
      this.historicalClaims.push(claim);
    }
    return claim;
  }

  async addPolicyHolder(policyHolder: Omit<PolicyHolder, 'id' | 'createdAt'>): Promise<PolicyHolder> {
    const newPolicyHolder: PolicyHolder = {
      id: `ph-${uuidv4().substring(0, 8)}`,
      ...policyHolder,
      createdAt: new Date()
    };
    this.policyHolders.push(newPolicyHolder);
    return newPolicyHolder;
  }

  async addPolicy(policy: Omit<Policy, 'id' | 'createdAt'>): Promise<Policy> {
    const newPolicy: Policy = {
      id: `pol-${uuidv4().substring(0, 8)}`,
      ...policy,
      createdAt: new Date()
    };
    this.policies.push(newPolicy);
    return newPolicy;
  }

  async addBankAccount(bankAccount: Omit<BankAccount, 'id' | 'createdAt'>): Promise<BankAccount> {
    const newBankAccount: BankAccount = {
      id: `ba-${uuidv4().substring(0, 8)}`,
      ...bankAccount,
      createdAt: new Date()
    };
    this.bankAccounts.push(newBankAccount);
    return newBankAccount;
  }
}
