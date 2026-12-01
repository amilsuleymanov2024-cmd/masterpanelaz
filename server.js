require("dotenv").config();
const express = require("express");
const session = require("express-session");
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const path = require("path");

const app = express();
const db = new Database("master-panel-az.db");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 email TEXT UNIQUE NOT NULL,
 password_hash TEXT NOT NULL,
 balance REAL NOT NULL DEFAULT 0,
 is_admin INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS orders (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 user_id INTEGER NOT NULL,
 supplier_order TEXT,
 service_id TEXT NOT NULL,
 link TEXT NOT NULL,
 quantity INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'Pending',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(session({
 secret: process.env.SESSION_SECRET || "development-secret-change-before-launch",
 resave: false,
 saveUninitialized: false,
 cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" }
}));
app.use(express.static(path.join(__dirname, "..", "public")));

function me(req) {
 if (!req.session.userId) return null;
 return db.prepare("SELECT id,email,balance,is_admin FROM users WHERE id=?").get(req.session.userId);
}
function signedIn(req,res,next) {
 if (!me(req)) return res.status(401).json({error:"Əvvəlcə hesabınıza daxil olun"});
 next();
}
function adminOnly(req,res,next) {
 const user=me(req);
 if (!user || !user.is_admin) return res.status(403).json({error:"Admin icazəsi tələb olunur"});
 next();
}
async function supplierCall(params) {
 const apiUrl=process.env.SUPPLIER_API_URL;
 const apiKey=process.env.SUPPLIER_API_KEY;
 if (!apiUrl || !apiKey) throw new Error("API məlumatları qurulmayıb");
 const body=new URLSearchParams({key:apiKey,...params});
 const response=await fetch(apiUrl,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});
 if (!response.ok) throw new Error("Təchizatçı API xətası");
 return response.json();
}

app.post("/api/register",(req,res)=>{
 const email=String(req.body.email||"").trim().toLowerCase();
 const password=String(req.body.password||"");
 if (!email.includes("@") || password.length<10) return res.status(400).json({error:"Düzgün e-poçt və ən azı 10 simvolluq şifrə daxil edin"});
 try {
  const result=db.prepare("INSERT INTO users(email,password_hash) VALUES(?,?)").run(email,bcrypt.hashSync(password,12));
  req.session.userId=result.lastInsertRowid;
  res.json({user:me(req)});
 } catch { res.status(409).json({error:"Bu e-poçt artıq qeydiyyatdan keçib"}); }
});
app.post("/api/login",(req,res)=>{
 const email=String(req.body.email||"").trim().toLowerCase();
 const user=db.prepare("SELECT * FROM users WHERE email=?").get(email);
 if (!user || !bcrypt.compareSync(String(req.body.password||""),user.password_hash)) return res.status(401).json({error:"E-poçt və ya şifrə yanlışdır"});
 req.session.userId=user.id; res.json({user:me(req)});
});
app.post("/api/logout",(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get("/api/me",(req,res)=>res.json({user:me(req)}));
app.get("/api/services",async(req,res)=>{
 try {
  const data=await supplierCall({action:"services"});
  const fx=Number(process.env.USD_TO_AZN||1.70);
  const margin=Number(process.env.PROFIT_MARGIN||0.30);
  const services=Array.isArray(data) ? data.map(s=>({...s,customer_rate_azn:Number(s.rate)*fx*(1+margin)})) : [];
  res.json({services});
 } catch(e) { res.status(503).json({error:"Xidmətlər alınmadı. API məlumatlarını və services metodunu yoxlayın."}); }
});
app.post("/api/orders",signedIn,async(req,res)=>{
 const service=String(req.body.service||"");
 const link=String(req.body.link||"");
 const quantity=Number(req.body.quantity);
 if (!service || !/^https?:\/\//i.test(link) || !Number.isInteger(quantity) || quantity<1) return res.status(400).json({error:"Xidmət, düzgün link və miqdar daxil edin"});
 try {
  const result=await supplierCall({action:"add",service,link,quantity:String(quantity)});
  if (!result.order) return res.status(502).json({error:"Təchizatçı sifarişi təsdiqləmədi"});
  const saved=db.prepare("INSERT INTO orders(user_id,supplier_order,service_id,link,quantity,status) VALUES(?,?,?,?,?,?)")
   .run(me(req).id,String(result.order),service,link,quantity,"Təchizatçıya göndərildi");
  res.json({id:saved.lastInsertRowid,supplier_order:result.order});
 } catch { res.status(502).json({error:"Sifariş göndərilmədi; API-ni yoxlayın"}); }
});
app.get("/api/orders",signedIn,(req,res)=>{
 res.json({orders:db.prepare("SELECT * FROM orders WHERE user_id=? ORDER BY id DESC").all(me(req).id)});
});
app.post("/api/admin/balance",signedIn,adminOnly,(req,res)=>{
 const email=String(req.body.email||"").trim().toLowerCase();
 const amount=Number(req.body.amount);
 if (!Number.isFinite(amount)||amount===0) return res.status(400).json({error:"Məbləğ sıfırdan fərqli olmalıdır"});
 const user=db.prepare("SELECT id FROM users WHERE email=?").get(email);
 if (!user) return res.status(404).json({error:"Müştəri tapılmadı"});
 db.prepare("UPDATE users SET balance=balance+? WHERE id=?").run(amount,user.id);
 res.json({ok:true});
});
const adminEmail=(process.env.ADMIN_EMAIL||"masteraz@gmail.com").toLowerCase();
if (process.env.ADMIN_PASSWORD_HASH && !db.prepare("SELECT id FROM users WHERE email=?").get(adminEmail)) {
 db.prepare("INSERT INTO users(email,password_hash,is_admin) VALUES(?,?,1)").run(adminEmail,process.env.ADMIN_PASSWORD_HASH);
}
const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log(`MASTER PANEL AZ server started on port ${port}`));
