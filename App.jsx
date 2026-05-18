import { useState, useEffect, useCallback } from "react";

const QR_CDN = "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";
const FONTS = `@import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@300;400;500;600&family=JetBrains+Mono:wght@400;600&display=swap');`;

// ── Firebase config ───────────────────────────────────────────────
const FB_CONFIG = {
  apiKey:            import.meta.env.VITE_FB_API_KEY,
  authDomain:        import.meta.env.VITE_FB_AUTH_DOMAIN,
  databaseURL:       import.meta.env.VITE_FB_DATABASE_URL,
  projectId:         import.meta.env.VITE_FB_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FB_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FB_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FB_APP_ID,
};

// ── Firebase loader (CDN, no bundler needed) ──────────────────────
let _db = null;
async function getDb() {
  if (_db) return _db;
  // Load Firebase compat SDKs from CDN
  await loadScript("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
  await loadScript("https://www.gstatic.com/firebasejs/10.12.0/firebase-database-compat.js");
  if (!window.firebase.apps.length) window.firebase.initializeApp(FB_CONFIG);
  _db = window.firebase.database();
  return _db;
}
function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) { res(); return; }
    const s = document.createElement("script");
    s.src = src; s.onload = res; s.onerror = rej;
    document.head.appendChild(s);
  });
}

// ── Firebase helpers ──────────────────────────────────────────────
async function fbSet(path, val) {
  const db = await getDb();
  await db.ref(path).set(val);
}
async function fbGet(path, fallback) {
  const db = await getDb();
  const snap = await db.ref(path).once("value");
  return snap.exists() ? snap.val() : fallback;
}
function fbListen(path, cb) {
  let ref = null;
  getDb().then(db => {
    ref = db.ref(path);
    ref.on("value", snap => cb(snap.exists() ? snap.val() : null));
  });
  return () => ref && ref.off();
}

// ── Defaults ──────────────────────────────────────────────────────
const DEFAULT_INSUMOS = [
  { id: "i1", code: "BDMT040808", desc: "Inserto romboidal 80°" },
  { id: "i2", code: "CNMG120408", desc: "Inserto cuadrado neutro" },
  { id: "i3", code: "TNMG160408", desc: "Inserto triangular" },
  { id: "i4", code: "VCMT160408", desc: "Inserto rómbico 35°" },
  { id: "i5", code: "DCMT11T308", desc: "Inserto diamante 55°" },
  { id: "i6", code: "RCMT1204M0", desc: "Inserto redondo" },
  { id: "i7", code: "SNMG120408", desc: "Inserto cuadrado positivo" },
  { id: "i8", code: "WNMG080408", desc: "Inserto trigonal 80°" },
];
const DEFAULT_MACHINES = [
  { id: "m1", name: "Torno CNC-1" },
  { id: "m2", name: "Torno CNC-2" },
  { id: "m3", name: "Fresadora F-1" },
  { id: "m4", name: "Centro Mecanizado CM-1" },
];
const DEFAULT_TIPOS = ["Falla eléctrica","Falla mecánica","Falla hidráulica","Ruido anormal","Vibración excesiva","Temperatura elevada","Error de control / CNC","Otro"];

const STATUS_PANOL = {
  pendiente:  { label:"Pendiente",  color:"#F59E0B", bg:"#FEF3C7" },
  preparando: { label:"Preparando", color:"#3B82F6", bg:"#DBEAFE" },
  listo:      { label:"Listo",      color:"#16a34a", bg:"#dcfce7" },
  entregado:  { label:"Entregado",  color:"#6B7280", bg:"#F3F4F6" },
};
const STATUS_MANT = {
  pendiente: { label:"Pendiente", color:"#F59E0B", bg:"#FEF3C7" },
  recibido:  { label:"Recibido",  color:"#16a34a", bg:"#dcfce7" },
};

// ── EMU Logo ─────────────────────────────────────────────────────────
const EmuLogo = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
    <polygon points="50,3 95,27.5 95,72.5 50,97 5,72.5 5,27.5" fill="url(#g1)" />
    <polygon points="50,3 95,27.5 95,72.5 50,97 5,72.5 5,27.5" fill="none" stroke="white" strokeWidth="1" opacity="0.3"/>
    <circle cx="50" cy="50" r="27" fill="white" />
    <circle cx="50" cy="50" r="23" fill="white" stroke="#16a34a" strokeWidth="2.5"/>
    <text x="50" y="57" textAnchor="middle" fontFamily="'DM Sans', sans-serif" fontWeight="600" fontSize="19" fill="#0f1f0f" letterSpacing="1">EMU</text>
    <defs>
      <linearGradient id="g1" x1="20" y1="0" x2="80" y2="100" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#22c55e"/>
        <stop offset="100%" stopColor="#15803d"/>
      </linearGradient>
    </defs>
  </svg>
);

const CSS = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #f0f4f1; font-family: 'DM Sans', sans-serif; min-height: 100vh; }
  :root {
    --green:    #16a34a;
    --green-hi: #22c55e;
    --green-bg: #f0fdf4;
    --dark:     #0f1f0f;
    --surface:  #ffffff;
    --surface2: #f6faf7;
    --border:   #d1e8d8;
    --text:     #1a2e1a;
    --muted:    #6b8f72;
    --page-bg:  #f0f4f1;
  }
  select { appearance: none; }
