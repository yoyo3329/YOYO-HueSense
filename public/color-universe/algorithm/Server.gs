/* Standalone GAS prototype. Run setup() once from the editor. */
const HS_DB_KEY='HUESENSE_ABC_V2_DB_ID';
function doGet(){return HtmlService.createHtmlOutputFromFile('Index').setTitle('HueSense｜ABC 配色問卷');}
function setup(){
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
  const props=PropertiesService.getScriptProperties();let id=props.getProperty(HS_DB_KEY);
  if(id){const old=SpreadsheetApp.openById(id);Logger.log(old.getUrl());return old.getUrl();}
  const ss=SpreadsheetApp.create('HueSense｜ABC 配色搜尋 v2（與 GAS 程式連動）');
  const tables=[['quiz_question',HS_SEED.questions],['quiz_option',HS_SEED.options],['semantic',HS_SEED.terms],['comparison',HS_SEED.pairs],['stimulus_color',HS_SEED.colors],['palette_seed',HS_PALETTE_SEEDS.map(p=>({id:p.id,source:p.source,name:p.name,hex1:p.colors[0],hex2:p.colors[1],hex3:p.colors[2],hex4:p.colors[3],hex5:p.colors[4]}))]];
  tables.forEach(([name,rows],i)=>{const sh=i===0?ss.getSheets()[0].setName(name):ss.insertSheet(name);const keys=Object.keys(rows[0]);sh.getRange(1,1,rows.length+1,keys.length).setValues([keys,...rows.map(r=>keys.map(k=>r[k]??''))]);format_(sh,keys.length);});
  const sh=ss.insertSheet('quiz_session');const header=['session_id','created_at','version','ab_json','trial_json','response_json','calibration_json','shortlist_json','search_json','status'];sh.getRange(1,1,1,header.length).setValues([header]);format_(sh,header.length);
  const meta=ss.insertSheet('meta');meta.getRange(1,1,3,2).setValues([['key','value'],['version',HS_SEED.version],['note','Seed.gs 為版本化演算設定，試算表為資料鏡像與作答儲存；變更種子需同步程式。']]);format_(meta,2);
  props.setProperty(HS_DB_KEY,ss.getId());Logger.log(ss.getUrl());return ss.getUrl();
 }finally{lock.releaseLock();}
}
function format_(sh,n){sh.setFrozenRows(1);sh.getRange(1,1,1,n).setBackground('#3D5A73').setFontColor('#FFFFFF').setFontWeight('bold');sh.setColumnWidths(1,n,160);}
function connectionStatus(){try{const id=PropertiesService.getScriptProperties().getProperty(HS_DB_KEY);if(!id)return {connected:false,message:'尚未執行 setup'};const ss=SpreadsheetApp.openById(id);return {connected:!!ss.getSheetByName('quiz_session'),message:'資料庫已連線',version:HS_SEED.version};}catch(e){return {connected:false,message:'資料庫無法開啟'};}}
function saveQuiz(payload){
 if(!payload||payload.version!==HS_SEED.version)throw new Error('問卷版本不符');
 const result=HSEngine.finish(payload.ab,payload.responses||{});const shortlist=HSEngine.shortlist(result,payload.ratings||{});const search=HSPalette.recommend(result,payload.ratings||{});
 const id=PropertiesService.getScriptProperties().getProperty(HS_DB_KEY);if(!id)throw new Error('請先執行 setup');
 const sh=SpreadsheetApp.openById(id).getSheetByName('quiz_session');if(!sh)throw new Error('缺少 quiz_session');
 const sid=Utilities.getUuid(),lock=LockService.getScriptLock();lock.waitLock(30000);
 try{sh.appendRow([sid,new Date(),HS_SEED.version,JSON.stringify(result.ab),JSON.stringify(result.trials),JSON.stringify(result.responses),JSON.stringify(result.calibration),JSON.stringify({ratings:payload.ratings||{},shortlist}),JSON.stringify(search),result.missingFollowups.length?'partial_followup':'complete']);SpreadsheetApp.flush();}finally{lock.releaseLock();}
 return {sessionId:sid,shortlistCount:shortlist.length,schemeCount:search.schemes.length};
}
