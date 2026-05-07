import { Request, Response } from 'express';
import { ClaimRequest, RiskAssessmentResult } from '../types';
import { RiskAssessmentService, DataService } from '../services';
import { v4 as uuidv4 } from 'uuid';

interface SubmitClaimRequest {
  policyId: string;
  policyHolderId: string;
  accidentDate: string;
  accidentLocation: string;
  accidentDescription: string;
  claimType: 'medical' | 'vehicle_damage' | 'property_loss' | 'death' | 'disability';
  claimAmount: number;
  hospitalRecord?: {
    hospitalName: string;
    admissionDate: string;
    dischargeDate: string;
    diagnosis: string;
    diagnosisCode: string;
    treatmentItems: string[];
    totalCost: number;
    doctorName: string;
    department: string;
  };
  repairRecord?: {
    repairShop: string;
    repairDate: string;
    vehicleInfo?: {
      plateNumber: string;
      brand: string;
      model: string;
      year: number;
    };
    damageDescription: string;
    repairItems: string[];
    laborCost: number;
    partsCost: number;
    totalCost: number;
    marketPriceEstimate: number;
  };
  bankAccountId: string;
}

export class ClaimController {
  private riskAssessmentService: RiskAssessmentService;
  private dataService: DataService;

  constructor() {
    this.riskAssessmentService = new RiskAssessmentService();
    this.dataService = new DataService();
  }

