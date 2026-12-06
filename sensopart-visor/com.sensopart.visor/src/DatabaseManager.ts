import { Context, IDartDatabase, ModuleContext, logger } from 'dart-api';
import { JointPose, clonePose, isPose } from './poses';
import { MotionSettings, VisorSettings, defaultSettings } from './settings';

const TAG = 'VisorDatabase';
export const TABLE_NAME = 'sensopart_visor_settings';
const COL_IP = 'ip';
const COL_PORT_IN = 'portIn';
const COL_PORT_OUT = 'portOut';
const COL_JOB = 'jobNo';
const COL_SCORE = 'scoreMin';
const COL_SOLUTION = 'solution';
const COL_WORK = 'workPose';
const COL_MOTION = 'motion';
const TABLE_COLUMNS = [COL_IP, COL_PORT_IN, COL_PORT_OUT, COL_JOB, COL_SCORE, COL_SOLUTION, COL_WORK, COL_MOTION];

export default class Database {
  private static instance: Database | null = null;
  private static currentModuleContext: ModuleContext | null = null;
  private db: IDartDatabase | null;
  private initializationPromise: Promise<boolean>;
  private moduleContext: ModuleContext;

  private constructor(moduleContext: ModuleContext) {
    this.moduleContext = moduleContext;
    this.db = moduleContext.getSystemLibrary(Context.DART_DATABASE) as IDartDatabase;
    this.initializationPromise = this.initialize();
  }

  public static getInstance(moduleContext: ModuleContext): Database {
    if (Database.instance && Database.currentModuleContext !== moduleContext) {
      Database.instance = null;
    }
    if (!Database.instance) {
      Database.currentModuleContext = moduleContext;
      Database.instance = new Database(moduleContext);
    }
    return Database.instance;
  }

  private rowValues(settings: VisorSettings): string[] {
    return [
      JSON.stringify(settings.ip),
      JSON.stringify(settings.portIn),
      JSON.stringify(settings.portOut),
      JSON.stringify(settings.jobNo),
      JSON.stringify(settings.scoreMin),
      JSON.stringify(settings.solution),
      JSON.stringify(settings.workPose),
      JSON.stringify(settings.motion),
    ];
  }

  private initialize = async (): Promise<boolean> => {
    if (!this.db) {
      return false;
    }
    const hasTable = await this.db.hasTable(TABLE_NAME);
    if (hasTable) {
      return true;
    }
    const created = await this.db.createTable(TABLE_NAME, TABLE_COLUMNS, false);
    logger.debug(`[${TAG}] createTable: ${created}`);
    if (!created) {
      return false;
    }
    const inserted = await this.db.insert(TABLE_NAME, this.rowValues(defaultSettings()));
    logger.debug(`[${TAG}] insert: ${inserted}`);
    return Boolean(inserted);
  };

  public getDataAll = async (): Promise<VisorSettings | null> => {
    await this.initializationPromise;
    if (!this.db) {
      return null;
    }
    const result = await this.db.query(TABLE_NAME, TABLE_COLUMNS, {});
    if (result.length === 0) {
      return null;
    }
    const row = result[0].data;
    const workPose = JSON.parse(row.workPose);
    const motion = JSON.parse(row.motion) as MotionSettings;
    const fallback = defaultSettings();
    return {
      ip: JSON.parse(row.ip),
      portIn: JSON.parse(row.portIn),
      portOut: JSON.parse(row.portOut),
      jobNo: JSON.parse(row.jobNo),
      scoreMin: JSON.parse(row.scoreMin),
      solution: JSON.parse(row.solution),
      workPose: isPose(workPose) ? clonePose(workPose) : fallback.workPose,
      motion: {
        velj: Number(motion.velj),
        accj: Number(motion.accj),
        velx: Number(motion.velx),
        velxRot: Number(motion.velxRot),
        accx: Number(motion.accx),
        accxRot: Number(motion.accxRot),
      },
    };
  };

  public saveDataAll = async (settings: VisorSettings): Promise<boolean> => {
    await this.initializationPromise;
    if (!this.db) {
      return false;
    }
    const values = this.rowValues(settings);
    const update: Record<string, string> = {};
    TABLE_COLUMNS.forEach((column, index) => {
      update[column] = values[index];
    });
    const result = await this.db.update(TABLE_NAME, {}, update);
    logger.debug(`[${TAG}] update: ${result}`);
    return Boolean(result);
  };
}
