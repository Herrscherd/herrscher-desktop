/* Généré par scripts/generate-protocol.ts depuis schema/protocol.schema.json. Ne pas modifier à la main. */

export type ApprovalDecision = "allow" | "deny";
export type ApprovalRefusal =
  | "invalid"
  | "too_large"
  | "too_many"
  | "no_asker"
  | "cancelled"
  | "deadline"
  | "stream_closed"
  | "send_failed"
  | "unclassified";
export type CompactTrigger = "manual" | "automatic";
export type EventFrame = {
  [k: string]: unknown;
};
export type PullRequestState = "open" | "closed" | "merged";
export type ToolAccess = "read_only" | "ask" | "accept_edits" | "allowlist" | "unrestricted";
export type SessionList = SessionInfo[];
export type ToolCallState = "started" | "succeeded" | "failed";
export type TurnOutcome = "failed" | "interrupted";
export type UIEditorName = "code" | "codium" | "cursor" | "zed" | "subl" | "idea" | "goland" | "webstorm" | "pycharm";
export type UICatalog = UICatalogBundle[];
export type UIContributions = UIBundle[];

export interface HerrscherProtocol {
  [k: string]: unknown;
}
export interface ApprovalAnswer {
  ID: string;
  Decision: ApprovalDecision;
  Reason: string;
  Refusal?: ApprovalRefusal;
  protocol: 2;
}
export interface ApprovalRequest {
  ID: string;
  Tool: string;
  Subject: string;
  protocol: 2;
}
export interface CommandRequest {
    argv: [string, ...string[]];
  token?: string;
  lang?: string;
}
export interface CommandResponse {
  protocol: 2;
  ok?: string;
  err?: string;
  code?: "malformed_request" | "command_failed" | "unknown";
  notice?: string;
  output?: string;
}
export interface CompactionDone {
  trigger: CompactTrigger;
  notice?: Notice;
}
export interface Notice {
  code: number;
    args?:
    | []
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ]
    | [
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        },
        {
                    name: string;
          kind: number;
          value: unknown;
        }
      ];
}
export interface CompactionFailure {
  trigger: CompactTrigger;
  notice?: Notice;
  reason?:
    | "bridge_gone"
    | "no_compactor_factory"
    | "nil_compactor"
    | "no_compactor_plugin"
    | "no_history_port"
    | "history_timeout"
    | "compaction_timeout"
    | "turn_queue_full"
    | "turn_queue_full_after_send"
    | "demux_stopped"
    | "history_too_large"
    | "too_many_edits"
    | "unknown";
}
export interface CoordinationEvent {
  kind: string;
  source_session: string;
  parent_session?: string;
  target_session?: string;
  agent?: string;
  summary?: string;
}
export interface EventCursor {
  session: string;
  since?: number;
}
export interface InjectedPart {
  part: string;
  tokens: number;
  items?: number;
  keys?: string[];
}
export interface MenuOption {
  label: string;
  value: string;
}
export interface MenuPayload {
  prompt: string;
  options: MenuOption[];
}
export interface ModelUsage {
  model: string;
  in?: number;
  out?: number;
  cache_read?: number;
  cache_create?: number;
  cost?: number;
}
export interface OutboundFile {
  name: string;
  content_type?: string;
}
export interface OutboundFrame {
  files?: OutboundFile[];
  refused?: string[];
}
export interface QueueChange {
  op: string;
}
export interface SessionInfo {
  Name: string;
  Incarnation: string;
  ChannelID: string;
  Type: string;
  Gateways: string[];
  Backend: string;
  Model: string;
  Effort: string;
  Project: string;
  Repo?: string;
  Dir: string;
  Base?: string;
  Host?: string;
  Branch?: string;
  Account?: string;
  Title?: string;
    BranchCommits?: number;
    MessageCount?: number;
  Archived: boolean;
  Resumable: boolean;
  LastTs?: string;
  LaunchedAt?: string;
  ToolAccess?: ToolAccess;
  ContextTokens: number;
  AutoCompactPercent: number;
  ContextWindow: number;
  Language: number;
  PullRequest?: SessionPullRequest;
  Issue?: SessionIssue;
}
export interface SessionPullRequest {
  Number: number;
  State: PullRequestState;
  Draft: boolean;
  URL: string;
  Checks?: "none" | "pending" | "passed" | "failed" | "action_required";
}
export interface SessionIssue {
  Number: number;
  Checked: number;
  Total: number;
}
export interface Subagent {
  id: string;
  name?: string;
  kind?: string;
  state: string;
}
export interface TodoItem {
  text: string;
  state: string;
}
export interface ToolCall {
  id: string;
  tool: string;
  detail?: string;
  state: ToolCallState;
  at?: string;
  error?: string;
  output_bytes?: number;
}
export interface TurnContext {
  place: TurnPlace;
  speaker: TurnSpeaker;
  shared?: boolean;
  opening?: boolean;
  capabilities?: string[];
  recent?: TurnMessage[];
  quoted?: TurnMessage;
  playbook?: string;
}
export interface TurnPlace {
  platform?: string;
  platform_kind?: string;
  server?: string;
  room?: string;
  room_kind?: string;
}
export interface TurnSpeaker {
  name?: string;
  id?: string;
}
export interface TurnMessage {
  author: string;
  text: string;
}
export interface UIAction {
  id?: string;
  label: string;
  icon?: string;
  run?: string[];
  opens?: string;
  params?: {
    [k: string]: string;
  };
  confirm?: string;
  tone?: string;
}
export interface UIBinding {
  verb: string[];
  params?: {
    [k: string]: string;
  };
  select?: string;
  refresh?: UIRefresh;
}
export interface UIRefresh {
  onEvents?: string[];
  everySeconds?: number;
}
export interface UIBlock {
  type: string;
  title?: string;
  text?: string;
  empty?: string;
  icon?: string;
  tone?: string;
  href?: string;
  bind?: UIBinding;
  fields?: UIField[];
  actions?: UIAction[];
  children?: UIBlock[];
  writes?: string[];
}
export interface UIField {
  label?: string;
  path: string;
  format?: string;
}
export interface UIBundle {
  kind: string;
  declaration: UIDeclaration;
  icons?: {
    [k: string]: string;
  };
}
export interface UIDeclaration {
  brand?: string;
  rail?: UIRailEntry[];
  views?: UIView[];
  settings?: UISettingsPage[];
  panels?: UIPanel[];
  menus?: UIMenuItem[];
  palette?: UIAction[];
  status?: UIStatusItem[];
  notices?: UINoticeCategory[];
  widgets?: UIWidget[];
  editors?: UIEditor[];
}
export interface UIRailEntry {
  id: string;
  label: string;
  description?: string;
  icon?: string;
  order?: number;
  badge?: UIBinding;
  opens: string;
}
export interface UIView {
  id: string;
  title: string;
  params?: string[];
  root: UIBlock;
}
export interface UISettingsPage {
  id: string;
  title: string;
  icon?: string;
  order?: number;
  settings?: string[];
  root?: UIBlock;
}
export interface UIPanel {
  id: string;
  title: string;
  icon?: string;
  object: string;
  root: UIBlock;
}
export interface UIMenuItem {
  object: string;
  action: UIAction;
}
export interface UIStatusItem {
  id: string;
  label: string;
  icon?: string;
  bind: UIBinding;
  opens?: string;
}
export interface UINoticeCategory {
  id: string;
  label: string;
  icon?: string;
  tone?: string;
}
export interface UIWidget {
  id: string;
  title: string;
  icon?: string;
  root: UIBlock;
}
export interface UIEditor {
  id: string;
  description?: string;
  editor: UIEditorName;
}
export interface UICatalogBundle {
  kind: string;
  language: string;
  messages: {
    [k: string]: UIMessage;
  };
}
export interface UIMessage {
  zero?: string;
  one?: string;
  two?: string;
  few?: string;
  many?: string;
  other: string;
}