  async submitClaim(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body as SubmitClaimRequest;
      
      const validationErrors = this.validateSubmitRequest(body);
      if (validationErrors.length > 0) {
        res.status(400).json({
          success: false,
          error: '请求参数验证失败',
          errors: validationErrors
        });
        return;
      }

      const policy = await this.dataService.getPolicyById(body.policyId);
      if (!policy) {
        res.status(404).json({
          success: false,
          error: '保单不存在'
        });
        return;
      }

      const policyHolder = await this.dataService.getPolicyHolderById(body.policyHolderId);
      if (!policyHolder) {
        res.status(404).json({
          success: false,
          error: '投保人不存在'
        });
        return;
      }

      const bankAccount = await this.dataService.getBankAccountById(body.bankAccountId);
      if (!bankAccount) {
        res.status(404).json({
          success: false,
          error: '银行账户不存在'
        });
        return;
      }

      const historicalClaims = await this.dataService.getHistoricalClaimsByPolicyHolder(
        body.policyHolderId
      );
      const allBankAccounts = await this.dataService.getAllBankAccounts();

      const claimId = `claim-${uuidv4().substring(0, 12)}`;
      const claimRequest: ClaimRequest = {
        id: claimId,
        policyId: body.policyId,
        policyHolderId: body.policyHolderId,
        accidentDate: new Date(body.accidentDate),
        accidentLocation: body.accidentLocation,
        accidentDescription: body.accidentDescription,
        claimType: body.claimType,
        claimAmount: body.claimAmount,
        hospitalRecord: body.hospitalRecord ? {
          id: `hr-${uuidv4().substring(0, 8)}`,
          claimId: claimId,
          hospitalName: body.hospitalRecord.hospitalName,
          admissionDate: new Date(body.hospitalRecord.admissionDate),
          dischargeDate: new Date(body.hospitalRecord.dischargeDate),
          diagnosis: body.hospitalRecord.diagnosis,
          diagnosisCode: body.hospitalRecord.diagnosisCode,
          treatmentItems: body.hospitalRecord.treatmentItems,
          totalCost: body.hospitalRecord.totalCost,
          doctorName: body.hospitalRecord.doctorName,
          department: body.hospitalRecord.department
        } : undefined,
        repairRecord: body.repairRecord ? {
          id: `rr-${uuidv4().substring(0, 8)}`,
          claimId: claimId,
          repairShop: body.repairRecord.repairShop,
          repairDate: new Date(body.repairRecord.repairDate),
          vehicleInfo: body.repairRecord.vehicleInfo,
          damageDescription: body.repairRecord.damageDescription,
          repairItems: body.repairRecord.repairItems,
          laborCost: body.repairRecord.laborCost,
          partsCost: body.repairRecord.partsCost,
          totalCost: body.repairRecord.totalCost,
          marketPriceEstimate: body.repairRecord.marketPriceEstimate
        } : undefined,
        bankAccountId: body.bankAccountId,
        submittedAt: new Date()
      };

      await this.dataService.saveSubmittedClaim(claimRequest);

      const assessmentResult: RiskAssessmentResult = await this.riskAssessmentService.assessClaim(
        claimRequest,
        policy,
        policyHolder,
        bankAccount,
        historicalClaims,
        allBankAccounts
      );

      res.status(200).json({
        success: true,
        data: {
          claimId: claimId,
          riskAssessment: this.formatAssessmentResult(assessmentResult),
          summary: this.generateSummary(assessmentResult)
        }
      });

    } catch (error) {
      console.error('理赔申请处理错误:', error);
      res.status(500).json({
        success: false,
        error: '服务器内部错误',
        message: error instanceof Error ? error.message : '未知错误'
      });
    }
  }

  private validateSubmitRequest(body: SubmitClaimRequest): string[] {
    const errors: string[] = [];

    if (!body.policyId) {
      errors.push('保单ID不能为空');
    }
    if (!body.policyHolderId) {
      errors.push('投保人ID不能为空');
    }
    if (!body.accidentDate) {
      errors.push('事故时间不能为空');
    } else {
      const accidentDate = new Date(body.accidentDate);
      if (isNaN(accidentDate.getTime())) {
        errors.push('事故时间格式不正确');
      }
    }
    if (!body.accidentLocation) {
      errors.push('事故地点不能为空');
    }
    if (!body.accidentDescription) {
      errors.push('事故描述不能为空');
    }
    if (!body.claimType) {
      errors.push('理赔类型不能为空');
    }
    if (!body.claimAmount || body.claimAmount <= 0) {
      errors.push('理赔金额必须大于0');
    }
    if (!body.bankAccountId) {
      errors.push('银行账户ID不能为空');
    }

    if (body.claimType === 'medical' && !body.hospitalRecord) {
      errors.push('医疗理赔类型需要提供医院记录');
    }
    if (body.claimType === 'vehicle_damage' && !body.repairRecord) {
      errors.push('车辆损失理赔类型需要提供维修记录');
    }

    return errors;
  }

  private formatAssessmentResult(result: RiskAssessmentResult): any {
    return {
      claimId: result.claimId,
      riskScore: result.riskScore,
      riskLevel: result.riskLevel,
      riskLevelDescription: this.getRiskLevelDescription(result.riskLevel),
      hitRules: result.hitRules.map(rule => ({
        ruleId: rule.id,
        ruleName: rule.name,
        ruleDescription: rule.description,
        weight: rule.weight,
        category: rule.category,
        confidence: rule.confidence,
        evidence: rule.evidence
      })),
      evidenceFields: result.evidenceFields,
      handlingSuggestion: {
        priority: result.handlingSuggestion.priority,
        suggestedAction: result.handlingSuggestion.suggestedAction,
        actionDescription: this.getActionDescription(result.handlingSuggestion.suggestedAction),
        reviewDeadline: result.handlingSuggestion.reviewDeadline?.toISOString(),
        remarks: result.handlingSuggestion.remarks,
        requiredInvestigations: result.handlingSuggestion.requiredInvestigations || []
      },
      assessmentDate: result.assessmentDate.toISOString()
    };
  }

  private getRiskLevelDescription(level: string): string {
    const descriptions: Record<string, string> = {
      'low': '低风险',
      'medium': '中风险',
      'high': '高风险',
      'critical': '极高风险'
    };
    return descriptions[level] || level;
  }

  private getActionDescription(action: string): string {
    const descriptions: Record<string, string> = {
      'auto_approve': '自动通过',
      'manual_review': '人工审核',
      'further_investigation': '进一步调查',
      'auto_reject': '自动拒赔'
    };
    return descriptions[action] || action;
  }

  private generateSummary(result: RiskAssessmentResult): string {
    const hitRuleCount = result.hitRules.length;
    
    if (hitRuleCount === 0) {
      return `本次理赔申请风险评分 ${result.riskScore} 分，风险等级为${this.getRiskLevelDescription(result.riskLevel)}，未命中任何风险规则，建议自动通过审核。`;
    }

    const hitRuleNames = result.hitRules.map(r => r.name).join('、');
    return `本次理赔申请风险评分 ${result.riskScore} 分，风险等级为${this.getRiskLevelDescription(result.riskLevel)}。共命中 ${hitRuleCount} 条风险规则：${hitRuleNames}。${result.handlingSuggestion.remarks}`;
  }
}
