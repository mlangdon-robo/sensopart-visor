import {
  Context,
  IModuleChannel,
  IProgramManager,
  Message,
  ModuleContext,
  ModuleService,
  ProgramSaveMode,
  logger,
} from 'dart-api';
import Database from '../DatabaseManager';
import { buildCommand, buildSubProgram, commandSummary, commandValidity, defaultSettings } from '../settings';
import { CHANNEL_GEN_COMMAND_CALL, CHANNEL_REQ_TO_SAVE_COMMANDS_DEF_AS_SUB_PROGRAM } from './ChannelConstants';

export default class VisorService extends ModuleService {
  private static readonly TAG = 'VisorService';
  private db: Database;

  protected constructor(context: ModuleContext) {
    super(context);
    this.db = Database.getInstance(this.moduleContext);
  }

  onBind(message: Message, channel: IModuleChannel): boolean {
    logger.debug(`[${VisorService.TAG}] onBind ${this.moduleContext.componentId}`);
    const programManager = this.moduleContext.getSystemManager(Context.PROGRAM_MANAGER) as IProgramManager;

    channel.receive(CHANNEL_REQ_TO_SAVE_COMMANDS_DEF_AS_SUB_PROGRAM, async ({ programName }) => {
      try {
        const settings = (await this.db.getDataAll()) ?? defaultSettings();
        const subProgram = buildSubProgram(settings);
        const saved = await programManager.saveSubProgram(ProgramSaveMode.SAVE, programName, subProgram);
        channel.send(CHANNEL_REQ_TO_SAVE_COMMANDS_DEF_AS_SUB_PROGRAM, saved);
      } catch (error: any) {
        logger.error(`[${VisorService.TAG}] save sub program failed: ${error.message}`);
        channel.send(CHANNEL_REQ_TO_SAVE_COMMANDS_DEF_AS_SUB_PROGRAM, false);
      }
    });

    channel.receive(CHANNEL_GEN_COMMAND_CALL, ({ componentId, data }) => {
      try {
        const commandData = (data ?? {}) as Record<string, any>;
        const validity = commandValidity(componentId, commandData);
        const built = buildCommand(componentId, commandData);
        channel.send(CHANNEL_GEN_COMMAND_CALL, {
          data: commandData,
          validity,
          summary: commandSummary(componentId, commandData),
          command: built.command,
          variableName: built.variableName,
        });
      } catch (error: any) {
        logger.error(`[${VisorService.TAG}] gen_command_call failed: ${error.message}`);
        channel.send(CHANNEL_GEN_COMMAND_CALL, {
          data,
          validity: -1,
          summary: 'VISOR command failed to build',
          command: 'pass',
        });
      }
    });

    return true;
  }
}
