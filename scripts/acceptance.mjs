// Run only on an initialized, empty demonstration database.
// Output is a JSON report, including actual HTTP responses, even on failure.
import assert from 'node:assert/strict';
const base = (process.env.SLOTLY_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const tokens = {A:'slotly_demo_token_a', B:'slotly_demo_token_b'};
const report = {startedAt:new Date().toISOString(),baseUrl:base,checks:[],requests:[],passed:false};
let current;
async function request(tenant, method, path, body){
  const headers = {Authorization:`Bearer ${tokens[tenant] || 'invalid_demo_token'}`};
  if(body) headers['Content-Type']='application/json';
  const res = await fetch(base+path,{method,headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});
  const raw = await res.text(); let data;
  try {data=JSON.parse(raw);} catch {data=raw;}
  const entry={check:current?.name || 'Preflight',tenant,method,path,...(body?{body}:{}),status:res.status,response:data};
  report.requests.push(entry);return entry;
}
async function check(name,startingConditions,action,expected,fn){
  current={name,startingConditions,action,expected,status:'FAIL'};report.checks.push(current);
  try{current.actual=await fn();current.status='PASS';}catch(e){current.actual=e.message;throw e;}finally{current=null;}
}
const booking=(tenant,n)=>({customerName:`PW56 ${tenant} Customer ${n}`,service:'Consultation',date:'2027-01-15'});
async function create(t,n){const r=await request(t,'POST','/api/bookings',booking(t,n));assert.equal(r.status,201);assert.equal(r.response.customerName,booking(t,n).customerName);return r.response;}
async function list(t){const r=await request(t,'GET','/api/bookings');assert.equal(r.status,200);assert.ok(Array.isArray(r.response));return r.response;}
async function read(t,id){return request(t,'GET',`/api/bookings/${id}`);}
try{
  const a=await request('A','GET','/api/tenant'),b=await request('B','GET','/api/tenant');
  assert.equal(a.status,200);assert.equal(b.status,200);assert.equal(a.response.plan,'Free');assert.equal(a.response.limit,3);assert.equal(b.response.plan,'Pro');assert.equal(b.response.limit,10);
  assert.equal((await list('A')).length,0,'Client A must have zero records; use a clean test database.');
  assert.equal((await list('B')).length,0,'Client B must have zero records; use a clean test database.');
  let originalA,originalB;
  await check('Normal use','Both demo tenants have empty booking lists.','A and B each create, list and read one record.','201 on create, 200 on own list/read; each list contains exactly its own record.',async()=>{
    originalA=await create('A',1);originalB=await create('B',1);assert.notEqual(originalA.id,originalB.id);assert.notEqual(originalA.tenantId,originalB.tenantId);
    assert.deepEqual(await list('A'),[originalA]);assert.deepEqual(await list('B'),[originalB]);
    const ar=await read('A',originalA.id),br=await read('B',originalB.id);assert.equal(ar.status,200);assert.equal(br.status,200);assert.deepEqual(ar.response,originalA);assert.deepEqual(br.response,originalB);
    return {clientA:originalA.id,clientB:originalB.id,ownRecordsVerified:true};
  });
  await check('Tenant isolation','B owns an existing booking created by the normal-use check.','A requests and tries to delete B’s booking; B reads it again.','A receives 404 for both operations; B receives 200 and the complete original record is unchanged.',async()=>{
    const before=await read('B',originalB.id);assert.equal(before.status,200);assert.deepEqual(before.response,originalB);
    const denied=await read('A',originalB.id);assert.equal(denied.status,404);assert.deepEqual(denied.response,{error:'Not found'});
    const deletion=await request('A','DELETE',`/api/bookings/${originalB.id}`);assert.equal(deletion.status,404);assert.deepEqual(deletion.response,{error:'Not found'});
    const after=await read('B',originalB.id);assert.equal(after.status,200);assert.deepEqual(after.response,originalB);assert.deepEqual(await list('B'),[originalB]);
    return {foreignReadStatus:denied.status,foreignDeleteStatus:deletion.status,ownerReadStatus:after.status,unchanged:true};
  });
  await check('Plan limit','A and B each have one booking; A limit is 3 and B limit is 10.','Create bookings 2 and 3 for A, attempt booking 4; create bookings 2, 3 and 4 for B.','A’s fourth attempt returns 403 BOOKING_LIMIT_REACHED, A stays at 3; B succeeds at 4.',async()=>{
    await create('A',2);await create('A',3);const before=await list('A');assert.equal(before.length,3);
    const denied=await request('A','POST','/api/bookings',booking('A',4));assert.equal(denied.status,403);assert.equal(denied.response.error,'BOOKING_LIMIT_REACHED');assert.equal(denied.response.current,3);assert.equal(denied.response.limit,3);assert.deepEqual(await list('A'),before);
    await create('B',2);await create('B',3);const fourth=await create('B',4);const bList=await list('B');assert.equal(bList.length,4);assert.ok(bList.some(x=>x.id===fourth.id));
    return {freeStatus:denied.status,freeCount:3,proFourthStatus:201,proCount:4};
  });
  await check('Invalid credentials and input','Demo tenants are initialized.','Request records with an invalid token and submit an invalid date as B.','401 for invalid token; 400 for invalid date; B remains at four records.',async()=>{
    const denied=await request('invalid','GET','/api/bookings');assert.equal(denied.status,401);const before=await list('B');const invalid=await request('B','POST','/api/bookings',{...booking('B',5),date:'2027-02-30'});assert.equal(invalid.status,400);assert.deepEqual(await list('B'),before);return {invalidTokenStatus:denied.status,invalidDateStatus:invalid.status,unchanged:true};
  });
  report.passed=true;
}catch(e){report.error=e.message;process.exitCode=1;}
finally{report.finishedAt=new Date().toISOString();console.log(JSON.stringify(report,null,2));}
