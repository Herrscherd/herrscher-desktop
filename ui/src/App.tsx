import { useCallback, useEffect, useMemo, useState } from "react";
import { type Failure, runCommand } from "./daemon";
import { detectLanguage, type MessageKey, translator } from "./i18n";

type Connection =
  | { state: "checking" }
  | { state: "online"; text: string }
  | { state: "offline"; failure: Failure };

const language = detectLanguage(navigator.languages);

export function App() {
  const t = useMemo(() => translator(language), []);
  const [connection, setConnection] = useState<Connection>({ state: "checking" });

  const check = useCallback(async () => {
    setConnection({ state: "checking" });
    const outcome = await runCommand(["session", "list"], language);
    if (outcome.ok) {
      const text = outcome.reply.kind === "done" ? outcome.reply.text : outcome.reply.reason;
      setConnection({ state: "online", text });
    } else {
      setConnection({ state: "offline", failure: outcome.failure });
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">{t("app.name")}</div>
      </aside>
      <main className="main">
        <section className="status" aria-live="polite">
          <span className="status-dot" data-state={connection.state} />
          <div className="status-text">
            <span className="status-title">{t(titleOf(connection))}</span>
            <StatusDetail connection={connection} t={t} />
          </div>
          {connection.state === "offline" && (
            <button type="button" className="button" onClick={() => void check()}>
              {t("daemon.retry")}
            </button>
          )}
        </section>
      </main>
    </div>
  );
}

function titleOf(connection: Connection): MessageKey {
  return `daemon.${connection.state}`;
}

function StatusDetail({
  connection,
  t,
}: {
  connection: Connection;
  t: (key: MessageKey) => string;
}) {
  switch (connection.state) {
    case "checking":
      return null;
    case "online":
      return <span className="status-detail">{connection.text}</span>;
    case "offline":
      return <span className="status-detail">{t(`failure.${connection.failure.code}`)}</span>;
  }
}
