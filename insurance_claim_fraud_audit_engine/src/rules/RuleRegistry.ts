import { BaseRule } from './BaseRule';
import { RiskRule, RuleContext, HitRule } from '../types';

export class RuleRegistry {
  private rules: Map<string, BaseRule> = new Map();

  register(rule: BaseRule): void {
    this.rules.set(rule.id, rule);
  }

  registerAll(rules: BaseRule[]): void {
    rules.forEach(rule => this.register(rule));
  }

  unregister(ruleId: string): void {
    this.rules.delete(ruleId);
  }

  getRule(ruleId: string): BaseRule | undefined {
    return this.rules.get(ruleId);
  }

  getAllRules(): BaseRule[] {
    return Array.from(this.rules.values());
  }

  getEnabledRules(): BaseRule[] {
    return Array.from(this.rules.values()).filter(rule => rule.enabled);
  }

  getRulesByCategory(category: string): BaseRule[] {
    return Array.from(this.rules.values()).filter(rule => rule.category === category);
  }

  async evaluateAll(context: RuleContext): Promise<HitRule[]> {
    const enabledRules = this.getEnabledRules();
    const hitRules: HitRule[] = [];

    for (const rule of enabledRules) {
      try {
        const result = await rule.evaluate(context);
        if (result) {
          hitRules.push(result);
        }
      } catch (error) {
        console.error(`规则 ${rule.id} 执行错误:`, error);
      }
    }

    return hitRules;
  }
}
