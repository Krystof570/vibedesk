"use client";
import { useEffect, useRef, useState } from "react";
import { attempt, notify } from "../client";
import { desktopPlatform } from "./desktop-platform";

export function CodexConnect({
  work,
  settings,
  installed,
  local,
}: {
  work: () => void;
  settings: () => void;
  installed: boolean;
  local: boolean;
}) {
  const [account, setAccount] = useState<{
    installed: boolean;
    chatgpt: boolean;
  }>();
  const [phase, setPhase] = useState("");
  const [pending, setPending] = useState<"check" | "test">();
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function check(test: boolean) {
    const platform = desktopPlatform();
    if (!platform || controller.current || (test && local)) return;
    const run = new AbortController();
    controller.current = run;
    setPending(test ? "test" : "check");
    setPhase(
      test
        ? "Čekám na potvrzení testovacího dotazu."
        : "Hledám Codex a ověřuji přihlášení.",
    );
    let unsubscribe: (() => void) | undefined;
    try {
      if (test) {
        unsubscribe = platform.progress(setPhase);
        run.signal.addEventListener(
          "abort",
          () => void platform.cancelCodex().catch(() => {}),
          { once: true },
        );
        const answer = await platform.testCodex();
        if (!run.signal.aborted)
          setPhase("Živý test prošel. Codex odpověděl: " + answer);
      } else {
        const status = await platform.codexStatus();
        if (run.signal.aborted) return;
        setAccount(status);
        setPhase(
          !status.installed
            ? "Codex jsem nenašel. Po instalaci otevři VibeDesk znovu."
            : status.chatgpt
              ? "Přihlášení přes ChatGPT je ověřené. Teď můžeš odeslat zkušební dotaz."
              : "Codex je nainstalovaný. Přihlas se volbou Sign in with ChatGPT.",
        );
      }
    } catch (error) {
      if (!run.signal.aborted)
        setPhase(
          error instanceof Error
            ? error.message.replace(
                /^Error invoking remote method '[^']+': Error: /,
                "",
              )
            : "Ověření se nepodařilo.",
        );
    } finally {
      unsubscribe?.();
      controller.current = null;
      if (run.signal.aborted) setPhase("Test zastaven.");
      setPending(undefined);
    }
  }

  return (
    <div className="studio exchange">
      {installed ? (
        <>
          <ol>
            <li>
              Nainstaluj{" "}
              <a
                href="https://developers.openai.com/codex/cli/"
                target="_blank"
                rel="noopener noreferrer"
              >
                oficiální Codex CLI
              </a>
              . Ve Windows lze v PowerShellu použít{" "}
              <code>winget install --id OpenAI.Codex -e</code>. Pokud už máš
              Node.js, můžeš použít <code>npm install -g @openai/codex</code>.
              Potom otevři nové okno PowerShellu a restartuj VibeDesk.
            </li>
            <li>
              Spusť <code>codex login</code> a zvol{" "}
              <strong>Sign in with ChatGPT</strong>. Použij svůj účet Plus. V
              Codexu zkontroluj, že máš volnou kvótu a vypnuté automatické
              dobíjení.
            </li>
            <li>
              Ověř přihlášení a odešli jediný zkušební dotaz. Test využívá kvótu
              tvého účtu a obsahuje pouze žádost o slovo JAVOR.
            </li>
          </ol>
          <div className="row">
            <button
              onClick={() =>
                void attempt(async () => {
                  await navigator.clipboard.writeText("codex login");
                  notify("Přihlašovací příkaz zkopírován.");
                })
              }
            >
              Zkopírovat příkaz k přihlášení
            </button>
            <button disabled={!!pending} onClick={() => void check(false)}>
              Ověřit instalaci a přihlášení
            </button>
            {account?.chatgpt && (
              <button
                className="primary"
                disabled={!!pending || local}
                onClick={() => void check(true)}
              >
                Odeslat živý test
              </button>
            )}
            {pending === "test" && (
              <button onClick={() => controller.current?.abort()}>
                Zastavit test
              </button>
            )}
          </div>
          {local && (
            <p>
              Směrování Local blokuje odeslání do Codexu. Změnu režimu najdeš v
              AI modelech.
            </p>
          )}
          <p role="status">{phase}</p>
        </>
      ) : (
        <p>
          Pro přímé spojení s Codex CLI použij{" "}
          <a href="/desktop">VibeDesk Desktop</a>. V prohlížeči můžeš předat
          zadání ručně do svého ChatGPT.
        </p>
      )}
      <div className="row">
        <button disabled={!!pending} onClick={work}>
          {installed && account?.chatgpt
            ? "Začít pracovat"
            : "Předat zadání do ChatGPT ručně"}
        </button>
        <button disabled={!!pending} onClick={settings}>
          Další možnosti AI
        </button>
      </div>
    </div>
  );
}
