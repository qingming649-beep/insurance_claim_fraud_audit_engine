import { v4 as uuidv4 } from 'uuid';
import { RiskAssessmentService, DataService } from '../services';
import { 
  ClaimRequest, 
  Policy, 
  PolicyHolder, 
  BankAccount, 
  HistoricalClaim,
  RiskLevel,
  HitRule,
  RiskAssessmentResult
} from '../types';

interface TestScenario {
  name: string;
  description: string;
  setup?: (dataService: DataService) => Promise<void>;
  createClaim: (dataService: DataService) => Promise<{
    claim: ClaimRequest;
    policy: Policy;
    policyHolder: PolicyHolder;
    bankAccount: BankAccount;
    historicalClaims: HistoricalClaim[];
    allBankAccounts: BankAccount[];
  }>;
}

class RuleCheckRunner {
  private riskService: RiskAssessmentService;
  private dataService: DataService;

  constructor() {
    this.riskService = new RiskAssessmentService();
    this.dataService = new DataService();
  }

  async runAllScenarios() {
    console.log('');
    console.log('╔══════════════════════════════════════════════════════════════╗');
    console.log('║           保险理赔欺诈审核引擎 - 规则验证脚本                   ║');
    console.log('╚══════════════════════════════════════════════════════════════╝');
    console.log('');
    console.log('验证时间:', new Date().toISOString());
    console.log('');

    const scenarios = this.createScenarios();

    for (let i = 0; i < scenarios.length; i++) {
      console.log('');
      console.log('════════════════════════════════════════════════════════════════');
      console.log(`【场景 ${i + 1}/${scenarios.length}】${scenarios[i].name}`);
      console.log('════════════════════════════════════════════════════════════════');
      console.log(`描述: ${scenarios[i].description}`);
      console.log('');

      try {
        if (scenarios[i].setup) {
          await scenarios[i].setup!(this.dataService);
        }

        const { claim, policy, policyHolder, bankAccount, historicalClaims, allBankAccounts } = 
          await scenarios[i].createClaim(this.dataService);

        const result = await this.riskService.assessClaim(
          claim,
          policy,
          policyHolder,
          bankAccount,
          historicalClaims,
          allBankAccounts
        );

        this.printResult(result);

      } catch (error) {
        console.log('❌ 执行错误:');
        console.log(error);
      }
    }

    console.log('');
    console.log('════════════════════════════════════════════════════════════════');
    console.log('所有场景验证完成！');
    console.log('════════════════════════════════════════════════════════════════');
  }

