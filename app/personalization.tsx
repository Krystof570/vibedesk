"use client";
import { useState } from "react";
import { handoff, repository } from "../handoff-template.mjs";
import { sensitive } from "../core";
import { download, attempt, notify } from "../client";

export function Personalization() {
  const [task, setTask] = useState(""),
    [prompt, edit] = useState("");
  const blocked = !prompt.trim() || sensitive(prompt);
  return (
    <div className="studio exchange">
      <p>
        Úprava samotné aplikace. Zadání vznikne na tomto zařízení jen z tvého
        požadavku, technického popisu a údajů o sestavení. Nic se neodešle.
      </p>
      <label>
        Co chcete ve VibeDesku změnit?
        <textarea
          rows={4}
          maxLength={12000}
          placeholder="Například přidat tlačítko pro větší písmo v editoru."
          value={task}
          onChange={(e) => setTask(e.target.value)}
        />
      </label>
      <details>
        <summary>Příklady úprav</summary>
        <ul>
          {[
            "Přidej do editoru dokumentu tlačítka pro zvětšení písma. Nastavení si zapamatuj a zachovej velikost textu v DOCX.",
            "Přidej vyhledávání podle názvu souboru v otevřeném projektu. Zachovej klávesové zkratky a mobilní ovládání.",
            "Před obnovením zálohy mi ukaž její datum a počet projektů. Přidej test pro neplatnou zálohu.",
          ].map((example) => (
            <li key={example}>
              <button
                onClick={() => {
                  setTask(example);
                  edit("");
                }}
              >
                {example}
              </button>
            </li>
          ))}
        </ul>
      </details>
      <button
        className="primary"
        disabled={!task.trim() || sensitive(task)}
        onClick={() =>
          edit(
            handoff(
              task,
              process.env.NEXT_PUBLIC_VIBEDESK_VERSION!,
              process.env.NEXT_PUBLIC_VIBEDESK_REVISION!,
            ),
          )
        }
      >
        Vygenerovat zadání pro AI
      </button>
      {(sensitive(task) || sensitive(prompt)) && (
        <p role="alert">Odstraň možný tajný údaj.</p>
      )}
      {prompt !== "" && (
        <>
          <label>
            Kompletní prompt k úpravě
            <textarea
              rows={10}
              value={prompt}
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <p>
            Před předáním text zkontroluj. Nové vygenerování nahradí ruční
            úpravy.
          </p>
          <div className="row">
            <button
              disabled={blocked}
              onClick={() =>
                void attempt(async () => {
                  await navigator.clipboard.writeText(prompt);
                  notify("Zadání zkopírováno.");
                })
              }
            >
              Zkopírovat kompletní prompt
            </button>
            {["md", "txt"].map((ext) => (
              <button
                key={ext}
                disabled={blocked}
                onClick={() => download("VibeDesk-zadani." + ext, prompt)}
              >
                Uložit .{ext}
              </button>
            ))}
          </div>
        </>
      )}
      <h3>Jak předat zdrojový kód</h3>
      <p>
        Vlož prompt do vybrané služby. Pošli odkaz na revizi uvedenou v zadání
        nebo na GitHubu otevři tuto revizi a přilož archiv z Code → Download
        ZIP. Nepřikládej osobní zálohy, klíče ani profil.
      </p>
      <div className="row">
        {[
          ["ChatGPT", "https://chatgpt.com/"],
          ["Codex", "https://chatgpt.com/codex"],
          ["Claude", "https://claude.ai/new"],
          ["Gemini", "https://gemini.google.com/"],
        ].map(([label, url]) => (
          <a target="_blank" rel="noopener noreferrer" key={label} href={url}>
            {label}
          </a>
        ))}
      </div>
      <p>
        Bez práva zápisu se přihlas na GitHub, otevři{" "}
        <a href={repository} target="_blank" rel="noopener noreferrer">
          VibeDesk
        </a>
        , zvol Fork, vyber vlastní účet, zruš omezení na hlavní větev a potvrď
        Create fork. V kopii založ větev z revize sestavení. Codexu povol
        přístup jen ke své kopii. Nech si ukázat změny a testy. Před instalací
        ulož zálohu v Nastavení.
      </p>
    </div>
  );
}
