export enum DroneStatus {
  IDLE = '待机中',
  PATROLLING = '自主巡航中 (路径规划)',
  ANALYZING = 'CNN 视觉分析中',
  DETECTED = '识别目标: 积冰',
  LOCKING = '机械臂姿态解算/锁定',
  DEICING = '执行自动清除程序',
  RETURNING = '任务结束/返航'
}

export enum IceType {
  NONE = '无',
  FROST = '轻微霜冻 (Frost)',
  SNOW = '积雪 (Snow Accumulation)',
  GLAZE = '硬质雨凇 (Glaze Ice - High Risk)'
}

export enum ArmTool {
  LASER = '激光热熔头 (Laser)',
  MECHANICAL = '机械破冰锤 (Impact Hammer)',
  CHEMICAL = '除冰剂喷嘴 (Chemical Spray)'
}

export interface ArmTelemetry {
  jointBase: number; // degrees
  jointElbow: number; // degrees
  extension: number; // meters
  tipTemp: number; // Celsius
  pressure: number; // Bar/PSI
}

export interface TelemetryData {
  battery: number;
  altitude: number; // meters
  speed: number; // km/h
  temperature: number; // Celsius
  coordinates: { lat: number; lng: number };
  arm: ArmTelemetry;
}

export interface DetectionResult {
  hasIce: boolean;
  iceType: IceType;
  confidence: number;
  severity: number; // 0-100
  iceThickness: number; // mm
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  recommendedTool: ArmTool;
  processingTime: number; // ms
  boundingBox: { x: number; y: number; width: number; height: number }; // Percentage 0-100
}

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success' | 'system';
}

export interface SimulationScenario {
  id: string;
  name: string;
  imageUrl: string;
  description: string;
}