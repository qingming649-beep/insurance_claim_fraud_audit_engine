import { BaseRule } from '../BaseRule';
import { RuleContext, HitRule } from '../../types';

export class HighClaimFrequencyRule extends BaseRule {
  private readonly TIME_WINDOW_DAYS: number = 365;
  private readonly HIGH_FREQUENCY_THRESHOLD: number = 3;
  private readonly CRITICAL_FREQUENCY_THRESHOLD: number = 5;

  constructor() {
    super({
      id: 'high_claim_frequency',
      name: '历史高频理赔用户再次申请',
      description: '检测投保人历史理赔频率是否异常高',
      weight: 35,
      category: 'behavior'
    });
  }

  async evaluate(context: RuleContext): Promise<HitRule | null> {
    const { claim, historicalClaims, policyHolder } = context;
    
    const oneYearAgo = new Date(claim.accidentDate);
    oneYearAgo.setDate(oneYearAgo.getDate() - this.TIME_WINDOW_DAYS);

    const claimsInWindow = historicalClaims.filter(hc => {
      const claimDate = new Date(hc.claimDate);
      return claimDate >= oneYearAgo && hc.id !== claim.id;
    });

    const claimCount = claimsInWindow.length;

    if (claimCount >= this.HIGH_FREQUENCY_THRESHOLD) {
      const approvedClaims = claimsInWindow.filter(c => c.status === 'approved');
      const totalAmount = claimsInWindow.reduce((sum, c) => sum + c.claimAmount, 0);
      const avgRiskScore = claimsInWindow.length > 0 
        ? claimsInWindow.reduce((sum, c) => sum + c.riskScore, 0) / claimsInWindow.length 
        : 0;

      const evidence = [
        {
          field: 'policyHolder.name',
          value: policyHolder.name,
          message: `投保人：${policyHolder.name}`
        },
        {
          field: 'historicalClaimCount',
          value: claimCount,
          expectedValue: `少于 ${this.HIGH_FREQUENCY_THRESHOLD} 次`,
          message: `近 ${this.TIME_WINDOW_DAYS} 天内理赔次数：${claimCount} 次`
        },
        {
          field: 'approvedClaims',
          value: approvedClaims.length,
          message: `已赔付次数：${approvedClaims.length} 次`
        },
        {
          field: 'totalClaimAmount',
          value: totalAmount,
          message: `累计理赔金额：¥${totalAmount.toLocaleString()}`
        },
        {
          field: 'avgRiskScore',
          value: avgRiskScore.toFixed(1),
          message: `平均风险评分：${avgRiskScore.toFixed(1)}`
        }
      ];

      return this.createHitRule(
        evidence,
        this.calculateConfidence(claimCount, avgRiskScore)
      );
    }

    return null;
  }

  private calculateConfidence(claimCount: number, avgRiskScore: number): number {
    let baseConfidence = 0.65;
    
    if (claimCount >= this.CRITICAL_FREQUENCY_THRESHOLD) {
      baseConfidence = 0.9;
    } else if (claimCount >= 4) {
      baseConfidence = 0.8;
    }

    if (avgRiskScore > 40) {
      baseConfidence = Math.min(1.0, baseConfidence + 0.1);
    }

    return baseConfidence;
  }
}
