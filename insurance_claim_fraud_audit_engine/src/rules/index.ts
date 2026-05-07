import { ShortTermRepeatClaimRule } from './rules/ShortTermRepeatClaimRule';
import { AccidentBeforePolicyRule } from './rules/AccidentBeforePolicyRule';
import { DiagnosisClaimMismatchRule } from './rules/DiagnosisClaimMismatchRule';
import { SameBankAccountMultipleHoldersRule } from './rules/SameBankAccountMultipleHoldersRule';
import { RepairCostExceedsMarketRule } from './rules/RepairCostExceedsMarketRule';
import { HighClaimFrequencyRule } from './rules/HighClaimFrequencyRule';
import { RuleRegistry } from './RuleRegistry';
import { BaseRule } from './BaseRule';

export const defaultRules: BaseRule[] = [
  new ShortTermRepeatClaimRule(),
  new AccidentBeforePolicyRule(),
  new DiagnosisClaimMismatchRule(),
  new SameBankAccountMultipleHoldersRule(),
  new RepairCostExceedsMarketRule(),
  new HighClaimFrequencyRule()
];

export function createDefaultRegistry(): RuleRegistry {
  const registry = new RuleRegistry();
  registry.registerAll(defaultRules);
  return registry;
}

export { BaseRule } from './BaseRule';
export { RuleRegistry } from './RuleRegistry';
