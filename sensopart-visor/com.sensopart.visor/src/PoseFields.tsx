import { Box, MenuItem, TextField } from '@mui/material';
import React from 'react';
import { POSE_NAMES, VISOR_POSES, JointPose, clonePose, matchPose } from './poses';

const JOINT_LABELS = ['J1', 'J2', 'J3', 'J4', 'J5', 'J6'];

interface PoseFieldsProps {
  pose: number[];
  onChange: (pose: JointPose) => void;
}

export default function PoseFields(props: PoseFieldsProps) {
  const preset = matchPose(props.pose);

  const updateJoint = (index: number, value: string) => {
    const next = [0, 0, 0, 0, 0, 0] as JointPose;
    for (let joint = 0; joint < 6; joint += 1) {
      next[joint] = Number(props.pose[joint] ?? 0);
    }
    next[index] = value === '' ? 0 : Number(value);
    props.onChange(next);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <TextField
        select
        fullWidth
        label="Recorded joint target"
        value={preset}
        onChange={(event) => {
          const name = event.target.value;
          if (name !== 'custom') {
            props.onChange(clonePose(VISOR_POSES[name]));
          }
        }}
      >
        {POSE_NAMES.map((name) => (
          <MenuItem key={name} value={name}>
            {name}
          </MenuItem>
        ))}
        <MenuItem value="custom">Custom</MenuItem>
      </TextField>
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
        {JOINT_LABELS.map((label, index) => (
          <TextField
            key={label}
            label={label}
            type="number"
            value={props.pose[index] ?? 0}
            onChange={(event) => updateJoint(index, event.target.value)}
          />
        ))}
      </Box>
    </Box>
  );
}
