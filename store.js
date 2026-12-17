/*
 * store.js: one data layer for both pages.
 *   - Firebase (Auth + Firestore with offline cache) when shared.js has your config.
 *   - DEMO mode otherwise: sample data in this browser's localStorage, no sign-in.
 *
 * Data model (Firestore):
 *   users/{uid}                    { name, username, email, role: "admin", active }   office admins
 *   trucks/{code}                  { code, nickname, plates[] }  e.g. W99 = "White 99", plate X78446
 *   manifests/{id}                 one delivery run for a truck:
 *                                  { title, date, truck, driverIds[], driverNames[], status, stops[], stopsDone{}, createdAt, updatedAt }
 *                                  each stop: { id, name, license, address, manifestNo, invoiceNo, packages[{ tag, item, qty, uom, batch, box }] }
 *   manifests/{id}/scans/{autoId}  { tag, stopId, result, at, via, driverId, driverName, otherStopId?, raw? }
 *                                  stopId "load" = a load-check scan at the dock; stopsDone.load = load check finished
 *   trucks/_drivers                { names[] }         the "Who are you?" list (kept beside the trucks; not a truck)
 *   trucks/_removed                { items{} }         removed trucks, so the office can add them back
 * Drivers have no accounts: phones sign in invisibly (Anonymous) and drivers pick their name and truck.
 */
import { firebaseConfig, DEMO, uid, adminEmail, whoKey } from "./shared.js";

export const FB_VERSION = "10.12.2";
const FB = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;

export function createStore(role) { return DEMO ? demoStore(role) : firebaseStore(); }