  private createScenarios(): TestScenario[] {
    return [
      {
        name: '正常低风险理赔',
        description: '车辆轻微刮擦，维修费用合理，无历史理赔问题',
        createClaim: async (ds) => {
          const policy = (await ds.getPolicyById('pol-001'))!;
          const policyHolder = (await ds.getPolicyHolderById('ph-001'))!;
          const bankAccount = (await ds.getBankAccountById('ba-001'))!;
          const historicalClaims = await ds.getHistoricalClaimsByPolicyHolder('ph-001');
          const allBankAccounts = await ds.getAllBankAccounts();

          const claim: ClaimRequest = {
            id: `sc1-${uuidv4().substring(0, 8)}`,
            policyId: 'pol-001',
            policyHolderId: 'ph-001',
            accidentDate: new Date('2024-03-15'),
            accidentLocation: '北京市朝阳区建国路88号',
            accidentDescription: '车辆被刮擦，轻微损伤',
            claimType: 'vehicle_damage',
            claimAmount: 2500,
            repairRecord: {
              id: `rr-${uuidv4().substring(0, 6)}`,
              claimId: '',
              repairShop: '北京汽修中心',
              repairDate: new Date('2024-03-16'),
              vehicleInfo: {
                plateNumber: '京A12345',
                brand: '奔驰',
                model: 'E300L',
                year: 2020
              },
              damageDescription: '右侧车门轻微刮擦',
              repairItems: ['钣金修复', '喷漆'],
              laborCost: 800,
              partsCost: 1700,
              totalCost: 2500,
              marketPriceEstimate: 2400
            },
            bankAccountId: 'ba-001',
            submittedAt: new Date()
          };

          return { claim, policy, policyHolder, bankAccount, historicalClaims, allBankAccounts };
        }
      },

      {
        name: '90天内重复理赔',
        description: '投保人在90天内已有2次历史理赔，本次是第3次',
        setup: async (ds) => {
          const holder = await ds.getPolicyHolderById('ph-001');
          if (holder) {
            const baseDate = new Date('2024-03-15');
            
            await ds.saveHistoricalClaim({
              id: `hc-setup-${uuidv4().substring(0, 6)}`,
              policyHolderId: 'ph-001',
              policyId: 'pol-001',
              claimDate: new Date(baseDate.getTime() - 30 * 24 * 60 * 60 * 1000),
              claimAmount: 3000,
              claimType: 'vehicle_damage',
              status: 'approved',
              riskScore: 10,
              riskLevel: 'low',
              hitRules: [],
              settlementAmount: 2700,
              settlementDate: new Date(baseDate.getTime() - 20 * 24 * 60 * 60 * 1000),
              createdAt: new Date(baseDate.getTime() - 30 * 24 * 60 * 60 * 1000)
            });

            await ds.saveHistoricalClaim({
              id: `hc-setup-${uuidv4().substring(0, 6)}`,
              policyHolderId: 'ph-001',
              policyId: 'pol-001',
              claimDate: new Date(baseDate.getTime() - 60 * 24 * 60 * 60 * 1000),
              claimAmount: 5000,
              claimType: 'vehicle_damage',
              status: 'approved',
              riskScore: 15,
              riskLevel: 'low',
              hitRules: [],
              settlementAmount: 4500,
              settlementDate: new Date(baseDate.getTime() - 50 * 24 * 60 * 60 * 1000),
              createdAt: new Date(baseDate.getTime() - 60 * 24 * 60 * 60 * 1000)
            });
          }
        },
        createClaim: async (ds) => {
          const policy = (await ds.getPolicyById('pol-001'))!;
          const policyHolder = (await ds.getPolicyHolderById('ph-001'))!;
          const bankAccount = (await ds.getBankAccountById('ba-001'))!;
          const historicalClaims = await ds.getHistoricalClaimsByPolicyHolder('ph-001');
          const allBankAccounts = await ds.getAllBankAccounts();

          const claim: ClaimRequest = {
            id: `sc2-${uuidv4().substring(0, 8)}`,
            policyId: 'pol-001',
            policyHolderId: 'ph-001',
            accidentDate: new Date('2024-03-15'),
            accidentLocation: '北京市海淀区中关村大街',
            accidentDescription: '车辆追尾事故',
            claimType: 'vehicle_damage',
            claimAmount: 8000,
            repairRecord: {
              id: `rr-${uuidv4().substring(0, 6)}`,
              claimId: '',
              repairShop: '某维修厂',
              repairDate: new Date('2024-03-16'),
              vehicleInfo: {
                plateNumber: '京A12345',
                brand: '奔驰',
                model: 'E300L',
                year: 2020
              },
              damageDescription: '前保险杠损坏',
              repairItems: ['更换前保险杠', '喷漆'],
              laborCost: 2000,
              partsCost: 6000,
              totalCost: 8000,
              marketPriceEstimate: 7800
            },
            bankAccountId: 'ba-001',
            submittedAt: new Date()
          };

          return { claim, policy, policyHolder, bankAccount, historicalClaims, allBankAccounts };
        }
      },

      {
        name: '事故时间早于保单生效',
        description: '事故发生在2023-12-25，保单2024-01-01才生效',
        createClaim: async (ds) => {
          const policy = (await ds.getPolicyById('pol-001'))!;
          const policyHolder = (await ds.getPolicyHolderById('ph-001'))!;
          const bankAccount = (await ds.getBankAccountById('ba-001'))!;
          const historicalClaims = await ds.getHistoricalClaimsByPolicyHolder('ph-001');
          const allBankAccounts = await ds.getAllBankAccounts();

          const claim: ClaimRequest = {
            id: `sc3-${uuidv4().substring(0, 8)}`,
            policyId: 'pol-001',
            policyHolderId: 'ph-001',
            accidentDate: new Date('2023-12-25'),
            accidentLocation: '深圳市南山区科技园',
            accidentDescription: '车辆被盗',
            claimType: 'property_loss',
            claimAmount: 200000,
            bankAccountId: 'ba-001',
            submittedAt: new Date()
          };

          return { claim, policy, policyHolder, bankAccount, historicalClaims, allBankAccounts };
        }
      },

      {
        name: '医院诊断和理赔项目不匹配',
        description: '申请身故理赔，但医院诊断为"感冒发烧"',
        createClaim: async (ds) => {
          const policy = (await ds.getPolicyById('pol-002'))!;
          const policyHolder = (await ds.getPolicyHolderById('ph-002'))!;
          const bankAccount = (await ds.getBankAccountById('ba-002'))!;
          const historicalClaims = await ds.getHistoricalClaimsByPolicyHolder('ph-002');
          const allBankAccounts = await ds.getAllBankAccounts();

          const claim: ClaimRequest = {
            id: `sc4-${uuidv4().substring(0, 8)}`,
            policyId: 'pol-002',
            policyHolderId: 'ph-002',
            accidentDate: new Date('2024-03-10'),
            accidentLocation: '广州市天河区天河路',
            accidentDescription: '交通事故导致受伤',
            claimType: 'death',
            claimAmount: 500000,
            hospitalRecord: {
              id: `hr-${uuidv4().substring(0, 6)}`,
              claimId: '',
              hospitalName: '广州市某医院',
              admissionDate: new Date('2024-03-10'),
              dischargeDate: new Date('2024-03-15'),
              diagnosis: '感冒发烧',
              diagnosisCode: 'J00',
              treatmentItems: ['感冒药', '退烧药', '输液'],
              totalCost: 1500,
              doctorName: '张医生',
              department: '内科'
            },
            bankAccountId: 'ba-002',
            submittedAt: new Date()
          };

          return { claim, policy, policyHolder, bankAccount, historicalClaims, allBankAccounts };
        }
      },

      {
        name: '同一银行卡绑定多个投保人',
        description: '银行卡6222021234567890123同时绑定了张三(ph-001)和李四(ph-002)',
        createClaim: async (ds) => {
          const policy = (await ds.getPolicyById('pol-002'))!;
          const policyHolder = (await ds.getPolicyHolderById('ph-002'))!;
          const bankAccount = (await ds.getBankAccountById('ba-002'))!;
          const historicalClaims = await ds.getHistoricalClaimsByPolicyHolder('ph-002');
          const allBankAccounts = await ds.getAllBankAccounts();

          const claim: ClaimRequest = {
            id: `sc5-${uuidv4().substring(0, 8)}`,
            policyId: 'pol-002',
            policyHolderId: 'ph-002',
            accidentDate: new Date('2024-03-20'),
            accidentLocation: '杭州市西湖区',
            accidentDescription: '身体不适就医',
            claimType: 'medical',
            claimAmount: 8000,
            hospitalRecord: {
              id: `hr-${uuidv4().substring(0, 6)}`,
              claimId: '',
              hospitalName: '杭州市第一人民医院',
              admissionDate: new Date('2024-03-20'),
              dischargeDate: new Date('2024-03-25'),
              diagnosis: '肺炎',
              diagnosisCode: 'J18',
              treatmentItems: ['住院', '抗生素治疗', '检查费'],
              totalCost: 8000,
              doctorName: '李医生',
              department: '呼吸内科'
            },
            bankAccountId: 'ba-002',
            submittedAt: new Date()
          };

          return { claim, policy, policyHolder, bankAccount, historicalClaims, allBankAccounts };
        }
      },

      {
        name: '维修金额超过市场价30%',
        description: '维修费用10000元，市场价仅6500元，超出约53.8%',
        createClaim: async (ds) => {
          const policy = (await ds.getPolicyById('pol-001'))!;
          const policyHolder = (await ds.getPolicyHolderById('ph-001'))!;
          const bankAccount = (await ds.getBankAccountById('ba-001'))!;
          const historicalClaims: HistoricalClaim[] = [];
          const allBankAccounts = await ds.getAllBankAccounts();

          const claim: ClaimRequest = {
            id: `sc6-${uuidv4().substring(0, 8)}`,
            policyId: 'pol-001',
            policyHolderId: 'ph-001',
            accidentDate: new Date('2024-04-01'),
            accidentLocation: '成都市武侯区',
            accidentDescription: '车辆碰撞事故',
            claimType: 'vehicle_damage',
            claimAmount: 10000,
            repairRecord: {
              id: `rr-${uuidv4().substring(0, 6)}`,
              claimId: '',
              repairShop: '高价维修厂',
              repairDate: new Date('2024-04-02'),
              vehicleInfo: {
                plateNumber: '京A12345',
                brand: '奔驰',
                model: 'E300L',
                year: 2020
              },
              damageDescription: '左侧车身严重损坏',
              repairItems: ['更换左前门', '更换左后门', '更换左后视镜', '喷漆'],
              laborCost: 3000,
              partsCost: 7000,
              totalCost: 10000,
              marketPriceEstimate: 6500
            },
            bankAccountId: 'ba-001',
            submittedAt: new Date()
          };

          return { claim, policy, policyHolder, bankAccount, historicalClaims, allBankAccounts };
        }
      },

      {
        name: '多条规则同时命中的高风险理赔',
        description: '王五(ph-003)历史理赔3次(高频)，本次维修费用超出市场价87.5%，多规则叠加',
        createClaim: async (ds) => {
          const policy = (await ds.getPolicyById('pol-003'))!;
          const policyHolder = (await ds.getPolicyHolderById('ph-003'))!;
          const bankAccount = (await ds.getBankAccountById('ba-003'))!;
          const historicalClaims = await ds.getHistoricalClaimsByPolicyHolder('ph-003');
          const allBankAccounts = await ds.getAllBankAccounts();

          const claim: ClaimRequest = {
            id: `sc7-${uuidv4().substring(0, 8)}`,
            policyId: 'pol-003',
            policyHolderId: 'ph-003',
            accidentDate: new Date('2023-11-15'),
            accidentLocation: '上海市浦东新区张江路',
            accidentDescription: '车辆碰撞事故',
            claimType: 'vehicle_damage',
            claimAmount: 15000,
            repairRecord: {
              id: `rr-${uuidv4().substring(0, 6)}`,
              claimId: '',
              repairShop: '高价维修厂',
              repairDate: new Date('2023-11-16'),
              vehicleInfo: {
                plateNumber: '沪B67890',
                brand: '宝马',
                model: '530Li',
                year: 2019
              },
              damageDescription: '左侧车身严重损坏',
              repairItems: ['更换左前门', '更换左后门', '更换左后视镜', '全车喷漆', '工时费'],
              laborCost: 5000,
              partsCost: 10000,
              totalCost: 15000,
              marketPriceEstimate: 8000
            },
            bankAccountId: 'ba-003',
            submittedAt: new Date()
          };

          return { claim, policy, policyHolder, bankAccount, historicalClaims, allBankAccounts };
        }
      }
    ];
  }

