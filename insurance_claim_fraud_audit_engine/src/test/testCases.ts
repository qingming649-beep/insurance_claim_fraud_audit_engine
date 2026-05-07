export const lowRiskCase = {
  policyId: 'pol-001',
  policyHolderId: 'ph-001',
  accidentDate: '2024-03-15',
  accidentLocation: '北京市朝阳区建国路88号',
  accidentDescription: '车辆被刮擦，轻微损伤',
  claimType: 'vehicle_damage',
  claimAmount: 2500,
  repairRecord: {
    repairShop: '北京汽修中心',
    repairDate: '2024-03-16',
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
  bankAccountId: 'ba-001'
};

export const mediumRiskCase = {
  policyId: 'pol-001',
  policyHolderId: 'ph-001',
  accidentDate: '2024-02-25',
  accidentLocation: '北京市海淀区中关村大街',
  accidentDescription: '车辆追尾事故',
  claimType: 'vehicle_damage',
  claimAmount: 8000,
  repairRecord: {
    repairShop: '某维修厂',
    repairDate: '2024-02-26',
    vehicleInfo: {
      plateNumber: '京A12345',
      brand: '奔驰',
      model: 'E300L',
      year: 2020
    },
    damageDescription: '前保险杠损坏',
    repairItems: ['更换前保险杠', '喷漆', '工时费'],
    laborCost: 2000,
    partsCost: 6000,
    totalCost: 8000,
    marketPriceEstimate: 5000
  },
  bankAccountId: 'ba-001'
};

export const highRiskCase = {
  policyId: 'pol-003',
  policyHolderId: 'ph-003',
  accidentDate: '2023-11-15',
  accidentLocation: '上海市浦东新区张江路',
  accidentDescription: '车辆碰撞事故',
  claimType: 'vehicle_damage',
  claimAmount: 15000,
  repairRecord: {
    repairShop: '高价维修厂',
    repairDate: '2023-11-16',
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
  bankAccountId: 'ba-003'
};

export const criticalRiskCase = {
  policyId: 'pol-001',
  policyHolderId: 'ph-002',
  accidentDate: '2023-12-15',
  accidentLocation: '广州市天河区天河路',
  accidentDescription: '交通事故导致受伤',
  claimType: 'death',
  claimAmount: 500000,
  hospitalRecord: {
    hospitalName: '广州市某医院',
    admissionDate: '2023-12-15',
    dischargeDate: '2023-12-20',
    diagnosis: '感冒发烧',
    diagnosisCode: 'J00',
    treatmentItems: ['感冒药', '退烧药', '输液'],
    totalCost: 1500,
    doctorName: '张医生',
    department: '内科'
  },
  bankAccountId: 'ba-002'
};

export const accidentBeforePolicyCase = {
  policyId: 'pol-001',
  policyHolderId: 'ph-001',
  accidentDate: '2023-12-25',
  accidentLocation: '深圳市南山区科技园',
  accidentDescription: '车辆被盗',
  claimType: 'property_loss',
  claimAmount: 200000,
  bankAccountId: 'ba-001'
};
