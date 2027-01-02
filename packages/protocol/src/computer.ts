/** A computer on the screen: its live picture, its time line, its files and terminal, and taking control of it.
 *  Owner packets: S04 the hand, S05 taking control and masking, S09 pictures and the time line, B37 and P12 the pages.
 *
 *  The way of a picture: the machine, then the hand actor, then the gateway, then the person. No browser ever gets a machine's own address. */

import type { HandInput, HandKind, HandState, MachineLoad, MachineSize, ScreenPicture } from './compute.ts';
import type { DeviceId, HandId, HelperId, Line, Millis, RunId, TakeoverId, TaskId, Usd, UserId } from './ids.ts';

type __ContractImports = "import type { Line, DeviceId, HandId, HelperId, Millis, RunId, TakeoverId, TaskId, Usd, UserId } from './ids.ts'; import type { HandInput, HandKind, HandState, MachineLoad, MachineSize, ScreenPicture } from './compute.ts';";

/** Numbers that several packages need, written once. */
export const LIVE = {
  picturesPerSecond: 10,                                     // on a computer's own page, while someone looks. Nobody looks: 0
  tilePicturesPerSecond: 2,                                  // in a small window
  tileChangesPerSecond: 5,                                   // text, cells and steps
  staleAfterMs: 1_000,                                       // an older picture says how old it is
  controlMs: 30 * 60_000,
  timeLineDays: 7,
  timeLineWidth: 640,                                        // one small picture for each step
} as const;

/** 'task': rented for one task. 'browser': a browser without a computer around it. 'kept': the workspace member's own rented one, whose disk stays.
 *  'own': the person's Mac or PC. */
export type ComputerPlace = 'task' | 'browser' | 'kept' | 'own';
export interface Computer {
  handId: HandId; place: ComputerPlace; kind: HandKind;
  name: string;                                              // "Fixer's computer"
  state: HandState | 'away';                                 // 'away' only for 'own': the Mac is off
  /** The work on it waits. The machine stops like every idle one, and starts again when the work goes on. */
  paused: boolean;
  helperId?: HelperId; taskId?: TaskId; runId?: RunId; doing?: string;   // "Running every check"
  size?: MachineSize; load?: MachineLoad;
  startedAt?: Millis; lastUsed?: { at: Millis; by: HelperId | UserId }; spentUsd: Usd;
  stopsWhen?: string;                                        // "Stops 1 minute after the task ends"
  running: readonly RunningThing[];
  control?: Takeover;
  /** Only for 'own'. What the person allowed, as they set it on that computer or here. */
  allowed?: { deviceId: DeviceId; folders: readonly string[]; models: boolean; screen: boolean; apps: readonly string[] };
}
export interface RunningThing { name: string; line: Line; port?: number }   // "Website preview", "On port 3000". A port can be opened, through the gateway

// ---------------------------------------------------------------- the live picture
/** 'video' is WebRTC, and 'pictures' come over the socket. The client asks for video, and gets pictures when it doesn't connect within 3 seconds. */
export type PictureWay = 'video' | 'pictures';
/** The WebRTC handshake, both ways. The gateway is the other end. */
export type PictureSignal = { kind: 'offer' | 'answer'; sdp: string } | { kind: 'candidate'; candidate: string; line: number | null };
/** While someone has control, only they get pictures. Everyone else gets this, with no picture in it. */
export type HandFrame = { kind: 'picture'; picture: ScreenPicture } | { kind: 'covered'; by: UserId; at: Millis } | { kind: 'stopped'; at: Millis };

// ---------------------------------------------------------------- the time line
/** One row of `computer_frames`. Kept 7 days. Nothing is kept from the time a person had control. */
export interface ComputerStep { step: number; at: Millis; line: Line; pictureKey: string | null }

// ---------------------------------------------------------------- taking control, of a computer or a browser
export type TakeoverState = 'asked' | 'active' | 'released' | 'expired';
/** From 'asked' on, the helper gets no picture, no text and no keys, also after a restart. It never goes back by itself while the person is away:
 *  when the 30 minutes end the state is 'expired', the helper waits, and the task asks. */
export interface Takeover {
  id: TakeoverId; handId: HandId; state: TakeoverState;
  reason: 'captcha' | '2fa' | 'login' | 'payment' | 'user_asked';
  heldBy?: UserId; expiresAt: Millis;
  /** Files that changed meanwhile. The helper sees these afterwards, and never what was typed. */
  changed: readonly { path: string; kind: 'new' | 'changed' | 'removed' }[];
}
export type { HandInput, ScreenPicture };

// ---------------------------------------------------------------- files and terminal
export interface ComputerFile { path: string; kind: 'file' | 'folder' | 'link'; bytes: number; changed?: { added: number; removed: number } | 'new' }
/** One tab of the terminal: "Checks", "Build", "Preview", and "You" for the person's own commands, which run beside the helper's. */
export interface TerminalTab { id: string; name: string; by: 'helper' | 'person'; open: boolean; exitCode?: number }
/** Output as it comes. `at` is how many bytes of this tab came before, so a client that missed some can tell, and asks computers.output. */
export interface TerminalPiece { handId: HandId; tab: string; at: number; text: string }
