#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
保险理赔欺诈审核引擎 - 规则验证脚本 (V2)
场景设计更干净，明确区分主规则和附带规则
"""

import uuid
from datetime import datetime, timedelta
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass
from enum import Enum


class RiskLevel(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


@dataclass
class PolicyHolder:
    id: str
    name: str
    idCard: str
    phone: str
    createdAt: datetime


@dataclass
class BankAccount:
    id: str
    accountNumber: str
    bankName: str
    holderName: str
    policyHolderId: str
    createdAt: datetime


@dataclass
class Policy:
    id: str
    policyNumber: str
    policyHolderId: str
    policyType: str
    effectiveDate: datetime
    expiryDate: datetime
    coverageAmount: float
    premium: float
    status: str
    createdAt: datetime


@dataclass
class HistoricalClaim:
    id: str
    policyHolderId: str
    policyId: str
    claimDate: datetime
    claimAmount: float
    claimType: str
    status: str
    riskScore: float
    riskLevel: str
    hitRules: List[str]
    settlementAmount: Optional[float]
    settlementDate: Optional[datetime]
    createdAt: datetime


@dataclass
class HospitalRecord:
    id: str
    claimId: str
    hospitalName: str
    admissionDate: datetime
    dischargeDate: datetime
    diagnosis: str
    diagnosisCode: str
    treatmentItems: List[str]
    totalCost: float
    doctorName: str
    department: str


@dataclass
class RepairRecord:
    id: str
    claimId: str
    repairShop: str
    repairDate: datetime
    vehicleInfo: Optional[Dict[str, Any]]
    damageDescription: str
    repairItems: List[str]
    laborCost: float
    partsCost: float
    totalCost: float
    marketPriceEstimate: float


@dataclass
class ClaimRequest:
    id: str
    policyId: str
    policyHolderId: str
    accidentDate: datetime
    accidentLocation: str
    accidentDescription: str
    claimType: str
    claimAmount: float
    hospitalRecord: Optional[HospitalRecord]
    repairRecord: Optional[RepairRecord]
    bankAccountId: str
    submittedAt: datetime


@dataclass
class RuleContext:
    claim: ClaimRequest
    policy: Policy
    policyHolder: PolicyHolder
    bankAccount: BankAccount
    historicalClaims: List[HistoricalClaim]
    allBankAccounts: List[BankAccount]


@dataclass
class Evidence:
    field: str
    value: Any
    expectedValue: Optional[Any]
    message: str


@dataclass
class HitRule:
    id: str
    name: str
    description: str
    weight: float
    category: str
    enabled: bool
    evidence: List[Evidence]
    confidence: float


@dataclass
class HandlingSuggestion:
    priority: str
    suggestedAction: str
    reviewDeadline: Optional[datetime]
    remarks: str
    requiredInvestigations: List[str]


@dataclass
class RiskAssessmentResult:
    claimId: str
    riskScore: float
    riskLevel: RiskLevel
    hitRules: List[HitRule]
    evidenceFields: List[str]
    handlingSuggestion: HandlingSuggestion
    assessmentDate: datetime
    rawScore: Optional[float] = None
    bonusScore: Optional[float] = None


class BaseRule:
    def __init__(self, rule_id: str, name: str, description: str, 
                 weight: float, category: str, enabled: bool = True):
        self.id = rule_id
        self.name = name
        self.description = description
        self.weight = weight
        self.category = category
        self.enabled = enabled

    def evaluate(self, context: RuleContext) -> Optional[HitRule]:
        raise NotImplementedError("Subclasses must implement evaluate method")

    def create_hit_rule(self, evidence: List[Evidence], confidence: float = 1.0) -> HitRule:
        return HitRule(
            id=self.id,
            name=self.name,
            description=self.description,
            weight=self.weight,
            category=self.category,
            enabled=self.enabled,
            evidence=evidence,
            confidence=confidence
        )


class ShortTermRepeatClaimRule(BaseRule):
    DAYS_THRESHOLD = 90
    CLAIM_COUNT_THRESHOLD = 2

    def __init__(self):
        super().__init__(
            rule_id="short_term_repeat_claim",
            name="短时间内重复理赔",
            description="检测投保人在短时间内多次提交理赔申请",
            weight=25.0,
            category="timing"
        )

    def _days_between(self, date1: datetime, date2: datetime) -> int:
        return abs((date1 - date2).days)

    def _calculate_confidence(self, claim_count: int) -> float:
        base_confidence = 0.6
        additional_confidence = min(0.3, (claim_count - 2) * 0.1)
        return base_confidence + additional_confidence

    def evaluate(self, context: RuleContext) -> Optional[HitRule]:
        claim = context.claim
        historical_claims = context.historicalClaims

        recent_claims = [
            hc for hc in historical_claims
            if self._days_between(claim.accidentDate, hc.claimDate) <= self.DAYS_THRESHOLD
            and hc.id != claim.id
        ]

        if len(recent_claims) >= self.CLAIM_COUNT_THRESHOLD:
            evidence = []
            
            evidence.append(Evidence(
                field="currentClaim.accidentDate",
                value=claim.accidentDate.isoformat(),
                expectedValue=None,
                message=f"当前申请事故时间：{claim.accidentDate.strftime('%Y-%m-%d')}"
            ))

            for idx, hc in enumerate(recent_claims):
                days_diff = self._days_between(claim.accidentDate, hc.claimDate)
                evidence.append(Evidence(
                    field=f"historicalClaims[{idx}].claimDate",
                    value=hc.claimDate.isoformat(),
                    expectedValue=f"距离当前申请超过 {self.DAYS_THRESHOLD} 天",
                    message=f"历史理赔申请时间：{hc.claimDate.strftime('%Y-%m-%d')}，距离当前申请 {days_diff} 天"
                ))

            return self.create_hit_rule(evidence, self._calculate_confidence(len(recent_claims)))

        return None


class AccidentBeforePolicyRule(BaseRule):
    def __init__(self):
        super().__init__(
            rule_id="accident_before_policy_effective",
            name="事故时间早于保单生效",
            description="检测事故发生时间是否早于保单生效时间",
            weight=40.0,
            category="timing"
        )

    def _days_between(self, date1: datetime, date2: datetime) -> int:
        return abs((date1 - date2).days)

    def _calculate_confidence(self, days_before: int) -> float:
        if days_before <= 7:
            return 0.8
        elif days_before <= 30:
            return 0.9
        else:
            return 1.0

    def evaluate(self, context: RuleContext) -> Optional[HitRule]:
        claim = context.claim
        policy = context.policy

        accident_date = claim.accidentDate
        effective_date = policy.effectiveDate

        if accident_date < effective_date:
            days_before = self._days_between(accident_date, effective_date)

            evidence = [
                Evidence(
                    field="accidentDate",
                    value=accident_date.isoformat(),
                    expectedValue=None,
                    message=f"事故发生时间：{accident_date.strftime('%Y-%m-%d')}"
                ),
                Evidence(
                    field="policy.effectiveDate",
                    value=effective_date.isoformat(),
                    expectedValue=accident_date.isoformat(),
                    message=f"保单生效时间：{effective_date.strftime('%Y-%m-%d')}，事故发生在保单生效前 {days_before} 天"
                )
            ]

            return self.create_hit_rule(evidence, self._calculate_confidence(days_before))

        return None


class DiagnosisClaimMismatchRule(BaseRule):
    CLAIM_TYPE_MAPPINGS = {
        'medical': {
            'valid_diagnoses': ['感冒', '发烧', '肺炎', '高血压', '糖尿病', '心脏病', '胃炎', '骨折', '扭伤', '外伤', '住院', '手术'],
            'valid_codes': ['J00', 'J06', 'J18', 'I10', 'E11', 'I25', 'K29', 'S82', 'S93', 'T14', 'Z00', 'Y83']
        },
        'death': {
            'valid_diagnoses': ['死亡', '猝死', '心肌梗死', '脑溢血', '癌症晚期', '呼吸衰竭', '心脏骤停'],
            'valid_codes': ['R99', 'I21', 'I61', 'C80', 'J96', 'I46']
        },
        'disability': {
            'valid_diagnoses': ['残疾', '截肢', '瘫痪', '失明', '失聪', '重度烧伤', '脑损伤'],
            'valid_codes': ['Z99', 'S88', 'G81', 'H54', 'H91', 'T28', 'S06']
        }
    }

    def __init__(self):
        super().__init__(
            rule_id="diagnosis_claim_mismatch",
            name="医院诊断和理赔项目不匹配",
            description="检测医院诊断结果与理赔申请类型是否匹配",
            weight=30.0,
            category="consistency"
        )

    def _check_diagnosis_match(self, diagnosis: str, valid_diagnoses: List[str]) -> bool:
        lower_diagnosis = diagnosis.lower()
        return any(valid.lower() in lower_diagnosis for valid in valid_diagnoses)

    def _check_code_match(self, code: Optional[str], valid_codes: List[str]) -> bool:
        if not code:
            return False
        return any(code.startswith(valid) for valid in valid_codes)

    def evaluate(self, context: RuleContext) -> Optional[HitRule]:
        claim = context.claim

        if claim.claimType in ['vehicle_damage', 'property_loss']:
            return None

        if not claim.hospitalRecord:
            evidence = [Evidence(
                field="hospitalRecord",
                value=None,
                expectedValue=None,
                message="医疗类理赔申请缺少医院记录"
            )]
            return self.create_hit_rule(evidence, 0.9)

        diagnosis = claim.hospitalRecord.diagnosis
        diagnosis_code = claim.hospitalRecord.diagnosisCode

        mapping = self.CLAIM_TYPE_MAPPINGS.get(claim.claimType)
        if not mapping:
            return None

        diagnosis_match = self._check_diagnosis_match(diagnosis, mapping['valid_diagnoses'])
        code_match = self._check_code_match(diagnosis_code, mapping['valid_codes'])

        if not diagnosis_match and not code_match:
            type_desc = {
                'medical': '医疗费用',
                'death': '身故理赔',
                'disability': '伤残理赔'
            }.get(claim.claimType, claim.claimType)

            evidence = [
                Evidence(
                    field="claimType",
                    value=claim.claimType,
                    expectedValue=None,
                    message=f"理赔申请类型：{type_desc}"
                ),
                Evidence(
                    field="hospitalRecord.diagnosis",
                    value=diagnosis,
                    expectedValue="、".join(mapping['valid_diagnoses']),
                    message=f"医院诊断：{diagnosis}，与理赔类型不匹配"
                ),
                Evidence(
                    field="hospitalRecord.diagnosisCode",
                    value=diagnosis_code or "未提供",
                    expectedValue="、".join(mapping['valid_codes']),
                    message=f"诊断编码：{diagnosis_code or '未提供'}"
                )
            ]

            return self.create_hit_rule(evidence, 0.85)

        return None


class SameBankAccountMultipleHoldersRule(BaseRule):
    MIN_HOLDER_COUNT = 2

    def __init__(self):
        super().__init__(
            rule_id="same_bank_account_multiple_holders",
            name="同一银行卡绑定多个投保人",
            description="检测同一银行卡账户是否被多个投保人绑定使用",
            weight=35.0,
            category="identity"
        )

    def _mask_account_number(self, account_number: str) -> str:
        if len(account_number) <= 8:
            return account_number
        prefix = account_number[:4]
        suffix = account_number[-4:]
        masked_length = len(account_number) - 8
        return f"{prefix}{'*' * masked_length}{suffix}"

    def _calculate_confidence(self, holder_count: int) -> float:
        base_confidence = 0.7
        additional_confidence = min(0.25, (holder_count - 2) * 0.1)
        return base_confidence + additional_confidence

    def evaluate(self, context: RuleContext) -> Optional[HitRule]:
        bank_account = context.bankAccount
        all_bank_accounts = context.allBankAccounts
        policy_holder = context.policyHolder

        same_account_holders = [
            account for account in all_bank_accounts
            if account.accountNumber == bank_account.accountNumber
        ]

        unique_holder_ids = set(account.policyHolderId for account in same_account_holders)

        if len(unique_holder_ids) >= self.MIN_HOLDER_COUNT:
            other_holders = [
                account for account in same_account_holders
                if account.policyHolderId != policy_holder.id
            ]

            evidence = [
                Evidence(
                    field="bankAccount.accountNumber",
                    value=self._mask_account_number(bank_account.accountNumber),
                    expectedValue=None,
                    message=f"理赔银行卡：{self._mask_account_number(bank_account.accountNumber)}（{bank_account.bankName}）"
                ),
                Evidence(
                    field="policyHolder.name",
                    value=policy_holder.name,
                    expectedValue=None,
                    message=f"当前投保人：{policy_holder.name}"
                )
            ]

            for idx, account in enumerate(other_holders):
                evidence.append(Evidence(
                    field=f"otherHolders[{idx}].name",
                    value=account.holderName,
                    expectedValue=None,
                    message=f"其他绑定投保人：{account.holderName}（投保人ID: {account.policyHolderId}）"
                ))

            return self.create_hit_rule(evidence, self._calculate_confidence(len(unique_holder_ids)))

        return None


class RepairCostExceedsMarketRule(BaseRule):
    EXCESS_RATIO_THRESHOLD = 0.3
    HIGH_EXCESS_RATIO = 0.5

    def __init__(self):
        super().__init__(
            rule_id="repair_cost_exceeds_market",
            name="维修金额明显高于市场价",
            description="检测维修费用是否明显高于市场合理价格",
            weight=30.0,
            category="amount"
        )

    def _calculate_confidence(self, excess_ratio: float) -> float:
        if excess_ratio >= self.HIGH_EXCESS_RATIO:
            return 0.95
        elif excess_ratio >= 0.4:
            return 0.85
        else:
            return 0.7

    def evaluate(self, context: RuleContext) -> Optional[HitRule]:
        claim = context.claim

        if not claim.repairRecord:
            return None

        total_cost = claim.repairRecord.totalCost
        market_estimate = claim.repairRecord.marketPriceEstimate

        if not market_estimate or market_estimate <= 0:
            evidence = [Evidence(
                field="repairRecord.marketPriceEstimate",
                value=market_estimate,
                expectedValue=None,
                message="维修记录缺少市场价格参考"
            )]
            return self.create_hit_rule(evidence, 0.6)

        excess_amount = total_cost - market_estimate
        excess_ratio = excess_amount / market_estimate

        if excess_ratio > self.EXCESS_RATIO_THRESHOLD:
            max_expected = market_estimate * (1 + self.EXCESS_RATIO_THRESHOLD)
            
            evidence = [
                Evidence(
                    field="repairRecord.totalCost",
                    value=total_cost,
                    expectedValue=None,
                    message=f"申报维修金额：¥{total_cost:,.0f}"
                ),
                Evidence(
                    field="repairRecord.marketPriceEstimate",
                    value=market_estimate,
                    expectedValue=f"不高于 ¥{max_expected:,.0f}",
                    message=f"市场合理价格：¥{market_estimate:,.0f}"
                ),
                Evidence(
                    field="excessRatio",
                    value=f"{excess_ratio * 100:.1f}%",
                    expectedValue=None,
                    message=f"超出比例：{excess_ratio * 100:.1f}%，超出金额：¥{excess_amount:,.0f}"
                )
            ]

            return self.create_hit_rule(evidence, self._calculate_confidence(excess_ratio))

        return None


class HighClaimFrequencyRule(BaseRule):
    TIME_WINDOW_DAYS = 365
    HIGH_FREQUENCY_THRESHOLD = 3
    CRITICAL_FREQUENCY_THRESHOLD = 5

    def __init__(self):
        super().__init__(
            rule_id="high_claim_frequency",
            name="历史高频理赔用户再次申请",
            description="检测投保人历史理赔频率是否异常高",
            weight=35.0,
            category="behavior"
        )

    def _calculate_confidence(self, claim_count: int, avg_risk_score: float) -> float:
        base_confidence = 0.65

        if claim_count >= self.CRITICAL_FREQUENCY_THRESHOLD:
            base_confidence = 0.9
        elif claim_count >= 4:
            base_confidence = 0.8

        if avg_risk_score > 40:
            base_confidence = min(1.0, base_confidence + 0.1)

        return base_confidence

    def evaluate(self, context: RuleContext) -> Optional[HitRule]:
        claim = context.claim
        historical_claims = context.historicalClaims
        policy_holder = context.policyHolder

        one_year_ago = claim.accidentDate - timedelta(days=self.TIME_WINDOW_DAYS)

        claims_in_window = [
            hc for hc in historical_claims
            if hc.claimDate >= one_year_ago and hc.id != claim.id
        ]

        claim_count = len(claims_in_window)

        if claim_count >= self.HIGH_FREQUENCY_THRESHOLD:
            approved_claims = [c for c in claims_in_window if c.status == 'approved']
            total_amount = sum(c.claimAmount for c in claims_in_window)
            avg_risk_score = (
                sum(c.riskScore for c in claims_in_window) / len(claims_in_window)
                if claims_in_window else 0
            )

            evidence = [
                Evidence(
                    field="policyHolder.name",
                    value=policy_holder.name,
                    expectedValue=None,
                    message=f"投保人：{policy_holder.name}"
                ),
                Evidence(
                    field="historicalClaimCount",
                    value=claim_count,
                    expectedValue=f"少于 {self.HIGH_FREQUENCY_THRESHOLD} 次",
                    message=f"近 {self.TIME_WINDOW_DAYS} 天内理赔次数：{claim_count} 次"
                ),
                Evidence(
                    field="approvedClaims",
                    value=len(approved_claims),
                    expectedValue=None,
                    message=f"已赔付次数：{len(approved_claims)} 次"
                ),
                Evidence(
                    field="totalClaimAmount",
                    value=total_amount,
                    expectedValue=None,
                    message=f"累计理赔金额：¥{total_amount:,.0f}"
                ),
                Evidence(
                    field="avgRiskScore",
                    value=f"{avg_risk_score:.1f}",
                    expectedValue=None,
                    message=f"平均风险评分：{avg_risk_score:.1f}"
                )
            ]

            return self.create_hit_rule(evidence, self._calculate_confidence(claim_count, avg_risk_score))

        return None


class RiskAssessmentService:
    MAX_SCORE = 100.0

    RISK_LEVEL_THRESHOLDS = [
        {'level': RiskLevel.LOW, 'min': 0, 'max': 20, 'description': '低风险'},
        {'level': RiskLevel.MEDIUM, 'min': 21, 'max': 50, 'description': '中风险'},
        {'level': RiskLevel.HIGH, 'min': 51, 'max': 80, 'description': '高风险'},
        {'level': RiskLevel.CRITICAL, 'min': 81, 'max': 100, 'description': '极高风险'},
    ]

    def __init__(self):
        self.rules = [
            ShortTermRepeatClaimRule(),
            AccidentBeforePolicyRule(),
            DiagnosisClaimMismatchRule(),
            SameBankAccountMultipleHoldersRule(),
            RepairCostExceedsMarketRule(),
            HighClaimFrequencyRule(),
        ]

    def _calculate_risk_score(self, hit_rules: List[HitRule]) -> Tuple[float, float, float]:
        if not hit_rules:
            return 0.0, 0.0, 0.0

        raw_score = 0.0
        for rule in hit_rules:
            weighted_score = rule.weight * rule.confidence
            raw_score += weighted_score

        bonus_score = self._calculate_combination_bonus(hit_rules)
        total_score = min(self.MAX_SCORE, raw_score + bonus_score)

        return raw_score, bonus_score, round(total_score * 10) / 10

    def _calculate_combination_bonus(self, hit_rules: List[HitRule]) -> float:
        bonus = 0.0
        category_map = {}

        for rule in hit_rules:
            category_map[rule.category] = category_map.get(rule.category, 0) + 1

        categories_hit = len(category_map)
        if categories_hit >= 3:
            bonus += 15.0
        elif categories_hit >= 2:
            bonus += 8.0

        if len(hit_rules) >= 4:
            bonus += 10.0
        elif len(hit_rules) >= 3:
            bonus += 5.0

        return bonus

    def _determine_risk_level(self, score: float) -> RiskLevel:
        for threshold in self.RISK_LEVEL_THRESHOLDS:
            if threshold['min'] <= score <= threshold['max']:
                return threshold['level']
        return RiskLevel.LOW

    def _extract_evidence_fields(self, hit_rules: List[HitRule]) -> List[str]:
        fields = set()
        for rule in hit_rules:
            for evidence in rule.evidence:
                fields.add(evidence.field)
        return list(fields)

    def _generate_handling_suggestion(self, score: float, level: RiskLevel, 
                                        hit_rules: List[HitRule]) -> HandlingSuggestion:
        if level == RiskLevel.LOW:
            suggested_action = 'auto_approve'
            priority = 'low'
            remarks = '风险较低，建议自动通过审核'
            required_investigations = []
        elif level == RiskLevel.MEDIUM:
            suggested_action = 'manual_review'
            priority = 'normal'
            remarks = '存在一定风险，建议人工复核'
            required_investigations = self._generate_investigation_list(hit_rules)
        elif level == RiskLevel.HIGH:
            suggested_action = 'further_investigation'
            priority = 'high'
            remarks = '风险较高，需要进一步调查核实'
            required_investigations = self._generate_investigation_list(hit_rules)
        else:
            suggested_action = 'further_investigation'
            priority = 'immediate'
            remarks = '极高风险，建议立即启动深度调查程序'
            required_investigations = self._generate_investigation_list(hit_rules)

        review_deadline = None
        if level in [RiskLevel.MEDIUM, RiskLevel.HIGH, RiskLevel.CRITICAL]:
            days_to_add = 1 if level == RiskLevel.CRITICAL else (3 if level == RiskLevel.HIGH else 7)
            review_deadline = datetime.now() + timedelta(days=days_to_add)

        return HandlingSuggestion(
            priority=priority,
            suggestedAction=suggested_action,
            reviewDeadline=review_deadline,
            remarks=remarks,
            requiredInvestigations=required_investigations
        )

    def _generate_investigation_list(self, hit_rules: List[HitRule]) -> List[str]:
        investigations = []
        rule_map = {
            'short_term_repeat_claim': [
                '核实短时间内多次理赔的真实性和关联性',
                '检查历史理赔记录的详细信息'
            ],
            'accident_before_policy_effective': [
                '核实事故发生时间的准确性',
                '确认保单生效时间和事故时间的逻辑关系',
                '检查是否存在倒签单或骗保嫌疑'
            ],
            'diagnosis_claim_mismatch': [
                '核实医院诊断证明的真实性',
                '确认理赔项目与诊断的匹配性',
                '联系医院核实就诊记录'
            ],
            'same_bank_account_multiple_holders': [
                '核实银行卡账户的实际持有人',
                '检查多个投保人之间的关系',
                '确认资金流向是否正常'
            ],
            'repair_cost_exceeds_market': [
                '核实维修项目和费用的合理性',
                '进行市场价格对比调查',
                '要求提供维修明细和发票'
            ],
            'high_claim_frequency': [
                '分析投保人历史理赔模式',
                '核实历次理赔的真实性',
                '评估是否存在职业骗保嫌疑'
            ]
        }

        for rule in hit_rules:
            if rule.id in rule_map:
                investigations.extend(rule_map[rule.id])

        return list(dict.fromkeys(investigations))

    def assess_claim(self, context: RuleContext, show_details: bool = False) -> RiskAssessmentResult:
        hit_rules = []
        for rule in self.rules:
            if rule.enabled:
                try:
                    result = rule.evaluate(context)
                    if result:
                        hit_rules.append(result)
                except Exception as e:
                    print(f"规则 {rule.id} 执行错误: {e}")

        raw_score, bonus_score, total_score = self._calculate_risk_score(hit_rules)
        risk_level = self._determine_risk_level(total_score)
        evidence_fields = self._extract_evidence_fields(hit_rules)
        handling_suggestion = self._generate_handling_suggestion(total_score, risk_level, hit_rules)

        result = RiskAssessmentResult(
            claimId=context.claim.id,
            riskScore=total_score,
            riskLevel=risk_level,
            hitRules=hit_rules,
            evidenceFields=evidence_fields,
            handlingSuggestion=handling_suggestion,
            assessmentDate=datetime.now(),
            rawScore=raw_score,
            bonusScore=bonus_score
        )

        return result


def create_clean_data():
    """创建干净的测试数据，避免银行卡共享问题"""
    return {
        'policy_holders': [
            PolicyHolder(
                id='ph-clean-001',
                name='赵六',
                idCard='110101199001019999',
                phone='13900139999',
                createdAt=datetime(2024, 1, 1)
            ),
            PolicyHolder(
                id='ph-001',
                name='张三',
                idCard='110101199001011234',
                phone='13800138001',
                createdAt=datetime(2023, 1, 15)
            ),
            PolicyHolder(
                id='ph-002',
                name='李四',
                idCard='110101199001012345',
                phone='13800138002',
                createdAt=datetime(2023, 2, 20)
            ),
            PolicyHolder(
                id='ph-003',
                name='王五',
                idCard='110101198505053456',
                phone='13800138003',
                createdAt=datetime(2022, 6, 10)
            )
        ],
        'bank_accounts': [
            BankAccount(
                id='ba-clean-001',
                accountNumber='6228888888888888888',
                bankName='中国招商银行',
                holderName='赵六',
                policyHolderId='ph-clean-001',
                createdAt=datetime(2024, 1, 1)
            ),
            BankAccount(
                id='ba-001',
                accountNumber='6222021234567890123',
                bankName='中国工商银行',
                holderName='张三',
                policyHolderId='ph-001',
                createdAt=datetime(2023, 1, 15)
            ),
            BankAccount(
                id='ba-002',
                accountNumber='6222021234567890123',
                bankName='中国工商银行',
                holderName='李四',
                policyHolderId='ph-002',
                createdAt=datetime(2023, 2, 20)
            ),
            BankAccount(
                id='ba-003',
                accountNumber='6228489876543210987',
                bankName='中国农业银行',
                holderName='王五',
                policyHolderId='ph-003',
                createdAt=datetime(2022, 6, 10)
            )
        ],
        'policies': [
            Policy(
                id='pol-clean-001',
                policyNumber='POL-CLEAN-2024001',
                policyHolderId='ph-clean-001',
                policyType='auto',
                effectiveDate=datetime(2024, 1, 1),
                expiryDate=datetime(2025, 1, 1),
                coverageAmount=200000.0,
                premium=5000.0,
                status='active',
                createdAt=datetime(2023, 12, 15)
            ),
            Policy(
                id='pol-001',
                policyNumber='POL202401010001',
                policyHolderId='ph-001',
                policyType='auto',
                effectiveDate=datetime(2024, 1, 1),
                expiryDate=datetime(2025, 1, 1),
                coverageAmount=200000.0,
                premium=5000.0,
                status='active',
                createdAt=datetime(2023, 12, 15)
            ),
            Policy(
                id='pol-002',
                policyNumber='POL202402010002',
                policyHolderId='ph-002',
                policyType='health',
                effectiveDate=datetime(2024, 2, 1),
                expiryDate=datetime(2025, 2, 1),
                coverageAmount=500000.0,
                premium=8000.0,
                status='active',
                createdAt=datetime(2024, 1, 10)
            ),
            Policy(
                id='pol-003',
                policyNumber='POL202306010003',
                policyHolderId='ph-003',
                policyType='auto',
                effectiveDate=datetime(2023, 6, 1),
                expiryDate=datetime(2024, 6, 1),
                coverageAmount=300000.0,
                premium=6500.0,
                status='expired',
                createdAt=datetime(2023, 5, 15)
            )
        ],
        'historical_claims': [
            HistoricalClaim(
                id='hc-001',
                policyHolderId='ph-003',
                policyId='pol-003',
                claimDate=datetime(2023, 7, 15),
                claimAmount=5000.0,
                claimType='vehicle_damage',
                status='approved',
                riskScore=15.0,
                riskLevel='low',
                hitRules=[],
                settlementAmount=4500.0,
                settlementDate=datetime(2023, 7, 25),
                createdAt=datetime(2023, 7, 15)
            ),
            HistoricalClaim(
                id='hc-002',
                policyHolderId='ph-003',
                policyId='pol-003',
                claimDate=datetime(2023, 8, 20),
                claimAmount=8000.0,
                claimType='vehicle_damage',
                status='approved',
                riskScore=25.0,
                riskLevel='medium',
                hitRules=['short_term_repeat_claim'],
                settlementAmount=7200.0,
                settlementDate=datetime(2023, 9, 5),
                createdAt=datetime(2023, 8, 20)
            ),
            HistoricalClaim(
                id='hc-003',
                policyHolderId='ph-003',
                policyId='pol-003',
                claimDate=datetime(2023, 10, 10),
                claimAmount=12000.0,
                claimType='vehicle_damage',
                status='approved',
                riskScore=45.0,
                riskLevel='high',
                hitRules=['short_term_repeat_claim', 'high_claim_frequency'],
                settlementAmount=10800.0,
                settlementDate=datetime(2023, 10, 25),
                createdAt=datetime(2023, 10, 10)
            )
        ]
    }


LEVEL_EMOJI = {
    RiskLevel.LOW: '🟢',
    RiskLevel.MEDIUM: '🟡',
    RiskLevel.HIGH: '🟠',
    RiskLevel.CRITICAL: '🔴'
}

LEVEL_TEXT = {
    RiskLevel.LOW: '低风险',
    RiskLevel.MEDIUM: '中风险',
    RiskLevel.HIGH: '高风险',
    RiskLevel.CRITICAL: '极高风险'
}


def run_scenarios():
    print("\n" + "╔" + "═" * 68 + "╗")
    print("║      保险理赔欺诈审核引擎 - 规则验证脚本 (V2 - 场景更干净)         ║")
    print("╚" + "═" * 68 + "╝")
    print(f"\n验证时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")

    service = RiskAssessmentService()
    data = create_clean_data()

    scenarios = [
        {
            'name': '场景1: 真正低风险理赔',
            'desc': '使用唯一银行卡投保人赵六，无历史理赔，维修价格超出4% < 30%',
            'main_rule': None,
            'claim': ClaimRequest(
                id=f"sc1-{str(uuid.uuid4())[:8]}",
                policyId='pol-clean-001',
                policyHolderId='ph-clean-001',
                accidentDate=datetime(2024, 3, 15),
                accidentLocation='北京市朝阳区建国路88号',
                accidentDescription='车辆被刮擦，轻微损伤',
                claimType='vehicle_damage',
                claimAmount=2500.0,
                hospitalRecord=None,
                repairRecord=RepairRecord(
                    id=f"rr-{str(uuid.uuid4())[:6]}",
                    claimId='',
                    repairShop='北京汽修中心',
                    repairDate=datetime(2024, 3, 16),
                    vehicleInfo={
                        'plateNumber': '京A88888',
                        'brand': '奥迪',
                        'model': 'A4L',
                        'year': 2022
                    },
                    damageDescription='右侧车门轻微刮擦',
                    repairItems=['钣金修复', '喷漆'],
                    laborCost=800.0,
                    partsCost=1700.0,
                    totalCost=2500.0,
                    marketPriceEstimate=2400.0
                ),
                bankAccountId='ba-clean-001',
                submittedAt=datetime.now()
            ),
            'holder_id': 'ph-clean-001',
            'policy_id': 'pol-clean-001',
            'account_id': 'ba-clean-001',
            'extra_historical': [],
            'all_bank_accounts': [ba for ba in data['bank_accounts'] if ba.policyHolderId == 'ph-clean-001'],
            'show_breakdown': False
        },
        {
            'name': '场景2: 90天内重复理赔',
            'desc': '王五已有2次90天内历史理赔，本次第3次',
            'main_rule': 'short_term_repeat_claim',
            'collateral_rule': 'high_claim_frequency',
            'claim': ClaimRequest(
                id=f"sc2-{str(uuid.uuid4())[:8]}",
                policyId='pol-003',
                policyHolderId='ph-003',
                accidentDate=datetime(2023, 11, 15),
                accidentLocation='上海市浦东新区张江路',
                accidentDescription='车辆碰撞事故',
                claimType='vehicle_damage',
                claimAmount=15000.0,
                hospitalRecord=None,
                repairRecord=RepairRecord(
                    id=f"rr-{str(uuid.uuid4())[:6]}",
                    claimId='',
                    repairShop='上海汽修中心',
                    repairDate=datetime(2023, 11, 16),
                    vehicleInfo={
                        'plateNumber': '沪B67890',
                        'brand': '宝马',
                        'model': '530Li',
                        'year': 2019
                    },
                    damageDescription='左侧车身损坏',
                    repairItems=['更换左前门', '喷漆'],
                    laborCost=3000.0,
                    partsCost=12000.0,
                    totalCost=15000.0,
                    marketPriceEstimate=14500.0
                ),
                bankAccountId='ba-003',
                submittedAt=datetime.now()
            ),
            'holder_id': 'ph-003',
            'policy_id': 'pol-003',
            'account_id': 'ba-003',
            'extra_historical': [],
            'all_bank_accounts': [ba for ba in data['bank_accounts'] if ba.policyHolderId == 'ph-003'],
            'show_breakdown': False
        },
        {
            'name': '场景3: 事故时间早于保单生效',
            'desc': '事故2023-12-25，保单2024-01-01生效（早7天），使用唯一银行卡',
            'main_rule': 'accident_before_policy_effective',
            'collateral_rule': None,
            'claim': ClaimRequest(
                id=f"sc3-{str(uuid.uuid4())[:8]}",
                policyId='pol-clean-001',
                policyHolderId='ph-clean-001',
                accidentDate=datetime(2023, 12, 25),
                accidentLocation='深圳市南山区科技园',
                accidentDescription='车辆被盗',
                claimType='property_loss',
                claimAmount=200000.0,
                hospitalRecord=None,
                repairRecord=None,
                bankAccountId='ba-clean-001',
                submittedAt=datetime.now()
            ),
            'holder_id': 'ph-clean-001',
            'policy_id': 'pol-clean-001',
            'account_id': 'ba-clean-001',
            'extra_historical': [],
            'all_bank_accounts': [ba for ba in data['bank_accounts'] if ba.policyHolderId == 'ph-clean-001'],
            'show_breakdown': False
        },
        {
            'name': '场景4: 医院诊断和理赔项目不匹配',
            'desc': '申请身故理赔，但诊断为"感冒发烧"，使用唯一银行卡',
            'main_rule': 'diagnosis_claim_mismatch',
            'collateral_rule': None,
            'claim': ClaimRequest(
                id=f"sc4-{str(uuid.uuid4())[:8]}",
                policyId='pol-clean-001',
                policyHolderId='ph-clean-001',
                accidentDate=datetime(2024, 3, 10),
                accidentLocation='广州市天河区天河路',
                accidentDescription='交通事故导致受伤',
                claimType='death',
                claimAmount=500000.0,
                hospitalRecord=HospitalRecord(
                    id=f"hr-{str(uuid.uuid4())[:6]}",
                    claimId='',
                    hospitalName='广州市某医院',
                    admissionDate=datetime(2024, 3, 10),
                    dischargeDate=datetime(2024, 3, 15),
                    diagnosis='感冒发烧',
                    diagnosisCode='J00',
                    treatmentItems=['感冒药', '退烧药', '输液'],
                    totalCost=1500.0,
                    doctorName='张医生',
                    department='内科'
                ),
                repairRecord=None,
                bankAccountId='ba-clean-001',
                submittedAt=datetime.now()
            ),
            'holder_id': 'ph-clean-001',
            'policy_id': 'pol-clean-001',
            'account_id': 'ba-clean-001',
            'extra_historical': [],
            'all_bank_accounts': [ba for ba in data['bank_accounts'] if ba.policyHolderId == 'ph-clean-001'],
            'show_breakdown': False
        },
        {
            'name': '场景5: 同一银行卡绑定多个投保人',
            'desc': '银行卡6222021234567890123绑定了张三(ph-001)和李四(ph-002)',
            'main_rule': 'same_bank_account_multiple_holders',
            'collateral_rule': None,
            'claim': ClaimRequest(
                id=f"sc5-{str(uuid.uuid4())[:8]}",
                policyId='pol-002',
                policyHolderId='ph-002',
                accidentDate=datetime(2024, 3, 20),
                accidentLocation='杭州市西湖区',
                accidentDescription='身体不适就医',
                claimType='medical',
                claimAmount=8000.0,
                hospitalRecord=HospitalRecord(
                    id=f"hr-{str(uuid.uuid4())[:6]}",
                    claimId='',
                    hospitalName='杭州市第一人民医院',
                    admissionDate=datetime(2024, 3, 20),
                    dischargeDate=datetime(2024, 3, 25),
                    diagnosis='肺炎',
                    diagnosisCode='J18',
                    treatmentItems=['住院', '抗生素治疗', '检查费'],
                    totalCost=8000.0,
                    doctorName='李医生',
                    department='呼吸内科'
                ),
                repairRecord=None,
                bankAccountId='ba-002',
                submittedAt=datetime.now()
            ),
            'holder_id': 'ph-002',
            'policy_id': 'pol-002',
            'account_id': 'ba-002',
            'extra_historical': [],
            'all_bank_accounts': [ba for ba in data['bank_accounts'] if ba.accountNumber == '6222021234567890123'],
            'show_breakdown': False
        },
        {
            'name': '场景6: 维修金额超过市场价30%',
            'desc': '维修10000元，市场价6500元（超出53.8% > 30%），使用唯一银行卡',
            'main_rule': 'repair_cost_exceeds_market',
            'collateral_rule': None,
            'claim': ClaimRequest(
                id=f"sc6-{str(uuid.uuid4())[:8]}",
                policyId='pol-clean-001',
                policyHolderId='ph-clean-001',
                accidentDate=datetime(2024, 4, 1),
                accidentLocation='成都市武侯区',
                accidentDescription='车辆碰撞事故',
                claimType='vehicle_damage',
                claimAmount=10000.0,
                hospitalRecord=None,
                repairRecord=RepairRecord(
                    id=f"rr-{str(uuid.uuid4())[:6]}",
                    claimId='',
                    repairShop='高价维修厂',
                    repairDate=datetime(2024, 4, 2),
                    vehicleInfo={
                        'plateNumber': '京A88888',
                        'brand': '奥迪',
                        'model': 'A4L',
                        'year': 2022
                    },
                    damageDescription='左侧车身严重损坏',
                    repairItems=['更换左前门', '更换左后门', '喷漆'],
                    laborCost=3000.0,
                    partsCost=7000.0,
                    totalCost=10000.0,
                    marketPriceEstimate=6500.0
                ),
                bankAccountId='ba-clean-001',
                submittedAt=datetime.now()
            ),
            'holder_id': 'ph-clean-001',
            'policy_id': 'pol-clean-001',
            'account_id': 'ba-clean-001',
            'extra_historical': [],
            'all_bank_accounts': [ba for ba in data['bank_accounts'] if ba.policyHolderId == 'ph-clean-001'],
            'show_breakdown': False
        },
        {
            'name': '场景7: 多条规则同时命中的高风险理赔',
            'desc': '王五历史理赔3次(高频) + 维修15000元vs市场价8000元(超出87.5%) + 90天内重复理赔',
            'main_rule': '多规则组合',
            'collateral_rule': None,
            'claim': ClaimRequest(
                id=f"sc7-{str(uuid.uuid4())[:8]}",
                policyId='pol-003',
                policyHolderId='ph-003',
                accidentDate=datetime(2023, 11, 15),
                accidentLocation='上海市浦东新区张江路',
                accidentDescription='车辆碰撞事故',
                claimType='vehicle_damage',
                claimAmount=15000.0,
                hospitalRecord=None,
                repairRecord=RepairRecord(
                    id=f"rr-{str(uuid.uuid4())[:6]}",
                    claimId='',
                    repairShop='高价维修厂',
                    repairDate=datetime(2023, 11, 16),
                    vehicleInfo={
                        'plateNumber': '沪B67890',
                        'brand': '宝马',
                        'model': '530Li',
                        'year': 2019
                    },
                    damageDescription='左侧车身严重损坏',
                    repairItems=['更换左前门', '更换左后门', '更换左后视镜', '全车喷漆', '工时费'],
                    laborCost=5000.0,
                    partsCost=10000.0,
                    totalCost=15000.0,
                    marketPriceEstimate=8000.0
                ),
                bankAccountId='ba-003',
                submittedAt=datetime.now()
            ),
            'holder_id': 'ph-003',
            'policy_id': 'pol-003',
            'account_id': 'ba-003',
            'extra_historical': [],
            'all_bank_accounts': [ba for ba in data['bank_accounts'] if ba.policyHolderId == 'ph-003'],
            'show_breakdown': True
        }
    ]

    results = []

    for idx, scenario in enumerate(scenarios, 1):
        print("\n" + "=" * 70)
        print(f"【{scenario['name']}】")
        print("=" * 70)
        print(f"描述: {scenario['desc']}")
        print(f"主验证规则: {scenario.get('main_rule', '无')}")
        print(f"附带规则: {scenario.get('collateral_rule', '无')}")

        policy_holder = next(p for p in data['policy_holders'] if p.id == scenario['holder_id'])
        policy = next(p for p in data['policies'] if p.id == scenario['policy_id'])
        bank_account = next(b for b in data['bank_accounts'] if b.id == scenario['account_id'])
        
        if 'all_bank_accounts' in scenario:
            all_bank_accounts = scenario['all_bank_accounts']
        else:
            all_bank_accounts = data['bank_accounts'].copy()

        historical_claims = [
            hc for hc in data['historical_claims']
            if hc.policyHolderId == scenario['holder_id']
        ].copy()

        context = RuleContext(
            claim=scenario['claim'],
            policy=policy,
            policyHolder=policy_holder,
            bankAccount=bank_account,
            historicalClaims=historical_claims,
            allBankAccounts=all_bank_accounts
        )

        result = service.assess_claim(context, show_details=True)
        results.append((scenario, result))

        if idx == 1:
            print("\n【场景1完整结果】")
            print("─" * 70)
            print(f"  claimId:           {result.claimId}")
            print(f"  riskScore:         {result.riskScore} 分")
            print(f"  riskLevel:         {LEVEL_EMOJI[result.riskLevel]} {LEVEL_TEXT[result.riskLevel]}")
            print(f"  assessmentDate:    {result.assessmentDate.strftime('%Y-%m-%d %H:%M:%S')}")
            
            print("\n  【命中规则】")
            if result.hitRules:
                for r_idx, rule in enumerate(result.hitRules, 1):
                    print(f"    [{r_idx}] ruleId: {rule.id}")
                    print(f"          名称: {rule.name}")
                    print(f"          权重: {rule.weight}  |  置信度: {int(rule.confidence * 100)}%")
                    print(f"          证据:")
                    for ev_idx, ev in enumerate(rule.evidence, 1):
                        print(f"            [{ev_idx}] {ev.field} = {ev.value}")
                        print(f"                   {ev.message}")
            else:
                print("    无 (未命中任何风险规则)")
            
            print("\n  【处理建议】")
            print(f"    suggestedAction: {result.handlingSuggestion.suggestedAction}")
            print(f"    priority:        {result.handlingSuggestion.priority}")
            print(f"    remarks:         {result.handlingSuggestion.remarks}")
        
        elif idx == 7:
            print("\n【场景7分数明细】")
            print("─" * 70)
            print(f"  claimId:           {result.claimId}")
            print(f"  riskScore:         {result.riskScore} 分")
            print(f"  riskLevel:         {LEVEL_EMOJI[result.riskLevel]} {LEVEL_TEXT[result.riskLevel]}")
            
            if result.rawScore is not None and result.bonusScore is not None:
                print("\n  【分数计算明细】")
                print(f"    基础分 (Σ权重×置信度):  {result.rawScore:.1f}")
                
                print(f"      明细:")
                for r_idx, rule in enumerate(result.hitRules, 1):
                    weighted = rule.weight * rule.confidence
                    print(f"        {rule.id}: {rule.weight} × {rule.confidence} = {weighted:.1f}")
                
                print(f"\n    组合加成:                {result.bonusScore:.1f}")
                
                categories = set(r.category for r in result.hitRules)
                print(f"      - 跨{len(categories)}类 (", ", ".join(categories), ") : ", end="")
                if len(categories) >= 3:
                    print("+15")
                elif len(categories) >= 2:
                    print("+8")
                else:
                    print("+0")
                
                print(f"      - {len(result.hitRules)}条规则同时命中: ", end="")
                if len(result.hitRules) >= 4:
                    print("+10")
                elif len(result.hitRules) >= 3:
                    print("+5")
                else:
                    print("+0")
                
                print(f"\n    ─────────────────────────────────")
                print(f"    最终分数:                {result.riskScore:.1f}")
            
            print("\n  【命中规则详情】")
            for r_idx, rule in enumerate(result.hitRules, 1):
                print(f"\n    [{r_idx}] ruleId: {rule.id}")
                print(f"          名称: {rule.name}")
                print(f"          权重: {rule.weight}  |  置信度: {int(rule.confidence * 100)}%")
                print(f"          分类: {rule.category}")
            
            print("\n  【处理建议】")
            print(f"    suggestedAction: {result.handlingSuggestion.suggestedAction}")
            print(f"    priority:        {result.handlingSuggestion.priority}")

    print("\n" + "=" * 70)
    print("【场景2-6汇总表】")
    print("=" * 70)
    
    print("\n" + "─" * 100)
    print(f"{'场景':<6} {'claimId':<14} {'主规则':<30} {'附带规则':<20} {'riskScore':<10} {'riskLevel':<10} {'suggestedAction':<20}")
    print("─" * 100)
    
    for idx, (scenario, result) in enumerate(results, 1):
        if idx == 1 or idx == 7:
            continue
        
        main_rule = scenario.get('main_rule') or '-'
        collateral_rule = scenario.get('collateral_rule') or '-'
        
        hit_rule_ids = [r.id for r in result.hitRules]
        actual_hit = ', '.join(hit_rule_ids) if hit_rule_ids else '无'
        
        main_rule_str = str(main_rule) if main_rule else '-'
        collateral_rule_str = str(collateral_rule) if collateral_rule else '-'
        
        print(f"{f'场景{idx}':<6} {result.claimId:<14} {main_rule_str:<30} {collateral_rule_str:<20} {result.riskScore:<10} {LEVEL_TEXT[result.riskLevel]:<10} {result.handlingSuggestion.suggestedAction:<20}")
        
        if hit_rule_ids:
            print(f"       实际命中规则: {actual_hit}")
    
    print("─" * 100)
    print("\n所有场景验证完成！")


if __name__ == '__main__':
    run_scenarios()
