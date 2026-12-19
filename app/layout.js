import "./globals.css";
export const metadata = { title: "CloudWise - service model & cost advisor", description: "Recommend IaaS/PaaS/SaaS, compare monthly costs and simulate elastic scaling on the ABES Cloud rate card." };
export default function RootLayout({ children }) {
  return (
    <html lang="en"><body>
      <nav>
        <a className="logo" href="/">☁ CloudWise</a>
        <a href="/">Advisor</a><a href="/scenarios">Saved scenarios</a><a href="/compare">Compare</a><a href="/how-we-decide">How we decide</a>
        <a href="/health" style={{ marginLeft: "auto" }}>/health</a>
      </nav>
      <main>{children}</main>
    </body></html>
  );
}