/* ============================== Firebase ============================== */
async function firebaseStore() {
  const [appM, A, F] = await Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-auth.js"), import(FB + "firebase-firestore.js")]);
  const app = appM.initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  let db;
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch (e) { console.warn("Offline cache unavailable, using memory only", e); db = F.getFirestore(app); }
  const list = s => s.docs.map(d => ({ id: d.id, ...d.data(), _pending: d.metadata.hasPendingWrites }));
  const one = s => (s.exists() ? { id: s.id, ...s.data() } : null);
  return {
    demo: false,
    onUser: cb => A.onAuthStateChanged(auth, cb),
    signIn: (email, pw) => A.signInWithEmailAndPassword(auth, email.trim(), pw),
    signOut: () => A.signOut(auth),
    resetPassword: email => A.sendPasswordResetEmail(auth, email.trim()),
    watchProfile: (id, cb, err) => F.onSnapshot(F.doc(db, "users", id), s => cb(one(s)), err),

    // ---- phones: an invisible anonymous sign-in ----
    async ready() {
      await auth.authStateReady();
      if (!auth.currentUser) { try { await A.signInAnonymously(auth); } catch (e) { console.warn("anonymous sign-in unavailable", e.code || e); } }
      return auth.currentUser;
    },
    // An office admin (signed in on admin.html in this browser) can drive too, as themselves.
    async myAdmin() {
      const u = auth.currentUser; if (!u || u.isAnonymous) return null;
      try { const s = await F.getDoc(F.doc(db, "users", u.uid)); const p = s.exists() ? s.data() : null;
        return p && p.role === "admin" && p.name ? { who: whoKey(p.name), name: p.name, admin: true } : null; } catch (e) { return null; }
    },
    watchDriverNames: (cb, err) => F.onSnapshot(F.doc(db, "trucks", "_drivers"), s => cb(s.exists() ? (s.data().names || []) : null), err),

    // driver: no account, just a truck name
    watchTruckRuns: (truck, cb, err) => F.onSnapshot(F.query(F.collection(db, "manifests"), F.where("truck", "==", truck)), s => cb(list(s)), err),
    watchMyManifests: (id, cb, err) => F.onSnapshot(F.query(F.collection(db, "manifests"), F.where("driverIds", "array-contains", id)), s => cb(list(s)), err),
    watchManifest: (id, cb, err) => F.onSnapshot(F.doc(db, "manifests", id), { includeMetadataChanges: false }, s => cb(one(s), s.metadata.fromCache), err),
    watchScans: (mid, cb, err) => F.onSnapshot(F.collection(db, "manifests", mid, "scans"), { includeMetadataChanges: true }, s => {
      const l = list(s).sort((a, b) => (a.at || 0) - (b.at || 0));
      cb(l, l.filter(x => x._pending).length);
    }, err),
    // Writes are not awaited: offline they wait in the phone's cache and upload when a connection comes back.
    addScan: (mid, scan) => { F.addDoc(F.collection(db, "manifests", mid, "scans"), { ...scan, syncedAt: F.serverTimestamp() }).catch(e => console.warn("scan upload failed", e)); },
    setStopDone: (mid, stopId, info, status) => {
      F.updateDoc(F.doc(db, "manifests", mid), { [`stopsDone.${stopId}`]: info, status, updatedAt: Date.now() }).catch(e => console.warn(e));
    },

    // office
    watchTrucks: (cb, err) => F.onSnapshot(F.collection(db, "trucks"), s => cb(list(s)), err),
    removePlate: (code, plate) => F.updateDoc(F.doc(db, "trucks", code), { plates: F.arrayRemove(plate), updatedAt: Date.now() }),
    saveTruck: (code, { plate, nickname, crew }) => F.setDoc(F.doc(db, "trucks", code), {
      code, ...(nickname ? { nickname } : {}), ...(plate ? { plates: F.arrayUnion(plate) } : {}), ...(crew && crew.length ? { crew } : {}), updatedAt: Date.now() }, { merge: true }),
    // Removing a truck keeps a copy in trucks/_removed so the office can add it back later.
    async removeTruck(code) {
      const ref = F.doc(db, "trucks", code), snap = await F.getDoc(ref);
      if (snap.exists()) await F.setDoc(F.doc(db, "trucks", "_removed"), { items: { [code]: { ...snap.data(), removedAt: Date.now() } } }, { merge: true });
      await F.deleteDoc(ref);
    },
    async restoreTruck(code, data) {
      const { removedAt, ...rest } = data || {};
      await F.setDoc(F.doc(db, "trucks", code), { ...rest, code, updatedAt: Date.now() }, { merge: true });
      await F.updateDoc(F.doc(db, "trucks", "_removed"), { [`items.${code}`]: F.deleteField() }).catch(() => {});
    },
    watchAdmins: (cb, err) => F.onSnapshot(F.query(F.collection(db, "users"), F.where("role", "==", "admin")), s => cb(list(s)), err),
    // A new office admin: username + password, made with a throwaway Firebase app so you stay signed in.
    async addAdmin({ name, username, password }) {
      const sec = appM.initializeApp(firebaseConfig, "add-admin-" + Date.now());
      try {
        const secAuth = A.initializeAuth(sec, { persistence: A.inMemoryPersistence });
        let cred;
        try { cred = await A.createUserWithEmailAndPassword(secAuth, adminEmail(username), password); }
        catch (e) {   // a removed admin being added back: same username + their old password restores them
          if (e.code !== "auth/email-already-in-use") throw e;
          try { cred = await A.signInWithEmailAndPassword(secAuth, adminEmail(username), password); }
          catch (e2) { const x = new Error("That username is already taken (or it's a removed admin and the password doesn't match their old one)."); x.code = "taken"; throw x; }
        }
        await F.setDoc(F.doc(db, "users", cred.user.uid), { name, username, email: adminEmail(username), role: "admin", active: true, createdAt: Date.now() });
        await A.signOut(secAuth);
      } finally { await appM.deleteApp(sec).catch(() => {}); }
    },
    // An admin changes their own password. (Firebase only allows it if they signed in recently.)
    changePassword: next => A.updatePassword(auth.currentUser, next),
    // Removing an admin takes away their office access (their old login no longer opens anything).
    removeAdmin: id => F.deleteDoc(F.doc(db, "users", id)),
    // ---- office: the driver name list ----
    setDriverNames: names => F.setDoc(F.doc(db, "trucks", "_drivers"), { names, updatedAt: Date.now() }),
    addDriverNames: names => F.setDoc(F.doc(db, "trucks", "_drivers"), { names: F.arrayUnion(...names), updatedAt: Date.now() }, { merge: true }),
    watchAllManifests: (cb, err) => F.onSnapshot(F.query(F.collection(db, "manifests"), F.orderBy("createdAt", "desc"), F.limit(300)), s => cb(list(s)), err),
    async saveManifest(m) { const r = await F.addDoc(F.collection(db, "manifests"), m); return r.id; },
    updateManifest: (id, patch) => F.updateDoc(F.doc(db, "manifests", id), { ...patch, updatedAt: Date.now() }),
    async deleteManifest(id) {
      const s = await F.getDocs(F.collection(db, "manifests", id, "scans"));
      for (let i = 0; i < s.docs.length; i += 400) {
        const b = F.writeBatch(db); s.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit();
      }
      await F.deleteDoc(F.doc(db, "manifests", id));
    },

    // Route Board (office only): buyers/{license} profiles (buyers/_start = where trucks leave from) and planned stops.
    watchBuyers: (cb, err) => F.onSnapshot(F.collection(db, "buyers"), s => cb(list(s)), err),
    saveBuyer: (id, data) => F.setDoc(F.doc(db, "buyers", id), { ...data, updatedAt: Date.now() }, { merge: true }),
    watchRouteStops: (cb, err) => F.onSnapshot(F.query(F.collection(db, "routeStops"), F.where("createdAt", ">=", Date.now() - 90 * 864e5)), s => cb(list(s)), err),
    async addRouteStop(d) { const r = await F.addDoc(F.collection(db, "routeStops"), { ...d, createdAt: Date.now(), updatedAt: Date.now() }); return r.id; },
    updateRouteStop: (id, patch) => F.updateDoc(F.doc(db, "routeStops", id), { ...patch, updatedAt: Date.now() }),
    deleteRouteStop: id => F.deleteDoc(F.doc(db, "routeStops", id)),
    restoreRouteStop: (id, d) => F.setDoc(F.doc(db, "routeStops", id), d),   // Undo: put a card back exactly as it was
  };
}