  private printResult(result: RiskAssessmentResult) {
    const levelEmoji: Record<RiskLevel, string> = {
      'low': '🟢',
      'medium': '🟡',
      'high': '🟠',
      'critical': '🔴'
    };

    const levelText: Record<RiskLevel, string> = {
      'low': '低风险',
      'medium': '中风险',
      'high': '高风险',
      'critical': '极高风险'
    };

    console.log('');
    console.log('┌─────────────────────────────────────────────────────────────┐');
    console.log('│                    风险评估结果                               │');
    console.log('├─────────────────────────────────────────────────────────────┤');
    console.log(`│ claimId:           ${result.claimId.padEnd(41)}│`);
    console.log(`│ riskScore:         ${result.riskScore.toString().padEnd(22)}分    │`);
    console.log(`│ riskLevel:         ${levelEmoji[result.riskLevel]} ${levelText[result.riskLevel].padEnd(32)}│`);
    console.log(`│ assessmentDate:    ${result.assessmentDate.toISOString().substring(0, 19).padEnd(31)}│`);
    console.log('├─────────────────────────────────────────────────────────────┤');

    if (result.hitRules.length > 0) {
      console.log('│ 命中规则:                                                     │');
      result.hitRules.forEach((rule: HitRule, index: number) => {
        console.log(`│   [${index + 1}] ruleId: ${rule.id.padEnd(36)}│`);
        console.log(`│       名称: ${rule.name.padEnd(40)}│`);
        console.log(`│       权重: ${rule.weight.toString().padEnd(3)}  置信度: ${(rule.confidence * 100).toFixed(0).padEnd(3)}%              │`);
        console.log('│       证据:                                                    │');
        rule.evidence.forEach((ev, evIdx) => {
          const msg = ev.message.length > 45 ? ev.message.substring(0, 42) + '...' : ev.message;
          console.log(`│         [${evIdx + 1}] ${msg.padEnd(45)}│`);
        });
      });
    } else {
      console.log('│ 命中规则:        无 (未命中任何风险规则)                     │');
    }

    console.log('├─────────────────────────────────────────────────────────────┤');
    console.log('│ 证据字段 (evidenceFields):                                    │');
    if (result.evidenceFields.length > 0) {
      result.evidenceFields.forEach((field, idx) => {
        console.log(`│   [${idx + 1}] ${field.padEnd(47)}│`);
      });
    } else {
      console.log('│   无                                                          │');
    }

    console.log('├─────────────────────────────────────────────────────────────┤');
    console.log('│ 处理建议 (handlingSuggestion):                                │');
    console.log(`│   suggestedAction: ${result.handlingSuggestion.suggestedAction.padEnd(38)}│`);
    console.log(`│   priority:        ${result.handlingSuggestion.priority.padEnd(38)}│`);
    console.log(`│   remarks:         ${(result.handlingSuggestion.remarks.length > 38 ? result.handlingSuggestion.remarks.substring(0, 35) + '...' : result.handlingSuggestion.remarks).padEnd(38)}│`);
    
    if (result.handlingSuggestion.reviewDeadline) {
      console.log(`│   reviewDeadline:  ${result.handlingSuggestion.reviewDeadline.toISOString().substring(0, 10).padEnd(38)}│`);
    }

    if (result.handlingSuggestion.requiredInvestigations && result.handlingSuggestion.requiredInvestigations.length > 0) {
      console.log('│   requiredInvestigations:                                     │');
      result.handlingSuggestion.requiredInvestigations.forEach((inv, idx) => {
        const shortInv = inv.length > 40 ? inv.substring(0, 37) + '...' : inv;
        console.log(`│     [${idx + 1}] ${shortInv.padEnd(45)}│`);
      });
    }

    console.log('└─────────────────────────────────────────────────────────────┘');
  }
}

console.log('');
console.log('════════════════════════════════════════════════════════════════');
console.log('正在启动规则验证脚本...');
console.log('════════════════════════════════════════════════════════════════');

const runner = new RuleCheckRunner();
runner.runAllScenarios().catch((error) => {
  console.error('执行出错:', error);
  process.exit(1);
});
