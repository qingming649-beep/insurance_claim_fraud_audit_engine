import { BaseRule } from '../BaseRule';
import { RuleContext, HitRule } from '../../types';

export class RepairCostExceedsMarketRule extends BaseRule {
  private readonly EXCESS_RATIO_THRESHOLD: number = 0.3;
  private readonly HIGH_EXCESS_RATIO: number = 0.5;

  constructor() {
    super({
      id: 'repair_cost_exceeds_market',
      name: '维修金额明显高于市场价',
      description: '检测维修费用是否明显高于市场合理价格',
      weight: 30,
      category: 'amount'
    });
  }

  async evaluate(context: RuleContext): Promise<HitRule | null> {
    const { claim } = context;
    
    if (!claim.repairRecord) {
      return null;
    }

    const { totalCost, marketPriceEstimate } = claim.repairRecord;
    
    if (!marketPriceEstimate || marketPriceEstimate <= 0) {
      const evidence = [{
        field: 'repairRecord.marketPriceEstimate',
        value: marketPriceEstimate,
        message: '维修记录缺少市场价格参考'
      }];
      return this.createHitRule(evidence, 0.6);
    }

    const excessAmount = totalCost - marketPriceEstimate;
    const excessRatio = excessAmount / marketPriceEstimate;

    if (excessRatio > this.EXCESS_RATIO_THRESHOLD) {
      const evidence = [
        {
          field: 'repairRecord.totalCost',
          value: totalCost,
          message: `申报维修金额：¥${totalCost.toLocaleString()}`
        },
        {
          field: 'repairRecord.marketPriceEstimate',
          value: marketPriceEstimate,
          expectedValue: `不高于 ¥${(marketPriceEstimate * (1 + this.EXCESS_RATIO_THRESHOLD)).toLocaleString()}`,
          message: `市场合理价格：¥${marketPriceEstimate.toLocaleString()}`
        },
        {
          field: 'excessRatio',
          value: `${(excessRatio * 100).toFixed(1)}%`,
          message: `超出比例：${(excessRatio * 100).toFixed(1)}%，超出金额：¥${excessAmount.toLocaleString()}`
        }
      ];

      return this.createHitRule(
        evidence,
        this.calculateConfidence(excessRatio)
      );
    }

    return null;
  }

  private calculateConfidence(excessRatio: number): number {
    if (excessRatio >= this.HIGH_EXCESS_RATIO) {
      return 0.95;
    } else if (excessRatio >= 0.4) {
      return 0.85;
    } else {
      return 0.7;
    }
  }
}
