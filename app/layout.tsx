import "@fontsource-variable/inter";
import "./style.css";
import "./ui.css";
export const metadata = { title: "VibeDesk • Osobní AI prostor" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs">
      <body>{children}</body>
    </html>
  );
}
