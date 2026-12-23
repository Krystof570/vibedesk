import distribution from "../../desktop/distribution.json";
import release from "../../package.json";
import Link from "next/link";

type Asset = { name: string; bytes: number; sha256: string };
const info = distribution as { release: string; windows: Asset | null; portable?: Asset };

function AssetLink({ asset, tag, label }: { asset: Asset; tag: string; label: string }) {
  const url = "https://github.com/Krystof570/vibedesk/releases/download/" +
    encodeURIComponent(tag) + "/" + encodeURIComponent(asset.name);
  return (
    <section>
      <p><a className="primary" href={url}>{label}</a></p>
      <p>{new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 }).format(asset.bytes / 1_000_000)} MB · {asset.name}</p>
      <p>Kontrolní součet SHA-256</p>
      <code className="installerDigest">{asset.sha256}</code>
    </section>
  );
}

export default function DesktopDownload() {
  return (
    <main className="desktopDownload">
      <Link href="/">Zpět do VibeDesku</Link>
      <h1>VibeDesk Desktop</h1>
      <p>Otevři místní složku, pracuj offline v editoru a ulož připojení do zabezpečeného úložiště systému.</p>
      <h2>Windows 10 a 11 · x64</h2>
      <p>Verze {info.release || release.version}. Před instalací si připrav alespoň 1 GB volného místa.</p>
      {info.windows ? <>
        <AssetLink asset={info.windows} tag={info.release} label="Stáhnout instalační soubor" />
        {info.portable && <AssetLink asset={info.portable} tag={info.release} label="Stáhnout přenosnou verzi" />}
        <p>Instalátor nemá digitální podpis vydavatele. Windows může zobrazit upozornění SmartScreen. Nejprve ověř SHA-256 a původ staženého souboru.</p>
        <p>Spusť instalační soubor a otevři VibeDesk z nabídky Start. Přenosnou verzi lze spustit přímo. Pro aktualizaci použij stejný distribuční kanál a ponech uživatelská data instalace.</p>
      </> : <p>Veřejný instalační soubor pro tuto verzi zatím není k dispozici.</p>}
      <p>Přenos projektů, chatů a dokumentů najdeš v záloze v nabídce Nastavení. Klíče jednotlivých služeb se připojují samostatně.</p>
    </main>
  );
}
