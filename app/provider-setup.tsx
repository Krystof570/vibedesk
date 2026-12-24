"use client";
import { useRef, useState } from "react";
import { api, attempt } from "../client";
import type { Model, Usage } from "../studio";
import { desktopPlatform } from "./desktop-platform";

export type Connection = {
  name: string;
  enabled: boolean;
  env: string;
  source?: "session" | "server";
  generationBlocked?: boolean;
};

export const personalNames = ["OpenRouter", "Gemini", "Groq", "Anthropic", "NVIDIA", "Cloudflare"];
const setup = [
  {
    name: "OpenRouter",
    url: "https://openrouter.ai/settings/keys",
    limits: "https://openrouter.ai/docs/api/reference/limits",
    about: "Nabízí více modelů pro chat, kód i obrázky. VibeDesk povoluje pouze trasy s ověřenou nulovou cenou.",
    steps: "Přihlas se na OpenRouter, vytvoř klíč tlačítkem Create Key, zkopíruj ho a vlož sem.",
  },
  {
    name: "Gemini",
    url: "https://aistudio.google.com/api-keys",
    limits: "https://ai.google.dev/gemini-api/docs/rate-limits",
    about: "Modely Google pro rozsáhlý kontext a obrázky. VibeDesk ověřuje fakturaci projektu a bezplatný model.",
    steps: "V Google AI Studio vytvoř klíč v projektu s vypnutou fakturací. Správce VibeDesku potřebuje povolit ověření tohoto projektu.",
  },
  {
    name: "Groq",
    url: "https://console.groq.com/keys",
    limits: "https://console.groq.com/docs/rate-limits",
    about: "Rychlá služba s bezplatnou úrovní. Katalog neprokazuje tarif účtu, proto je k dispozici ověření připojení.",
    steps: "V Groq Console ověř tarif a limity účtu v Billing a Limits. Přes Create API Key vytvoř oddělený klíč pro ověření katalogu. Pro generování použij Playground po kontrole tarifu.",
  },
  {
    name: "NVIDIA",
    url: "https://build.nvidia.com/explore/discover",
    limits: "https://build.nvidia.com/faq",
    about: "Pouze vývoj prototypů přes NVIDIA Build. Mimo automatický výběr. Použij vlastní bezplatný vývojový klíč.",
    steps: "Na Build vyber Free Endpoint pro vývoj, zkontroluj podmínky modelu a zvol Get API Key. Vlož klíč nvapi-. Pak otevři Správa AI → Práce s externí AI.",
  },
  {
    name: "Cloudflare",
    url: "https://dash.cloudflare.com/?to=/:account/ai/workers-ai",
    limits: "https://developers.cloudflare.com/workers-ai/platform/pricing/",
    about: "Workers AI nabízí 10 000 Neurons denně. U Workers Paid se překročení účtuje. Zde jen kontrola katalogu.",
    steps: "Ve Workers AI zvol Use REST API. Zkopíruj Account ID a vytvoř token omezený na tento účet a Workers AI Read. Nepřidávej platbu ani oprávnění k úpravám.",
  },
  {
    name: "Anthropic",
    url: "https://platform.claude.com/settings/keys",
    limits: "https://platform.claude.com/docs/en/api/rate-limits",
    about: "Claude API má vlastní účtování. VibeDesk v režimu FREE ONLY ověří připojení a katalog.",
    steps: "V Anthropic Console vytvoř API klíč, zkopíruj ho a vlož sem.",
  },
];

type Connections = {
  providers: Connection[];
  personalKeys: boolean;
  refresh: (provider: string) => void | Promise<void>;
  busy: boolean;
  openRouterOAuth?: boolean;
};

