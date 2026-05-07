import { RiskAssessmentService, DataService } from '../services';
import { ClaimRequest } from '../types';
import { 
  lowRiskCase, 
  mediumRiskCase, 
  highRiskCase, 
  criticalRiskCase,
  accidentBeforePolicyCase 
} from './testCases';

class TestRunner {
  private riskService: RiskAssessmentService;
  private dataService: DataService;

  constructor() {
    this.riskService = new RiskAssessmentService();
    this.dataService = new DataService();
  }

  async runAllTests() {
    console.log('========================================');
    console.log('  保险理赔欺诈审核引擎 - 测试用例');
    console.log('========================================\n');

    await this.testLowRiskCase();
    await this.testMediumRiskCase();
    await this.testHighRiskCase();
    await this.testCriticalRiskCase();
    await this.testAccidentBeforePolicyCase();

    console.log('\n========================================');
    console.log('  所有测试用例执行完成');
    console.log('========================================');
  }

  private async testLowRiskCase() {
    console.log('\n【测试用例 1】低风险 - 正常理赔申请');
    console.log('----------------------------------------');
    console.log('描述：车辆轻微刮擦，维修费用合理');
    
    const result = await this.evaluateCase(lowRiskCase);
    this.printResult(result);
  }

  private async testMediumRiskCase() {
    console.log('\n【测试用例 2】中风险 - 维修费用偏高');
    console.log('----------------------------------------');
    console.log('描述：维修费用明显高于市场价（超出60%）');
    
    const result = await this.evaluateCase(mediumRiskCase);
    this.printResult(result);
  }

  private async testHighRiskCase() {
    console.log('\n【测试用例 3】高风险 - 高频理赔用户 + 维修费用偏高');
    console.log('----------------------------------------');
    console.log('描述：用户历史理赔频率高（1年内3次），且本次维修费用超出市场价87.5%');
    
    const result = await this.evaluateCase(highRiskCase);
    this.printResult(result);
  }

  private async testCriticalRiskCase() {
    console.log('\n【测试用例 4】极高风险 - 诊断不匹配 + 同一银行卡多投保人');
    console.log('----------------------------------------');
    console.log('描述：身故理赔申请，但医院诊断为感冒，且银行卡被多个投保人绑定');
    
    const result = await this.evaluateCase(criticalRiskCase);
    this.printResult(result);
  }

  private async testAccidentBeforePolicyCase() {
    console.log('\n【测试用例 5】事故时间早于保单生效');
    console.log('----------------------------------------');
    console.log('描述：事故发生时间（2023-12-25）早于保单生效时间（2024-01-01）');
    
    const result = await this.evaluateCase(accidentBeforePolicyCase);
    this.printResult(result);
  }

  private async evaluateCase(caseData: any): Promise<any> {
    try {
      const policy = await this.dataService.getPolicyById(caseData.policyId);
      const policyHolder = await this.dataService.getPolicyHolderById(caseData.policyHolderId);
      const bankAccount = await this.dataService.getBankAccountById(caseData.bankAccountId);
      const historicalClaims = await this.dataService.getHistoricalClaimsByPolicyHolder(caseData.policyHolderId);
      const allBankAccounts = await this.dataService.getAllBankAccounts();

      if (!policy || !policyHolder || !bankAccount) {
        return { error: '数据不存在' };
      }

      const claimRequest: ClaimRequest = {
        id: `test-claim-${Date.now()}`,
        policyId: caseData.policyId,
        policyHolderId: caseData.policyHolderId,
        accidentDate: new Date(caseData.accidentDate),
        accidentLocation: caseData.accidentLocation,
        accidentDescription: caseData.accidentDescription,
        claimType: caseData.claimType,
        claimAmount: caseData.claimAmount,
        hospitalRecord: caseData.hospitalRecord ? {
          ...caseData.hospitalRecord,
          id: `test-hr-${Date.now()}`,
          claimId: `test-claim-${Date.now()}`,
          admissionDate: new Date(caseData.hospitalRecord.admissionDate),
          dischargeDate: new Date(caseData.hospitalRecord.dischargeDate)
        } : undefined,
        repairRecord: caseData.repairRecord ? {
          ...caseData.repairRecord,
          id: `test-rr-${Date.now()}`,
          claimId: `test-claim-${Date.now()}`,
          repairDate: new Date(caseData.repairRecord.repairDate)
        } : undefined,
        bankAccountId: caseData.bankAccountId,
        submittedAt: new Date()
      };

      const result = await this.riskService.assessClaim(
        claimRequest,
        policy,
        policyHolder,
        bankAccount,
        historicalClaims,
        allBankAccounts
      );

      return result;
    } catch (error) {
      console.error('评估错误:', error);
      return { error: error };
    }
  }

  private printResult(result: any) {
    if (result.error) {
      console.log('❌ 错误:', result.error);
      return;
    }

    const levelColors: Record<string, string> = {
      'low': '🟢 低风险',
      'medium': '🟡 中风险',
      'high': '🟠 高风险',
      'critical': '🔴 极高风险'
    };

    console.log(`\n风险评分: ${result.riskScore} 分`);
    console.log(`风险等级: ${levelColors[result.riskLevel] || result.riskLevel}`);
    
    if (result.hitRules.length > 0) {
      console.log(`\n命中规则 (${result.hitRules.length} 条):`);
      result.hitRules.forEach((rule: any, index: number) => {
        console.log(`  ${index + 1}. ${rule.name} (权重: ${rule.weight}, 置信度: ${(rule.confidence * 100).toFixed(0)}%)`);
        rule.evidence.forEach((ev: any) => {
          console.log(`     - ${ev.message}`);
        });
      });
    } else {
      console.log('\n未命中任何风险规则');
    }

    console.log(`\n处理建议:`);
    console.log(`  优先级: ${this.getPriorityText(result.handlingSuggestion.priority)}`);
    console.log(`  建议动作: ${this.getActionText(result.handlingSuggestion.suggestedAction)}`);
    console.log(`  备注: ${result.handlingSuggestion.remarks}`);
    
    if (result.handlingSuggestion.requiredInvestigations?.length > 0) {
      console.log(`  需要调查项:`);
      result.handlingSuggestion.requiredInvestigations.forEach((invest: string, i: number) => {
        console.log(`    ${i + 1}. ${invest}`);
      });
    }
  }

  private getPriorityText(priority: string): string {
    const texts: Record<string, string> = {
      'immediate': '立即',
      'high': '高',
      'normal': '正常',
      'low': '低'
    };
    return texts[priority] || priority;
  }

  private getActionText(action: string): string {
    const texts: Record<string, string> = {
      'auto_approve': '自动通过',
      'manual_review': '人工审核',
      'further_investigation': '进一步调查',
      'auto_reject': '自动拒赔'
    };
    return texts[action] || action;
  }
}

if (require.main === module) {
  const runner = new TestRunner();
  runner.runAllTests().catch(console.error);
}

export { TestRunner };
