import {
  Box,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import { IModuleChannel, Message, ModuleScreen, ModuleScreenProps, logger } from 'dart-api';
import React from 'react';
import Database from '../DatabaseManager';
import PoseFields from '../PoseFields';
import { JointPose, clonePose } from '../poses';
import {
  CalibrateAction,
  VisorSettings,
  commandSummary,
  commandValidity,
  defaultSettings,
} from '../settings';
import { CHANNEL_DATA_CHANGED, CHANNEL_GET_CURRENT_DATA } from './ChannelConstants';

interface CommandState {
  ip: string;
  portIn: number;
  portOut: number;
  jobNo: string;
  scoreMin: number;
  solution: number;
  workPose: JointPose;
  moveToTarget: boolean;
  returnToWork: boolean;
  resultVariable: string;
  detector: string;
  calibrateAction: CalibrateAction;
  measurementPlane: '0' | '1';
  hasError: boolean;
  errorMessage: string;
}

export default class VisorCommandScreen extends ModuleScreen {
  private static readonly TAG = 'VisorCommandScreen';
  private channel = {} as IModuleChannel;
  private db = {} as Database;

  constructor(props: ModuleScreenProps) {
    super(props);
    const settings = defaultSettings();
    this.state = {
      ip: settings.ip,
      portIn: settings.portIn,
      portOut: settings.portOut,
      jobNo: settings.jobNo,
      scoreMin: settings.scoreMin,
      solution: settings.solution,
      workPose: settings.workPose,
      moveToTarget: true,
      returnToWork: true,
      resultVariable: '',
      detector: '001',
      calibrateAction: 'init',
      measurementPlane: '1',
      hasError: false,
      errorMessage: '',
    } as CommandState;
  }

  async componentDidMount() {
    const settings = await this.loadSettings();
    const saved = this.message?.data?.savedData;
    if (saved) {
      this.setState(this.stateFromSaved(saved, settings), this.sendDataToTaskEditor);
      return;
    }
    this.setState(this.stateFromSettings(settings), this.sendDataToTaskEditor);
  }

  onScreenVisible(visible: boolean): void {
    if (!visible) {
      return;
    }
    this.loadSettings().then((settings) => {
      this.setState(
        {
          ip: settings.ip,
          portIn: settings.portIn,
          portOut: settings.portOut,
        },
        this.sendDataToTaskEditor,
      );
    });
  }

  componentDidCatch(error: Error) {
    logger.error(`[${VisorCommandScreen.TAG}] ${error.message}`);
    this.setState({ hasError: true, errorMessage: error.message });
  }

  private loadSettings = async (): Promise<VisorSettings> => {
    this.db = Database.getInstance(this.moduleContext);
    return (await this.db.getDataAll()) ?? defaultSettings();
  };

  private stateFromSettings = (settings: VisorSettings): Partial<CommandState> => ({
    ip: settings.ip,
    portIn: settings.portIn,
    portOut: settings.portOut,
    jobNo: settings.jobNo,
    scoreMin: settings.scoreMin,
    solution: settings.solution,
    workPose: clonePose(settings.workPose),
    detector: settings.jobNo,
  });

  private stateFromSaved = (saved: Record<string, any>, settings: VisorSettings): Partial<CommandState> => ({
    ...this.stateFromSettings(settings),
    jobNo: saved.jobNo ?? settings.jobNo,
    scoreMin: saved.scoreMin ?? settings.scoreMin,
    solution: saved.solution ?? settings.solution,
    workPose: Array.isArray(saved.workPose) ? (saved.workPose as JointPose) : clonePose(settings.workPose),
    moveToTarget: saved.moveToTarget ?? true,
    returnToWork: saved.returnToWork ?? true,
    resultVariable: saved.resultVariable ?? '',
    detector: saved.detector ?? '001',
    calibrateAction: saved.action ?? 'init',
    measurementPlane: saved.measurementPlane ?? '1',
  });

  private currentData = (): Record<string, any> => {
    const state = this.state as CommandState;
    const componentId = this.moduleContext.componentId;
    if (componentId === 'visor_connect') {
      return { ip: state.ip, portIn: state.portIn, portOut: state.portOut };
    }
    if (componentId === 'visor_change_job') {
      return { jobNo: state.jobNo };
    }
    if (componentId === 'visor_teach_offset') {
      return { detector: state.detector };
    }
    if (componentId === 'visor_calibrate') {
      return { action: state.calibrateAction, measurementPlane: state.measurementPlane };
    }
    if (componentId === 'visor_pick3d') {
      return {
        jobNo: state.jobNo,
        scoreMin: Number(state.scoreMin),
        solution: Number(state.solution),
        workPose: state.workPose,
        moveToTarget: state.moveToTarget,
        returnToWork: state.returnToWork,
        resultVariable: state.resultVariable.trim(),
      };
    }
    return {};
  };

  private sendDataToTaskEditor = () => {
    if (!this.channel.send) {
      return;
    }
    const data = this.currentData();
    const componentId = this.moduleContext.componentId;
    this.channel.send(CHANNEL_DATA_CHANGED, {
      data,
      validity: commandValidity(componentId, data),
      summary: commandSummary(componentId, data),
    });
  };

  onBind(message: Message, channel: IModuleChannel): boolean {
    this.channel = channel;
    channel.receive(CHANNEL_GET_CURRENT_DATA, () => {
      const data = this.currentData();
      const componentId = this.moduleContext.componentId;
      channel.send(CHANNEL_GET_CURRENT_DATA, {
        data,
        validity: commandValidity(componentId, data),
        summary: commandSummary(componentId, data),
      });
    });
    this.sendDataToTaskEditor();
    return true;
  }

  private update = (patch: Partial<CommandState>) => {
    this.setState(patch, this.sendDataToTaskEditor);
  };

  render() {
    const state = this.state as CommandState;
    if (state.hasError) {
      return (
        <ThemeProvider theme={this.systemTheme}>
          <Box sx={{ p: 2 }}>
            <Typography>{state.errorMessage}</Typography>
          </Box>
        </ThemeProvider>
      );
    }

    const componentId = this.moduleContext.componentId;
    return (
      <ThemeProvider theme={this.systemTheme}>
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {componentId === 'visor_connect' && (
            <>
              <Typography variant="subtitle1">Connect</Typography>
              <Typography variant="body2">
                Opens the VISOR command port and result port saved on the module screen.
              </Typography>
              <TextField label="IP address" value={state.ip} InputProps={{ readOnly: true }} />
              <TextField label="Command port" value={state.portIn} InputProps={{ readOnly: true }} />
              <TextField label="Result port" value={state.portOut} InputProps={{ readOnly: true }} />
            </>
          )}
          {componentId === 'visor_disconnect' && (
            <>
              <Typography variant="subtitle1">Disconnect</Typography>
              <Typography variant="body2">Closes both VISOR sockets.</Typography>
            </>
          )}
          {componentId === 'visor_change_job' && (
            <>
              <Typography variant="subtitle1">Change job</Typography>
              <TextField
                label="Job number"
                value={state.jobNo}
                onChange={(event) => this.update({ jobNo: event.target.value })}
                onBlur={this.sendDataToTaskEditor}
              />
            </>
          )}
          {componentId === 'visor_teach_offset' && (
            <>
              <Typography variant="subtitle1">Teach 3D offset</Typography>
              <Typography variant="body2">
                Sends the current TCP pose with SPP parameter 035 so the VISOR stores the result offset.
              </Typography>
              <TextField
                label="Detector"
                value={state.detector}
                onChange={(event) => this.update({ detector: event.target.value })}
                onBlur={this.sendDataToTaskEditor}
              />
            </>
          )}
          {componentId === 'visor_calibrate' && (
            <>
              <Typography variant="subtitle1">Hand-eye calibration</Typography>
              <TextField
                select
                label="Step"
                value={state.calibrateAction}
                onChange={(event) => this.update({ calibrateAction: event.target.value as CalibrateAction })}
              >
                <MenuItem value="init">Initialize</MenuItem>
                <MenuItem value="add">Add image</MenuItem>
                <MenuItem value="run">Run calibration</MenuItem>
              </TextField>
              {state.calibrateAction === 'add' && (
                <TextField
                  select
                  label="Measurement plane"
                  value={state.measurementPlane}
                  onChange={(event) => this.update({ measurementPlane: event.target.value as '0' | '1' })}
                >
                  <MenuItem value="1">1, first image</MenuItem>
                  <MenuItem value="0">0, later images</MenuItem>
                </TextField>
              )}
            </>
          )}
          {componentId === 'visor_pick3d' && (
            <>
              <Typography variant="subtitle1">Pick 3D</Typography>
              <Typography variant="body2">
                Moves to the work pose, changes the job, triggers robotics, and moves to the part when the score is above the limit.
              </Typography>
              <TextField
                label="Job number"
                value={state.jobNo}
                onChange={(event) => this.update({ jobNo: event.target.value })}
              />
              <TextField
                label="Score limit"
                type="number"
                value={state.scoreMin}
                onChange={(event) => this.update({ scoreMin: Number(event.target.value) })}
              />
              <TextField
                label="Solution space"
                type="number"
                value={state.solution}
                onChange={(event) => this.update({ solution: Number(event.target.value) })}
              />
              <PoseFields pose={state.workPose} onChange={(pose) => this.update({ workPose: pose })} />
              <FormControlLabel
                control={
                  <Switch
                    checked={state.moveToTarget}
                    onChange={(event) => this.update({ moveToTarget: event.target.checked })}
                  />
                }
                label="Move to the measured pose"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={state.returnToWork}
                    onChange={(event) => this.update({ returnToWork: event.target.checked })}
                  />
                }
                label="Return to the work pose"
              />
              <TextField
                label="Save result to variable"
                value={state.resultVariable}
                onChange={(event) => this.update({ resultVariable: event.target.value })}
                helperText="Optional global name. Stores score, x, y, z, rx, ry, rz."
              />
            </>
          )}
        </Box>
      </ThemeProvider>
    );
  }
}
