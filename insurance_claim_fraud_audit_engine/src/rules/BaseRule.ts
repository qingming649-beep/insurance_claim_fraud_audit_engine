import { RiskRule, RuleContext, HitRule } from '../types';

export abstract class BaseRule implements RiskRule {
  id: string;
  name: string;
  description: string;
  weight: number;
  category: string;
  enabled: boolean;

  constructor(ruleConfig: Omit<RiskRule, 'enabled'> & { enabled?: boolean }) {
    this.id = ruleConfig.id;
    this.name = ruleConfig.name;
    this.description = ruleConfig.description;
    this.weight = ruleConfig.weight;
    this.category = ruleConfig.category;
    this.enabled = ruleConfig.enabled ?? true;
  }

  abstract evaluate(context: RuleContext): Promise<HitRule | null>;

  protected createHitRule(
    evidence: { field: string; value: any; expectedValue?: any; message: string }[],
    confidence: number = 1.0
  ): HitRule {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      weight: this.weight,
      category: this.category,
      enabled: this.enabled,
      evidence,
      confidence
    };
  }
}
