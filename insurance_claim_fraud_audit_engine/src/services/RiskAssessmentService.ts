import { 
  ClaimRequest, 
  Policy, 
  PolicyHolder, 
  BankAccount, 
  HistoricalClaim,
  RiskAssessmentResult, 
  RiskLevel, 
  HitRule,
  HandlingSuggestion,
  RuleContext
} from '../types';
import { createDefaultRegistry, RuleRegistry } from '../rules';

interface RiskLevelThreshold {
  level: RiskLevel;
  minScore: number;
  maxScore: number;
  description: string;
}

export class RiskAssessmentService {
  private ruleRegistry: RuleRegistry;
  private readonly MAX_SCORE: number = 100;
  
  private readonly riskLevelThresholds: RiskLevelThreshold[] = [
    { level: 'low', minScore: 0, maxScore: 20, description: '低风险' },
    { level: 'medium', minScore: 21, maxScore: 50, description: '中风险' },
    { level: 'high', minScore: 51, maxScore: 80, description: '高风险' },
    { level: 'critical', minScore: 81, maxScore: 100, description: '极高风险' }
  ];

  constructor(ruleRegistry?: RuleRegistry) {
    this.ruleRegistry = ruleRegistry || createDefaultRegistry();
  }

  async assessClaim(
    claim: ClaimRequest,
    policy: Policy,
    policyHolder: PolicyHolder,
    bankAccount: BankAccount,
    historicalClaims: HistoricalClaim[],
    allBankAccounts: BankAccount[]
  ): Promise<RiskAssessmentResult> {
    const context: RuleContext = {
      claim,
      policy,
      policyHolder,
      bankAccount,
      historicalClaims,
      allBankAccounts
    };

    const hitRules = await this.ruleRegistry.evaluateAll(context);
    const riskScore = this.calculateRiskScore(hitRules);
    const riskLevel = this.determineRiskLevel(riskScore);
    const evidenceFields = this.extractEvidenceFields(hitRules);
    const handlingSuggestion = this.generateHandlingSuggestion(riskScore, riskLevel, hitRules);

    return {
      claimId: claim.id,
      riskScore,
      riskLevel,
      hitRules,
      evidenceFields,
      handlingSuggestion,
      assessmentDate: new Date()
    };
  }

  private calculateRiskScore(hitRules: HitRule[]): number {
    if (hitRules.length === 0) {
      return 0;
    }

    let rawScore = 0;
    let maxWeight = 0;

    for (const rule of hitRules) {
      const weightedScore = rule.weight * rule.confidence;
      rawScore += weightedScore;
      maxWeight = Math.max(maxWeight, rule.weight);
    }

    const bonusScore = this.calculateRuleCombinationBonus(hitRules);
    const totalScore = Math.min(this.MAX_SCORE, rawScore + bonusScore);

    return Math.round(totalScore * 10) / 10;
  }

  private calculateRuleCombinationBonus(hitRules: HitRule[]): number {
    let bonus = 0;
    const categoryMap = new Map<string, number>();

    for (const rule of hitRules) {
      categoryMap.set(rule.category, (categoryMap.get(rule.category) || 0) + 1);
    }

    const categoriesHit = categoryMap.size;
    if (categoriesHit >= 3) {
      bonus += 15;
    } else if (categoriesHit >= 2) {
      bonus += 8;
    }

    if (hitRules.length >= 4) {
      bonus += 10;
    } else if (hitRules.length >= 3) {
      bonus += 5;
    }

    return bonus;
  }

  private determineRiskLevel(score: number): RiskLevel {
    const threshold = this.riskLevelThresholds.find(
      t => score >= t.minScore && score <= t.maxScore
    );
    return threshold?.level || 'low';
  }

  private extractEvidenceFields(hitRules: HitRule[]): string[] {
    const fields: Set<string> = new Set();
    
    for (const rule of hitRules) {
      for (const evidence of rule.evidence) {
        fields.add(evidence.field);
      }
    }

    return Array.from(fields);
  }

  private generateHandlingSuggestion(
    score: number,
    level: RiskLevel,
    hitRules: HitRule[]
  ): HandlingSuggestion {
    let suggestedAction: 'auto_approve' | 'manual_review' | 'further_investigation' | 'auto_reject';
    let priority: 'immediate' | 'high' | 'normal' | 'low';
    let remarks: string;
    let requiredInvestigations: string[] = [];

    switch (level) {
      case 'low':
        suggestedAction = 'auto_approve';
        priority = 'low';
        remarks = '风险较低，建议自动通过审核';
        break;
      case 'medium':
        suggestedAction = 'manual_review';
        priority = 'normal';
        remarks = '存在一定风险，建议人工复核';
        requiredInvestigations = this.generateInvestigationList(hitRules);
        break;
      case 'high':
        suggestedAction = 'further_investigation';
        priority = 'high';
        remarks = '风险较高，需要进一步调查核实';
        requiredInvestigations = this.generateInvestigationList(hitRules);
        break;
      case 'critical':
        suggestedAction = 'further_investigation';
        priority = 'immediate';
        remarks = '极高风险，建议立即启动深度调查程序';
        requiredInvestigations = this.generateInvestigationList(hitRules);
        break;
      default:
        suggestedAction = 'manual_review';
        priority = 'normal';
        remarks = '需要审核处理';
    }

    const suggestion: HandlingSuggestion = {
      priority,
      suggestedAction,
      remarks,
      requiredInvestigations
    };

    if (level === 'medium' || level === 'high' || level === 'critical') {
      const daysToAdd = level === 'critical' ? 1 : level === 'high' ? 3 : 7;
      const deadline = new Date();
      deadline.setDate(deadline.getDate() + daysToAdd);
      suggestion.reviewDeadline = deadline;
    }

    return suggestion;
  }

  private generateInvestigationList(hitRules: HitRule[]): string[] {
    const investigations: string[] = [];

    for (const rule of hitRules) {
      switch (rule.id) {
        case 'short_term_repeat_claim':
          investigations.push('核实短时间内多次理赔的真实性和关联性');
          investigations.push('检查历史理赔记录的详细信息');
          break;
        case 'accident_before_policy_effective':
          investigations.push('核实事故发生时间的准确性');
          investigations.push('确认保单生效时间和事故时间的逻辑关系');
          investigations.push('检查是否存在倒签单或骗保嫌疑');
          break;
        case 'diagnosis_claim_mismatch':
          investigations.push('核实医院诊断证明的真实性');
          investigations.push('确认理赔项目与诊断的匹配性');
          investigations.push('联系医院核实就诊记录');
          break;
        case 'same_bank_account_multiple_holders':
          investigations.push('核实银行卡账户的实际持有人');
          investigations.push('检查多个投保人之间的关系');
          investigations.push('确认资金流向是否正常');
          break;
        case 'repair_cost_exceeds_market':
          investigations.push('核实维修项目和费用的合理性');
          investigations.push('进行市场价格对比调查');
          investigations.push('要求提供维修明细和发票');
          break;
        case 'high_claim_frequency':
          investigations.push('分析投保人历史理赔模式');
          investigations.push('核实历次理赔的真实性');
          investigations.push('评估是否存在职业骗保嫌疑');
          break;
      }
    }

    return [...new Set(investigations)];
  }

  getRiskLevelDescription(level: RiskLevel): string {
    const threshold = this.riskLevelThresholds.find(t => t.level === level);
    return threshold?.description || level;
  }

  getRuleRegistry(): RuleRegistry {
    return this.ruleRegistry;
  }
}
