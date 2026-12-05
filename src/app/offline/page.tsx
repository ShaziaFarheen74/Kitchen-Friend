export default function Offline() {
  return (
    <main style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 24, textAlign: "center", background: "#FBEFE6", color: "#2B1420" }}>
      <span className="shazia" style={{ width: 96, height: 96 }} />
      <h1 className="serif" style={{ margin: 0, fontSize: 28 }}>You&apos;re offline</h1>
      <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: "#5E4350", maxWidth: 300 }}>Shazia needs the internet to think up ideas. Your kitchen is saved, so nothing is lost.</p>
      <a href="/" className="btn btn-primary" style={{ marginTop: 8, padding: "0 28px" }}>Try Again</a>
    </main>
  );
}