export function ConnectOpenRouter() {
  const [pending, setPending] = useState(false);
  return <button disabled={pending} onClick={() => void attempt(async () => {
    setPending(true);
    try {
      const { url } = await api("openRouterOAuthStart");
      const destination = new URL(url);
      if (destination.origin !== "https://openrouter.ai" || destination.pathname !== "/auth")
        throw Error("Neplatná autorizační adresa OpenRouteru.");
      location.assign(destination.href);
    } finally { setPending(false); }
  })}>Připojit účet OpenRouter</button>;
}

function stamp(time: number) {
  return new Date(time).toLocaleString("cs-CZ");
}

function ProviderCard({
  item, connection, personalKeys, refresh, busy, onToggle, onChoose, disabled, history, selected, retryAt,
}: {
  item: (typeof setup)[number];
  connection?: Connection;
  onToggle?: () => void;
  onChoose?: () => void;
  disabled?: boolean;
  history?: Usage[];
  selected?: string;
  retryAt?: number;
} & Omit<Connections, "providers">) {
  const key = useRef<HTMLInputElement>(null);
  const account = useRef<HTMLInputElement>(null);
  const resource = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState("");
  const [models, setModels] = useState<Model[]>();
  const last = history?.at(-1);
  const success = history?.findLast((entry) => entry.ok);
  const failure = history?.findLast((entry) => !entry.ok && (entry.http !== undefined || entry.outcome === "upstream"));
  async function run(action: string) {
    if (busy || lock.current) return;
    lock.current = true;
    setPending(true);
    setResult("");
    try {
      if (action === "providerDisconnect") {
        const platform = desktopPlatform();
        const result = platform ? await platform.disconnectProvider(item.name)
          : await api(action, { provider: item.name });
        setModels(undefined);
        await refresh(item.name);
        setResult(platform && !result.stored
          ? "Klíč byl odpojen pro tuto relaci. Uložený trezor se nepodařilo změnit."
          : "Vlastní klíč byl odstraněn.");
        return;
      }
      if (action === "models") {
        const pool: Model[] = await api(action, { provider: item.name });
        setModels(connection?.generationBlocked ? pool : pool.filter((model) => model.free));
        return;
      }
      const credential = key.current?.value.trim();
      const accountID = account.current?.value.trim();
      const path = resource.current?.value.trim();
      if (action === "providerConnect" && key.current) key.current.value = "";
      const platform = desktopPlatform();
      const value = platform && action === "providerConnect"
        ? await platform.connectProvider(item.name, { key: credential ?? "", account: accountID, resource: path || undefined })
        : await api(action, {
        provider: item.name,
        ...(action === "providerConnect" ? { key: credential, account: accountID, resource: path || undefined } : {}),
      });
      if (action === "providerConnect") {
        setModels(undefined);
        await refresh(item.name);
      }
      const note = value.note || ("Připojení ověřeno · " + value.free + " bezplatných modelů.");
      setResult(note + (platform && action === "providerConnect"
        ? (value.stored ? " Klíč byl uložen do systémového úložiště." : " Klíč zůstane do ukončení aplikace.")
        : ""));
    } catch (error) {
      setResult(error instanceof Error ? error.message : "Připojení se nepodařilo.");
    } finally {
      lock.current = false;
      setPending(false);
    }
  }
  return (
    <article className="providerCard">
      <h3>{item.name}</h3>
      <p>{item.about}</p>
      <p>Web i Desktop · vlastní API klíč · mimo ChatGPT Plus</p>
      {connection?.enabled && <p>{retryAt && retryAt > Date.now() ? "Čekání po chybě nebo vyčerpání kvóty" :
        success ? "Dřívější úspěšné generování v projektu" : "Generování zatím neověřeno"}</p>}
      <p>
        {connection?.enabled ? connection.source === "session" ? "Vlastní klíč v relaci" : "Klíč nastavil správce" : "Nepřipojeno"}
        {disabled && " · vypnuto pro projekt"}
        {connection?.enabled && connection.generationBlocked && (item.name === "NVIDIA" ? " · pouze vývoj" : " · pouze ověření")}
      </p>
      {item.name === "Groq" && <a href="https://console.groq.com/playground" target="_blank" rel="noopener noreferrer">Otevřít Groq Playground</a>}
      {item.name === "Gemini" && <a href="https://aistudio.google.com/rate-limit" target="_blank" rel="noopener noreferrer">Zkontrolovat kvótu projektu Gemini</a>}
      <details>
        <summary>Vytvořit API klíč</summary>
        <p>{item.steps}</p>
        <a href={item.url} target="_blank" rel="noopener noreferrer">Otevřít nastavení klíčů {item.name}</a>
      </details>
      {personalKeys && (
        <form onSubmit={(event) => {
          event.preventDefault();
          void run("providerConnect");
        }}>
          <label>
            API klíč {item.name}
            <input ref={key} type="password" autoComplete="off" required minLength={12} maxLength={512} />
          </label>
          {item.name === "Cloudflare" && <label>Account ID<input ref={account} required pattern="[a-f0-9]{32}" autoComplete="off" /></label>}
          {item.name === "Gemini" && (
            <details>
              <summary>Identifikátor projektu pro správce</summary>
              <label>
                Zdroj klíče
                <input ref={resource} autoComplete="off" maxLength={180} placeholder="projects/…/locations/global/keys/…" />
              </label>
            </details>
          )}
          <button type="submit" disabled={busy || pending}>Ověřit a uložit {item.name}</button>
        </form>
      )}
      <div className="row providerActions">
        {connection?.enabled && <button disabled={busy || pending} onClick={() => void run("providerTest")}>Test připojení</button>}
        {connection?.source === "session" && <button disabled={busy || pending} onClick={() => void run("providerDisconnect")}>Odstranit klíč</button>}
        {onToggle && connection?.enabled && <button disabled={busy || pending} onClick={onToggle}>{disabled ? "Zapnout pro projekt" : "Vypnout pro projekt"}</button>}
        {onChoose && connection?.enabled && !connection.generationBlocked && <button disabled={busy || pending || disabled} onClick={onChoose}>Vybrat model</button>}
      </div>
      {(result || pending) && <p role="status">{pending ? "Ověřuji…" : result}</p>}
      {history && (
        <details>
          <summary>Modely, kvóta a aktivita</summary>
          <p>Vybraný model {selected || last?.actualModel || last?.model || "zatím žádný"}</p>
          <p>Poslední úspěch {success ? stamp(success.time) : "zatím žádný"}</p>
          <p>Poslední chyba {failure ? (failure.http ? "HTTP " + failure.http : "Výpadek přenosu") + " · " + stamp(failure.time) : "zatím žádná"}</p>
          <p>Zbývající kvóta {last?.remaining && /^\d+$/.test(last.remaining) ? last.remaining + " podle poslední odpovědi služby" : "neznámá"}</p>
          {retryAt && retryAt > Date.now() ? <p>Další pokus po {stamp(retryAt)}</p> : null}
          <p><a href={item.limits} target="_blank" rel="noopener noreferrer">Oficiální limity {item.name}</a></p>
          {connection?.enabled && <button disabled={busy || pending} onClick={() => void run("models")}>{connection.generationBlocked ? "Prohlédnout katalog" : "Načíst bezplatné modely"}</button>}
          {models && (models.length
            ? <ul>{models.map(({ id, name }) => <li key={id}>{name} · {id}</li>)}</ul>
            : <p>K dispozici není žádný ověřený bezplatný model.</p>)}
        </details>
      )}
    </article>
  );
}

