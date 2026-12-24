"use client";
import { useState } from "react";
import { desktopPlatform, type AgentHandoff } from "./desktop-platform";
import { api, attempt, notify } from "../client";
import { sensitive } from "../core";
import { useActionDialog } from "./action-dialog";

export function AIHub({
  show, desktop, prompt, selectLocal,
}: {
  show: (view?: string) => void;
  desktop: boolean;
  prompt: string;
  selectLocal: (provider: string, model: string) => void | Promise<void>;
}) {
  const ask = useActionDialog();
  const [agents, setAgents] = useState<AgentHandoff[]>();
  const [scanning, setScanning] = useState(false);
  const [local, setLocal] = useState<{ service: string; models: { id: string; name: string }[] }>();
  const [looking, setLooking] = useState(false);
  return (
    <div className="studio">
      <article>
        <h3>ChatGPT Plus bez dalších plateb</h3>
        <p>Vyber soubory a předej úkol do ChatGPT nebo Claude. V Desktopu můžeš spustit Codex s přihlášením ChatGPT. Výsledek před použitím zkontroluješ.</p>
        <button className="primary" onClick={()=>show("Práce s externí AI")}>Práce s externí AI</button>
        <button onClick={() => show("ChatGPT Plus")}>Průvodce ChatGPT Plus</button>
        <p>FREE ONLY pro ověřené bezplatné modely · Local pro místní AI · vývoj odděleně · placené API vypnuto.</p>
      </article>
      <article>
        <h3>Cloudová AI přes API</h3>
        <p>Správa klíčů, modelů, dostupnosti a kvót. Režim FREE ONLY ověřuje cenu na serveru.</p>
        <button onClick={() => show("Poskytovatelé AI")}>Připojit poskytovatele</button>
      </article>
      <article>
        <h3>Uživatelské účty</h3>
        <p>Předplatné chatovací aplikace a API jsou samostatné služby. Připojení účtu může mít vlastní podmínky účtování.</p>
        <button onClick={() => show("Průvodce AI")}>Zobrazit možnosti připojení</button>
      </article>
      <article>
        <h3>Programovací agenti</h3>
        {desktop ? <>
          <p>VibeDesk vyhledá známé nástroje v systémové cestě. Zadání a projekt vybereš v oficiální aplikaci.</p>
          <button disabled={scanning} onClick={() => void attempt(async () => {
            const platform = desktopPlatform();
            if (!platform) return;
            setScanning(true);
            try { setAgents(await platform.agentStatus()); }
            finally { setScanning(false); }
          })}>{scanning ? "Hledám…" : "Vyhledat nástroje"}</button>
          {agents?.map((agent) => <p key={agent.name}>
            <a href={agent.url} target="_blank" rel="noopener noreferrer">{agent.name}</a>
            {agent.detected === undefined ? " · externí předání" :
              " · " + (agent.detected ? "nalezen v systémové cestě" : "nenalezen") + (agent.name==="Codex"?" · ověř v Práci s externí AI":" · externí předání")}
          </p>)}
          <button disabled={!prompt.trim()} onClick={() => void attempt(async () => {
            if (sensitive(prompt)) throw Error("Zadání může obsahovat citlivý údaj.");
            await desktopPlatform()?.copyHandoff(prompt);
            notify("Zadání bylo zkopírováno pro ruční předání.");
          })}>Zkopírovat rozepsané zadání</button>
        </> : <p>Detekce systémových nástrojů a otevření místní složky jsou dostupné v desktopové aplikaci. <a href="/desktop">Stáhnout VibeDesk Desktop</a></p>}
      </article>
      <article>
        <h3>Lokální AI</h3>
        {desktop ? <>
          <p>Spusť vlastní lokální server a vyber jeho nainstalovaný model.</p>
          {["Ollama", "LMStudio", "LlamaCpp"].map((service) => <button key={service} disabled={looking} onClick={() => void attempt(async () => {
            setLooking(true);
            setLocal(undefined);
            try { setLocal({ service, models: await api("desktopLocalModels", { provider: service }) }); }
            finally { setLooking(false); }
          })}>Vyhledat {service}</button>)}
          {local && (local.models.length ? <ul>
            {local.models.map((model) => <li key={model.id}>
              <button onClick={() => void attempt(async () => {
                if ((await ask({
                  title: "Povolit místní model",
                  detail: local.service + " / " + model.id + ". Potvrď, že server model spouští na tomto počítači a vzdálené směrování má vypnuté.",
                  accept: "Použít lokální AI",
                })) === null) return;
                await api("desktopLocalSelect", { provider: local.service, model: model.id, confirmedLocal: true });
                await selectLocal(local.service, model.id);
                notify("Místní model je připravený. VibeDesk v tomto režimu nepřepne na cloudovou AI.");
              })}>{model.name}</button>
            </li>)}
          </ul> : <p>Server nenabízí žádný odpovídající místní model.</p>)}
          <button onClick={() => show("Poskytovatelé AI")}>Spravovat lokální modely</button>
        </> : <p>Pro lokální služby na tvém počítači použij VibeDesk Desktop. <a href="/desktop">Stáhnout VibeDesk Desktop</a></p>}
      </article>
    </div>
  );
}
