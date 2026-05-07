import { BaseRule } from '../BaseRule';
import { RuleContext, HitRule } from '../../types';

export class AccidentBeforePolicyRule extends BaseRule {
  constructor() {
    super({
      id: 'accident_before_policy_effective',
      name: '事故时间早于保单生效',
      description: '检测事故发生时间是否早于保单生效时间',
      weight: 40,
      category: 'timing'
    });
  }

  async evaluate(context: RuleContext): Promise<HitRule | null> {
    const { claim, policy } = context;
    
    const accidentDate = new Date(claim.accidentDate);
    const effectiveDate = new Date(policy.effectiveDate);

    if (accidentDate < effectiveDate) {
      const daysBefore = this.daysBetween(accidentDate, effectiveDate);
      
      const evidence = [
        {
          field: 'accidentDate',
          value: accidentDate.toISOString(),
          message: `事故发生时间：${accidentDate.toISOString().split('T')[0]}`
        },
        {
          field: 'policy.effectiveDate',
          value: effectiveDate.toISOString(),
          expectedValue: accidentDate.toISOString(),
          message: `保单生效时间：${effectiveDate.toISOString().split('T')[0]}，事故发生在保单生效前 ${daysBefore} 天`
        }
      ];

      return this.createHitRule(
        evidence,
        this.calculateConfidence(daysBefore)
      );
    }

    return null;
  }

  private daysBetween(date1: Date, date2: Date): number {
    const oneDay = 24 * 60 * 60 * 1000;
    const diffMs = Math.abs(date1.getTime() - date2.getTime());
    return Math.round(diffMs / oneDay);
  }

  private calculateConfidence(daysBefore: number): number {
    if (daysBefore <= 7) {
      return 0.8;
    } else if (daysBefore <= 30) {
      return 0.9;
    } else {
      return 1.0;
    }
  }
}