export function ProviderConnections({
  providers, personalKeys, refresh, busy, openRouterOAuth, history, disabled, toggle, choose, selected, retryAt,
}: Connections & {
  history?: Usage[];
  disabled?: string[];
  toggle?: (name: string) => void;
  choose?: (name: string) => void;
  selected?: { provider: string; model: string };
  retryAt?: (name: string) => number;
}) {
  return (
    <>
    {openRouterOAuth && !busy && <ConnectOpenRouter />}
    <div className="providerCards">
      {!personalKeys && <p>Vlastní klíče může povolit správce VibeDesku.</p>}
      {setup.map((item) => (
        <ProviderCard
          key={item.name} item={item} personalKeys={personalKeys} refresh={refresh} busy={busy}
          connection={providers.find(({ name }) => name === item.name)}
          disabled={disabled?.includes(item.name)}
          history={history?.filter((entry) => entry.provider === item.name)}
          selected={selected?.provider === item.name ? selected.model : undefined}
          retryAt={retryAt?.(item.name)}
          onToggle={toggle && (() => toggle(item.name))}
          onChoose={choose && (() => choose(item.name))}
        />
      ))}
    </div>
    </>
  );
}

export function ProviderGuide(props: Connections & { finish: (auto: boolean) => void; platformOptions?: () => void; plus?: () => void }) {
  const [step, setStep] = useState(0);
  const [auto, setAuto] = useState(true);
  const connected = props.providers.filter(({ enabled, name }) => enabled && setup.some((item) => item.name === name));
  return (
    <div className="providerGuide">
      <p className="muted">Krok {step + 1} ze 4</p>
      {step === 0 && (
        <section>
          <h3>Vítej ve VibeDesku</h3>
          <p>Tvoř weby a aplikace, upravuj existující projekty a pracuj s dokumenty. Zadání stačí napsat vlastními slovy.</p>
          {props.plus && <button className="primary" onClick={props.plus}>Mám ChatGPT Plus</button>}
          <p>Přes Pokračovat najdeš další poskytovatele. Editory a náhledy můžeš používat i bez připojení.</p>
          <details>
            <summary>Jak chceš VibeDesk používat?</summary>
            <div className="row providerActions">
              {props.openRouterOAuth && !props.busy && <ConnectOpenRouter />}
              {props.platformOptions
                ? <button onClick={props.platformOptions}>Lokální AI a programovací agenti</button>
                : <a href="/desktop">Desktop a místní nástroje</a>}
            </div>
          </details>
        </section>
      )}
      {step === 1 && (
        <section>
          <h3>Připojení AI</h3>
          <p>Pro přímý bezplatný chat vyber OpenRouter nebo Gemini s ověřenou fakturací. Groq, Cloudflare a Anthropic zde ověřují katalog. NVIDIA Build má ve Správě AI vlastní vývojový postup.</p>
          <ProviderConnections {...props} />
        </section>
      )}
      {step === 2 && (
        <section>
          <h3>Automatický výběr</h3>
          <label><input type="checkbox" checked={auto} onChange={(event) => setAuto(event.target.checked)} /> Doporučený automatický výběr AI</label>
          <p>VibeDesk vybere vhodný bezplatný model ze zapnutých služeb a při výpadku může zkusit jinou. Každá služba má vlastní limity.</p>
        </section>
      )}
      {step === 3 && (
        <section>
          <h3>Hotovo</h3>
          {connected.length > 0 && connected.every((item) => item.generationBlocked) &&
            <p>Pro automatický chat chybí ověřený bezplatný model. Vývoj s NVIDIA a přístup přes ChatGPT najdeš ve Správě AI.</p>}
          <p>{connected.length ? "Připojené služby · " + connected.map(({ name }) => name).join(", ") : "Můžeš začít s místními projekty. AI připojíš později v nastavení."}</p>
        </section>
      )}
      <div className="row providerActions">
        {step > 0 && <button disabled={props.busy} onClick={() => setStep(step - 1)}>Zpět</button>}
        {step === 0 && <button disabled={props.busy} onClick={() => props.finish(true)}>Začít bez připojení</button>}
        <button className="primary" disabled={props.busy} onClick={() => step === 3 ? props.finish(auto) : setStep(step + 1)}>
          {step === 3 ? "Začít pracovat" : "Pokračovat"}
        </button>
      </div>
    </div>
  );
}
