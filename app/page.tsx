 "use client";
import {useEffect,useState} from "react";
type Booking={id:number;customerName:string;service:string;date:string;status:string};
type Tenant={name:string;plan:string;limit:number};
export default function Home(){
 const [token,setToken]=useState("slotly_demo_token_a"),[tenant,setTenant]=useState<Tenant|null>(null),[rows,setRows]=useState<Booking[]>([]),[name,setName]=useState(""),[service,setService]=useState("Consultation"),[date,setDate]=useState("2026-12-01"),[msg,setMsg]=useState("");
 async function refresh(t=token){const headers={Authorization:"Bearer "+t};const r=await fetch("/api/tenant",{headers});if(!r.ok){setTenant(null);setRows([]);return}setTenant(await r.json());const b=await fetch("/api/bookings",{headers});setRows(b.ok?await b.json():[])}
 useEffect(()=>{refresh()},[]);
 async function create(){setMsg("");const r=await fetch("/api/bookings",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({customerName:name,service,date})});const j=await r.json();setMsg(r.ok?"Booking created.":`${r.status}: ${j.message||j.error}`);if(r.ok){setName("");refresh()}}
 async function remove(id:number){const r=await fetch(`/api/bookings/${id}`,{method:"DELETE",headers:{Authorization:"Bearer "+token}});setMsg(r.ok?"Booking deleted.":"Request denied.");refresh()}
 async function switchTenant(t:string){setToken(t);setMsg("");await refresh(t)}
 return <main className="wrap"><header className="header"><div><div className="logo">Slotly</div><div className="muted">Multi-tenant booking SaaS demo</div></div><div className="row"><button className="secondary" onClick={()=>switchTenant("slotly_demo_token_a")}>Client A</button><button className="secondary" onClick={()=>switchTenant("slotly_demo_token_b")}>Client B</button></div></header>
 {!tenant?<div className="card">Database not seeded yet. See README for setup.</div>:<>
 <section className="grid"><div className="card"><span className="muted">Organization</span><div className="stat">{tenant.name}</div></div><div className="card"><span className="muted">Plan</span><div className="stat">{tenant.plan}</div></div><div className="card"><span className="muted">Bookings used</span><div className="stat">{rows.length} / {tenant.limit}</div></div></section>
 <section className="card"><h2>Create booking</h2><div className="grid"><div><label>Customer name</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="Synthetic customer"/></div><div><label>Service</label><input value={service} onChange={e=>setService(e.target.value)}/></div><div><label>Date</label><input value={date} onChange={e=>setDate(e.target.value)} type="date"/></div></div><button onClick={create} disabled={!name.trim()}>Create booking</button>{msg&&<div className="message">{msg}</div>}</section>
 <section className="card"><h2>Your bookings</h2>{rows.length===0?<p className="muted">No bookings yet.</p>:<table><thead><tr><th>ID</th><th>Customer</th><th>Service</th><th>Date</th><th>Status</th><th></th></tr></thead><tbody>{rows.map(b=><tr key={b.id}><td>{b.id}</td><td>{b.customerName}</td><td>{b.service}</td><td>{b.date}</td><td><span className="badge">{b.status}</span></td><td><button className="secondary" onClick={()=>remove(b.id)}>Delete</button></td></tr>)}</tbody></table>}</section>
 <section className="card"><h3>Demo identity</h3><p className="muted">Authenticated via server-side bearer token. UI buttons select demo credentials.</p><code>{token}</code></section></>}</main>
}
