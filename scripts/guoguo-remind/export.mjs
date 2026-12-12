// 一次性匯出：瓶餵紀錄（時間、ml、類型）與睡眠起訖，供奶量趨勢分析；輸出檔在工作流程中加密後才上傳
import admin from 'firebase-admin';
import fs from 'fs';
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
const db = admin.firestore();
const out = [];
for (const ref of await db.collection('families').listDocuments()) {
  const s = await ref.collection('logs').get();
  s.docs.forEach(d => { const x = d.data(); if (['bmilk', 'formula', 'breast', 'sleep', 'event', 'sick', 'med'].includes(x.type)) out.push({ ty: x.type, t: x.t, end: x.end || null, ml: x.ml || null, bgy: x.bgy || null, what: x.what || null, tags: x.tags || null }); });
  const b = (await ref.collection('meta').doc('baby').get()).data() || {};
  out.push({ baby: { birth: b.birth || null, ga: b.ga || null } });
}
fs.writeFileSync('data.json', JSON.stringify(out));
console.log('rows', out.length);
