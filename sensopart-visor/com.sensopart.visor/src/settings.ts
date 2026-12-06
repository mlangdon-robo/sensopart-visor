import visorDrl from './UserCommand/VisorDRL.drl';
import { JointPose, VISOR_POSES, clonePose, isPose } from './poses';

export const COMMAND_IDS = [
  'visor_connect',
  'visor_disconnect',
  'visor_change_job',
  'visor_pick3d',
  'visor_teach_offset',
  'visor_calibrate',
];

export interface MotionSettings {
  velj: number;
  accj: number;
  velx: number;
  velxRot: number;
  accx: number;
  accxRot: number;
}

export interface VisorSettings {
  ip: string;
  portIn: number;
  portOut: number;
  jobNo: string;
  scoreMin: number;
  solution: number;
  workPose: JointPose;
  motion: MotionSettings;
}

export type CalibrateAction = 'init' | 'add' | 'run';

export function defaultSettings(): VisorSettings {
  return {
    ip: '192.168.1.3',
    portIn: 2006,
    portOut: 2005,
    jobNo: '001',
    scoreMin: 50,
    solution: 2,
    workPose: clonePose(VISOR_POSES.Work),
    motion: {
      velj: 40,
      accj: 150,
      velx: 200,
      velxRot: 68.25,
      accx: 250,
      accxRot: 273,
    },
  };
}

