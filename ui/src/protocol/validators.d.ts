// Généré par scripts/generate-protocol.ts depuis schema/protocol.schema.json. Ne pas modifier à la main.
import type { ProtocolValidator } from "./guard";
import type { EventFrame, MenuPayload, CompactionDone, CompactionFailure, OutboundFrame, Notice, NoticeArg, UIBundle, UICatalogBundle, SessionRow } from "./types";

export declare const validateEventFrame: ProtocolValidator<EventFrame>;
export declare const validateMenuPayload: ProtocolValidator<MenuPayload>;
export declare const validateCompactionDone: ProtocolValidator<CompactionDone>;
export declare const validateCompactionFailure: ProtocolValidator<CompactionFailure>;
export declare const validateOutboundFrame: ProtocolValidator<OutboundFrame>;
export declare const validateNotice: ProtocolValidator<Notice>;
export declare const validateNoticeArg: ProtocolValidator<NoticeArg>;
export declare const validateUIBundle: ProtocolValidator<UIBundle>;
export declare const validateUICatalogBundle: ProtocolValidator<UICatalogBundle>;
export declare const validateSessionRow: ProtocolValidator<SessionRow>;
