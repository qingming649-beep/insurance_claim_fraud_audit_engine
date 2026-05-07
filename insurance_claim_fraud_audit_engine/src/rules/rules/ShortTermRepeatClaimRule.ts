import { BaseRule } from '../BaseRule';
import { RuleContext, HitRule } from '../../types';

export class ShortTermRepeatClaimRule extends BaseRule {
  private readonly DAYS_THRESHOLD: number = 90;
  private readonly CLAIM_COUNT_THRESHOLD: number = 2;

  constructor() {
    super({
      id: 'short_term_repeat_claim',
      name: '短时间内重复理赔',
      description: '检测投保人在短时间内多次提交理赔申请',
      weight: 25,
      category: 'timing'
    });
  }

  async evaluate(context: RuleContext): Promise<HitRule | null> {
    const { claim, historicalClaims } = context;
    
    const recentClaims = historicalClaims.filter(hc => {
      const daysDiff = this.daysBetween(claim.accidentDate, hc.claimDate);
      return daysDiff <= this.DAYS_THRESHOLD && hc.id !== claim.id;
    });

    if (recentClaims.length >= this.CLAIM_COUNT_THRESHOLD) {
      const evidence = recentClaims.map((hc, index) => ({
        field: `historicalClaims[${index}].claimDate`,
        value: hc.claimDate.toISOString(),
        expectedValue: `距离当前申请超过 ${this.DAYS_THRESHOLD} 天`,
        message: `历史理赔申请时间：${hc.claimDate.toISOString().split('T')[0]}，距离当前申请 ${this.daysBetween(claim.accidentDate, hc.claimDate)} 天`
      }));

      evidence.unshift({
        field: 'currentClaim.accidentDate',
        value: claim.accidentDate.toISOString(),
        message: `当前申请事故时间：${claim.accidentDate.toISOString().split('T')[0]}`
      });

      return this.createHitRule(
        evidence,
        this.calculateConfidence(recentClaims.length)
      );
    }

    return null;
  }

  private daysBetween(date1: Date, date2: Date): number {
    const oneDay = 24 * 60 * 60 * 1000;
    const diffMs = Math.abs(date1.getTime() - date2.getTime());
    return Math.round(diffMs / oneDay);
  }

  private calculateConfidence(claimCount: number): number {
    const baseConfidence = 0.6;
    const additionalConfidence = Math.min(0.3, (claimCount - 2) * 0.1);
    return baseConfidence + additionalConfidence;
  }
}