`;

// ════════════════════════════════════════════════════════════════════
// ROOT
// ════════════════════════════════════════════════════════════════════
export default function App() {
  const params  = new URLSearchParams(window.location.search);
  const mqParam = params.get("maquina");

  const [ready,          setReady]          = useState(false);
  const [view,           setView]           = useState(mqParam ? "puesto" : "home");
  const [selMachine,     setSelMachine]     = useState(mqParam || null);

  // All state now mirrors Firebase
  const [pedidos,        setPedidos]        = useState([]);
  const [machines,       setMachines]       = useState(DEFAULT_MACHINES);
  const [insumos,        setInsumos]        = useState(DEFAULT_INSUMOS);
  const [panolPin,       setPanolPin]       = useState("1234");
  const [machineInsumos, setMachineInsumos] = useState({});
  const [panolLogged,    setPanolLogged]    = useState(false);
  const [mantenimientos, setMantenimientos] = useState([]);
  const [mantPin,        setMantPin]        = useState("5678");
  const [mantLogged,     setMantLogged]     = useState(false);
  const [tiposFalla,     setTiposFalla]     = useState(DEFAULT_TIPOS);

  // ── Subscribe to Firebase on mount ─────────────────────────────
  useEffect(() => {
    const unsubs = [];

    // Helper: convert Firebase object {id1:{...}, id2:{...}} → array
    const toArr = (val) => val ? Object.values(val) : [];

    unsubs.push(fbListen("pedidos",        v => { setPedidos(v ? toArr(v) : []); }));
    unsubs.push(fbListen("mantenimientos", v => { setMantenimientos(v ? toArr(v) : []); }));
    unsubs.push(fbListen("machines",       v => { setMachines(v ? toArr(v) : DEFAULT_MACHINES); }));
    unsubs.push(fbListen("insumos",        v => { setInsumos(v ? toArr(v) : DEFAULT_INSUMOS); }));
    unsubs.push(fbListen("machineInsumos", v => { setMachineInsumos(v || {}); }));
    unsubs.push(fbListen("panolPin",       v => { if (v) setPanolPin(v); }));
    unsubs.push(fbListen("mantPin",        v => { if (v) setMantPin(v); }));
    unsubs.push(fbListen("tiposFalla",     v => { setTiposFalla(v ? toArr(v) : DEFAULT_TIPOS); }));

    // Seed defaults if first run
    getDb().then(async db => {
      const snap = await db.ref("machines").once("value");
      if (!snap.exists()) {
        const mObj = {}; DEFAULT_MACHINES.forEach(m => { mObj[m.id] = m; });
        const iObj = {}; DEFAULT_INSUMOS.forEach(i  => { iObj[i.id] = i; });
        const tObj = {}; DEFAULT_TIPOS.forEach((t,i) => { tObj[`t${i}`] = t; });
        await db.ref("machines").set(mObj);
        await db.ref("insumos").set(iObj);
        await db.ref("tiposFalla").set(tObj);
        await db.ref("panolPin").set("1234");
        await db.ref("mantPin").set("5678");
      }
      setReady(true);
    });

    return () => unsubs.forEach(fn => fn());
  }, []);

  // ── Write helpers ───────────────────────────────────────────────
  const addPedido = useCallback((p) => {
    fbSet(`pedidos/${p.id}`, p);
  }, []);

  const updatePedido = useCallback((id, changes) => {
    getDb().then(db => db.ref(`pedidos/${id}`).update(changes));
  }, []);

  const addMantenimiento = useCallback((m) => {
    fbSet(`mantenimientos/${m.id}`, m);
  }, []);

  const updateMantenimiento = useCallback((id, changes) => {
    getDb().then(db => db.ref(`mantenimientos/${id}`).update(changes));
  }, []);

  const handleSetMachines = useCallback((updater) => {
    setMachines(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      const obj = {}; next.forEach(m => { obj[m.id] = m; });
      fbSet("machines", obj);
      return next;
    });
  }, []);

  const handleSetInsumos = useCallback((updater) => {
    setInsumos(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      const obj = {}; next.forEach(i => { obj[i.id] = i; });
      fbSet("insumos", obj);
      return next;
    });
  }, []);

  const handleSetMachineInsumos = useCallback((updater) => {
    setMachineInsumos(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      fbSet("machineInsumos", next);
      return next;
    });
  }, []);

  const handleSetPanolPin = useCallback((val) => {
    setPanolPin(val); fbSet("panolPin", val);
  }, []);

  const handleSetMantPin = useCallback((val) => {
    setMantPin(val); fbSet("mantPin", val);
  }, []);

  const handleSetTiposFalla = useCallback((updater) => {
    setTiposFalla(prev => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      const obj = {}; next.forEach((t, i) => { obj[`t${i}`] = t; });
      fbSet("tiposFalla", obj);
      return next;
    });
  }, []);

  // ── Loading screen ──────────────────────────────────────────────
  if (!ready) return (
    <div style={{ minHeight:"100vh", background:"#f0f4f1", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:16 }}>
      <style>{FONTS}</style>
      <EmuLogo size={56} />
      <div style={{ fontFamily:"'DM Sans'", color:"#6b8f72", fontSize:14, letterSpacing:1 }}>Conectando con el servidor...</div>
    </div>
  );

  return (
    <>
      <style>{FONTS}</style>
      <style>{CSS}</style>
      {view === "home"          && <HomeView          setView={setView} setSelMachine={setSelMachine} machines={machines} pedidos={pedidos} mantenimientos={mantenimientos} />}
      {view === "puesto"        && <PuestoView        machineName={selMachine} machines={machines} insumos={insumos} machineInsumos={machineInsumos} addPedido={addPedido} addMantenimiento={addMantenimiento} setView={setView} tiposFalla={tiposFalla} />}
      {view === "panol"         && <PanolView         pedidos={pedidos} updatePedido={updatePedido} logged={panolLogged} setLogged={setPanolLogged} setView={setView} panolPin={panolPin} setPanolPin={handleSetPanolPin} machines={machines} setMachines={handleSetMachines} insumos={insumos} setInsumos={handleSetInsumos} machineInsumos={machineInsumos} setMachineInsumos={handleSetMachineInsumos} />}
      {view === "mantenimiento" && <MantenimientoView mantenimientos={mantenimientos} updateMantenimiento={updateMantenimiento} logged={mantLogged} setLogged={setMantLogged} setView={setView} mantPin={mantPin} setMantPin={handleSetMantPin} tiposFalla={tiposFalla} setTiposFalla={handleSetTiposFalla} />}
    </>
  );
}


// ════════════════════════════════════════════════════════════════════
// HOME
// ════════════════════════════════════════════════════════════════════
function HomeView({ setView, setSelMachine, machines, pedidos, mantenimientos }) {
  const pendingPanol = pedidos.filter(p => p.status === "pendiente").length;
  const pendingMant  = mantenimientos.filter(m => m.status === "pendiente").length;

  return (
    <div style={{ minHeight:"100vh", background:"var(--page-bg)", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:"2rem" }}>
      <div style={{ maxWidth:460, width:"100%" }}>

        <div style={{ textAlign:"center", marginBottom:"2.5rem" }}>
          <div style={{ display:"inline-flex", alignItems:"center", gap:14, marginBottom:10 }}>
            <EmuLogo size={52} />
            <div style={{ textAlign:"left" }}>
              <div style={{ fontFamily:"'Bebas Neue'", fontSize:40, color:"var(--green)", letterSpacing:5, lineHeight:1 }}>E.M.U</div>
              <div style={{ fontSize:12, color:"var(--muted)", letterSpacing:2, marginTop:2, fontWeight:500 }}>SISTEMA DE GESTIÓN INTERNA</div>
            </div>
          </div>
        </div>

        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>

          {/* Puestos */}
          <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, padding:"1.5rem" }}>
            <p style={{ color:"var(--muted)", fontSize:12, textTransform:"uppercase", letterSpacing:2, marginBottom:14, fontWeight:600 }}>Puesto de trabajo</p>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {machines.map(m => (
                <button key={m.id}
                  onClick={() => { setSelMachine(m.name); setView("puesto"); }}
                  style={{ background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, padding:"13px 16px", color:"var(--text)", fontFamily:"'DM Sans'", fontSize:15, fontWeight:500, cursor:"pointer", textAlign:"left", transition:"border-color 0.2s, background 0.2s" }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor="var(--green)"; e.currentTarget.style.background="var(--green-bg)"; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor="var(--border)"; e.currentTarget.style.background="var(--surface2)"; }}
                >🔧 {m.name}</button>
              ))}
            </div>
          </div>

          {/* Botones Panel */}
          <div style={{ display:"flex", gap:10 }}>
            {/* Pañol */}
            <button onClick={() => setView("panol")}
              style={{ flex:1, background:"var(--green)", border:"none", borderRadius:16, padding:"1.1rem 1rem", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"space-between", transition:"opacity 0.2s" }}
              onMouseEnter={e => e.currentTarget.style.opacity="0.9"}
              onMouseLeave={e => e.currentTarget.style.opacity="1"}>
              <div style={{ textAlign:"left" }}>
                <div style={{ fontFamily:"'Bebas Neue'", fontSize:20, letterSpacing:2, color:"white" }}>PANEL PAÑOL</div>
                <div style={{ fontSize:12, color:"rgba(255,255,255,0.75)", marginTop:2 }}>Insumos · Admin</div>
              </div>
              {pendingPanol > 0 && (
                <div style={{ background:"#EF4444", color:"white", borderRadius:999, width:28, height:28, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:700 }}>{pendingPanol}</div>
              )}
            </button>

            {/* Mantenimiento */}
            <button onClick={() => setView("mantenimiento")}
              style={{ flex:1, background:"#1d4ed8", border:"none", borderRadius:16, padding:"1.1rem 1rem", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"space-between", transition:"opacity 0.2s" }}
              onMouseEnter={e => e.currentTarget.style.opacity="0.9"}
              onMouseLeave={e => e.currentTarget.style.opacity="1"}>
              <div style={{ textAlign:"left" }}>
                <div style={{ fontFamily:"'Bebas Neue'", fontSize:20, letterSpacing:2, color:"white" }}>MANTENIMIENTO</div>
                <div style={{ fontSize:12, color:"rgba(255,255,255,0.75)", marginTop:2 }}>Solicitudes</div>
              </div>
              {pendingMant > 0 && (
                <div style={{ background:"#EF4444", color:"white", borderRadius:999, width:28, height:28, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:700 }}>{pendingMant}</div>
              )}
            </button>
          </div>
        </div>

        <div style={{ textAlign:"center", marginTop:24, color:"var(--muted)", fontSize:12 }}>
          E.M.U · Sistema interno de gestión
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// PUESTO — insumos + mantenimiento
// ════════════════════════════════════════════════════════════════════
function PuestoView({ machineName, machines, insumos, machineInsumos, addPedido, addMantenimiento, setView, tiposFalla }) {
  const [tab, setTab]   = useState("insumos");
  const [qtys, setQtys] = useState({});
  const [sentPedido, setSentPedido] = useState(false);
  const [nota, setNota] = useState("");

  // Mantenimiento form
  const [tipoFalla, setTipoFalla] = useState("");
  const [descFalla, setDescFalla] = useState("");
  const [sentMant,  setSentMant]  = useState(false);

  const machine  = machines.find(m => m.name === machineName) || { name: machineName, id: null };
  const assigned = machine.id && machineInsumos[machine.id];
  const lista    = (assigned && assigned.length > 0) ? insumos.filter(i => assigned.includes(i.id)) : insumos;
  const setQty   = (id, val) => setQtys(prev => ({ ...prev, [id]: Math.max(0, parseInt(val) || 0) }));
  const selected = lista.filter(i => qtys[i.id] > 0);
  const total    = Object.values(qtys).reduce((a, b) => a + b, 0);

  const handlePedir = () => {
    if (!selected.length) return;
    addPedido({ id:`P${Date.now()}`, machine:machine.name, items:selected.map(i=>({...i,qty:qtys[i.id]})), nota, status:"pendiente", createdAt:new Date().toISOString() });
    setSentPedido(true);
  };

  const handleMant = () => {
    if (!tipoFalla.trim()) return;
    addMantenimiento({ id:`M${Date.now()}`, machine:machine.name, tipo:tipoFalla, desc:descFalla, status:"pendiente", createdAt:new Date().toISOString() });
    setSentMant(true);
  };

  const TIPOS_FALLA = tiposFalla;

  // Confirmación insumos
  if (sentPedido) return (
    <div style={{ minHeight:"100vh", background:"var(--page-bg)", display:"flex", alignItems:"center", justifyContent:"center", padding:"2rem" }}>
      <div style={{ textAlign:"center", maxWidth:360 }}>
        <div style={{ fontSize:64, marginBottom:20 }}>✅</div>
        <div style={{ fontFamily:"'Bebas Neue'", fontSize:38, color:"var(--green)", letterSpacing:3, marginBottom:8 }}>¡PEDIDO ENVIADO!</div>
        <div style={{ color:"var(--muted)", marginBottom:28, fontSize:15 }}>El pañol fue notificado y está preparando tu pedido.</div>
        <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:12, padding:"1rem", marginBottom:24, textAlign:"left" }}>
          {selected.map(i => (
            <div key={i.id} style={{ display:"flex", justifyContent:"space-between", padding:"6px 0", borderBottom:"1px solid var(--border)", fontSize:14 }}>
              <span style={{ fontFamily:"'JetBrains Mono'", fontSize:12, color:"var(--green)" }}>{i.code}</span>
              <span style={{ color:"var(--muted)" }}>× {qtys[i.id]}</span>
            </div>
          ))}
        </div>
        <button onClick={() => { setSentPedido(false); setQtys({}); setNota(""); }}
          style={{ background:"var(--green)", border:"none", borderRadius:10, padding:"13px 32px", fontFamily:"'Bebas Neue'", fontSize:18, letterSpacing:2, cursor:"pointer", color:"white" }}>
          NUEVO PEDIDO
        </button>
      </div>
    </div>
  );

  // Confirmación mantenimiento
  if (sentMant) return (
    <div style={{ minHeight:"100vh", background:"var(--page-bg)", display:"flex", alignItems:"center", justifyContent:"center", padding:"2rem" }}>
      <div style={{ textAlign:"center", maxWidth:360 }}>
        <div style={{ fontSize:64, marginBottom:20 }}>🔔</div>
        <div style={{ fontFamily:"'Bebas Neue'", fontSize:36, color:"#1d4ed8", letterSpacing:3, marginBottom:8 }}>¡SOLICITUD ENVIADA!</div>
        <div style={{ color:"var(--muted)", marginBottom:28, fontSize:15 }}>El equipo de mantenimiento fue notificado.</div>
        <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:12, padding:"1rem", marginBottom:24, textAlign:"left" }}>
          <div style={{ fontSize:13, color:"var(--muted)", marginBottom:4 }}>Máquina</div>
          <div style={{ fontSize:15, fontWeight:600, color:"var(--text)", marginBottom:12 }}>{machine.name}</div>
          <div style={{ fontSize:13, color:"var(--muted)", marginBottom:4 }}>Tipo de falla</div>
          <div style={{ fontSize:15, fontWeight:600, color:"var(--text)" }}>{tipoFalla}</div>
          {descFalla && <><div style={{ fontSize:13, color:"var(--muted)", marginBottom:4, marginTop:12 }}>Descripción</div><div style={{ fontSize:14, color:"var(--text)" }}>{descFalla}</div></>}
        </div>
        <button onClick={() => { setSentMant(false); setTipoFalla(""); setDescFalla(""); }}
          style={{ background:"#1d4ed8", border:"none", borderRadius:10, padding:"13px 32px", fontFamily:"'Bebas Neue'", fontSize:18, letterSpacing:2, cursor:"pointer", color:"white" }}>
          NUEVA SOLICITUD
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", background:"var(--page-bg)", padding:"1.5rem" }}>
      <div style={{ maxWidth:540, margin:"0 auto" }}>

        {/* Header */}
        <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:20 }}>
          <button onClick={() => setView("home")} style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:8, padding:"8px 12px", color:"var(--muted)", cursor:"pointer", fontSize:18 }}>←</button>
          <div style={{ flex:1 }}>
            <div style={{ fontFamily:"'Bebas Neue'", fontSize:26, color:"var(--green)", letterSpacing:2 }}>{machine.name}</div>
          </div>
          <EmuLogo size={36} />
        </div>

        {/* Tabs puesto */}
        <div style={{ display:"flex", gap:8, marginBottom:20 }}>
          {[["insumos","📦 PEDIR INSUMOS"],["mantenimiento","🔧 MANTENIMIENTO"]].map(([key,lbl]) => (
            <button key={key} onClick={() => setTab(key)}
              style={{ flex:1, background: tab===key ? (key==="insumos" ? "var(--green)" : "#1d4ed8") : "var(--surface)", border:`1px solid ${tab===key ? (key==="insumos"?"var(--green)":"#1d4ed8") : "var(--border)"}`, borderRadius:12, padding:"12px 6px", color: tab===key?"white":"var(--muted)", fontFamily:"'Bebas Neue'", fontSize:14, letterSpacing:1, cursor:"pointer", transition:"all 0.2s" }}>
              {lbl}
            </button>
          ))}
        </div>

        {/* ── INSUMOS ── */}
        {tab === "insumos" && (
          <>
            <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:16 }}>
              {lista.map(ins => (
                <div key={ins.id}
                  style={{ background: qtys[ins.id]>0?"var(--green-bg)":"var(--surface)", border:`1px solid ${qtys[ins.id]>0?"var(--green)":"var(--border)"}`, borderRadius:12, padding:"12px 16px", display:"flex", alignItems:"center", justifyContent:"space-between", transition:"all 0.2s" }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontFamily:"'JetBrains Mono'", fontSize:12, color:"var(--green)", fontWeight:600 }}>{ins.code}</div>
                    <div style={{ color:"var(--text)", fontSize:14, marginTop:2 }}>{ins.desc}</div>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <button onClick={() => setQty(ins.id, (qtys[ins.id]||0)-1)} style={{ width:32, height:32, background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:8, color:"var(--text)", fontSize:18, cursor:"pointer" }}>−</button>
                    <span style={{ width:28, textAlign:"center", color:qtys[ins.id]>0?"var(--green)":"var(--muted)", fontWeight:600, fontSize:16 }}>{qtys[ins.id]||0}</span>
                    <button onClick={() => setQty(ins.id, (qtys[ins.id]||0)+1)} style={{ width:32, height:32, background:qtys[ins.id]>0?"var(--green)":"var(--surface2)", border:`1px solid ${qtys[ins.id]>0?"var(--green)":"var(--border)"}`, borderRadius:8, color:qtys[ins.id]>0?"white":"var(--text)", fontSize:18, cursor:"pointer" }}>+</button>
                  </div>
                </div>
              ))}
            </div>
            <textarea value={nota} onChange={e=>setNota(e.target.value)} placeholder="Nota adicional (opcional)..."
              style={{ width:"100%", background:"var(--surface)", border:"1px solid var(--border)", borderRadius:12, padding:"12px 16px", color:"var(--text)", fontFamily:"'DM Sans'", fontSize:14, resize:"none", height:76, outline:"none", marginBottom:14 }} />
            <button onClick={handlePedir} disabled={total===0}
              style={{ width:"100%", background:total>0?"var(--green)":"var(--surface2)", border:`1px solid ${total>0?"var(--green)":"var(--border)"}`, borderRadius:14, padding:"17px", fontFamily:"'Bebas Neue'", fontSize:20, letterSpacing:3, color:total>0?"white":"var(--muted)", cursor:total>0?"pointer":"not-allowed", transition:"all 0.2s" }}>
              {total>0 ? `ENVIAR PEDIDO — ${total} item${total>1?"s":""}` : "SELECCIONÁ INSUMOS"}
            </button>
          </>
        )}

        {/* ── MANTENIMIENTO ── */}
        {tab === "mantenimiento" && (
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, padding:"1.5rem" }}>
              <p style={{ color:"var(--muted)", fontSize:13, marginBottom:20 }}>Completá el formulario para solicitar mantenimiento en <strong>{machine.name}</strong>.</p>

              <div style={{ marginBottom:14 }}>
                <label style={{ color:"var(--muted)", fontSize:12, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:8, fontWeight:600 }}>Tipo de falla *</label>
                <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                  {TIPOS_FALLA.map(tipo => (
                    <button key={tipo} onClick={() => setTipoFalla(tipo)}
                      style={{ background: tipoFalla===tipo?"#dbeafe":"var(--surface2)", border:`1px solid ${tipoFalla===tipo?"#1d4ed8":"var(--border)"}`, borderRadius:8, padding:"10px 14px", color:tipoFalla===tipo?"#1d4ed8":"var(--text)", fontFamily:"'DM Sans'", fontSize:14, fontWeight:tipoFalla===tipo?600:400, cursor:"pointer", textAlign:"left", transition:"all 0.15s" }}>
                      {tipoFalla===tipo ? "✓ " : ""}{tipo}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ marginBottom:20 }}>
                <label style={{ color:"var(--muted)", fontSize:12, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:8, fontWeight:600 }}>Descripción adicional (opcional)</label>
                <textarea value={descFalla} onChange={e=>setDescFalla(e.target.value)} placeholder="Describí con más detalle el problema..."
                  style={{ width:"100%", background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, padding:"12px 14px", color:"var(--text)", fontFamily:"'DM Sans'", fontSize:14, resize:"none", height:90, outline:"none" }} />
              </div>

              <button onClick={handleMant} disabled={!tipoFalla}
                style={{ width:"100%", background:tipoFalla?"#1d4ed8":"var(--surface2)", border:`1px solid ${tipoFalla?"#1d4ed8":"var(--border)"}`, borderRadius:12, padding:"16px", fontFamily:"'Bebas Neue'", fontSize:19, letterSpacing:2, color:tipoFalla?"white":"var(--muted)", cursor:tipoFalla?"pointer":"not-allowed", transition:"all 0.2s" }}>
                ENVIAR SOLICITUD DE MANTENIMIENTO
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// MANTENIMIENTO VIEW (panel independiente)
// ════════════════════════════════════════════════════════════════════
function MantenimientoView({ mantenimientos, updateMantenimiento, logged, setLogged, setView, mantPin, setMantPin, tiposFalla, setTiposFalla }) {
  const [pin, setPin]       = useState("");
  const [error, setError]   = useState("");
  const [mainTab, setMainTab] = useState("solicitudes");
  const [filter, setFilter] = useState("pendientes");

  const handleLogin = () => {
    if (pin === mantPin) { setLogged(true); setError(""); setPin(""); }
    else { setError("PIN incorrecto"); setPin(""); }
  };

  if (!logged) return (
    <div style={{ minHeight:"100vh", background:"var(--page-bg)", display:"flex", alignItems:"center", justifyContent:"center", padding:"2rem" }}>
      <div style={{ maxWidth:340, width:"100%", background:"var(--surface)", border:"1px solid var(--border)", borderRadius:20, padding:"2rem" }}>
        <button onClick={() => setView("home")} style={{ background:"none", border:"none", color:"var(--muted)", cursor:"pointer", fontSize:14, marginBottom:24 }}>← Volver</button>
        <div style={{ textAlign:"center", marginBottom:28 }}>
          <EmuLogo size={48} />
          <div style={{ fontFamily:"'Bebas Neue'", fontSize:32, color:"#1d4ed8", letterSpacing:4, marginTop:10 }}>MANTENIMIENTO</div>
          <div style={{ color:"var(--muted)", fontSize:13, marginTop:4 }}>Ingresá tu PIN para continuar</div>
        </div>
        <input type="password" value={pin} onChange={e=>setPin(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&handleLogin()} placeholder="••••"
          style={{ width:"100%", background:"var(--surface2)", border:`1px solid ${error?"#EF4444":"var(--border)"}`, borderRadius:10, padding:"14px 16px", color:"var(--text)", fontFamily:"'JetBrains Mono'", fontSize:20, letterSpacing:8, textAlign:"center", outline:"none", marginBottom:12 }} />
        {error && <div style={{ color:"#EF4444", fontSize:13, marginBottom:12, textAlign:"center" }}>{error}</div>}
        <button onClick={handleLogin}
          style={{ width:"100%", background:"#1d4ed8", border:"none", borderRadius:10, padding:"14px", fontFamily:"'Bebas Neue'", fontSize:20, letterSpacing:2, cursor:"pointer", color:"white" }}>
          INGRESAR
        </button>
      </div>
    </div>
  );

  const pendientes = mantenimientos.filter(m => m.status === "pendiente");
  const recibidos  = mantenimientos.filter(m => m.status === "recibido");
  const displayed  = filter === "pendientes" ? pendientes : recibidos;
  const newCount   = pendientes.length;

  const tabs = [
    { key:"solicitudes", label:"🔔 SOLICITUDES" },
    { key:"tipos",       label:"📋 TIPOS DE FALLA" },
    { key:"pin",         label:"🔑 PIN" },
  ];

  return (
    <div style={{ minHeight:"100vh", background:"var(--page-bg)", padding:"1.5rem" }}>
      <div style={{ maxWidth:640, margin:"0 auto" }}>

        {/* Header */}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
          <div style={{ display:"flex", alignItems:"center", gap:14 }}>
            <EmuLogo size={40} />
            <div>
              <div style={{ fontFamily:"'Bebas Neue'", fontSize:28, color:"#1d4ed8", letterSpacing:3 }}>MANTENIMIENTO</div>
              {newCount > 0 && mainTab==="solicitudes" && (
                <div style={{ color:"#F59E0B", fontSize:13, marginTop:1, fontWeight:600 }}>⚡ {newCount} solicitud{newCount>1?"es":""} pendiente{newCount>1?"s":""}</div>
              )}
            </div>
          </div>
          <div style={{ display:"flex", gap:8 }}>
            <button onClick={() => setView("home")}
              style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:8, padding:"8px 14px", color:"var(--muted)", cursor:"pointer", fontSize:13, fontWeight:500 }}>
              🏠 Inicio
            </button>
            <button onClick={() => { setLogged(false); setView("home"); }}
              style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:8, padding:"8px 14px", color:"var(--muted)", cursor:"pointer", fontSize:13, fontWeight:500 }}>
              Salir
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display:"flex", gap:6, marginBottom:20 }}>
          {tabs.map(({ key, label }) => (
            <button key={key} onClick={() => setMainTab(key)}
              style={{ flex:1, position:"relative", background:mainTab===key?"#1d4ed8":"var(--surface)", border:`1px solid ${mainTab===key?"#1d4ed8":"var(--border)"}`, borderRadius:12, padding:"12px 4px", color:mainTab===key?"white":"var(--muted)", fontFamily:"'Bebas Neue'", fontSize:13, letterSpacing:1, cursor:"pointer", transition:"all 0.2s" }}>
              {label}
              {key==="solicitudes" && newCount>0 && mainTab!=="solicitudes" && (
                <span style={{ position:"absolute", top:5, right:6, background:"#EF4444", color:"white", borderRadius:999, width:17, height:17, fontSize:10, display:"inline-flex", alignItems:"center", justifyContent:"center", fontWeight:700 }}>{newCount}</span>
              )}
            </button>
          ))}
        </div>

        {/* ── SOLICITUDES ── */}
        {mainTab === "solicitudes" && (
          <>
            <div style={{ display:"flex", gap:8, marginBottom:16 }}>
              {["pendientes","recibidos"].map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  style={{ flex:1, background:filter===f?"var(--surface2)":"var(--surface)", border:`1px solid ${filter===f?"#1d4ed8":"var(--border)"}`, borderRadius:10, padding:"10px", color:filter===f?"var(--text)":"var(--muted)", fontFamily:"'Bebas Neue'", fontSize:14, letterSpacing:2, cursor:"pointer" }}>
                  {f==="pendientes" ? `PENDIENTES (${pendientes.length})` : `RECIBIDOS (${recibidos.length})`}
                </button>
              ))}
            </div>
            {displayed.length === 0
              ? <div style={{ textAlign:"center", color:"var(--muted)", padding:"3rem", background:"var(--surface)", borderRadius:16, border:"1px solid var(--border)" }}>
                  {filter==="pendientes" ? "🎉 No hay solicitudes pendientes" : "No hay solicitudes recibidas aún"}
                </div>
              : <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                  {displayed.map(m => <MantCard key={m.id} item={m} updateMantenimiento={updateMantenimiento} />)}
                </div>
            }
          </>
        )}

        {/* ── TIPOS DE FALLA ── */}
        {mainTab === "tipos" && (
          <TiposFallaEditor tiposFalla={tiposFalla} setTiposFalla={setTiposFalla} />
        )}

        {/* ── PIN ── */}
        {mainTab === "pin" && (
          <MantConfigPin mantPin={mantPin} setMantPin={setMantPin} onClose={() => setMainTab("solicitudes")} />
        )}
      </div>
    </div>
  );
}

// ── Tarjeta de solicitud de mantenimiento ─────────────────────────
function MantCard({ item, updateMantenimiento }) {
  const st   = STATUS_MANT[item.status];
  const time = new Date(item.createdAt).toLocaleTimeString("es-AR", { hour:"2-digit", minute:"2-digit" });
  const date = new Date(item.createdAt).toLocaleDateString("es-AR");

  return (
    <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, overflow:"hidden" }}>
      <div style={{ background:st.bg, padding:"10px 16px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <span style={{ fontFamily:"'Bebas Neue'", fontSize:17, color:"#0f1f0f", letterSpacing:1 }}>{item.machine}</span>
          <span style={{ background:"white", borderRadius:999, padding:"2px 10px", fontSize:12, color:st.color, fontWeight:600 }}>{st.label}</span>
        </div>
        <span style={{ fontSize:12, color:"#666" }}>{date} {time}</span>
      </div>

      <div style={{ padding:"14px 16px" }}>
        <div style={{ marginBottom: item.desc ? 10 : 0 }}>
          <span style={{ fontSize:12, color:"var(--muted)", fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>Tipo de falla</span>
          <div style={{ fontSize:15, color:"var(--text)", fontWeight:600, marginTop:3 }}>{item.tipo}</div>
        </div>
        {item.desc && (
          <div style={{ padding:"8px 10px", background:"var(--surface2)", borderRadius:8, color:"var(--muted)", fontSize:13, borderLeft:"3px solid #1d4ed8" }}>
            {item.desc}
          </div>
        )}
      </div>

      {item.status === "pendiente" && (
        <div style={{ padding:"0 16px 14px" }}>
          <button onClick={() => updateMantenimiento(item.id, { status:"recibido", receivedAt:new Date().toISOString() })}
            style={{ width:"100%", background:"#1d4ed8", border:"none", borderRadius:10, padding:"11px", color:"white", fontFamily:"'Bebas Neue'", fontSize:16, letterSpacing:2, cursor:"pointer", transition:"opacity 0.2s" }}
            onMouseEnter={e=>e.currentTarget.style.opacity="0.88"}
            onMouseLeave={e=>e.currentTarget.style.opacity="1"}>
            ✓ RECIBIDO
          </button>
        </div>
      )}

      {item.status === "recibido" && item.receivedAt && (
        <div style={{ padding:"0 16px 12px" }}>
          <div style={{ fontSize:12, color:"var(--muted)", textAlign:"center" }}>
            Recibido el {new Date(item.receivedAt).toLocaleDateString("es-AR")} a las {new Date(item.receivedAt).toLocaleTimeString("es-AR", { hour:"2-digit", minute:"2-digit" })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Editor de tipos de falla ──────────────────────────────────────
function TiposFallaEditor({ tiposFalla, setTiposFalla }) {
  const [newTipo, setNewTipo] = useState("");

  const addTipo = () => {
    if (!newTipo.trim()) return;
    setTiposFalla(prev => [...prev, newTipo.trim()]);
    setNewTipo("");
  };
  const removeTipo = (idx) => setTiposFalla(prev => prev.filter((_, i) => i !== idx));

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
      <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, padding:"1.25rem" }}>
        <p style={{ color:"var(--muted)", fontSize:13, marginBottom:16 }}>
          Editá los tipos de falla que los puestos de trabajo pueden seleccionar al solicitar mantenimiento.
        </p>
        <div style={{ display:"flex", gap:8 }}>
          <input value={newTipo} onChange={e=>setNewTipo(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&addTipo()}
            placeholder="Nuevo tipo de falla..."
            style={{ flex:1, background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:8, padding:"10px 14px", color:"var(--text)", fontFamily:"'DM Sans'", fontSize:14, outline:"none" }} />
          <button onClick={addTipo}
            style={{ background:"#1d4ed8", border:"none", borderRadius:8, padding:"10px 18px", fontFamily:"'Bebas Neue'", fontSize:16, cursor:"pointer", color:"white", letterSpacing:1, whiteSpace:"nowrap" }}>
            + AGREGAR
          </button>
        </div>
      </div>

      {tiposFalla.map((tipo, idx) => (
        <div key={idx} style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:12, padding:"12px 16px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <span style={{ color:"var(--text)", fontSize:15 }}>{tipo}</span>
          <button onClick={() => removeTipo(idx)}
            style={{ background:"none", border:"1px solid #EF444466", borderRadius:6, padding:"5px 12px", color:"#EF4444", cursor:"pointer", fontSize:12 }}
            onMouseEnter={e=>{e.currentTarget.style.background="#EF444415";e.currentTarget.style.borderColor="#EF4444";}}
            onMouseLeave={e=>{e.currentTarget.style.background="none";e.currentTarget.style.borderColor="#EF444466";}}>
            Eliminar
          </button>
        </div>
      ))}

      {tiposFalla.length === 0 && (
        <div style={{ textAlign:"center", color:"var(--muted)", padding:"2rem", background:"var(--surface)", borderRadius:16, border:"1px solid var(--border)", fontSize:14 }}>
          No hay tipos de falla. Agregá al menos uno.
        </div>
      )}
    </div>
  );
}

// ── Config PIN Mantenimiento ──────────────────────────────────────
function MantConfigPin({ mantPin, setMantPin, onClose }) {
  const [newPin, setNewPin]   = useState("");
  const [confPin, setConfPin] = useState("");
  const [msg, setMsg]         = useState(null);

  const handleSave = () => {
    if (newPin.length < 4)  { setMsg({ ok:false, text:"El PIN debe tener al menos 4 caracteres" }); return; }
    if (newPin !== confPin) { setMsg({ ok:false, text:"Los PINs no coinciden" }); return; }
    setMantPin(newPin); setNewPin(""); setConfPin("");
    setMsg({ ok:true, text:"✓ PIN actualizado correctamente" });
    setTimeout(() => { setMsg(null); onClose(); }, 2000);
  };

  return (
    <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, padding:"1.5rem", marginBottom:20 }}>
      <p style={{ color:"var(--muted)", fontSize:13, marginBottom:20 }}>Cambiá el PIN de acceso al panel de Mantenimiento. Mínimo 4 caracteres.</p>
      <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
        <div>
          <label style={{ color:"var(--muted)", fontSize:11, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>Nuevo PIN</label>
          <input type="password" value={newPin} onChange={e=>setNewPin(e.target.value)} placeholder="••••"
            style={{ width:"100%", background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, padding:"12px 16px", color:"var(--text)", fontFamily:"'JetBrains Mono'", fontSize:18, letterSpacing:6, textAlign:"center", outline:"none" }} />
        </div>
        <div>
          <label style={{ color:"var(--muted)", fontSize:11, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>Confirmar PIN</label>
          <input type="password" value={confPin} onChange={e=>setConfPin(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&handleSave()} placeholder="••••"
            style={{ width:"100%", background:"var(--surface2)", border:`1px solid ${msg&&!msg.ok?"#EF4444":"var(--border)"}`, borderRadius:10, padding:"12px 16px", color:"var(--text)", fontFamily:"'JetBrains Mono'", fontSize:18, letterSpacing:6, textAlign:"center", outline:"none" }} />
        </div>
        {msg && (
          <div style={{ textAlign:"center", fontSize:13, color:msg.ok?"#16a34a":"#EF4444", padding:"8px", background:msg.ok?"#f0fdf4":"#FEE2E2", borderRadius:8 }}>
            {msg.text}
          </div>
        )}
        <button onClick={handleSave}
          style={{ background:"#1d4ed8", border:"none", borderRadius:10, padding:"13px", fontFamily:"'Bebas Neue'", fontSize:18, letterSpacing:2, cursor:"pointer", color:"white" }}>
          GUARDAR NUEVO PIN
        </button>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// PAÑOL VIEW
// ════════════════════════════════════════════════════════════════════
function PanolView({ pedidos, updatePedido, logged, setLogged, setView, panolPin, setPanolPin, machines, setMachines, insumos, setInsumos, machineInsumos, setMachineInsumos }) {
  const [pin, setPin]         = useState("");
  const [error, setError]     = useState("");
  const [mainTab, setMainTab] = useState("pedidos");
  const [filter, setFilter]   = useState("activos");

  const handleLogin = () => {
    if (pin === panolPin) { setLogged(true); setError(""); setPin(""); }
    else { setError("PIN incorrecto"); setPin(""); }
  };

  if (!logged) return (
    <div style={{ minHeight:"100vh", background:"var(--page-bg)", display:"flex", alignItems:"center", justifyContent:"center", padding:"2rem" }}>
      <div style={{ maxWidth:340, width:"100%", background:"var(--surface)", border:"1px solid var(--border)", borderRadius:20, padding:"2rem" }}>
        <button onClick={() => setView("home")} style={{ background:"none", border:"none", color:"var(--muted)", cursor:"pointer", fontSize:14, marginBottom:24 }}>← Volver</button>
        <div style={{ textAlign:"center", marginBottom:28 }}>
          <EmuLogo size={48} />
          <div style={{ fontFamily:"'Bebas Neue'", fontSize:32, color:"var(--green)", letterSpacing:4, marginTop:10 }}>PAÑOL</div>
          <div style={{ color:"var(--muted)", fontSize:13, marginTop:4 }}>Ingresá tu PIN para continuar</div>
        </div>
        <input type="password" value={pin} onChange={e=>setPin(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&handleLogin()} placeholder="••••"
          style={{ width:"100%", background:"var(--surface2)", border:`1px solid ${error?"#EF4444":"var(--border)"}`, borderRadius:10, padding:"14px 16px", color:"var(--text)", fontFamily:"'JetBrains Mono'", fontSize:20, letterSpacing:8, textAlign:"center", outline:"none", marginBottom:12 }} />
        {error && <div style={{ color:"#EF4444", fontSize:13, marginBottom:12, textAlign:"center" }}>{error}</div>}
        <button onClick={handleLogin}
          style={{ width:"100%", background:"var(--green)", border:"none", borderRadius:10, padding:"14px", fontFamily:"'Bebas Neue'", fontSize:20, letterSpacing:2, cursor:"pointer", color:"white" }}>
          INGRESAR
        </button>
      </div>
    </div>
  );

  const activos   = pedidos.filter(p => p.status !== "entregado");
  const historial = pedidos.filter(p => p.status === "entregado");
  const displayed = filter === "activos" ? activos : historial;
  const newCount  = pedidos.filter(p => p.status === "pendiente").length;

  const tabs = [
    { key:"pedidos", label:"📦 PEDIDOS" },
    { key:"config",  label:"⚙️ CONFIG" },
    { key:"admin",   label:"🛠 ADMIN" },
  ];

  return (
    <div style={{ minHeight:"100vh", background:"var(--page-bg)", padding:"1.5rem" }}>
      <div style={{ maxWidth:640, margin:"0 auto" }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
          <div style={{ display:"flex", alignItems:"center", gap:14 }}>
            <EmuLogo size={40} />
            <div>
              <div style={{ fontFamily:"'Bebas Neue'", fontSize:28, color:"var(--green)", letterSpacing:3 }}>PAÑOL</div>
              {newCount>0 && mainTab==="pedidos" && (
                <div style={{ color:"#F59E0B", fontSize:13, marginTop:1, fontWeight:600 }}>⚡ {newCount} pedido{newCount>1?"s":""} nuevo{newCount>1?"s":""}</div>
              )}
            </div>
          </div>
          <button onClick={() => { setLogged(false); setView("home"); }}
            style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:8, padding:"8px 16px", color:"var(--muted)", cursor:"pointer", fontSize:13, fontWeight:500 }}>
            Salir
          </button>
        </div>

        <div style={{ display:"flex", gap:6, marginBottom:20 }}>
          {tabs.map(({ key, label }) => (
            <button key={key} onClick={() => setMainTab(key)}
              style={{ flex:1, position:"relative", background:mainTab===key?"var(--green)":"var(--surface)", border:`1px solid ${mainTab===key?"var(--green)":"var(--border)"}`, borderRadius:12, padding:"12px 6px", color:mainTab===key?"white":"var(--muted)", fontFamily:"'Bebas Neue'", fontSize:15, letterSpacing:1, cursor:"pointer", transition:"all 0.2s" }}>
              {label}
              {key==="pedidos" && newCount>0 && mainTab!=="pedidos" && (
                <span style={{ position:"absolute", top:5, right:6, background:"#EF4444", color:"white", borderRadius:999, width:17, height:17, fontSize:10, display:"inline-flex", alignItems:"center", justifyContent:"center", fontWeight:700 }}>{newCount}</span>
              )}
            </button>
          ))}
        </div>

        {mainTab==="pedidos" && (
          <>
            <div style={{ display:"flex", gap:8, marginBottom:16 }}>
              {["activos","historial"].map(f => (
                <button key={f} onClick={() => setFilter(f)}
                  style={{ flex:1, background:filter===f?"var(--surface2)":"var(--surface)", border:`1px solid ${filter===f?"var(--green)":"var(--border)"}`, borderRadius:10, padding:"10px", color:filter===f?"var(--text)":"var(--muted)", fontFamily:"'Bebas Neue'", fontSize:14, letterSpacing:2, cursor:"pointer" }}>
                  {f==="activos" ? `ACTIVOS (${activos.length})` : `HISTORIAL (${historial.length})`}
                </button>
              ))}
            </div>
            {displayed.length===0
              ? <div style={{ textAlign:"center", color:"var(--muted)", padding:"3rem", background:"var(--surface)", borderRadius:16, border:"1px solid var(--border)" }}>
                  {filter==="activos" ? "🎉 No hay pedidos pendientes" : "No hay pedidos entregados aún"}
                </div>
              : <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                  {displayed.map(p => <PedidoCard key={p.id} pedido={p} updatePedido={updatePedido} />)}
                </div>
            }
          </>
        )}
        {mainTab==="config" && <ConfigPanel panolPin={panolPin} setPanolPin={setPanolPin} machines={machines} insumos={insumos} machineInsumos={machineInsumos} setMachineInsumos={setMachineInsumos} />}
        {mainTab==="admin"  && <AdminPanel  machines={machines} setMachines={setMachines} insumos={insumos} setInsumos={setInsumos} />}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// PEDIDO CARD
// ════════════════════════════════════════════════════════════════════
function PedidoCard({ pedido, updatePedido }) {
  const st   = STATUS_PANOL[pedido.status];
  const time = new Date(pedido.createdAt).toLocaleTimeString("es-AR", { hour:"2-digit", minute:"2-digit" });
  const date = new Date(pedido.createdAt).toLocaleDateString("es-AR");
  const actions = {
    pendiente:  [{ label:"▶ PREPARAR",            next:"preparando", color:"#3B82F6" }],
    preparando: [{ label:"✓ LISTO PARA ENTREGAR", next:"listo",      color:"#16a34a" }],
    listo:      [{ label:"📦 MARCAR ENTREGADO",   next:"entregado",  color:"#6B7280" }],
    entregado:  [],
  };
  return (
    <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, overflow:"hidden" }}>
      <div style={{ background:st.bg, padding:"10px 16px", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <span style={{ fontFamily:"'Bebas Neue'", fontSize:17, color:"#0f1f0f", letterSpacing:1 }}>{pedido.machine}</span>
          <span style={{ background:"white", borderRadius:999, padding:"2px 10px", fontSize:12, color:st.color, fontWeight:600 }}>{st.label}</span>
        </div>
        <span style={{ fontSize:12, color:"#666" }}>{date} {time}</span>
      </div>
      <div style={{ padding:"12px 16px" }}>
        {pedido.items.map((item, i) => (
          <div key={i} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"6px 0", borderBottom:i<pedido.items.length-1?"1px solid var(--border)":"none" }}>
            <div>
              <span style={{ fontFamily:"'JetBrains Mono'", fontSize:12, color:"var(--green)" }}>{item.code}</span>
              <span style={{ color:"var(--muted)", fontSize:12, marginLeft:8 }}>{item.desc}</span>
            </div>
            <span style={{ color:"var(--text)", fontWeight:600, fontSize:15 }}>× {item.qty}</span>
          </div>
        ))}
        {pedido.nota && <div style={{ marginTop:8, padding:"8px 10px", background:"var(--surface2)", borderRadius:8, color:"var(--muted)", fontSize:13 }}>📝 {pedido.nota}</div>}
      </div>
      {actions[pedido.status].length > 0 && (
        <div style={{ padding:"0 16px 14px" }}>
          {actions[pedido.status].map(a => (
            <button key={a.next} onClick={() => updatePedido(pedido.id, { status:a.next })}
              style={{ width:"100%", background:a.color, border:"none", borderRadius:10, padding:"11px", color:"white", fontFamily:"'Bebas Neue'", fontSize:16, letterSpacing:2, cursor:"pointer" }}
              onMouseEnter={e=>e.currentTarget.style.opacity="0.88"}
              onMouseLeave={e=>e.currentTarget.style.opacity="1"}
            >{a.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// CONFIG PANEL (Pañol)
// ════════════════════════════════════════════════════════════════════
function ConfigPanel({ panolPin, setPanolPin, machines, insumos, machineInsumos, setMachineInsumos }) {
  const [tab, setTab]         = useState("pin");
  const [newPin, setNewPin]   = useState("");
  const [confPin, setConfPin] = useState("");
  const [msg, setMsg]         = useState(null);
  const [selMach, setSelMach] = useState(machines[0]?.id || "");

  const handleChangePin = () => {
    if (newPin.length < 4)  { setMsg({ ok:false, text:"El PIN debe tener al menos 4 caracteres" }); return; }
    if (newPin !== confPin) { setMsg({ ok:false, text:"Los PINs no coinciden" }); return; }
    setPanolPin(newPin); setNewPin(""); setConfPin("");
    setMsg({ ok:true, text:"✓ PIN actualizado correctamente" });
    setTimeout(() => setMsg(null), 3000);
  };

  const machine  = machines.find(m => m.id === selMach);
  const assigned = machineInsumos[selMach] || [];
  const toggle   = (id) => setMachineInsumos(prev => {
    const cur = prev[selMach] || [];
    return { ...prev, [selMach]: cur.includes(id) ? cur.filter(x=>x!==id) : [...cur,id] };
  });
  const selAll = () => setMachineInsumos(prev => ({ ...prev, [selMach]: insumos.map(i=>i.id) }));
  const clrAll = () => setMachineInsumos(prev => ({ ...prev, [selMach]: [] }));

  return (
    <div>
      <div style={{ display:"flex", gap:8, marginBottom:16 }}>
        {[["pin","🔑 Cambiar PIN"],["insumos","🔧 Insumos por máquina"]].map(([key,lbl]) => (
          <button key={key} onClick={() => setTab(key)}
            style={{ flex:1, background:tab===key?"var(--surface2)":"var(--surface)", border:`1px solid ${tab===key?"var(--green)":"var(--border)"}`, borderRadius:10, padding:"11px 6px", color:tab===key?"var(--text)":"var(--muted)", fontFamily:"'DM Sans'", fontSize:13, fontWeight:500, cursor:"pointer" }}>
            {lbl}
          </button>
        ))}
      </div>

      {tab==="pin" && (
        <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, padding:"1.5rem" }}>
          <p style={{ color:"var(--muted)", fontSize:13, marginBottom:20 }}>Cambiá el PIN de acceso al panel Pañol. Mínimo 4 caracteres.</p>
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            <div>
              <label style={{ color:"var(--muted)", fontSize:11, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>Nuevo PIN</label>
              <input type="password" value={newPin} onChange={e=>setNewPin(e.target.value)} placeholder="••••"
                style={{ width:"100%", background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, padding:"12px 16px", color:"var(--text)", fontFamily:"'JetBrains Mono'", fontSize:18, letterSpacing:6, textAlign:"center", outline:"none" }} />
            </div>
            <div>
              <label style={{ color:"var(--muted)", fontSize:11, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>Confirmar PIN</label>
              <input type="password" value={confPin} onChange={e=>setConfPin(e.target.value)}
                onKeyDown={e=>e.key==="Enter"&&handleChangePin()} placeholder="••••"
                style={{ width:"100%", background:"var(--surface2)", border:`1px solid ${msg&&!msg.ok?"#EF4444":"var(--border)"}`, borderRadius:10, padding:"12px 16px", color:"var(--text)", fontFamily:"'JetBrains Mono'", fontSize:18, letterSpacing:6, textAlign:"center", outline:"none" }} />
            </div>
            {msg && <div style={{ textAlign:"center", fontSize:13, color:msg.ok?"#16a34a":"#EF4444", padding:"8px", background:msg.ok?"#f0fdf4":"#FEE2E2", borderRadius:8 }}>{msg.text}</div>}
            <button onClick={handleChangePin}
              style={{ background:"var(--green)", border:"none", borderRadius:10, padding:"13px", fontFamily:"'Bebas Neue'", fontSize:18, letterSpacing:2, cursor:"pointer", color:"white" }}>
              GUARDAR NUEVO PIN
            </button>
          </div>
        </div>
      )}

      {tab==="insumos" && (
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, padding:"1.25rem" }}>
            <label style={{ color:"var(--muted)", fontSize:11, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:10 }}>Seleccionar máquina</label>
            <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
              {machines.map(m => (
                <button key={m.id} onClick={() => setSelMach(m.id)}
                  style={{ background:selMach===m.id?"var(--green)":"var(--surface2)", border:`1px solid ${selMach===m.id?"var(--green)":"var(--border)"}`, borderRadius:8, padding:"8px 16px", color:selMach===m.id?"white":"var(--text)", fontFamily:"'DM Sans'", fontSize:14, fontWeight:500, cursor:"pointer", transition:"all 0.15s" }}>
                  {m.name}
                </button>
              ))}
            </div>
          </div>
          {machine && (
            <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, overflow:"hidden" }}>
              <div style={{ padding:"12px 16px", borderBottom:"1px solid var(--border)", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
                <div>
                  <div style={{ fontFamily:"'Bebas Neue'", fontSize:17, color:"var(--green)", letterSpacing:2 }}>{machine.name}</div>
                  <div style={{ color:"var(--muted)", fontSize:12 }}>{assigned.length===0?"Sin asignación → muestra todos":`${assigned.length} insumo${assigned.length>1?"s":""} asignado${assigned.length>1?"s":""}`}</div>
                </div>
                <div style={{ display:"flex", gap:6 }}>
                  <button onClick={selAll} style={{ background:"none", border:"1px solid var(--border)", borderRadius:6, padding:"4px 10px", color:"var(--muted)", cursor:"pointer", fontSize:12 }}>Todos</button>
                  <button onClick={clrAll} style={{ background:"none", border:"1px solid var(--border)", borderRadius:6, padding:"4px 10px", color:"var(--muted)", cursor:"pointer", fontSize:12 }}>Ninguno</button>
                </div>
              </div>
              {insumos.map((ins, idx) => {
                const checked = assigned.includes(ins.id);
                return (
                  <div key={ins.id} onClick={() => toggle(ins.id)}
                    style={{ display:"flex", alignItems:"center", gap:12, padding:"11px 16px", cursor:"pointer", borderBottom:idx<insumos.length-1?"1px solid var(--border)":"none", background:checked?"var(--green-bg)":"transparent", transition:"background 0.15s" }}
                    onMouseEnter={e=>e.currentTarget.style.background=checked?"#dcfce7":"var(--surface2)"}
                    onMouseLeave={e=>e.currentTarget.style.background=checked?"var(--green-bg)":"transparent"}
                  >
                    <div style={{ width:22, height:22, borderRadius:6, border:`2px solid ${checked?"var(--green)":"var(--border)"}`, background:checked?"var(--green)":"transparent", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, transition:"all 0.15s" }}>
                      {checked && <span style={{ fontSize:13, color:"white", fontWeight:700 }}>✓</span>}
                    </div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontFamily:"'JetBrains Mono'", fontSize:12, color:checked?"var(--green)":"var(--muted)" }}>{ins.code}</div>
                      <div style={{ color:"var(--text)", fontSize:14 }}>{ins.desc}</div>
                    </div>
                  </div>
                );
              })}
              {assigned.length===0 && <div style={{ padding:"10px 16px", color:"var(--muted)", fontSize:12, background:"var(--surface2)", borderTop:"1px solid var(--border)" }}>ℹ️ Sin selección, el puesto verá todos los insumos.</div>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// ADMIN PANEL (Pañol)
// ════════════════════════════════════════════════════════════════════
function AdminPanel({ machines, setMachines, insumos, setInsumos }) {
  const [tab, setTab]           = useState("maquinas");
  const [newMachine, setNewMachine] = useState("");
  const [newIns, setNewIns]     = useState({ code:"", desc:"" });
  const [selQR, setSelQR]       = useState(machines[0]?.name || "");
  const [qrReady, setQrReady]   = useState(false);

  useEffect(() => {
    if (tab!=="qr"||!selQR) return;
    setQrReady(false);
    const container = document.getElementById("qr-box");
    if (!container) return;
    container.innerHTML = "";
    const url = `${window.location.origin}${window.location.pathname}?maquina=${encodeURIComponent(selQR)}`;
    const gen = () => { new window.QRCode(container, { text:url, width:200, height:200, colorDark:"#0f1f0f", colorLight:"#ffffff" }); setQrReady(true); };
    if (window.QRCode) gen();
    else { const s=document.createElement("script"); s.src=QR_CDN; s.onload=gen; document.head.appendChild(s); }
  }, [tab, selQR]);

  const addMachine = () => { if (!newMachine.trim()) return; setMachines(p=>[...p,{id:`m${Date.now()}`,name:newMachine.trim()}]); setNewMachine(""); };
  const remMachine = id => setMachines(p=>p.filter(m=>m.id!==id));
  const addIns     = () => { if (!newIns.code.trim()||!newIns.desc.trim()) return; setInsumos(p=>[...p,{id:`i${Date.now()}`,...newIns}]); setNewIns({code:"",desc:""}); };
  const remIns     = id => setInsumos(p=>p.filter(i=>i.id!==id));

  return (
    <div>
      <div style={{ display:"flex", gap:6, marginBottom:16 }}>
        {[["maquinas","🔧 Máquinas"],["insumos","📦 Insumos"],["qr","⬛ QR"]].map(([key,lbl]) => (
          <button key={key} onClick={() => setTab(key)}
            style={{ flex:1, background:tab===key?"var(--surface2)":"var(--surface)", border:`1px solid ${tab===key?"var(--green)":"var(--border)"}`, borderRadius:10, padding:"10px 4px", color:tab===key?"var(--text)":"var(--muted)", fontFamily:"'DM Sans'", fontSize:13, fontWeight:500, cursor:"pointer" }}>
            {lbl}
          </button>
        ))}
      </div>

      {tab==="maquinas" && (
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, padding:"1.25rem", display:"flex", gap:8 }}>
            <input value={newMachine} onChange={e=>setNewMachine(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addMachine()} placeholder="Nombre de nueva máquina..."
              style={{ flex:1, background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:8, padding:"10px 14px", color:"var(--text)", fontFamily:"'DM Sans'", fontSize:14, outline:"none" }} />
            <button onClick={addMachine} style={{ background:"var(--green)", border:"none", borderRadius:8, padding:"10px 18px", fontFamily:"'Bebas Neue'", fontSize:16, cursor:"pointer", color:"white", letterSpacing:1 }}>+ AGREGAR</button>
          </div>
          {machines.map(m => (
            <div key={m.id} style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:12, padding:"12px 16px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <span style={{ color:"var(--text)", fontSize:15 }}>🔧 {m.name}</span>
              <button onClick={()=>remMachine(m.id)} style={{ background:"none", border:"1px solid #EF444466", borderRadius:6, padding:"5px 12px", color:"#EF4444", cursor:"pointer", fontSize:12 }}>Eliminar</button>
            </div>
          ))}
        </div>
      )}

      {tab==="insumos" && (
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, padding:"1.25rem", display:"flex", flexDirection:"column", gap:8 }}>
            <input value={newIns.code} onChange={e=>setNewIns(p=>({...p,code:e.target.value.toUpperCase()}))} placeholder="Código (Ej: BDMT040808)"
              style={{ background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:8, padding:"10px 14px", color:"var(--text)", fontFamily:"'JetBrains Mono'", fontSize:13, outline:"none" }} />
            <input value={newIns.desc} onChange={e=>setNewIns(p=>({...p,desc:e.target.value}))} placeholder="Descripción del inserto"
              style={{ background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:8, padding:"10px 14px", color:"var(--text)", fontFamily:"'DM Sans'", fontSize:14, outline:"none" }} />
            <button onClick={addIns} style={{ background:"var(--green)", border:"none", borderRadius:8, padding:"10px", fontFamily:"'Bebas Neue'", fontSize:16, cursor:"pointer", color:"white", letterSpacing:1 }}>+ AGREGAR INSUMO</button>
          </div>
          {insumos.map(i => (
            <div key={i.id} style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:12, padding:"12px 16px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <div>
                <div style={{ fontFamily:"'JetBrains Mono'", fontSize:12, color:"var(--green)" }}>{i.code}</div>
                <div style={{ color:"var(--text)", fontSize:14, marginTop:2 }}>{i.desc}</div>
              </div>
              <button onClick={()=>remIns(i.id)} style={{ background:"none", border:"1px solid #EF444466", borderRadius:6, padding:"5px 12px", color:"#EF4444", cursor:"pointer", fontSize:12 }}>Eliminar</button>
            </div>
          ))}
        </div>
      )}

      {tab==="qr" && (
        <div style={{ background:"var(--surface)", border:"1px solid var(--border)", borderRadius:16, padding:"1.75rem" }}>
          <p style={{ color:"var(--muted)", fontSize:13, marginBottom:14 }}>Seleccioná una máquina, generá el QR e imprimilo para pegarlo en el puesto.</p>
          <select value={selQR} onChange={e=>setSelQR(e.target.value)}
            style={{ width:"100%", background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, padding:"12px 16px", color:"var(--text)", fontFamily:"'DM Sans'", fontSize:15, marginBottom:20, outline:"none" }}>
            {machines.map(m=><option key={m.id} value={m.name}>{m.name}</option>)}
          </select>
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:16 }}>
            <div style={{ background:"var(--surface2)", border:"2px solid var(--green)", padding:16, borderRadius:14, minWidth:232, minHeight:232, display:"flex", alignItems:"center", justifyContent:"center" }}>
              <div id="qr-box"/>
            </div>
            {qrReady && (
              <>
                <div style={{ textAlign:"center" }}>
                  <div style={{ fontFamily:"'Bebas Neue'", fontSize:20, color:"var(--text)", letterSpacing:2 }}>{selQR}</div>
                  <div style={{ color:"var(--muted)", fontSize:12, marginTop:4 }}>Escaneá para hacer un pedido</div>
                </div>
                <button onClick={()=>window.print()} style={{ background:"var(--surface2)", border:"1px solid var(--border)", borderRadius:10, padding:"10px 28px", color:"var(--text)", cursor:"pointer", fontFamily:"'DM Sans'", fontSize:14 }}>🖨️ Imprimir QR</button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
