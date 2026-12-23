// Généré par scripts/generate-protocol.ts depuis schema/protocol.schema.json. Ne pas modifier à la main.
import type { ProtocolValidator } from "./guard";
import type { EventFrame, MenuPayload, CompactionDone, CompactionFailure, OutboundFrame } from "./types";

export declare const validateEventFrame: ProtocolValidator<EventFrame>;
export declare const validateMenuPayload: ProtocolValidator<MenuPayload>;
export declare const validateCompactionDone: ProtocolValidator<CompactionDone>;
export declare const validateCompactionFailure: ProtocolValidator<CompactionFailure>;
export declare const validateOutboundFrame: ProtocolValidator<OutboundFrame>;
