"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PrefsForm } from "@/components/PrefsForm";
import { Ms, Overline, Seg } from "@/components/ui";
import { useApp } from "@/lib/store";
import { studio } from "@/app/studio/api";

export default function Profile() {
  const router = useRouter();
  const data = useApp((s) => s.data);
  const account = useApp((s) => s.account);
  const backend = useApp((s) => s.backend);
  const { savePrefs, setTheme, signOut, say } = useApp.getState();
  const [prefs, setPrefs] = useState(data.prefs);
  const [name, setName] = useState(data.name);
  useEffect(() => { setPrefs(data.prefs); setName(data.name); }, [data.prefs, data.name]);
  // The Recipe Studio link is shown to admins only. The server checks again on every Studio request.
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    studio<{ admin: boolean }>("/api/studio/me").then((res) => setAdmin(res.ok && res.data.admin));
  }, [account]);

  const dirty = JSON.stringify(prefs) !== JSON.stringify(data.prefs) || name.trim() !== data.name;
  const save = () => { savePrefs(prefs, { name: name.trim() }); say("Preferences saved"); };
  const guest = account?.kind !== "user";
  const initial = (name || (guest ? "G" : "S")).charAt(0).toUpperCase();
  const pending = data.shopping.filter((s) => !s.done).length;

  return (
    <main className="page page-pad stack gap20" style={{ paddingTop: "calc(var(--safe-top) + 24px)", gap: 20 }}>
      <div className="row gap14">
        <span style={{ width: 64, height: 64, borderRadius: "50%", background: "linear-gradient(135deg,#D91E63,#FFB627)", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, fontWeight: 800, flexShrink: 0 }}>{initial}</span>
        <div className="stack grow" style={{ gap: 2 }}>
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder={guest ? "Guest" : "Your name"} aria-label="Your name" className="serif"
            style={{ fontSize: 28, border: "none", outline: "none", background: "transparent", color: "var(--ink)", padding: 0, width: "100%" }} />
          <span style={{ fontSize: 13, color: "var(--ink3)" }}>
            {guest ? "Guest · saved on this device only" : `+91 ${account.phone}${account.device ? " · saved on this device" : ""}`}
          </span>
        </div>
      </div>

      {guest ? (
        <div className="card stack gap10" style={{ padding: 16, background: "var(--brandTint)", borderColor: "transparent" }}>
          <span style={{ fontSize: 15, fontWeight: 800 }}>Keep your kitchen safe</span>
          <span className="muted" style={{ fontSize: 13, lineHeight: 1.5 }}>
            Create an account with your mobile number and a PIN{backend ? " to use Shazia on any phone" : ""}. Your pantry and favourites come with you.
          </span>
          <div className="row gap8">
            <Link href="/signin?mode=create" className="btn btn-primary grow" style={{ height: 46, fontSize: 14 }}>Create Account</Link>
            <Link href="/signin" className="btn btn-secondary grow" style={{ height: 46, fontSize: 14 }}>Sign In</Link>
          </div>
        </div>
      ) : null}

      <div className="stack gap8">
        <Overline>Appearance</Overline>
        <Seg r14 label="Appearance" value={data.theme} onChange={setTheme}
          options={[["light", <><Ms n="light_mode" size={18} />Light</>], ["dark", <><Ms n="dark_mode" size={18} />Dark</>]]} />
      </div>

      <PrefsForm value={prefs} onChange={setPrefs} />

      <div className="list">
        <Link href="/cookbook#shopping" className="link-row"><Ms n="shopping_cart" />Shopping list<span className="grow" /><span className="faint" style={{ fontSize: 13 }}>{pending ? `${pending} to buy` : "Empty"}</span></Link>
        {admin ? <Link href="/studio" className="link-row"><Ms n="edit_note" />Recipe Studio<span className="grow" /><span className="faint" style={{ fontSize: 13 }}>Admin</span></Link> : null}
        <Link href="/pantry" className="link-row"><Ms n="kitchen" />My kitchen<span className="grow" /><span className="faint" style={{ fontSize: 13 }}>{Object.keys(data.pantry).length} items</span></Link>
        <button className="link-row" onClick={async () => { if (guest && !confirm("Leave guest mode? Your guest kitchen stays on this device.")) return; await signOut(); router.replace("/welcome"); }}>
          <Ms n="logout" />{guest ? "Leave guest mode" : "Sign out"}
        </button>
      </div>
      <span style={{ fontSize: 12, lineHeight: 1.5, color: "var(--ink3)", textAlign: "center" }}>
        Shazia uses AI to suggest dishes and answer questions. Always check allergens and cook meat, eggs and fish thoroughly.
      </span>

      {dirty ? (
        <div style={{ position: "fixed", right: "max(20px, calc(50vw - 220px))", bottom: "calc(100px + var(--safe-bottom))", zIndex: 45 }}>
          <button className="btn btn-primary" onClick={save} style={{ height: 48, padding: "0 20px", borderRadius: 9999, fontSize: 14 }}><Ms n="check" size={18} />Save</button>
        </div>
      ) : null}
    </main>
  );
}
