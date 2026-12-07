# SensoPart VISOR module for Doosan

Dr.DART user-command module for a SensoPart VISOR. The robot program is the Pick 3D sequence from `mseries_success.drl`: move to the work joint pose, change the VISOR job, send Trigger Robotics, move to the measured pose when the score is above 50, close the sockets, and return to the work pose.

The TCP client follows that DRL file and the [HumaRobotics doosan-sensopart](https://github.com/humarobotics-france/doosan-sensopart) interface (Apache License 2.0). The module project layout follows the [Dr.DART user-command sample](https://github.com/Dr-Dart/user-module-sample-user-command).

## Camera defaults from the DRL file

| Setting | Value |
| --- | --- |
| IP | 192.168.1.3 |
| Command port | 2006 |
| Result port | 2005 |
| Job | 001 |
| Score limit | 50 |
| Solution space | 2 |
| Joint velocity / acceleration | 40 / 150 |
| Linear velocity / acceleration | 200, 68.25 / 250, 273 |
| Work pose | J 20.17, 34.92, 18.36, -6.29, 130.53, -75.91 |

P1 through P9 from the same file are available as recorded joint targets.

## Install

1. Open `sensopart-visor` in Dr.DART IDE, or install `com.sensopart.visor/output/com.sensopart.visor_1.0.0.dm`. The package is SDK 5, the same generation as the working DART IDE tutorial module.
2. Rebuild the package from `com.sensopart.visor` with `npm install` and `npm run build` when the DRL or screens change.

## Use

On the module screen, confirm the camera and the work pose, then save. **Run Pick 3D** executes that program on the controller. Clear the cell and turn the servo on before running.

In Task Editor the user commands are:

- **VISOR Connect** and **VISOR Disconnect** open and close the two sockets.
- **VISOR Change Job** sends `CJBxxx`.
- **VISOR Pick 3D** is the full `mseries_success.drl` cycle. An optional global variable receives `[score, x, y, z, rx, ry, rz]`.
- **VISOR Teach Offset** sends the current TCP with `SPP`, detector `001`, parameter `035`.
- **VISOR Calibrate** runs `CCD`, then `CAI` (plane `1` for the first image and `0` after that), then `CRP`.

Pick 3D connects on its own and closes the sockets before the return move. Calibration and teach commands keep the socket open, so place Connect first or let the command connect, and place Disconnect after the last camera command.

The VISOR result string is `header;score;x;y;z;rx;ry;rz` with each value in thousandths. Position and yaw-pitch-roll sent to the camera are the current TCP in the same units. Trigger Robotics uses the identifier `Part`.