export function isIpAddress(value: string): boolean {
  const parts = value.trim().split('.');
  if (parts.length !== 4) {
    return false;
  }
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

export function isPort(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 65535;
}

export function parseJob(jobNo: string): number | null {
  const text = jobNo.trim();
  if (!/^\d{1,3}$/.test(text)) {
    return null;
  }
  const job = Number(text);
  if (job < 0 || job > 999) {
    return null;
  }
  return job;
}

export function formatJob(jobNo: string): string {
  const job = parseJob(jobNo);
  if (job === null) {
    return '000';
  }
  return String(job).padStart(3, '0');
}

export function isVariableName(name: string): boolean {
  return name === '' || /^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
}

export function settingsError(settings: VisorSettings): string {
  if (!isIpAddress(settings.ip)) {
    return 'Camera IP must be an IPv4 address.';
  }
  if (!isPort(settings.portIn) || !isPort(settings.portOut)) {
    return 'Ports must be between 1 and 65535.';
  }
  if (parseJob(settings.jobNo) === null) {
    return 'Job must be a number from 0 to 999.';
  }
  if (!Number.isFinite(settings.scoreMin) || settings.scoreMin < 0) {
    return 'Score limit must be zero or greater.';
  }
  if (!Number.isInteger(settings.solution) || settings.solution < 0 || settings.solution > 7) {
    return 'Solution space must be an integer from 0 to 7.';
  }
  if (!isPose(settings.workPose)) {
    return 'Work pose needs six joint values.';
  }
  const speeds = [
    settings.motion.velj,
    settings.motion.accj,
    settings.motion.velx,
    settings.motion.velxRot,
    settings.motion.accx,
    settings.motion.accxRot,
  ];
  if (speeds.some((value) => !Number.isFinite(value) || value <= 0)) {
    return 'Motion values must be greater than zero.';
  }
  return '';
}

export function commandValidity(componentId: string, data: Record<string, any>): number {
  if (componentId === 'visor_connect') {
    if (!isIpAddress(String(data.ip ?? '')) || !isPort(Number(data.portIn)) || !isPort(Number(data.portOut))) {
      return -1;
    }
    return 1;
  }
  if (componentId === 'visor_disconnect') {
    return 1;
  }
  if (componentId === 'visor_change_job' || componentId === 'visor_teach_offset') {
    const field = componentId === 'visor_teach_offset' ? data.detector : data.jobNo;
    if (field === undefined || String(field).trim() === '') {
      return 0;
    }
    return parseJob(String(field)) === null ? -1 : 1;
  }
  if (componentId === 'visor_calibrate') {
    if (data.action !== 'init' && data.action !== 'add' && data.action !== 'run') {
      return -1;
    }
    if (data.measurementPlane !== '0' && data.measurementPlane !== '1') {
      return -1;
    }
    return 1;
  }
  if (componentId === 'visor_pick3d') {
    if (parseJob(String(data.jobNo ?? '')) === null) {
      return -1;
    }
    if (!Number.isFinite(Number(data.scoreMin)) || Number(data.scoreMin) < 0) {
      return -1;
    }
    const solution = Number(data.solution);
    if (!Number.isInteger(solution) || solution < 0 || solution > 7) {
      return -1;
    }
    if (!isPose(data.workPose)) {
      return -1;
    }
    if (typeof data.moveToTarget !== 'boolean' || typeof data.returnToWork !== 'boolean') {
      return -1;
    }
    if (!isVariableName(String(data.resultVariable ?? ''))) {
      return -1;
    }
    return 1;
  }
  return -1;
}

export function commandSummary(componentId: string, data: Record<string, any>): string {
  if (componentId === 'visor_connect') {
    return `Connect ${data.ip}:${data.portIn}`;
  }
  if (componentId === 'visor_disconnect') {
    return 'Disconnect VISOR';
  }
  if (componentId === 'visor_change_job') {
    return `Change job ${formatJob(String(data.jobNo ?? ''))}`;
  }
  if (componentId === 'visor_teach_offset') {
    return `Teach 3D offset, detector ${formatJob(String(data.detector ?? '001'))}`;
  }
  if (componentId === 'visor_calibrate') {
    if (data.action === 'add') {
      return `Add calibration image, plane ${data.measurementPlane}`;
    }
    if (data.action === 'run') {
      return 'Run hand-eye calibration';
    }
    return 'Initialize calibration';
  }
  if (componentId === 'visor_pick3d') {
    const pose = Array.isArray(data.workPose) ? data.workPose.map((value: number) => Number(value).toFixed(2)).join(', ') : '';
    return `Pick 3D job ${formatJob(String(data.jobNo ?? ''))}, score > ${data.scoreMin}, sol ${data.solution}, J[${pose}]`;
  }
  return 'VISOR command';
}

function pickCall(data: Record<string, any>): string {
  const pose = (data.workPose as number[]).map((value) => Number(value)).join(', ');
  const move = data.moveToTarget ? 'True' : 'False';
  const back = data.returnToWork ? 'True' : 'False';
  return `visor_pick3d(${JSON.stringify(formatJob(String(data.jobNo)))}, ${Number(data.scoreMin)}, ${Number(data.solution)}, [${pose}], ${move}, ${back})`;
}

export function buildCommand(componentId: string, data: Record<string, any>): { command: string; variableName?: string } {
  if (componentId === 'visor_connect') {
    return { command: 'visor_connect()' };
  }
  if (componentId === 'visor_disconnect') {
    return { command: 'visor_disconnect()' };
  }
  if (componentId === 'visor_change_job') {
    return { command: `visor_change_job(${JSON.stringify(formatJob(String(data.jobNo)))})` };
  }
  if (componentId === 'visor_teach_offset') {
    return { command: `visor_teach_offset(${JSON.stringify(formatJob(String(data.detector ?? '001')))})` };
  }
  if (componentId === 'visor_calibrate') {
    return {
      command: `visor_calibrate(${JSON.stringify(data.action)}, ${JSON.stringify(data.measurementPlane)})`,
    };
  }
  if (componentId === 'visor_pick3d') {
    const variable = String(data.resultVariable ?? '').trim();
    return {
      command: pickCall(data),
      variableName: variable !== '' ? variable : undefined,
    };
  }
  return { command: 'pass' };
}

export function buildHeader(settings: VisorSettings): string {
  const motion = settings.motion;
  return [
    'from DRCF import *',
    `Global_ip = ${JSON.stringify(settings.ip)}`,
    `Global_port_in = ${settings.portIn}`,
    `Global_port_out = ${settings.portOut}`,
    `Global_velj = ${motion.velj}`,
    `Global_accj = ${motion.accj}`,
    `Global_velx = ${motion.velx}`,
    `Global_velx_rot = ${motion.velxRot}`,
    `Global_accx = ${motion.accx}`,
    `Global_accx_rot = ${motion.accxRot}`,
    'Global_visor = None',
    '',
  ].join('\r\n');
}

export function buildSubProgram(settings: VisorSettings): string {
  return `${buildHeader(settings)}\r\n${visorDrl}`;
}

export function buildPickProgram(settings: VisorSettings): string {
  const call = pickCall({
    jobNo: settings.jobNo,
    scoreMin: settings.scoreMin,
    solution: settings.solution,
    workPose: settings.workPose,
    moveToTarget: true,
    returnToWork: true,
  });
  return `${buildSubProgram(settings)}\r\n${call}\r\n`;
}
