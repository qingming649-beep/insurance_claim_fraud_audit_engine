import { BaseRule } from '../BaseRule';
import { RuleContext, HitRule, BankAccount } from '../../types';

export class SameBankAccountMultipleHoldersRule extends BaseRule {
  private readonly MIN_HOLDER_COUNT: number = 2;

  constructor() {
    super({
      id: 'same_bank_account_multiple_holders',
      name: '同一银行卡绑定多个投保人',
      description: '检测同一银行卡账户是否被多个投保人绑定使用',
      weight: 35,
      category: 'identity'
    });
  }

  async evaluate(context: RuleContext): Promise<HitRule | null> {
    const { bankAccount, allBankAccounts, policyHolder } = context;
    
    const sameAccountHolders = allBankAccounts.filter(
      account => account.accountNumber === bankAccount.accountNumber
    );

    const uniqueHolderIds = new Set(sameAccountHolders.map(a => a.policyHolderId));

    if (uniqueHolderIds.size >= this.MIN_HOLDER_COUNT) {
      const otherHolders = sameAccountHolders.filter(
        account => account.policyHolderId !== policyHolder.id
      );

      const evidence = [
        {
          field: 'bankAccount.accountNumber',
          value: this.maskAccountNumber(bankAccount.accountNumber),
          message: `理赔银行卡：${this.maskAccountNumber(bankAccount.accountNumber)}（${bankAccount.bankName}）`
        },
        {
          field: 'policyHolder.name',
          value: policyHolder.name,
          message: `当前投保人：${policyHolder.name}`
        },
        ...otherHolders.map((account, index) => ({
          field: `otherHolders[${index}].name`,
          value: account.holderName,
          message: `其他绑定投保人：${account.holderName}（投保人ID: ${account.policyHolderId}）`
        }))
      ];

      return this.createHitRule(
        evidence,
        this.calculateConfidence(uniqueHolderIds.size)
      );
    }

    return null;
  }

  private maskAccountNumber(accountNumber: string): string {
    if (accountNumber.length <= 8) {
      return accountNumber;
    }
    const prefix = accountNumber.substring(0, 4);
    const suffix = accountNumber.substring(accountNumber.length - 4);
    const maskedLength = accountNumber.length - 8;
    return `${prefix}${'*'.repeat(maskedLength)}${suffix}`;
  }

  private calculateConfidence(holderCount: number): number {
    const baseConfidence = 0.7;
    const additionalConfidence = Math.min(0.25, (holderCount - 2) * 0.1);
    return baseConfidence + additionalConfidence;
  }
}
