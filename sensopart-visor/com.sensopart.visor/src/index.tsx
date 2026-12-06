import { BaseModule, ModuleService, System, logger } from 'dart-api';
import MainScreen from './MainScreen';
import VisorCommandScreen from './UserCommand/VisorCommandScreen';
import VisorService from './UserCommand/VisorService';
import { COMMAND_IDS } from './settings';

(() => {
  System.registerModuleMainClassCreator((packageInfo) => new Module(packageInfo));
})();

class Module extends BaseModule {
  getModuleScreen(componentId: string) {
    logger.debug(`getModuleScreen: ${this.packageInfo.packageName}, ${componentId}`);
    if (componentId === 'MainScreen') {
      return MainScreen;
    }
    if (COMMAND_IDS.indexOf(componentId) >= 0) {
      return VisorCommandScreen;
    }
    return null;
  }

  getModuleService(componentId: string): typeof ModuleService | null {
    if (COMMAND_IDS.indexOf(componentId) >= 0) {
      return VisorService;
    }
    return null;
  }
}
