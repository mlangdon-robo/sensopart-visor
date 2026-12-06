export type JointPose = [number, number, number, number, number, number];

/** Joint targets recorded in mseries_success.drl. Work is the pick approach and return pose. */
export const VISOR_POSES: Record<string, JointPose> = {
  Work: [20.17, 34.92, 18.36, -6.29, 130.53, -75.91],
  P1: [19.86, 38.17, 12.36, -6.59, 133.24, -76.65],
  P2: [13.17, 44.24, 14.11, 3.36, 133.16, -76.49],
  P3: [23.92, 0.15, 79.52, -9.24, 86.36, -71.3],
  P4: [40.77, 31.29, 45.3, -30.46, 115.01, -71.3],
  P5: [0.33, 23.87, 45.11, 18.35, 113.58, -71.32],
  P6: [3.08, 19.59, 50.34, 24.32, 106.38, -23.92],
  P7: [28.27, 31.56, 40.18, -26.39, 106.71, -145.49],
  P8: [5.47, 30.45, 39.33, -0.52, 107.64, -145.02],
  P9: [24.45, 31.12, 28.31, 4.02, 115.7, 5.11],
};

export const POSE_NAMES = Object.keys(VISOR_POSES);

export function clonePose(pose: JointPose): JointPose {
  return [pose[0], pose[1], pose[2], pose[3], pose[4], pose[5]];
}

export function matchPose(pose: number[]): string {
  const found = POSE_NAMES.find((name) => {
    const candidate = VISOR_POSES[name];
    return candidate.every((value, index) => Math.abs(value - Number(pose[index])) < 0.001);
  });
  return found ?? 'custom';
}

export function isPose(pose: unknown): pose is JointPose {
  if (!Array.isArray(pose) || pose.length !== 6) {
    return false;
  }
  return pose.every((value) => typeof value === 'number' && Number.isFinite(value));
}
