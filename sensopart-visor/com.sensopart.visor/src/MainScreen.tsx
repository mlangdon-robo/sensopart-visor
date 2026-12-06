import {
  Box,
  Button,
  TextField,
  Typography,
} from '@mui/material';
import { ThemeProvider } from '@mui/material/styles';
import {
  Context,
  IProgramManager,
  ModuleScreen,
  ModuleScreenProps,
  ProgramStopType,
  logger,
} from 'dart-api';
import React from 'react';
import Database from './DatabaseManager';
import PoseFields from './PoseFields';
import { JointPose } from './poses';
import {
  MotionSettings,
  VisorSettings,
  buildPickProgram,
  defaultSettings,
  settingsError,
} from './settings';

interface MainState extends VisorSettings {
  status: string;
  busy: boolean;
}

export default class MainScreen extends ModuleScreen {
  private static readonly TAG = 'VisorMainScreen';
  private db = {} as Database;

  constructor(props: ModuleScreenProps) {
    super(props);
    const settings = defaultSettings();
    this.state = {
      ...settings,
      status: '',
      busy: false,
    } as MainState;
  }

  async componentDidMount() {
    this.db = Database.getInstance(this.moduleContext);
    const stored = await this.db.getDataAll();
    if (stored) {
      this.setState({ ...stored, status: '' });
    }
  }

  private settingsFromState = (): VisorSettings => {
    const state = this.state as MainState;
    return {
      ip: state.ip.trim(),
      portIn: Number(state.portIn),
      portOut: Number(state.portOut),
      jobNo: String(state.jobNo).trim(),
      scoreMin: Number(state.scoreMin),
      solution: Number(state.solution),
      workPose: state.workPose,
      motion: state.motion,
    };
  };

  private saveSettings = async () => {
    const settings = this.settingsFromState();
    const error = settingsError(settings);
    if (error) {
      this.setState({ status: error });
      return;
    }
    this.db = Database.getInstance(this.moduleContext);
    const saved = await this.db.saveDataAll(settings);
    this.setState({
      ...settings,
      status: saved ? 'Settings saved.' : 'Settings could not be saved.',
    });
  };

  private runPick = async () => {
    const settings = this.settingsFromState();
    const error = settingsError(settings);
    if (error) {
      this.setState({ status: error });
      return;
    }
    this.setState({ busy: true, status: 'Sending Pick 3D to the robot.' });
    try {
      this.db = Database.getInstance(this.moduleContext);
      await this.db.saveDataAll(settings);
      const programManager = this.moduleContext.getSystemManager(Context.PROGRAM_MANAGER) as IProgramManager;
      const started = await programManager.runProgram(buildPickProgram(settings), null, null, false);
      this.setState({
        busy: false,
        status: started
          ? 'Pick 3D is running. The robot moves to the work pose, triggers the VISOR, and returns.'
          : 'The controller did not start the program. Check the connection and servo state.',
      });
    } catch (runError: any) {
      logger.error(`[${MainScreen.TAG}] ${runError.message}`);
      this.setState({ busy: false, status: runError.message });
    }
  };

  private stopProgram = async () => {
    const programManager = this.moduleContext.getSystemManager(Context.PROGRAM_MANAGER) as IProgramManager;
    await programManager.stopProgram(ProgramStopType.QUICK);
    this.setState({ busy: false, status: 'Stop requested.' });
  };

  private setMotion = (key: keyof MotionSettings, value: string) => {
    this.setState((prev: MainState) => ({
      motion: {
        ...prev.motion,
        [key]: value === '' ? 0 : Number(value),
      },
    }));
  };

  render() {
    const state = this.state as MainState;
    const motionFields: Array<{ key: keyof MotionSettings; label: string }> = [
      { key: 'velj', label: 'Joint velocity' },
      { key: 'accj', label: 'Joint acceleration' },
      { key: 'velx', label: 'Linear velocity' },
      { key: 'velxRot', label: 'Rotation velocity' },
      { key: 'accx', label: 'Linear acceleration' },
      { key: 'accxRot', label: 'Rotation acceleration' },
    ];

    return (
      <ThemeProvider theme={this.systemTheme}>
        <Box sx={{ height: '100%', overflow: 'auto', boxSizing: 'border-box', p: 3, bgcolor: '#f4f6f8' }}>
          <Typography variant="h5" sx={{ mb: 0.5 }}>
            SensoPart VISOR
          </Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Camera settings for the Pick 3D program in mseries_success.drl. Task Editor blocks use these values when the program runs.
          </Typography>

          <Box sx={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: 2 }}>
            <Box sx={{ bgcolor: '#fff', borderRadius: 1, p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Typography variant="subtitle1">Camera</Typography>
              <TextField label="IP address" value={state.ip} onChange={(event) => this.setState({ ip: event.target.value })} />
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                <TextField
                  label="Command port"
                  type="number"
                  value={state.portIn}
                  onChange={(event) => this.setState({ portIn: Number(event.target.value) })}
                />
                <TextField
                  label="Result port"
                  type="number"
                  value={state.portOut}
                  onChange={(event) => this.setState({ portOut: Number(event.target.value) })}
                />
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 1 }}>
                <TextField label="Job" value={state.jobNo} onChange={(event) => this.setState({ jobNo: event.target.value })} />
                <TextField
                  label="Score limit"
                  type="number"
                  value={state.scoreMin}
                  onChange={(event) => this.setState({ scoreMin: Number(event.target.value) })}
                />
                <TextField
                  label="Solution space"
                  type="number"
                  value={state.solution}
                  onChange={(event) => this.setState({ solution: Number(event.target.value) })}
                />
              </Box>
              <Typography variant="subtitle1">Motion</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                {motionFields.map((field) => (
                  <TextField
                    key={field.key}
                    label={field.label}
                    type="number"
                    value={state.motion[field.key]}
                    onChange={(event) => this.setMotion(field.key, event.target.value)}
                  />
                ))}
              </Box>
            </Box>

            <Box sx={{ bgcolor: '#fff', borderRadius: 1, p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Typography variant="subtitle1">Work joint pose</Typography>
              <Typography variant="body2">
                Pick 3D moves here before the trigger and returns here afterward. Work is the pose from the DRL program.
              </Typography>
              <PoseFields
                pose={state.workPose}
                onChange={(pose: JointPose) => this.setState({ workPose: pose })}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
            <Button variant="contained" onClick={this.saveSettings}>
              Save settings
            </Button>
            <Button variant="contained" color="secondary" disabled={state.busy} onClick={this.runPick}>
              Run Pick 3D
            </Button>
            <Button variant="outlined" color="warning" onClick={this.stopProgram}>
              Stop
            </Button>
          </Box>
          <Typography variant="body2" sx={{ mt: 1.5 }}>
            {state.status}
          </Typography>
        </Box>
      </ThemeProvider>
    );
  }
}
