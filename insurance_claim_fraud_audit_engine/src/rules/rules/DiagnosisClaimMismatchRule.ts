import { BaseRule } from '../BaseRule';
import { RuleContext, HitRule } from '../../types';

interface ClaimTypeMapping {
  claimType: string;
  validDiagnoses: string[];
  validDiagnosisCodes: string[];
}

export class DiagnosisClaimMismatchRule extends BaseRule {
  private readonly claimTypeMappings: ClaimTypeMapping[] = [
    {
      claimType: 'medical',
      validDiagnoses: ['感冒', '发烧', '肺炎', '高血压', '糖尿病', '心脏病', '胃炎', '骨折', '扭伤', '外伤', '住院', '手术'],
      validDiagnosisCodes: ['J00', 'J06', 'J18', 'I10', 'E11', 'I25', 'K29', 'S82', 'S93', 'T14', 'Z00', 'Y83']
    },
    {
      claimType: 'death',
      validDiagnoses: ['死亡', '猝死', '心肌梗死', '脑溢血', '癌症晚期', '呼吸衰竭', '心脏骤停'],
      validDiagnosisCodes: ['R99', 'I21', 'I61', 'C80', 'J96', 'I46']
    },
    {
      claimType: 'disability',
      validDiagnoses: ['残疾', '截肢', '瘫痪', '失明', '失聪', '重度烧伤', '脑损伤'],
      validDiagnosisCodes: ['Z99', 'S88', 'G81', 'H54', 'H91', 'T28', 'S06']
    }
  ];

  constructor() {
    super({
      id: 'diagnosis_claim_mismatch',
      name: '医院诊断和理赔项目不匹配',
      description: '检测医院诊断结果与理赔申请类型是否匹配',
      weight: 30,
      category: 'consistency'
    });
  }

  async evaluate(context: RuleContext): Promise<HitRule | null> {
    const { claim } = context;
    
    if (claim.claimType === 'vehicle_damage' || claim.claimType === 'property_loss') {
      return null;
    }

    if (!claim.hospitalRecord) {
      const evidence = [{
        field: 'hospitalRecord',
        value: null,
        message: '医疗类理赔申请缺少医院记录'
      }];
      return this.createHitRule(evidence, 0.9);
    }

    const { diagnosis, diagnosisCode } = claim.hospitalRecord;
    const mapping = this.claimTypeMappings.find(m => m.claimType === claim.claimType);

    if (!mapping) {
      return null;
    }

    const diagnosisMatch = this.checkDiagnosisMatch(diagnosis, mapping.validDiagnoses);
    const codeMatch = this.checkCodeMatch(diagnosisCode, mapping.validDiagnosisCodes);

    if (!diagnosisMatch && !codeMatch) {
      const evidence = [
        {
          field: 'claimType',
          value: claim.claimType,
          message: `理赔申请类型：${this.getClaimTypeDescription(claim.claimType)}`
        },
        {
          field: 'hospitalRecord.diagnosis',
          value: diagnosis,
          expectedValue: mapping.validDiagnoses.join('、'),
          message: `医院诊断：${diagnosis}，与理赔类型不匹配`
        },
        {
          field: 'hospitalRecord.diagnosisCode',
          value: diagnosisCode || '未提供',
          expectedValue: mapping.validDiagnosisCodes.join('、'),
          message: `诊断编码：${diagnosisCode || '未提供'}`
        }
      ];

      return this.createHitRule(evidence, 0.85);
    }

    return null;
  }

  private checkDiagnosisMatch(diagnosis: string, validDiagnoses: string[]): boolean {
    const lowerDiagnosis = diagnosis.toLowerCase();
    return validDiagnoses.some(valid => 
      lowerDiagnosis.includes(valid.toLowerCase())
    );
  }

  private checkCodeMatch(code: string | undefined, validCodes: string[]): boolean {
    if (!code) return false;
    return validCodes.some(valid => code.startsWith(valid));
  }

  private getClaimTypeDescription(type: string): string {
    const descriptions: Record<string, string> = {
      'medical': '医疗费用',
      'death': '身故理赔',
      'disability': '伤残理赔',
      'vehicle_damage': '车辆损失',
      'property_loss': '财产损失'
    };
    return descriptions[type] || type;
  }
}
