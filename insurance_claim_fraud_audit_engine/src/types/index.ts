export interface PolicyHolder {
  id: string;
  name: string;
  idCard: string;
  phone: string;
  createdAt: Date;
}

export interface BankAccount {
  id: string;
  accountNumber: string;
  bankName: string;
  holderName: string;
  policyHolderId: string;
  createdAt: Date;
}

export interface Policy {
  id: string;
  policyNumber: string;
  policyHolderId: string;
  policyType: 'auto' | 'health' | 'property' | 'life';
  effectiveDate: Date;
  expiryDate: Date;
  coverageAmount: number;
  premium: number;
  status: 'active' | 'expired' | 'cancelled';
  createdAt: Date;
}

export interface HospitalRecord {
  id: string;
  claimId: string;
  hospitalName: string;
  admissionDate: Date;
  dischargeDate: Date;
  diagnosis: string;
  diagnosisCode: string;
  treatmentItems: string[];
  totalCost: number;
  doctorName: string;
  department: string;
}

export interface RepairRecord {
  id: string;
  claimId: string;
  repairShop: string;
  repairDate: Date;
  vehicleInfo?: {
    plateNumber: string;
    brand: string;
    model: string;
    year: number;
  };
  damageDescription: string;
  repairItems: string[];
  laborCost: number;
  partsCost: number;
  totalCost: number;
  marketPriceEstimate: number;
}

export interface HistoricalClaim {
  id: string;
  policyHolderId: string;
  policyId: string;
  claimDate: Date;
  claimAmount: number;
  claimType: string;
  status: 'approved' | 'rejected' | 'pending';
  riskScore: number;
  riskLevel: RiskLevel;
  hitRules: string[];
  settlementAmount?: number;
  settlementDate?: Date;
  createdAt: Date;
}

export interface ClaimRequest {
  id: string;
  policyId: string;
  policyHolderId: string;
  accidentDate: Date;
  accidentLocation: string;
  accidentDescription: string;
  claimType: 'medical' | 'vehicle_damage' | 'property_loss' | 'death' | 'disability';
  claimAmount: number;
  hospitalRecord?: HospitalRecord;
  repairRecord?: RepairRecord;
  bankAccountId: string;
  submittedAt: Date;
}

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface RiskRule {
  id: string;
  name: string;
  description: string;
  weight: number;
  category: string;
  enabled: boolean;
}

export interface HitRule extends RiskRule {
  evidence: {
    field: string;
    value: any;
    expectedValue?: any;
    message: string;
  }[];
  confidence: number;
}

export interface RiskAssessmentResult {
  claimId: string;
  riskScore: number;
  riskLevel: RiskLevel;
  hitRules: HitRule[];
  evidenceFields: string[];
  handlingSuggestion: HandlingSuggestion;
  assessmentDate: Date;
}

export interface HandlingSuggestion {
  priority: 'immediate' | 'high' | 'normal' | 'low';
  suggestedAction: 'auto_approve' | 'manual_review' | 'further_investigation' | 'auto_reject';
  reviewDeadline?: Date;
  remarks: string;
  requiredInvestigations?: string[];
}

export interface RuleContext {
  claim: ClaimRequest;
  policy: Policy;
  policyHolder: PolicyHolder;
  bankAccount: BankAccount;
  historicalClaims: HistoricalClaim[];
  allBankAccounts: BankAccount[];
}

export interface IRule {
  rule: RiskRule;
  evaluate(context: RuleContext): Promise<HitRule | null>;
}