/* ============================== Demo (this browser only) ============================== */
const KEY = "manifest-check-demo:v4";
function seed() {
  const t = n => "1A4FF01000000220000" + String(n).padStart(5, "0");
  const today = new Date(); const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return {
    users: {
      "demo-admin": { name: "Office", email: "office@demo", role: "admin", active: true },
      "demo-driver": { name: "Demo Driver", employeeId: "DEMO1", role: "driver", active: true, truck: "T1" },
      "demo-driver-2": { name: "Second Driver", employeeId: "DEMO2", role: "driver", active: true, truck: "T1" },
    },
    trucks: { T1: { code: "T1", nickname: "Demo Truck", plates: [], crew: [{ name: "Demo Driver" }, { name: "Second Driver" }] } },
    manifests: {
      "demo-1": {
        date: iso, truck: "T1", driverIds: ["demo-driver", "demo-driver-2"], driverNames: ["Demo Driver", "Second Driver"], status: "assigned",
        createdAt: Date.now(), updatedAt: Date.now(), stopsDone: {},
        stops: [
          { id: "s1", name: "Green Leaf Dispensary", license: "C10-0000123-LIC", address: "12 Main St, Springfield", manifestNo: "0004812337", invoiceNo: "1001", packages: [
            { tag: t(101), item: "Blue Dream Flower 3.5g", qty: "24", uom: "Each", batch: "BD-0921", box: "1" },
            { tag: t(102), item: "Sour Diesel Pre-Roll 1g", qty: "50", uom: "Each", batch: "SD-1003", box: "2" },
            { tag: t(103), item: "OG Kush Bulk Flower", qty: "453.6", uom: "Grams", batch: "OGK-0915", box: "3" },
          ] },
          { id: "s2", name: "Hilltop Wellness", license: "C10-0000456-LIC", address: "88 Ridge Rd, Shelbyville", manifestNo: "0004812338", invoiceNo: "1002", packages: [
            { tag: t(201), item: "Gelato Live Resin Cart 0.5g", qty: "30", uom: "Each", batch: "GL-0930", box: "1" },
            { tag: t(202), item: "Watermelon Gummies 100mg", qty: "40", uom: "Each", batch: "WG-1001", box: "2" },
          ] },
          { id: "s3", name: "Riverside Cannabis Co.", license: "C10-0000789-LIC", address: "4 Water St, Ogdenville", manifestNo: "0004812339", invoiceNo: "1003", packages: [
            { tag: t(301), item: "Wedding Cake Flower 7g", qty: "12", uom: "Each", batch: "WC-0918", box: "1" },
            { tag: t(302), item: "Mint Chocolate Bar 100mg", qty: "20", uom: "Each", batch: "MC-0925", box: "2" },
            { tag: t(303), item: "Shake Trim", qty: "2", uom: "Pounds", batch: "ST-0910", box: "3" },
          ] },
        ],
      },
    },
    scans: {},
  };
}
function demoStore(role) {
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
  let st = load() || seed();
  const subs = new Set();
  const notify = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} notify(); };
  addEventListener("storage", e => { if (e.key === KEY) { st = load() || seed(); notify(); } });
  const watch = fn => { subs.add(fn); fn(); return () => subs.delete(fn); };
  let me = "demo-admin";
  if (role !== "admin") { try { me = localStorage.getItem(KEY + ":as") || "demo-driver"; } catch (e) { me = "demo-driver"; } if (!st.users[me]) me = "demo-driver"; }
  const arr = (o, f = () => true) => Object.entries(o).map(([id, v]) => ({ id, ...v })).filter(f);
  return {
    demo: true,
    reset() { st = seed(); save(); },
    me: () => me,
    demoDrivers: () => arr(st.users, u => u.role === "driver"),
    actAs(id) { try { localStorage.setItem(KEY + ":as", id); } catch (e) {} location.replace(location.pathname); },
    onUser(cb) { setTimeout(() => cb({ uid: me, email: st.users[me].email }), 0); return () => {}; },
    signIn: async () => {}, signOut: async () => {}, resetPassword: async () => {},
    ready: async () => ({ uid: me }),
    watchDriverNames: cb => watch(() => cb(st.settings && st.settings.drivers ? st.settings.drivers.names : null)),
    async setDriverNames(names) { ((st.settings ||= {}).drivers = { names }); save(); },
    async addDriverNames(names) { const d = ((st.settings ||= {}).drivers ||= { names: [] }); for (const n of names) if (!d.names.includes(n)) d.names.push(n); save(); },
    watchProfile: (id, cb) => watch(() => cb(st.users[id] ? { id, ...st.users[id] } : null)),
    watchMyManifests: (id, cb) => watch(() => cb(arr(st.manifests, m => (m.driverIds || []).includes(id)))),
    watchTruckRuns: (truck, cb) => watch(() => cb(arr(st.manifests, m => m.truck === truck))),
    watchAdmins: cb => watch(() => cb(arr(st.users, u => u.role === "admin"))),
    removeAdmin: async id => { delete st.users[id]; save(); },
    changePassword: async () => {},
    myAdmin: async () => null,
    async addAdmin({ name, username }) { st.users[uid("u")] = { name, username, role: "admin", active: true, createdAt: Date.now() }; save(); },
    watchManifest: (id, cb) => watch(() => cb(st.manifests[id] ? { id, ...st.manifests[id] } : null, false)),
    watchScans: (mid, cb) => watch(() => cb([...(st.scans[mid] || [])], 0)),
    addScan(mid, scan) { (st.scans[mid] ||= []).push({ id: uid("c"), ...scan }); save(); },
    setStopDone(mid, stopId, info, status) {
      const m = st.manifests[mid]; if (!m) return;
      m.stopsDone = { ...(m.stopsDone || {}), [stopId]: info };
      if (!info) delete m.stopsDone[stopId];
      m.status = status; m.updatedAt = Date.now(); save();
    },
    watchTrucks: cb => watch(() => cb(arr(st.trucks || {}))),
    async saveTruck(code, { plate, nickname, crew }) {
      const t = ((st.trucks ||= {})[code] ||= { code, plates: [] });
      if (nickname) t.nickname = nickname; if (plate && !t.plates.includes(plate)) t.plates.push(plate); if (crew && crew.length) t.crew = crew; save();
    },
    async removeTruck(code) { delete (st.trucks || {})[code]; save(); },
    async removePlate(code, plate) { const t = (st.trucks || {})[code]; if (t) { t.plates = (t.plates || []).filter(x => x !== plate); save(); } },
    async restoreTruck(code, data) { (st.trucks ||= {})[code] = { ...(data || {}), code }; save(); },
    watchAllManifests: cb => watch(() => cb(arr(st.manifests).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)))),
    async saveManifest(m) { const id = uid("m"); st.manifests[id] = m; save(); return id; },
    async updateManifest(id, patch) { Object.assign(st.manifests[id], patch, { updatedAt: Date.now() }); save(); },
    async deleteManifest(id) { delete st.manifests[id]; delete st.scans[id]; save(); },
    watchBuyers: cb => watch(() => cb(arr(routes().buyers))),
    async saveBuyer(id, data) { const b = routes().buyers; b[id] = { ...(b[id] || {}), ...data, updatedAt: Date.now() }; save(); },
    watchRouteStops: cb => watch(() => cb(arr(routes().stops))),
    async addRouteStop(d) { const id = uid("r"); routes().stops[id] = { ...d, createdAt: Date.now(), updatedAt: Date.now() }; save(); return id; },
    async updateRouteStop(id, patch) { const x = routes().stops[id]; if (x) Object.assign(x, patch, { updatedAt: Date.now() }); save(); },
    async deleteRouteStop(id) { delete routes().stops[id]; save(); },
    async restoreRouteStop(id, d) { routes().stops[id] = { ...d }; save(); },
  };
  function routes() { return (st.routes ||= seedRoutes()); }
}
// Demo Route Board: made-up buyers in real Massachusetts towns, so the map has something to show.
function seedRoutes() {
  const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 1);   // this week's Tuesday
  const tue = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const B = [
    ["DEMO-NB1", "Harbor Light Cannabis", "120 Purchase St, New Bedford, MA 02740", 41.6362, -70.9342, "Call ahead", "Receiving 9 am to 3 pm"],
    ["DEMO-TA1", "Taunton Green Co.", "40 Broadway, Taunton, MA 02780", 41.9001, -71.0898, "", ""],
    ["DEMO-BR1", "Brockton Leaf", "200 Main St, Brockton, MA 02301", 42.0834, -71.0184, "Use the back lot gate", ""],
    ["DEMO-PL1", "Plymouth Rock Remedies", "10 Court St, Plymouth, MA 02360", 41.9584, -70.6673, "", "No Friday drops"],
    ["DEMO-AT1", "Attleboro Botanicals", "5 Park St, Attleboro, MA 02703", 41.9445, -71.2856, "", ""],
    ["DEMO-HY1", "Cape Shore Wellness", "15 Main St, Hyannis, MA 02601", 41.6525, -70.2881, "Dock 3 only", ""],
  ];
  const buyers = { _start: { name: "Fall River", address: "Fall River, MA", lat: 41.7015, lng: -71.155 } };
  const stops = {};
  B.forEach(([lic, name, address, lat, lng, driverNote, notes], i) => {
    buyers[lic] = { name, license: lic, address, lat, lng, geo: "ok", driverNote, notes };
    if (lic === "DEMO-NB1") Object.assign(buyers[lic], { recvDays: [2, 4], winFrom: "09:00", winTo: "15:00", callAhead: 15, contactName: "Dana", contactPhone: "508-555-0100",
      noDrivers: ["Sam Demo"], prefs: [{ text: "Bring the invoice inside", driver: true }, { text: "Slow to sign for transfers", driver: false }] });
    stops["demo-r" + i] = { buyerKey: lic, name, license: lic, address, invoiceNo: String(20418 + i * 4), day: i < 2 ? tue : "", truck: i < 2 ? "T1" : "", order: i, createdAt: Date.now() + i, updatedAt: Date.now() };
  });
  return { buyers, stops };
}
