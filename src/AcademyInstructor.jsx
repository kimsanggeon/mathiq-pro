import { useState, useEffect, useRef, useCallback } from "react";

// ─── 카카오 SDK 로더 ─────────────────────────────────────────────
function loadKakaoSDK(appKey) {
  return new Promise((resolve, reject) => {
    if (window.Kakao) {
      if (!window.Kakao.isInitialized()) window.Kakao.init(appKey);
      return resolve(window.Kakao);
    }
    const s = document.createElement('script');
    s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js';
    s.crossOrigin = 'anonymous';
    s.onload = () => { window.Kakao.init(appKey); resolve(window.Kakao); };
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

// ─── SMS 링크 생성 (모바일 기기 기본 문자앱 열기) ──────────────
function openSMS(phone, body) {
  const clean = phone.replace(/\s/g, '');
  // iOS: sms:번호&body=내용 / Android: sms:번호?body=내용
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const sep = isIOS ? '&' : '?';
  window.open(`sms:${clean}${sep}body=${encodeURIComponent(body)}`, '_blank');
}

// ─── 알림 발송 설정 로드/저장 ───────────────────────────────────
const NOTIFY_SETTINGS_KEY = 'mathiq:notifySettings';
function loadNotifySettings() {
  try { return JSON.parse(localStorage.getItem(NOTIFY_SETTINGS_KEY) || '{}'); }
  catch { return {}; }
}
function saveNotifySettings(s) {
  try { localStorage.setItem(NOTIFY_SETTINGS_KEY, JSON.stringify(s)); } catch {}
}

// ─── DESIGN TOKENS ──────────────────────────────────────────────
const T = { primary:"#7C3AED", primaryDark:"#6D28D9", primaryLight:"#EDE9FE", bg:"#FAF5FF", sidebar:"#1A0A2E" };
const C = { success:"#10B981", danger:"#EF4444", warning:"#F59E0B", info:"#3B82F6", text:"#0F172A", muted:"#64748B", border:"#E2E8F0", white:"#FFF" };

// ─── MICRO UI ───────────────────────────────────────────────────
const Av  = ({ char, color=T.primary, size=36 }) => <div style={{ width:size,height:size,borderRadius:"50%",background:color,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:800,fontSize:size*.38,flexShrink:0 }}>{char}</div>;
const Bdg = ({ text, color, bg }) => <span style={{ fontSize:11,padding:"3px 9px",borderRadius:20,background:bg,color,fontWeight:700,whiteSpace:"nowrap" }}>{text}</span>;
const Card= ({ children, style={} }) => <div style={{ background:C.white,borderRadius:14,border:`1px solid ${C.border}`,...style }}>{children}</div>;
const Stat= ({ icon, label, value, sub, color=T.primary, bg=T.primaryLight }) => (
  <Card style={{ padding:"16px 18px" }}><div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start" }}>
    <div><div style={{ fontSize:11,color:C.muted,marginBottom:6 }}>{label}</div><div style={{ fontSize:20,fontWeight:800,color:C.text }}>{value}</div>{sub&&<div style={{ fontSize:11,color:C.muted,marginTop:3 }}>{sub}</div>}</div>
    <div style={{ width:38,height:38,borderRadius:9,background:bg,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18 }}>{icon}</div>
  </div></Card>
);
const Bar = ({ value, color=T.primary, height=8 }) => <div style={{ height,background:C.border,borderRadius:4,overflow:"hidden" }}><div style={{ height:"100%",width:`${Math.min(Math.max(value,0),100)}%`,background:color,borderRadius:4,transition:"width .5s" }}/></div>;
const H   = ({ children, style={} }) => <div style={{ fontSize:14,fontWeight:800,marginBottom:14,color:C.text,...style }}>{children}</div>;
const Lbl = ({ children }) => <label style={{ fontSize:12,fontWeight:600,color:C.muted,display:"block",marginBottom:5 }}>{children}</label>;
const inp = { width:"100%",padding:"9px 12px",border:`1px solid ${C.border}`,borderRadius:8,fontSize:13,boxSizing:"border-box",fontFamily:"inherit" };
const sel = { width:"100%",padding:"9px 12px",border:`1px solid ${C.border}`,borderRadius:8,fontSize:13,background:"#fff",fontFamily:"inherit" };
const Btn = ({ children, onClick, color="#fff", bg=T.primary, style={}, disabled=false }) => (
  <button onClick={onClick} disabled={disabled} style={{ padding:"9px 16px",background:disabled?"#CBD5E1":bg,color,border:"none",borderRadius:8,fontSize:13,fontWeight:700,cursor:disabled?"not-allowed":"pointer",...style }}>{children}</button>
);
const Stars = ({ v, max=5 }) => <span>{[...Array(max)].map((_,i)=><span key={i} style={{ color:i<v?C.warning:C.border,fontSize:13 }}>★</span>)}</span>;

function Modal({ title, onClose, children, width=480 }) {
  return (
    <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:200 }} onClick={onClose}>
      <div style={{ background:"#fff",borderRadius:16,padding:28,width,maxWidth:"94vw",maxHeight:"91vh",overflowY:"auto" }} onClick={e=>e.stopPropagation()}>
        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20 }}>
          <div style={{ fontSize:16,fontWeight:800 }}>{title}</div>
          <button onClick={onClose} style={{ background:"none",border:"none",fontSize:22,cursor:"pointer",color:C.muted }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── SUBSCRIPTION PLANS (localStorage 연동) ─────────────────────
// 기본 플랜 (App.jsx BIZ_TYPE_PLANS와 완전히 동일한 ID 사용)
const DEFAULT_INSTRUCTOR_PLANS = [
  { id:'ins-starter',  name:'미니',     price:19000,  students:10,  badge:'',    color:'#64748b', bg:'#f1f5f9', emoji:'🌱', tag:null },
  { id:'ins-basic',    name:'베이직',   price:29000,  students:20,  badge:'',    color:'#0ea5e9', bg:'#e0f2fe', emoji:'📘', tag:null },
  { id:'ins-standard', name:'스탠다드', price:49000,  students:40,  badge:'인기',color:'#3b82f6', bg:'#eff6ff', emoji:'⭐', tag:'인기' },
  { id:'ins-premium',  name:'프리미엄', price:69000,  students:60,  badge:'',    color:'#8b5cf6', bg:'#f5f3ff', emoji:'💎', tag:null },
  { id:'ins-pro',      name:'프로',     price:99000,  students:100, badge:'',    color:'#f59e0b', bg:'#fffbeb', emoji:'🚀', tag:'최대 규모' },
];
const DEFAULT_TUTOR_PLANS = [
  { id:'pt-starter',  name:'미니',     price:19000,  students:5,   badge:'',    color:'#64748b', bg:'#f1f5f9', emoji:'🌱', tag:null },
  { id:'pt-basic',    name:'베이직',   price:29000,  students:10,  badge:'',    color:'#0ea5e9', bg:'#e0f2fe', emoji:'📘', tag:null },
  { id:'pt-standard', name:'스탠다드', price:49000,  students:20,  badge:'인기',color:'#3b82f6', bg:'#eff6ff', emoji:'⭐', tag:'인기' },
  { id:'pt-premium',  name:'프리미엄', price:79000,  students:30,  badge:'',    color:'#8b5cf6', bg:'#f5f3ff', emoji:'💎', tag:null },
  { id:'pt-pro',      name:'프로',     price:99000,  students:50,  badge:'',    color:'#f59e0b', bg:'#fffbeb', emoji:'🚀', tag:'최대 규모' },
];
const INSTRUCTOR_FEATURES = {
  'ins-starter':  ['담당반 기본 관리','출결·스케줄 관리','📋 반별 진도 관리','📣 학부모 알림'],
  'ins-basic':    ['📝 시험·레벨테스트','🔍 오답·취약단원 분석','📊 원장님 보고 자동화','미니 전체 기능 포함'],
  'ins-standard': ['🏆 포인트·랭킹 시스템','📣 학부모 단체 알림','🔁 보강·결보강 관리','베이직 전체 기능 포함'],
  'ins-premium':  ['💼 강사 성과 리포트','🤝 동료 강사 협업','AI 분석 보고서','스탠다드 전체 기능 포함'],
  'ins-pro':      ['반 무제한·학생 무제한','맞춤형 설정 지원','전담 CS 매니저','API 연동 지원','프리미엄 전체 기능 포함'],
};
const TUTOR_FEATURES = {
  'pt-starter':  ['학생 최대 5명','출결·스케줄 관리','📋 학생별 진도 관리','📣 학부모 개별 알림'],
  'pt-basic':    ['📝 시험·레벨테스트','🔍 오답·취약단원 분석','📊 학부모 보고서 자동화','미니 전체 기능 포함'],
  'pt-standard': ['🏆 포인트·동기부여','🔁 보강·결보강 관리','수납 관리','베이직 전체 기능 포함'],
  'pt-premium':  ['💼 수업 성과 분석','🤝 학부모 심층 상담','📊 월간 종합 보고서','스탠다드 전체 기능 포함'],
  'pt-pro':      ['학생 무제한','맞춤형 커리큘럼 설계','📈 장기 성장 리포트','전 기능 무제한','프리미엄 전체 기능 포함'],
};

// localStorage에서 관리자 설정값 읽어 반영 (App.jsx saveBizPlanOverrides와 동일 키)
function getActiveBizPlansAI(bizType, defaults) {
  try {
    const overrides = JSON.parse(localStorage.getItem('mathiq:planPrices:' + bizType) || '{}');
    return defaults.map(p => {
      const ov = overrides[p.id];
      if (!ov) return p;
      return {
        ...p,
        name:     ov.name     || p.name,
        price:    Number(ov.price)    > 0 ? Number(ov.price)    : p.price,
        students: Number(ov.students) > 0 ? Number(ov.students) : p.students,
        badge:    ov.badge    !== undefined ? ov.badge    : p.badge,
        tag:      ov.badge    !== undefined ? ov.badge    : p.tag,
      };
    });
  } catch { return defaults; }
}

function getPlans(mode) {
  return getActiveBizPlansAI(
    mode === 'tutor' ? 'tutoring' : 'instructor',
    mode === 'tutor' ? DEFAULT_TUTOR_PLANS : DEFAULT_INSTRUCTOR_PLANS
  );
}
function getPlanFeatures(mode) { return mode === 'tutor' ? TUTOR_FEATURES : INSTRUCTOR_FEATURES; }

let PLANS = getActiveBizPlansAI('instructor', DEFAULT_INSTRUCTOR_PLANS);
let PLAN_FEATURES = INSTRUCTOR_FEATURES;
const FEATURE_PLAN = {
  dashboard:"ins-starter",  classes:"ins-starter",   students:"ins-starter",
  attendance:"ins-starter", schedule:"ins-starter",
  progress:"ins-starter",   report:"ins-starter",     notify:"ins-starter",   makeup:"ins-starter",
  exam:"ins-basic",         wrong:"ins-basic",
  points:"ins-standard",
  performance:"ins-premium", collab:"ins-premium",
  cs_manager:"ins-pro", api_connect:"ins-pro",
  cs_manager:"ins-pro",      api_connect:"ins-pro",
};
const planOrder = {
  // 강사 플랜 ID
  'ins-starter':0, 'ins-basic':1, 'ins-standard':2, 'ins-premium':3, 'ins-pro':4,
  // 과외 플랜 ID
  'pt-starter':0,  'pt-basic':1,  'pt-standard':2,  'pt-premium':3,  'pt-pro':4,
  // nav group 키 (이름 기반 — 단축형)
  'basic':1, 'standard':2, 'premium':3, 'pro':4, 'enterprise':4,
  // 한글 플랜명
  '미니':0, '베이직':1, '스탠다드':2, '프리미엄':3, '프로':4,
};

// ─── 계좌 정보 (localStorage에서 동적 로드) ─────────────────────
const BANK_INFO_DEFAULT = {
  bank: "카카오뱅크",
  account: "3333-22-1234567",
  holder: "수업노트(주)",
  csPhone: "010-1234-5678",
  csEmail: "support@suupnote.kr",
  guide: "입금 후 문자로 학원명+플랜을 보내주세요.",
  refund: "입금일 기준 7일 이내 전액 환불 가능합니다.",
};
function loadBankInfo() {
  try { return { ...BANK_INFO_DEFAULT, ...JSON.parse(localStorage.getItem('mathiq:bankInfo')||'{}') }; }
  catch { return { ...BANK_INFO_DEFAULT }; }
}
function saveBankInfo(info) {
  try { localStorage.setItem('mathiq:bankInfo', JSON.stringify(info)); } catch {}
}
const BANK_INFO = loadBankInfo();

function PlanGate({ feature, current, onUpgrade, children, isTutor=false }) {
  const req = FEATURE_PLAN[feature];
  // 과외 모드: 플랜 잠금 기준 한 단계 완화
  const effReq = isTutor ? {
    'ins-starter':null,'ins-basic':'pt-starter','ins-standard':'pt-basic',
    'ins-premium':'pt-standard','ins-pro':'pt-premium'
  }[req] ?? req : req;
  if (!effReq || planOrder[current] >= planOrder[effReq]) return children;
  const plan = PLANS.find
    ? (PLANS.find(p=>p.id===req) || PLANS.find(p=>p.id.endsWith('-'+req)) || PLANS[PLANS.length-1])
    : PLANS[req];
  return (
    <div style={{ display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",minHeight:320,padding:40,textAlign:"center" }}>
      <div style={{ fontSize:56,marginBottom:16 }}>{plan.emoji}</div>
      <div style={{ fontSize:20,fontWeight:800,marginBottom:8 }}>{plan.name} 플랜이 필요합니다</div>
      <div style={{ fontSize:14,color:C.muted,marginBottom:24,lineHeight:1.8 }}>이 기능은 <strong style={{ color:plan.color }}>{plan.name}</strong> 플랜 (월 {plan.price.toLocaleString()}원)부터 사용 가능합니다.</div>
      <div style={{ background:plan.bg,padding:"16px 28px",borderRadius:12,marginBottom:24,minWidth:260 }}>
        {PLAN_FEATURES[plan.id].map((f,i)=><div key={i} style={{ fontSize:13,padding:"4px 0" }}>✅ {f}</div>)}
      </div>
      <Btn onClick={onUpgrade} bg={plan.color} style={{ padding:"12px 36px",fontSize:15 }}>🔓 {plan.name} 플랜으로 업그레이드</Btn>
    </div>
  );
}

// ─── SUBSCRIPTION PAGE ──────────────────────────────────────────
function SubscriptionPage({ current, onSelect, onClose, mode='instructor' }) {
  const [billing,    setBilling]    = useState("monthly");
  const [step,       setStep]       = useState("plans");   // plans | confirm | payment | done
  const [selectedId, setSelectedId] = useState(null);
  const [depositor,  setDepositor]  = useState("");
  const [agreed,     setAgreed]     = useState(false);
  const [copied,     setCopied]     = useState(false);

  const disc    = billing === "yearly" ? 0.8 : 1;
  const activePlansAI = getPlans(mode);
  const selPlan = selectedId ? activePlansAI.find(p => p.id === selectedId) : null;
  const monthly = selPlan ? Math.round(selPlan.price * disc) : 0;
  const annual  = monthly * 12;
  const refCode = selPlan ? `SNOTE-${selPlan.id.toUpperCase()}-${Date.now().toString().slice(-6)}` : "";

  const rows = mode === 'tutor' ? [
    ["학생 수",             "최대 5명","최대 10명","최대 20명","최대 30명","무제한/50명"],
    ["출결·스케줄",        "✅","✅","✅","✅","✅"],
    ["📋 학생별 진도 관리","✅","✅","✅","✅","✅"],
    ["📊 학부모 보고서",   "✅","✅","✅","✅","✅"],
    ["📣 학부모 개별 알림","✅","✅","✅","✅","✅"],
    ["🔁 보강·결보강",     "✅","✅","✅","✅","✅"],
    ["📝 시험·레벨테스트", "❌","✅","✅","✅","✅"],
    ["🔍 오답·취약단원",   "❌","✅","✅","✅","✅"],
    ["🏆 포인트·동기부여", "❌","❌","✅","✅","✅"],
    ["💼 수업 성과 분석",  "❌","❌","✅","✅","✅"],
    ["🤝 학부모 심층 상담","❌","❌","✅","✅","✅"],
    ["📊 월간 종합 보고서","❌","❌","❌","✅","✅"],
    ["📈 장기 성장 리포트","❌","❌","❌","✅","✅"],
    ["맞춤형 커리큘럼",    "❌","❌","❌","❌","✅"],
  ] : [
    ["반 관리",            "3반/10명","5반/20명","10반/40명","15반/60명","무제한/100명"],
    ["출결·스케줄",        "✅","✅","✅","✅","✅"],
    ["📋 반별 진도 관리",  "✅","✅","✅","✅","✅"],
    ["📊 원장님 보고",     "✅","✅","✅","✅","✅"],
    ["📣 학부모 단체 알림","✅","✅","✅","✅","✅"],
    ["🔁 보강·결보강",     "✅","✅","✅","✅","✅"],
    ["📝 시험·레벨테스트", "❌","✅","✅","✅","✅"],
    ["🔍 오답·취약단원",   "❌","✅","✅","✅","✅"],
    ["🏆 포인트·랭킹",     "❌","❌","✅","✅","✅"],
    ["💼 강사 성과 관리",  "❌","❌","❌","✅","✅"],
    ["🤝 동료 강사 협업",  "❌","❌","❌","✅","✅"],
    ["AI 고급 보고서",     "❌","❌","❌","✅","✅"],
    ["전담 CS 매니저",     "❌","❌","❌","❌","✅"],
    ["API 연동",           "❌","❌","❌","❌","✅"],
  ];

  const copyAccount = () => {
    navigator.clipboard?.writeText(BANK_INFO.account);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.75)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:300,padding:16 }}
      onClick={step==="plans"?onClose:undefined}>
      <div style={{ background:"#fff",borderRadius:20,width:"100%",maxWidth:980,maxHeight:"95vh",overflowY:"auto",position:"relative" }}
        onClick={e=>e.stopPropagation()}>

        {/* ── 헤더 ── */}
        <div style={{ padding:"26px 32px 0",display:"flex",justifyContent:"space-between",alignItems:"flex-start" }}>
          <div>
            <div style={{ fontSize:22,fontWeight:900 }}>
              {step==="plans"?(mode==='tutor'?"💳 과외 선생님 구독 플랜":"💳 학원 강사 구독 플랜"):step==="confirm"?"📋 플랜 확인":step==="payment"?"🏦 계좌 입금 안내":"✅ 신청 완료"}
            </div>
            <div style={{ fontSize:13,color:C.muted,marginTop:4 }}>
              {step==="plans"?"원하는 플랜을 선택하고 계좌로 간편하게 결제하세요":
               step==="confirm"?"선택하신 플랜을 확인해 주세요":
               step==="payment"?"아래 계좌로 입금 후 입금자명을 확인해 주세요":
               "입금 확인 후 1시간 이내에 플랜이 활성화됩니다"}
            </div>
          </div>
          <button onClick={onClose} style={{ background:"none",border:"none",fontSize:24,cursor:"pointer",color:C.muted,flexShrink:0 }}>×</button>
        </div>

        {/* ── STEP 1: 플랜 선택 ── */}
        {step==="plans"&&<div style={{ padding:"20px 32px 32px" }}>
          {/* 연/월 토글 */}
          <div style={{ display:"flex",justifyContent:"center",marginBottom:24 }}>
            <div style={{ background:"#F1F5F9",borderRadius:20,padding:4,display:"inline-flex" }}>
              {[["monthly","월간 결제"],["yearly","연간 결제 (20% 할인)"]].map(([v,l])=>(
                <button key={v} onClick={()=>setBilling(v)} style={{ padding:"8px 22px",borderRadius:16,border:"none",cursor:"pointer",background:billing===v?"#fff":"transparent",fontWeight:billing===v?700:400,color:billing===v?T.primary:C.muted,fontSize:13,transition:"all .2s",boxShadow:billing===v?"0 2px 6px rgba(0,0,0,.1)":"none" }}>{l}</button>
              ))}
            </div>
          </div>

          {/* 플랜 카드 4개 */}
          <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:14,marginBottom:32 }}>
            {activePlansAI.map(plan=>{
              const isCur = plan.id === current;
              const mp    = Math.round(plan.price * disc);
              const isSel = selectedId === plan.id;
              return (
                <div key={plan.id} onClick={()=>setSelectedId(plan.id)}
                  style={{ border:`2px solid ${isSel?plan.color:plan.id==="standard"?T.primary:isCur?"#F59E0B":C.border}`,borderRadius:16,padding:22,position:"relative",cursor:"pointer",
                    background:isSel?plan.bg:plan.id==="standard"?T.bg:"#fff",
                    transform:isSel?"translateY(-3px)":"none",transition:"all .2s",boxShadow:isSel?`0 8px 24px ${plan.color}33`:"none" }}>
                  {plan.tag&&<div style={{ position:"absolute",top:-12,left:"50%",transform:"translateX(-50%)",background:plan.id==="standard"?T.primary:plan.color,color:"#fff",fontSize:11,fontWeight:700,padding:"4px 14px",borderRadius:20,whiteSpace:"nowrap" }}>{plan.tag} ✨</div>}
                  {isCur&&<div style={{ position:"absolute",top:-12,right:12,background:"#F59E0B",color:"#fff",fontSize:11,fontWeight:700,padding:"4px 10px",borderRadius:20 }}>현재</div>}
                  {isSel&&!isCur&&<div style={{ position:"absolute",top:-12,right:12,background:plan.color,color:"#fff",fontSize:11,fontWeight:700,padding:"4px 10px",borderRadius:20 }}>선택됨 ✓</div>}
                  <div style={{ fontSize:32,marginBottom:8 }}>{plan.emoji}</div>
                  <div style={{ fontSize:16,fontWeight:800,marginBottom:8 }}>{plan.name}</div>
                  <div style={{ marginBottom:8 }}>
                    <span style={{ fontSize:26,fontWeight:900,color:plan.color }}>{mp.toLocaleString()}</span>
                    <span style={{ fontSize:12,color:C.muted }}>원/월</span>
                  </div>
                  {billing==="yearly"&&<div style={{ fontSize:11,color:C.success,marginBottom:4,fontWeight:600 }}>연 {(mp*12).toLocaleString()}원 · 2개월 무료</div>}
                  <div style={{ fontSize:12,color:C.muted,marginBottom:14,paddingBottom:10,borderBottom:`1px solid ${C.border}` }}>
                    {plan.classes===999?"반 무제한":plan.classes+"개 반"} / 학생 {plan.students}명
                  </div>
                  <div style={{ minHeight:110 }}>
                    {getPlanFeatures(mode)[plan.id].map((f,i)=>(
                      <div key={i} style={{ fontSize:12,display:"flex",gap:6,padding:"3px 0",color:C.text }}>
                        <span style={{ color:C.success,flexShrink:0 }}>✓</span>{f}
                      </div>
                    ))}
                  </div>
                  <button onClick={e=>{e.stopPropagation();if(!isCur){setSelectedId(plan.id);setStep("confirm");}}}
                    style={{ width:"100%",marginTop:14,padding:"10px",background:isCur?"#F1F5F9":plan.color,color:isCur?C.muted:"#fff",border:"none",borderRadius:10,fontSize:13,fontWeight:700,cursor:isCur?"default":"pointer",transition:"opacity .2s" }}>
                    {isCur?"현재 플랜":"이 플랜 선택 →"}
                  </button>
                </div>
              );
            })}
          </div>

          {/* 기능 비교표 */}
          <div style={{ borderRadius:14,border:`1px solid ${C.border}`,overflow:"hidden" }}>
            <div style={{ background:T.primary,color:"#fff",padding:"12px 20px",fontWeight:800,fontSize:14 }}>📋 기능 상세 비교</div>
            <div style={{ overflowX:"auto" }}>
              <table style={{ width:"100%",borderCollapse:"collapse",minWidth:640 }}>
                <thead><tr style={{ background:"#F8FAFC" }}>
                  <th style={{ padding:"9px 16px",fontSize:12,color:C.muted,fontWeight:600,textAlign:"left",borderBottom:`1px solid ${C.border}`,width:"30%" }}>기능</th>
                  {activePlansAI.map(p=><th key={p.id} style={{ padding:"9px 10px",fontSize:12,color:p.id==="standard"?T.primary:C.muted,fontWeight:700,textAlign:"center",borderBottom:`1px solid ${C.border}` }}>{p.emoji} {p.name}</th>)}
                </tr></thead>
                <tbody>{rows.map((row,i)=>(
                  <tr key={i} style={{ borderBottom:`1px solid ${C.border}`,background:i%2===0?"#fff":"#FAFAFA" }}>
                    <td style={{ padding:"9px 16px",fontSize:13 }}>{row[0]}</td>
                    {activePlansAI.map((p,j)=>{
                      const v = row[j+1] || '';
                      return (
                        <td key={p.id} style={{ padding:"9px 10px",textAlign:"center",fontSize:13,color:v==="✅"?C.success:v==="❌"?"#CBD5E1":C.text,fontWeight:v==="✅"||v==="❌"?700:600 }}>{v}</td>
                      );
                    })}
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </div>

          {/* 하단 안내 */}
          <div style={{ marginTop:20,padding:"14px 18px",background:"#F8FAFC",borderRadius:12,display:"flex",gap:24,flexWrap:"wrap",fontSize:12,color:C.muted }}>
            <span>🏦 계좌이체 결제만 지원</span>
            <span>📅 입금 확인 후 즉시 활성화</span>
            <span>🔄 플랜 변경 언제든 가능</span>
            <span>📞 문의: {BANK_INFO.csPhone}</span>
          </div>
        </div>}

        {/* ── STEP 2: 주문 확인 ── */}
        {step==="confirm"&&selPlan&&<div style={{ padding:"24px 32px 32px" }}>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:20,marginBottom:24 }}>
            <div style={{ background:selPlan.bg,borderRadius:16,padding:28,textAlign:"center",border:`2px solid ${selPlan.color}` }}>
              <div style={{ fontSize:52,marginBottom:10 }}>{selPlan.emoji}</div>
              <div style={{ fontSize:22,fontWeight:900,color:selPlan.color }}>{selPlan.name} 플랜</div>
              <div style={{ fontSize:14,color:C.muted,marginTop:4 }}>반 {selPlan.classes===999?"무제한":selPlan.classes+"개"} / 학생 {selPlan.students}명</div>
              <div style={{ marginTop:16,fontSize:32,fontWeight:900 }}>
                {monthly.toLocaleString()}<span style={{ fontSize:14,color:C.muted }}>원/월</span>
              </div>
              {billing==="yearly"&&<div style={{ marginTop:6,fontSize:13,color:C.success,fontWeight:700 }}>연간: {annual.toLocaleString()}원 (2개월 무료)</div>}
            </div>
            <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
              <div style={{ padding:"16px 18px",background:"#F8FAFC",borderRadius:12 }}>
                <div style={{ fontSize:12,color:C.muted,marginBottom:8,fontWeight:700 }}>📦 포함 기능</div>
                {getPlanFeatures(mode)[selPlan.id].map((f,i)=>(
                  <div key={i} style={{ fontSize:13,display:"flex",gap:6,padding:"3px 0" }}><span style={{ color:C.success }}>✓</span>{f}</div>
                ))}
              </div>
              <div style={{ padding:"14px 18px",background:"#FFFBEB",borderRadius:12,border:"1px solid #FDE68A" }}>
                <div style={{ fontSize:12,color:C.warning,fontWeight:700,marginBottom:6 }}>⚠️ 결제 방식 안내</div>
                <div style={{ fontSize:13,lineHeight:1.8,color:C.text }}>
                  본 서비스는 <strong>계좌이체</strong>로만 결제됩니다.<br/>
                  입금 확인 후 <strong>1시간 이내</strong> 플랜이 활성화되며<br/>
                  평일 09:00~18:00에 처리됩니다.
                </div>
              </div>
            </div>
          </div>

          {/* 청구 주기 선택 */}
          <div style={{ padding:"16px 18px",background:T.bg,borderRadius:12,marginBottom:20 }}>
            <div style={{ fontSize:13,fontWeight:700,marginBottom:10 }}>📅 결제 주기</div>
            <div style={{ display:"flex",gap:12 }}>
              {[["monthly","월간 결제",`${monthly.toLocaleString()}원/월`,""],["yearly","연간 결제",`${Math.round(selPlan.price*0.8*12).toLocaleString()}원/년`,"2개월 무료 혜택"]].map(([v,l,price,tag])=>(
                <div key={v} onClick={()=>setBilling(v)} style={{ flex:1,padding:"14px 16px",borderRadius:10,border:`2px solid ${billing===v?selPlan.color:C.border}`,background:billing===v?selPlan.bg:"#fff",cursor:"pointer" }}>
                  <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start" }}>
                    <div>
                      <div style={{ fontSize:13,fontWeight:700 }}>{l}</div>
                      <div style={{ fontSize:16,fontWeight:900,color:selPlan.color,marginTop:3 }}>{price}</div>
                    </div>
                    {tag&&<Bdg text={tag} color={C.success} bg="#ECFDF5"/>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 동의 체크 */}
          <div style={{ padding:"14px 18px",background:"#F8FAFC",borderRadius:12,marginBottom:20 }}>
            <div style={{ display:"flex",gap:10,alignItems:"flex-start" }}>
              <input type="checkbox" id="agree" checked={agreed} onChange={e=>setAgreed(e.target.checked)} style={{ marginTop:3,width:16,height:16,cursor:"pointer" }}/>
              <label htmlFor="agree" style={{ fontSize:13,lineHeight:1.7,cursor:"pointer",color:C.text }}>
                이용약관 및 개인정보처리방침에 동의합니다.<br/>
                <span style={{ color:C.muted,fontSize:12 }}>구독 기간 중 해지 시 남은 기간은 환불되지 않으며, 연간 결제는 월간으로 자동 전환됩니다.</span>
              </label>
            </div>
          </div>

          <div style={{ display:"flex",gap:10 }}>
            <Btn onClick={()=>setStep("plans")} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>← 플랜 다시 선택</Btn>
            <Btn onClick={()=>setStep("payment")} disabled={!agreed} style={{ flex:2,background:agreed?selPlan.color:"#CBD5E1",fontSize:15,padding:"12px" }}>
              🏦 계좌 입금 정보 확인 →
            </Btn>
          </div>
        </div>}

        {/* ── STEP 3: 계좌 입금 안내 ── */}
        {step==="payment"&&selPlan&&<div style={{ padding:"24px 32px 32px" }}>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:20,marginBottom:24 }}>
            {/* 계좌 정보 */}
            <div style={{ background:"linear-gradient(135deg,#1A0A2E,#2D1B69)",borderRadius:20,padding:28,color:"#fff" }}>
              <div style={{ fontSize:13,color:"#C4B5FD",marginBottom:4 }}>입금 계좌 정보</div>
              <div style={{ fontSize:22,fontWeight:900,marginBottom:20 }}>🏦 {BANK_INFO.bank}</div>
              <div style={{ background:"rgba(255,255,255,.08)",borderRadius:12,padding:"18px 20px",marginBottom:16 }}>
                <div style={{ fontSize:12,color:"#A78BFA",marginBottom:6 }}>계좌번호</div>
                <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                  <div style={{ fontSize:22,fontWeight:900,letterSpacing:2 }}>{BANK_INFO.account}</div>
                  <button onClick={copyAccount} style={{ padding:"7px 14px",background:copied?"#10B981":"#7C3AED",color:"#fff",border:"none",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer",flexShrink:0,transition:"background .3s" }}>
                    {copied?"✓ 복사됨":"📋 복사"}
                  </button>
                </div>
              </div>
              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10 }}>
                {[{l:"예금주",v:BANK_INFO.holder},{l:"입금액",v:`${monthly.toLocaleString()}원`},{l:"입금자명",v:"이름+연락처4자리"},{l:"결제주기",v:billing==="yearly"?"연간":"월간"}].map((x,i)=>(
                  <div key={i} style={{ background:"rgba(255,255,255,.08)",borderRadius:10,padding:"11px 14px" }}>
                    <div style={{ fontSize:11,color:"#A78BFA",marginBottom:4 }}>{x.l}</div>
                    <div style={{ fontSize:13,fontWeight:700 }}>{x.v}</div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop:16,padding:"10px 14px",background:"rgba(245,158,11,.15)",border:"1px solid rgba(245,158,11,.3)",borderRadius:10 }}>
                <div style={{ fontSize:12,color:"#FDE68A",fontWeight:700,marginBottom:3 }}>⚠️ 입금자명 필수 기재</div>
                <div style={{ fontSize:12,color:"#FEF3C7" }}>홍길동1234 형식으로 입금해 주세요<br/>(이름 + 연락처 끝 4자리)</div>
              </div>
            </div>

            {/* 입금 신청 폼 */}
            <div style={{ display:"flex",flexDirection:"column",gap:14 }}>
              <div style={{ padding:"16px 18px",background:selPlan.bg,borderRadius:14,border:`2px solid ${selPlan.color}` }}>
                <div style={{ fontSize:13,color:C.muted,marginBottom:4 }}>선택 플랜</div>
                <div style={{ fontSize:18,fontWeight:900,color:selPlan.color }}>{selPlan.emoji} {selPlan.name}</div>
                <div style={{ fontSize:24,fontWeight:900,marginTop:4 }}>{monthly.toLocaleString()}원<span style={{ fontSize:13,color:C.muted }}>/월</span></div>
                {billing==="yearly"&&<div style={{ fontSize:12,color:C.success,marginTop:3,fontWeight:600 }}>연 {annual.toLocaleString()}원 일괄 입금</div>}
              </div>
              <div>
                <Lbl>입금자명 (이름+연락처4자리) *</Lbl>
                <input value={depositor} onChange={e=>setDepositor(e.target.value)} placeholder="홍길동1234" style={{ ...inp,fontSize:15,fontWeight:700 }}/>
                <div style={{ fontSize:11,color:C.muted,marginTop:4 }}>입력하신 내용으로 입금 확인을 진행합니다</div>
              </div>
              <div style={{ padding:"14px 18px",background:"#F8FAFC",borderRadius:12 }}>
                <div style={{ fontSize:12,fontWeight:700,color:C.muted,marginBottom:8 }}>📋 처리 절차</div>
                {[["입금 완료","지금 즉시"],["입금 확인","평일 09:00~18:00"],["플랜 활성화","확인 후 1시간 이내"],["이용 시작","즉시 모든 기능 사용"]].map(([a,b],i)=>(
                  <div key={i} style={{ display:"flex",gap:12,marginBottom:8,alignItems:"center" }}>
                    <div style={{ width:22,height:22,borderRadius:"50%",background:T.primary,color:"#fff",fontSize:11,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0 }}>{i+1}</div>
                    <div style={{ flex:1,fontSize:13 }}>{a}</div>
                    <div style={{ fontSize:12,color:C.muted }}>{b}</div>
                  </div>
                ))}
              </div>
              <div style={{ padding:"12px 16px",background:"#F0FDF4",borderRadius:10,border:"1px solid #BBF7D0" }}>
                <div style={{ fontSize:12,color:C.success,fontWeight:700,marginBottom:3 }}>📞 입금 문의</div>
                <div style={{ fontSize:13 }}>{BANK_INFO.csPhone} · {BANK_INFO.csEmail}</div>
              </div>
            </div>
          </div>

          <div style={{ display:"flex",gap:10 }}>
            <Btn onClick={()=>setStep("confirm")} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>← 이전</Btn>
            <Btn onClick={()=>{ if(depositor.trim().length<3) return; setStep("done"); }} disabled={depositor.trim().length<3}
              style={{ flex:2,background:depositor.trim().length>=3?selPlan.color:"#CBD5E1",fontSize:15,padding:"12px" }}>
              ✅ 입금 완료 — 확인 신청하기
            </Btn>
          </div>
        </div>}

        {/* ── STEP 4: 완료 ── */}
        {step==="done"&&selPlan&&<div style={{ padding:"40px 32px 40px",textAlign:"center" }}>
          <div style={{ fontSize:72,marginBottom:16 }}>🎉</div>
          <div style={{ fontSize:26,fontWeight:900,marginBottom:8,color:selPlan.color }}>{selPlan.name} 플랜 신청 완료!</div>
          <div style={{ fontSize:15,color:C.muted,marginBottom:28,lineHeight:1.8 }}>
            입금 확인 후 <strong>1시간 이내</strong>에 플랜이 활성화됩니다.<br/>
            평일 09:00~18:00 기준으로 처리됩니다.
          </div>
          <div style={{ display:"inline-flex",flexDirection:"column",gap:0,background:"#F8FAFC",borderRadius:16,padding:"24px 36px",marginBottom:28,minWidth:340,textAlign:"left" }}>
            {[
              {l:"신청 플랜",v:`${selPlan.emoji} ${selPlan.name}`},
              {l:"입금 금액",v:`${monthly.toLocaleString()}원 (${billing==="yearly"?"연간":"월간"})`},
              {l:"입금 계좌",v:`${BANK_INFO.bank} ${BANK_INFO.account}`},
              {l:"입금자명",v:depositor},
              {l:"신청 번호",v:refCode},
            ].map((x,i)=>(
              <div key={i} style={{ display:"flex",justifyContent:"space-between",padding:"10px 0",borderBottom:i<4?`1px solid ${C.border}`:"none" }}>
                <span style={{ fontSize:13,color:C.muted }}>{x.l}</span>
                <span style={{ fontSize:13,fontWeight:700 }}>{x.v}</span>
              </div>
            ))}
          </div>
          <div style={{ fontSize:13,color:C.muted,marginBottom:24 }}>
            신청번호를 메모해 두시면 문의 시 빠른 처리가 가능합니다.<br/>
            문의: <strong>{BANK_INFO.csPhone}</strong> · <strong>{BANK_INFO.csEmail}</strong>
          </div>
          <div style={{ display:"flex",gap:10,justifyContent:"center" }}>
            <Btn onClick={()=>{
              // currentPlan 상태 업데이트
              onSelect(selPlan.id);
              // activeSub.plan도 영구 저장 → 새로고침 후에도 유지
              try {
                const active = JSON.parse(localStorage.getItem('mathiq:activeSub') || 'null');
                if (active) {
                  active.plan = selPlan.name;
                  active.updatedAt = Date.now();
                  localStorage.setItem('mathiq:activeSub', JSON.stringify(active));
                }
              } catch(e) {}
              onClose();
            }} bg={selPlan.color} style={{ padding:"12px 40px",fontSize:15 }}>확인 후 이용 시작</Btn>
          </div>
        </div>}

      </div>
    </div>
  );
}

// ─── MOCK DATA ───────────────────────────────────────────────────
const INIT_CLASSES = [
  { id:1, name:"중3-A", subject:"수학", day:"월·수·금", time:"17:00", room:"3강의실", textbook:"RPM 수학③", totalWeeks:20, currentWeek:8, targetCh:"Ⅳ.함수", color:"#7C3AED" },
  { id:2, name:"고1-B", subject:"수학Ⅰ", day:"화·목",  time:"16:00", room:"2강의실", textbook:"수학의 정석 수Ⅰ", totalWeeks:20, currentWeek:6, targetCh:"Ⅱ.수열",  color:"#0EA5E9" },
];

const INIT_STUDENTS = [
  { id:1, classId:1, name:"이준서", grade:"중3", avatar:"이", level:"상", phone:"010-1111-2222", parentPhone:"010-3333-4444", absent:1, points:320, badge:["개근왕"], memo:"집중력 좋음" },
  { id:2, classId:1, name:"박서윤", grade:"중3", avatar:"박", level:"중", phone:"010-2222-3333", parentPhone:"010-4444-5555", absent:2, points:180, badge:["숙제왕"], memo:"서술형 약함" },
  { id:3, classId:1, name:"김도윤", grade:"중3", avatar:"김", level:"중", phone:"010-3333-4444", parentPhone:"010-5555-6666", absent:0, points:410, badge:["개근왕","성적왕"], memo:"" },
  { id:4, classId:2, name:"최아영", grade:"고1", avatar:"최", level:"상", phone:"010-4444-5555", parentPhone:"010-6666-7777", absent:0, points:290, badge:["성적왕"], memo:"수능 목표" },
  { id:5, classId:2, name:"정민준", grade:"고1", avatar:"정", level:"하", phone:"010-5555-6666", parentPhone:"010-7777-8888", absent:3, points:90,  badge:[], memo:"기초 부족" },
  { id:6, classId:2, name:"한지우", grade:"고2", avatar:"한", level:"상", phone:"010-6666-7777", parentPhone:"010-8888-9999", absent:1, points:500, badge:["개근왕","숙제왕","성적왕"], memo:"최상위권" },
  { id:7, classId:2, name:"윤서준", grade:"고2", avatar:"윤", level:"중", phone:"010-7777-8888", parentPhone:"010-9999-0000", absent:2, points:210, badge:[], memo:"미분 취약" },
];

const INIT_ATTENDANCE = [
  { id:1, classId:1, date:"2026-03-05", records:{ 1:"출석",2:"결석",3:"출석" } },
  { id:2, classId:2, date:"2026-03-04", records:{ 4:"출석",5:"지각" } },
  { id:3, classId:2, date:"2026-03-03", records:{ 6:"출석",7:"출석" } },
];

const INIT_PROGRESS = [
  { id:1, classId:1, week:8,  date:"2026-03-05", chapter:"§3 이차함수", planned:"이차함수 최대최소", actual:"계획대로 진행, 응용 추가", completionRate:95, note:"전체적으로 이해도 높음" },
  { id:2, classId:2, week:6,  date:"2026-03-04", chapter:"§2 수열",    planned:"등차수열 공식",   actual:"등차수열 OK, 등비까지 진행", completionRate:110, note:"진도 빠름" },

];

const INIT_EXAMS = [
  { id:1, classId:1, name:"3월 원내 테스트", date:"2026-03-20", range:"이차함수 전체", type:"원내시험",
    scores:{ 1:88, 2:72, 3:95 }, avgScore:0, passLine:70 },
  { id:2, classId:2, name:"레벨테스트 1차", date:"2026-03-15", range:"수Ⅰ 1~2단원", type:"레벨테스트",
    scores:{ 4:91, 5:54 }, avgScore:0, passLine:60 },
];

const INIT_WRONG = [
  { id:1, classId:1, unit:"이차함수", topic:"최대최소 응용", errorRate:68, students:[1,2], count:4, type:"개념오류" },
  { id:2, classId:1, unit:"이차방정식", topic:"판별식 조건",  errorRate:52, students:[2],   count:3, type:"계산실수" },
  { id:3, classId:2, unit:"등차수열",  topic:"공차 응용문제", errorRate:45, students:[5],   count:2, type:"응용부족" },

];

const INIT_NOTICES = [
  { id:1, classId:null, target:"전체", type:"공지", title:"3월 시험 일정 안내", content:"3월 20일(금) 원내 테스트가 있습니다. 이차함수 전 범위 대비 바랍니다.", date:"2026-03-04", sent:true },
  { id:2, classId:1,    target:"중3-A", type:"개별", title:"박서윤 결석 안내", content:"안녕하세요, 오늘 박서윤 학생이 결석했습니다. 확인 부탁드립니다.", date:"2026-03-03", sent:true },
];

const INIT_MAKEUP = [
  { id:1, classId:1, studentId:2, originalDate:"2026-03-05", makeupDate:"2026-03-08", reason:"개인 사정 결석", status:"예정", approvedByDirector:true, note:"" },
  { id:2, classId:2, studentId:5, originalDate:"2026-03-04", makeupDate:null,         reason:"지각 (30분)", status:"미정", approvedByDirector:false, note:"원장님 승인 대기" },
];

const INIT_COLLAB = [
  { id:1, studentId:5, fromInstructor:"김수학", toInstructor:"박수학", type:"인수인계", content:"정민준 학생 기초 매우 부족. 사칙연산부터 재점검 필요.", date:"2026-03-01", urgent:true },
  { id:2, studentId:7, fromInstructor:"이수학", toInstructor:"전체",   type:"공동대응", content:"윤서준 미분 개념 반복 필요. 접선 방정식 오답 5회 이상.", date:"2026-03-03", urgent:false },
];

const INIT_PERFORMANCE = [
  { month:"1월", avgScore:75, attendance:92, parentSatisfaction:4.2, newStudents:2, withdrawn:0 },
  { month:"2월", avgScore:78, attendance:88, parentSatisfaction:4.4, newStudents:3, withdrawn:1 },
  { month:"3월", avgScore:82, attendance:94, parentSatisfaction:4.5, newStudents:1, withdrawn:0 },
];

const GOALS = [
  { id:1, title:"담당 반 평균 성적 85점 달성",   current:82, target:85, unit:"점",  due:"2026-06-30", achieved:false },
  { id:2, title:"학부모 만족도 4.5점 이상 유지",  current:4.5,target:4.5,unit:"점", due:"2026-12-31", achieved:true  },
  { id:3, title:"출결률 95% 이상 유지",           current:94, target:95, unit:"%",  due:"2026-06-30", achieved:false },
];

const today = new Date().toISOString().slice(0,10);

// ═══════════════════════════════════════════════════════════════
// 🏛️ 학원 강사 / 과외 선생님 메인 앱
// ═══════════════════════════════════════════════════════════════
function InstructorApp({ mode = 'instructor', onReset }) {
  // 모드별 플랜 적용
  PLANS = getPlans(mode);
  PLAN_FEATURES = getPlanFeatures(mode);
  
  const [currentPlan, setCurrentPlan] = useState(() => {
    // 1순위: activeSub의 plan 이름 → planId 매핑
    try {
      const sub = JSON.parse(localStorage.getItem('mathiq:activeSub') || 'null');
      if (sub) {
        // planId 필드가 있으면 최우선 사용 (새 방식)
        if (sub.planId) {
          const plans = getPlans(mode);
          if (plans.find(p => p.id === sub.planId)) return sub.planId;
        }
      }
      if (sub && sub.plan) {
        const nameToId = {
          // 강사/과외 플랜명
          '미니':       mode==='tutor'?'pt-starter':'ins-starter',
          '베이직':     mode==='tutor'?'pt-basic':'ins-basic',
          '스탠다드':   mode==='tutor'?'pt-standard':'ins-standard',
          '프리미엄':   mode==='tutor'?'pt-premium':'ins-premium',
          '프로':       mode==='tutor'?'pt-pro':'ins-pro',
          // 학원 플랜명이 잘못 저장됐을 때 폴백
          '스타터':     mode==='tutor'?'pt-starter':'ins-starter',
          '엔터프라이즈': mode==='tutor'?'pt-pro':'ins-pro',
          // 영문 ID가 그대로 저장된 경우
          'starter':    mode==='tutor'?'pt-starter':'ins-starter',
          'basic':      mode==='tutor'?'pt-basic':'ins-basic',
          'standard':   mode==='tutor'?'pt-standard':'ins-standard',
          'premium':    mode==='tutor'?'pt-premium':'ins-premium',
          'pro':        mode==='tutor'?'pt-pro':'ins-pro',
          'enterprise': mode==='tutor'?'pt-pro':'ins-pro',
          // planId가 직접 저장된 경우 (pt-, ins-, tc-, sr- 모두 수용)
          'tc-starter':'ins-starter','tc-basic':'ins-basic','tc-standard':'ins-standard','tc-premium':'ins-premium','tc-pro':'ins-pro',
          'sr-starter':'ins-starter','sr-basic':'ins-basic','sr-standard':'ins-standard','sr-premium':'ins-premium','sr-pro':'ins-pro',
        };
        const mapped = nameToId[sub.plan];
        if (mapped) return mapped;
        // plan이 이미 id 형식이면 그대로 사용
        const plans = getPlans(mode);
        if (plans.find(p => p.id === sub.plan)) return sub.plan;
      }
    } catch(e) {}
    // 2순위: localStorage 개별 저장 키
    try {
      const stored = localStorage.getItem('mathiq:instructorPlan:' +
        (JSON.parse(localStorage.getItem('mathiq:activeSub')||'{}')?.slug||''));
      if (stored) return stored;
    } catch(e) {}
    // 3순위: 기본값 (스탠다드)
    return getPlans(mode)[2]?.id || 'ins-standard';
  });
  const [showSub,  setShowSub]  = useState(false);
  const [tab, setTab]           = useState("dashboard");
  const [sideOpen, setSideOpen] = useState(() => window.innerWidth >= 768); // 모바일 기본 닫힘

  // ── 실시간 동기화: syncVersion 폴링 (300ms) ──
  const [planVersion, setPlanVersion] = useState(0);
  const _syncRef = useRef(localStorage.getItem('mathiq:syncVersion') || '0');

  useEffect(() => {
    const timer = setInterval(() => {
      const ver = localStorage.getItem('mathiq:syncVersion') || '0';
      if (ver !== _syncRef.current) {
        _syncRef.current = ver;
        // syncVersion 변경 → activeSub에서 플랜 다시 읽기
        try {
          const sub = JSON.parse(localStorage.getItem('mathiq:activeSub') || 'null');
          if (sub) {
            const tutor = mode === 'tutor';
            const n2id = {
              '미니':tutor?'pt-starter':'ins-starter','베이직':tutor?'pt-basic':'ins-basic',
              '스탠다드':tutor?'pt-standard':'ins-standard','프리미엄':tutor?'pt-premium':'ins-premium',
              '프로':tutor?'pt-pro':'ins-pro','엔터프라이즈':tutor?'pt-pro':'ins-pro',
            };
            const tuMap = {'ins-starter':'pt-starter','ins-basic':'pt-basic','ins-standard':'pt-standard','ins-premium':'pt-premium','ins-pro':'pt-pro'};
            if (sub.planId) {
              let pid = sub.planId;
              if (tutor && tuMap[pid]) pid = tuMap[pid];
              setCurrentPlan(pid);
            } else if (sub.plan) {
              setCurrentPlan(n2id[sub.plan] || sub.plan);
            }
          }
        } catch {}
        setPlanVersion(v => v + 1);
      }
    }, 300);
    return () => clearInterval(timer);
  }, [mode]);

  // ── 프로필  // ── 프로필 (학원명/로고/강사명) ────────────────────────────
  const PROFILE_KEY = `sb:profile:${mode}`;
  const [profile, setProfile] = useState(() => {
    try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null') || { academy:'', instructor:'', logoEmoji:'🏫' }; }
    catch { return { academy:'', instructor:'', logoEmoji:'🏫' }; }
  });
  const [showProfileEdit, setShowProfileEdit] = useState(false);
  const [profileDraft, setProfileDraft] = useState(profile);
  const saveProfile = (p) => { setProfile(p); try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch {} };

  // 처음 접속 시(학원명 비어있을 때) 자동으로 프로필 입력 유도
  const profileFilled = profile.academy || profile.instructor;

  const [classes,   setClasses]   = useState(INIT_CLASSES);
  const [students,  setStudents]  = useState(INIT_STUDENTS);
  const [attendance,setAttendance]= useState(INIT_ATTENDANCE);
  const [progress,  setProgress]  = useState(INIT_PROGRESS);
  const [exams,     setExams]     = useState(INIT_EXAMS);
  const [wrong,     setWrong]     = useState(INIT_WRONG);
  const [notices,   setNotices]   = useState(INIT_NOTICES);
  const [makeup,    setMakeup]    = useState(INIT_MAKEUP);
  const [collab,    setCollab]    = useState(INIT_COLLAB);
  const [performance, setPerformance] = useState(INIT_PERFORMANCE);
  const [goals,     setGoals]     = useState(GOALS);

  // filters & selection
  const [selClass,  setSelClass]  = useState(null);
  const [attDate,   setAttDate]   = useState(today);
  const [attClass,  setAttClass]  = useState(classes[0]?.id||1);
  const [attRec,    setAttRec]    = useState({});

  // modals
  const [showAddClass,    setShowAddClass]    = useState(false);
  const [showAddStudent,  setShowAddStudent]  = useState(false);
  const [showAddProgress, setShowAddProgress] = useState(false);
  const [showAddExam,     setShowAddExam]     = useState(false);
  const [editExam,        setEditExam]        = useState(null); // 수정 중인 시험 객체
  const [showWrongModal,   setShowWrongModal]   = useState(false);
  const [editWrong,        setEditWrong]        = useState(null);
  const [wForm,            setWForm]            = useState({ classId:'', unit:'', topic:'', errorRate:50, type:'개념오류', students:[], count:1 });
  const [scoreExamId,     setScoreExamId]     = useState(null); // 점수 입력 패널 열린 시험 ID
  const [scoreInput,      setScoreInput]      = useState({});   // 점수 임시 입력값
  const [showAddNotice,   setShowAddNotice]   = useState(false);
  const [showAddMakeup,   setShowAddMakeup]   = useState(false);
  const [showAddCollab,   setShowAddCollab]   = useState(false);
  const [showReport,      setShowReport]      = useState(false);
  const [reportClass,     setReportClass]     = useState(null);
  const [reportText,      setReportText]      = useState("");
  const [generating,      setGenerating]      = useState(false);
  const [showPointModal,  setShowPointModal]  = useState(false);
  const [pointTarget,     setPointTarget]     = useState(null);
  const [showEditClass,   setShowEditClass]   = useState(false);
  const [editClassData,   setEditClassData]   = useState(null);
  const [showProgressModal,setShowProgressModal]=useState(false);
  const [progressTarget,  setProgressTarget]  = useState(null);  // classId
  const [showScoreModal,  setShowScoreModal]  = useState(false);
  const [showWithdrawModal,setShowWithdrawModal]=useState(false);
  const [withdrawTarget,  setWithdrawTarget]  = useState(null); // student id
  const [withdrawForm,    setWithdrawForm]    = useState({ date: new Date().toISOString().split('T')[0], reason:'', note:'' });
  const [studentViewMode, setStudentViewMode] = useState('active'); // 'active' | 'transferred' | 'withdrawn'
  const [showTransferModal,setShowTransferModal]=useState(false);
  const [transferTarget,  setTransferTarget]  = useState(null); // student id
  const [transferForm,    setTransferForm]    = useState({ date: new Date().toISOString().split('T')[0], toInstructor:'', toClass:'', reason:'', note:'' });
  // 강사 명부
  const [instructorList,  setInstructorList]  = useState(() => {
    try { return JSON.parse(localStorage.getItem(`sb:instructors:${mode}`) || '[]'); } catch { return []; }
  });
  const saveInstructorList = (list) => {
    setInstructorList(list);
    try { localStorage.setItem(`sb:instructors:${mode}`, JSON.stringify(list)); } catch {}
  };
  const [showInstructorMgr,setShowInstructorMgr]=useState(false);
  const [instrForm,       setInstrForm]       = useState({ name:'', subject:'', phone:'' });
  const [scoreStudentId,  setScoreStudentId]  = useState(null);
  const [scoreTab,        setScoreTab]        = useState('school'); // 'school' | 'mock'
  // 학교 성적 폼
  const [schForm, setSchForm] = useState({ year:new Date().getFullYear()+'', semester:'1학기', subject:'수학', score:'', grade:'', rank:'', note:'' });
  // 모의고사 폼
  const [mockForm, setMockForm] = useState({ date:'', name:'', korean:'', math:'', english:'', sci1:'', sci2:'', koreanGrade:'', mathGrade:'', englishGrade:'', percentile:'', note:'' });

  // forms
  const [cForm, setCForm] = useState({ name:"",subject:"수학",day:"",time:"",room:"",textbook:"",totalWeeks:20,color:"#7C3AED" });
  const [sForm, setSForm] = useState({ classId:"",name:"",grade:"중3",avatar:"",level:"중",phone:"",parentPhone:"",memo:"",school:"",curriculum:"중등과정" });
  const [pForm, setPForm] = useState({ classId:"",chapter:"",planned:"",actual:"",completionRate:100,note:"" });
  const [eForm, setEForm] = useState({ classId:"",name:"",date:"",range:"",type:"원내시험",passLine:70 });
  const [nForm, setNForm] = useState({ classId:"",target:"전체",type:"공지",title:"",content:"" });
  const [mForm, setMForm] = useState({ classId:"",studentId:"",originalDate:"",makeupDate:"",reason:"",note:"" });
  const [coForm,setCoForm]= useState({ studentId:"",toInstructor:"",type:"인수인계",content:"",urgent:false });
  // 과외 전용 state
  const TUITION_KEY = `sb:tuition:${mode}`;
  const [tuition, setTuition] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`sb:tuition:${mode}`) || '[]'); } catch { return []; }
  });
  const saveTuition = (data) => { setTuition(data); try { localStorage.setItem(`sb:tuition:${mode}`, JSON.stringify(data)); } catch {} };
  const [showAddTuition, setShowAddTuition] = useState(false);
  const [tForm, setTForm] = useState({ studentId:'', month:'', amount:0, paid:false, paidDate:'', memo:'' });
  const [lessonLog, setLessonLog] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`sb:lessonlog:${mode}`) || '[]'); } catch { return []; }
  });
  const saveLessonLog = (data) => { setLessonLog(data); try { localStorage.setItem(`sb:lessonlog:${mode}`, JSON.stringify(data)); } catch {} };
  const [showAddLesson, setShowAddLesson] = useState(false);
  const [editLesson, setEditLesson] = useState(null); // 수업일지 수정
  const [lForm, setLForm] = useState({ studentId:'', date:today, subject:'수학', content:'', homework:'', nextPlan:'', understanding:3 });
  // 저장된 리포트 목록
  const REPORT_KEY = `sb:reports:${mode}`;
  const [savedReports, setSavedReports] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`sb:reports:${mode}`) || '[]'); } catch { return []; }
  });
  const saveReports = (data) => { setSavedReports(data); try { localStorage.setItem(`sb:reports:${mode}`, JSON.stringify(data)); } catch {} };
  const [reportModal, setReportModal] = useState(null); // { studentId, text, id? }
  // 수강확인증 커스터마이징
  const CERT_KEY = `sb:certs:${mode}`;
  const [certs, setCerts] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`sb:certs:${mode}`) || '{}'); } catch { return {}; }
  }); // { [studentId]: { subject, startDate, endDate, note } }
  const saveCerts = (data) => { setCerts(data); try { localStorage.setItem(`sb:certs:${mode}`, JSON.stringify(data)); } catch {} };
  const [certEditId, setCertEditId] = useState(null); // 수강확인증 수정 중인 studentId

  // 항상 최신 가격을 localStorage에서 직접 읽어서 계산 (시스템 설정 연동)
  // planVersion이 변할 때마다 React가 리렌더하여 최신 가격 반영
  const livePlans = planVersion >= 0 ? getPlans(mode) : getPlans(mode);
  PLANS = livePlans;
  const plan = livePlans.find(p => p.id === currentPlan) || livePlans[2] || livePlans[0];
  // 과외 모드: 플랜 체계가 달라서 group 기준을 한 단계 낮춤
  // basic→null(항상 가능), standard→basic, premium→standard, pro→premium
  const tutorGroupMap = { 'basic': null, 'standard': 'basic', 'premium': 'standard', 'pro': 'premium' };
  const isOk = (g) => {
    if (!g) return true;
    if (isTutorMode) {
      const mappedG = tutorGroupMap[g] ?? g;
      return !mappedG || planOrder[currentPlan] >= planOrder[mappedG];
    }
    return planOrder[currentPlan] >= planOrder[g];
  };
  const stOf = (id) => students.find(s=>s.id===id);
  const clOf = (id) => classes.find(c=>c.id===id);
  const classStudents = (cid) => students.filter(s=>s.classId===cid && s.status!=='withdrawn' && s.status!=='transferred');

  // 오늘 출결 미입력 반
  const noAttToday = classes.filter(cl=>!attendance.find(a=>a.classId===cl.id&&a.date===today));
  // 미수 보강
  const pendingMakeup = makeup.filter(m=>m.status==="미정"||!m.approvedByDirector);
  // 최근 오답률 높은 단원
  const highWrong = [...wrong].sort((a,b)=>b.errorRate-a.errorRate).slice(0,3);

  // 보고서 생성
  const openReport = (cl) => {
    setReportClass(cl); setReportText(""); setGenerating(true); setShowReport(true);
    const prog = progress.filter(p=>p.classId===cl.id).sort((a,b)=>b.week-a.week)[0];
    const stList = classStudents(cl.id);
    const examList = exams.filter(e=>e.classId===cl.id);
    const avgPts = stList.length ? Math.round(stList.reduce((a,s)=>a+s.points,0)/stList.length) : 0;
    const totalAbsent = stList.reduce((a,s)=>a+s.absent,0);
    const full = `[원장님 보고] ${cl.name} 주간 수업 보고서\n작성일: ${today}\n담당 강사: 김수학\n\n━━━━━━━━━━━━━━━━━━━━\n📋 수업 진도 현황\n━━━━━━━━━━━━━━━━━━━━\n• 담당반: ${cl.name} (${cl.subject})\n• 교재: ${cl.textbook}\n• 현재 진도: ${prog?.chapter||"-"} (${cl.currentWeek}주차/${cl.totalWeeks}주)\n• 진도율: ${Math.round(cl.currentWeek/cl.totalWeeks*100)}%\n• 이번 주 수업: ${prog?.actual||"기록 없음"}\n• 이행도: ${prog?.completionRate||100}%\n\n━━━━━━━━━━━━━━━━━━━━\n👥 학생 현황\n━━━━━━━━━━━━━━━━━━━━\n• 등록 학생: ${stList.length}명\n• 이번 주 결석: ${totalAbsent}건\n• 평균 포인트: ${avgPts}점\n${stList.filter(s=>s.absent>=2).length>0?`⚠️ 결석 다수: ${stList.filter(s=>s.absent>=2).map(s=>s.name).join(", ")}\n`:""}\n━━━━━━━━━━━━━━━━━━━━\n📝 시험 현황\n━━━━━━━━━━━━━━━━━━━━\n${examList.length>0?examList.map(e=>`• ${e.name} (${e.date}): 평균 ${Object.values(e.scores).length>0?Math.round(Object.values(e.scores).reduce((a,b)=>a+b,0)/Object.values(e.scores).length):"-"}점`).join("\n"):"• 예정된 시험 없음"}\n\n━━━━━━━━━━━━━━━━━━━━\n🔍 취약 단원 & 특이사항\n━━━━━━━━━━━━━━━━━━━━\n${wrong.filter(w=>w.classId===cl.id).map(w=>`• ${w.unit} > ${w.topic}: 오답률 ${w.errorRate}%`).join("\n")||"• 특이사항 없음"}\n\n다음 주 수업도 최선을 다하겠습니다.\n감사합니다 🙏`;
    let i=0; const iv=setInterval(()=>{ if(i<=full.length){setReportText(full.slice(0,i));i+=5;}else{clearInterval(iv);setGenerating(false);}},12);
  };

  // 포인트 지급
  const givePoints = (sid, pts, reason) => {
    setStudents(p=>p.map(s=>s.id===sid?{...s,points:s.points+pts}:s));
  };

  // 배지 자동 부여
  const checkBadges = (s) => {
    const badges = [...(s.badge||[])];
    if(s.absent===0 && !badges.includes("개근왕")) badges.push("개근왕");
    if(s.points>=400 && !badges.includes("성적왕")) badges.push("성적왕");
    return badges;
  };

  const isTutorMode = mode === 'tutor';
  const nav = isTutorMode ? [
    { id:"dashboard",    icon:"⊞",  label:"대시보드",         group:null },
    { id:"students",     icon:"👤",  label:"학생 관리",         group:null },
    { id:"attendance",   icon:"✅",  label:"출결 관리",         group:null },
    { id:"schedule",     icon:"📅",  label:"수업 일정",         group:null },
    { id:"lesson-log",   icon:"📓",  label:"수업일지",           group:"basic", isNew:true },
    { id:"tuition",      icon:"💰",  label:"수납 관리",          group:"basic", isNew:true },
    { id:"notify",       icon:"📣",  label:"학부모 소통",        group:"basic", isNew:true },
    { id:"makeup",       icon:"🔁",  label:"보강·결보강",        group:"basic", isNew:true },
    { id:"exam",         icon:"📝",  label:"시험·성적 관리",     group:"standard", isNew:true },
    { id:"wrong",        icon:"🔍",  label:"오답·취약단원",      group:"standard", isNew:true },
    { id:"parent-report",icon:"📈",  label:"학부모 리포트",      group:"standard", isNew:true },
    { id:"points",       icon:"🏆",  label:"포인트·동기부여",    group:"standard", isNew:true },
    { id:"receipt",      icon:"🧾",  label:"수강확인증 발급",    group:"premium",  isNew:true },
    { id:"cs_manager",   icon:"📞",  label:"전담 CS 매니저",     group:"pro",      isNew:true },
  ] : [
    { id:"dashboard",   icon:"⊞", label:"대시보드",       group:null },
    { id:"classes",     icon:"🏫", label:"반 관리",        group:null },
    { id:"students",    icon:"👥", label:"학생 관리",      group:null },
    { id:"attendance",  icon:"✅", label:"출결 관리",      group:null },
    { id:"schedule",    icon:"📅", label:"수업 스케줄",    group:null },
    { id:"progress",    icon:"📋", label:"반별 진도 관리", group:"basic",    isNew:true },
    { id:"report",      icon:"📊", label:"원장님 보고",    group:"basic",    isNew:true },
    { id:"notify",      icon:"📣", label:"학부모 알림",    group:"basic",    isNew:true },
    { id:"makeup",      icon:"🔁", label:"보강·결보강",    group:"basic",    isNew:true },
    { id:"exam",        icon:"📝", label:"시험·레벨테스트",group:"standard", isNew:true },
    { id:"wrong",       icon:"🔍", label:"오답·취약단원",  group:"standard", isNew:true },
    { id:"points",      icon:"🏆", label:"포인트·랭킹",   group:"standard", isNew:true },
    { id:"performance", icon:"💼", label:"강사 성과 관리", group:"premium",  isNew:true },
    { id:"collab",      icon:"🤝", label:"동료 강사 협업", group:"premium",  isNew:true },
    { id:"cs_manager",  icon:"📞", label:"전담 CS 매니저", group:"pro",      isNew:true },
    { id:"api_connect", icon:"🔗", label:"API 연동 설정",  group:"pro",      isNew:true },
  ];
  const sections = isTutorMode ? [
    { label:null,             ids:["dashboard","students","attendance","schedule"] },
    { label:"🌱 베이직+",   ids:["lesson-log","tuition","notify","makeup"] },
    { label:"⭐ 스탠다드+", ids:["exam","wrong","parent-report","points"] },
    { label:"💎 프리미엄+", ids:["receipt"] },
    { label:"🚀 프로 전용", ids:["cs_manager"] },
  ] : [
    { label:null,              ids:["dashboard","classes","students","attendance","schedule"] },
    { label:"🌱 베이직+",    ids:["progress","report","notify","makeup"] },
    { label:"⭐ 스탠다드+",  ids:["exam","wrong","points"] },
    { label:"💎 프리미엄+",  ids:["performance","collab"] },
    { label:"🚀 프로 전용",  ids:["cs_manager","api_connect"] },
  ];

  return (
    <div style={{ display:"flex",height:"100vh",fontFamily:"'Apple SD Gothic Neo','Noto Sans KR',sans-serif",background:T.bg,overflow:"hidden",position:"relative" }}>

      {/* ── 모바일 백드롭 ── */}
      {sideOpen && window.innerWidth < 768 && (
        <div onClick={()=>setSideOpen(false)} style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.5)",zIndex:199 }}/>
      )}

      {/* ── SIDEBAR ── */}
      <div style={window.innerWidth < 768
        ? { position:"fixed",top:0,left:0,width:"72vw",maxWidth:260,height:"100vh",zIndex:200,
            background:T.sidebar,display:"flex",flexDirection:"column",
            transform:sideOpen?"translateX(0)":"translateX(-100%)",
            transition:"transform .22s ease",boxShadow:sideOpen?"4px 0 24px rgba(0,0,0,.3)":"none" }
        : { width:sideOpen?226:0,overflow:"hidden",background:T.sidebar,display:"flex",flexDirection:"column",flexShrink:0,transition:"width .22s ease" }
      }>
        {/* ── 학원 프로필 영역 ── */}
        <div style={{ padding:"16px 14px 14px",borderBottom:"1px solid rgba(255,255,255,.08)",position:"relative" }}>
          {/* 편집 버튼 */}
          <button onClick={()=>{ setProfileDraft({...profile}); setShowProfileEdit(true); }}
            style={{ position:"absolute",top:10,right:10,background:"rgba(255,255,255,.08)",border:"none",color:"#94A3B8",fontSize:12,cursor:"pointer",borderRadius:6,padding:"3px 7px",lineHeight:1.4 }}>✏️</button>

          {/* 로고 + 학원명 */}
          <div style={{ display:"flex",alignItems:"center",gap:10,marginBottom:8 }}>
            <div style={{ width:40,height:40,borderRadius:10,background:"rgba(124,58,237,.3)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0,border:"1px solid rgba(124,58,237,.5)" }}>
              {profile.logoEmoji||'🏫'}
            </div>
            <div style={{ minWidth:0 }}>
              <div style={{ fontSize:14,fontWeight:900,color:"#fff",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis" }}>
                {profile.academy || (mode==='tutor'?'내 과외':'내 학원')}
              </div>
              <div style={{ fontSize:11,color:"#94A3B8",marginTop:1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis" }}>
                {profile.instructor ? `👤 ${profile.instructor}` : (mode==='tutor'?'과외 선생님':'학원 강사')}
              </div>
            </div>
          </div>

          {/* 미입력 안내 */}
          {!profileFilled && (
            <button onClick={()=>{ setProfileDraft({...profile}); setShowProfileEdit(true); }}
              style={{ width:"100%",padding:"6px 0",background:"rgba(124,58,237,.2)",border:"1px dashed rgba(124,58,237,.5)",borderRadius:7,color:"#C4B5FD",fontSize:11,cursor:"pointer",fontWeight:600 }}>
              ✏️ 학원명 / 강사명 입력하기
            </button>
          )}

          {/* 업종 배지 */}
          <div style={{ marginTop:8,display:"inline-flex",alignItems:"center",gap:5,background:"rgba(124,58,237,.15)",border:"1px solid rgba(124,58,237,.4)",borderRadius:6,padding:"3px 9px" }}>
            <span style={{ fontSize:10,color:"#C4B5FD",fontWeight:700 }}>{mode==='tutor'?'👨‍🏫 과외 선생님 전용':'🏛️ 학원 강사 전용'}</span>
          </div>
        </div>
        <nav style={{ flex:1,padding:"8px 8px",overflowY:"auto" }}>
          {sections.map((sec,si)=>(
            <div key={si}>
              {sec.label&&<div style={{ fontSize:10,color:"#475569",fontWeight:700,padding:"8px 12px 4px",letterSpacing:.4 }}>{sec.label}</div>}
              {sec.ids.map(id=>{
                const n=nav.find(x=>x.id===id); if(!n) return null;
                const ok=isOk(n.group);
                return (
                  <button key={n.id} onClick={()=>{ setTab(n.id); if(window.innerWidth<768) setSideOpen(false); }} style={{ display:"flex",alignItems:"center",gap:9,width:"100%",padding:"8px 12px",borderRadius:8,border:"none",cursor:"pointer",marginBottom:1,background:tab===n.id?"rgba(124,58,237,.2)":"transparent",color:tab===n.id?"#fff":ok?"#94A3B8":"#374151",fontSize:13,fontWeight:tab===n.id?700:400,textAlign:"left",opacity:ok?1:.5 }}>
                    <span>{n.icon}</span>
                    <span style={{ flex:1 }}>{n.label}</span>
                    {n.isNew&&ok&&<span style={{ fontSize:9,background:"#EC4899",color:"#fff",padding:"2px 5px",borderRadius:8,fontWeight:700 }}>NEW</span>}
                    {!ok&&<span style={{ fontSize:10 }}>🔒</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div style={{ margin:"0 12px 10px",padding:"12px 14px",background:"linear-gradient(135deg,rgba(124,58,237,.15),rgba(245,158,11,.1))",borderRadius:10,border:"1px solid rgba(124,58,237,.25)",cursor:"pointer" }} onClick={()=>setShowSub(true)}>
          <div style={{ fontSize:10,color:"#94A3B8",marginBottom:3 }}>현재 구독 플랜</div>
          <div style={{ fontSize:13,fontWeight:800,color:"#fff" }}>{plan.emoji} {plan.name} · {plan.price.toLocaleString()}원/월</div>
          <div style={{ fontSize:10,color:"#C4B5FD",marginTop:3 }}>플랜 변경 / 결제 →</div>
        </div>
        <div style={{ padding:"12px 18px",borderTop:"1px solid rgba(255,255,255,.08)" }}>
          <div style={{ fontSize:11,color:"#64748B" }}>{profile.instructor || (mode==='tutor'?'과외 선생님':'학원 강사님')}</div>
          <div style={{ fontSize:12,color:"#94A3B8",marginTop:2 }}>스마트빌드 (SmartBuild)</div>
          {onReset && (
            <button onClick={onReset} style={{ marginTop:10,width:"100%",padding:"8px 0",background:"rgba(255,255,255,.06)",border:"1px solid rgba(255,255,255,.1)",borderRadius:8,color:"#94A3B8",fontSize:12,cursor:"pointer",fontWeight:600 }}>← 다른 서비스</button>
          )}
        </div>
      </div>

      {/* ── MAIN ── */}
      <div style={{ flex:1,overflow:"auto",minWidth:0,paddingBottom: window.innerWidth < 768 ? 64 : 0 }}>
        {/* Header */}
        <div style={{ background:C.white,borderBottom:`1px solid ${C.border}`,padding:"10px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",position:"sticky",top:0,zIndex:10,gap:8 }}>
          <div style={{ display:"flex",alignItems:"center",gap:10,minWidth:0 }}>
            <button onClick={()=>setSideOpen(!sideOpen)} style={{ background:"none",border:"none",fontSize:20,cursor:"pointer",color:C.muted,padding:"2px 6px",flexShrink:0 }}>☰</button>
            <div style={{ minWidth:0 }}>
              <div style={{ fontSize:16,fontWeight:800,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis" }}>{nav.find(n=>n.id===tab)?.label}</div>
              <div style={{ fontSize:11,color:C.muted }}>{isTutorMode?"담당 학생":"학생"} {students.filter(s=>!s.status||s.status==="active").length}명</div>
            </div>
          </div>
          <div style={{ display:"flex",gap:6,flexWrap:"wrap",justifyContent:"flex-end",flexShrink:0 }}>
            {tab==="classes"&&(
              classes.length>=plan.classes
                ? <div style={{ display:"flex",gap:8 }}>
                    <Btn onClick={()=>setShowSub(true)} bg="#FEF3C7" color="#92400E" style={{ border:"1px solid #FDE68A",fontSize:11 }}>🔒 {plan.classes}개 한도 · 업그레이드</Btn>
                  </div>
                : <Btn onClick={()=>setShowAddClass(true)}>＋ 반 개설</Btn>
            )}
            {tab==="students"&&<>
              {!isTutorMode&&<Btn onClick={()=>setShowInstructorMgr(true)} bg="#F1F5F9" color="#374151" style={{ border:"1px solid #E2E8F0",fontSize:12 }}>👨‍🏫 강사 명부</Btn>}
              <Btn onClick={()=>setShowAddStudent(true)} disabled={students.filter(s=>!s.status||s.status==='active').length>=plan.students}>+ 학생</Btn>
            </>}
            {tab==="progress"    &&<Btn onClick={()=>setShowAddProgress(true)}>+ 진도</Btn>}
            {tab==="exam"        &&<Btn onClick={()=>setShowAddExam(true)}>+ 시험</Btn>}
            {tab==="notify"      &&<Btn onClick={()=>setShowAddNotice(true)}>+ 알림</Btn>}
            {tab==="makeup"      &&<Btn onClick={()=>setShowAddMakeup(true)}>+ 보강</Btn>}
            {tab==="collab"      &&<Btn onClick={()=>setShowAddCollab(true)}>+ 협업</Btn>}
            {tab==="report"      &&<Btn onClick={()=>{ if(classes[0])openReport(classes[0]); }}>📊</Btn>}
            {tab==="lesson-log"  &&<Btn onClick={()=>setShowAddLesson(true)}>+ 수업일지</Btn>}
            {tab==="tuition"     &&<Btn onClick={()=>setShowAddTuition(true)}>+ 수납 등록</Btn>}
            {tab==="parent-report"&&<Btn onClick={()=>setShowAddLesson(true)}>📋 리포트 작성</Btn>}
            <Btn onClick={()=>setShowSub(true)} bg="#fff" color={plan.color} style={{ border:`2px solid ${plan.color}`,fontSize:12 }}>{plan.emoji}</Btn>
            {onReset && (
              <button onClick={() => {
                if (window.confirm('로그아웃 하시겠습니까? 다른 서비스 선택 화면으로 돌아갑니다.')) {
                  localStorage.removeItem('mathiq:activeSub');
                  onReset();
                }
              }} style={{ padding:'6px 12px', background:'#FEF2F2', color:'#DC2626', border:'1px solid #FECACA', borderRadius:8, fontSize:12, fontWeight:700, cursor:'pointer', whiteSpace:'nowrap', flexShrink:0 }}>
                🚪 로그아웃
              </button>
            )}
          </div>
        </div>

        <div style={{ padding:"16px clamp(12px,3vw,22px)" }}>

          {/* ══ DASHBOARD ══ */}
          {tab==="dashboard"&&<>
            {isTutorMode ? (
              /* ══ 과외 전용 대시보드 ══ */
              <>
                {/* 인사 배너 */}
                <div style={{background:"linear-gradient(135deg,#4C1D95,#7C3AED)",borderRadius:14,padding:"16px 20px",marginBottom:16,display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10}}>
                  <div>
                    <div style={{color:"rgba(255,255,255,.7)",fontSize:12,marginBottom:3}}>{new Date().toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short'})}</div>
                    <div style={{color:"#fff",fontSize:17,fontWeight:900}}>안녕하세요, {profile.instructor||'선생님'} 👋</div>
                    {profile.academy && <div style={{color:"rgba(255,255,255,.65)",fontSize:12,marginTop:2}}>{profile.academy}</div>}
                  </div>
                  <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
                    {pendingMakeup.length>0&&<div style={{background:"rgba(245,158,11,.2)",border:"1px solid rgba(245,158,11,.4)",borderRadius:8,padding:"6px 12px",fontSize:12,color:"#FCD34D",fontWeight:700}}>🔁 보강 대기 {pendingMakeup.length}건</div>}
                    {tuition.filter(t=>!t.paid).length>0&&<div style={{background:"rgba(239,68,68,.25)",border:"1px solid rgba(239,68,68,.4)",borderRadius:8,padding:"6px 12px",fontSize:12,color:"#FCA5A5",fontWeight:700}}>💰 미납 {tuition.filter(t=>!t.paid).length}건</div>}
                    {pendingMakeup.length===0&&tuition.filter(t=>!t.paid).length===0&&<div style={{background:"rgba(16,185,129,.2)",border:"1px solid rgba(16,185,129,.4)",borderRadius:8,padding:"6px 12px",fontSize:12,color:"#6EE7B7",fontWeight:700}}>✅ 오늘 이상 없음</div>}
                  </div>
                </div>
                {/* 요약 통계 */}
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:13,marginBottom:16}}>
                  <Stat icon="👤" label="담당 학생" value={students.filter(s=>!s.status||s.status==='active').length+"명"}/>
                  <Stat icon="📓" label="이번달 수업일지" value={lessonLog.filter(l=>l.date.startsWith(today.slice(0,7))).length+"건"} color={T.primary} bg={T.primaryLight}/>
                  <Stat icon="💰" label="미납" value={tuition.filter(t=>!t.paid).length+"건"} color={tuition.filter(t=>!t.paid).length>0?C.danger:C.success} bg={tuition.filter(t=>!t.paid).length>0?"#FEF2F2":"#ECFDF5"}/>
                  <Stat icon="🔁" label="보강 대기" value={pendingMakeup.length+"건"} color={pendingMakeup.length>0?C.warning:C.success} bg={pendingMakeup.length>0?"#FFFBEB":"#ECFDF5"}/>
                </div>
                {/* 오늘 할 일 + 최근 수업일지 */}
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:14,marginBottom:14}}>
                  <Card style={{padding:20}}>
                    <H>🔔 오늘 할 일</H>
                    <div style={{display:"flex",flexDirection:"column",gap:7}}>
                      {pendingMakeup.map(m=>{const s=stOf(m.studentId);return<div key={m.id} style={{padding:"8px 11px",background:"#FFFBEB",borderRadius:8,fontSize:12}}>🔁 <strong>{s?.name}</strong> 보강 {m.approvedByDirector?"날짜 미지정":"승인 대기"}</div>;})}
                      {tuition.filter(t=>!t.paid).map(t=>{const s=stOf(t.studentId);return<div key={t.id} style={{padding:"8px 11px",background:"#FEF2F2",borderRadius:8,fontSize:12}}>💰 <strong>{s?.name}</strong> {t.month} 수강료 미납</div>;})}
                      {pendingMakeup.length===0&&tuition.filter(t=>!t.paid).length===0&&<div style={{color:C.muted,fontSize:13}}>✅ 오늘 할 일이 없습니다!</div>}
                    </div>
                  </Card>
                  <Card style={{padding:20}}>
                    <H>📓 최근 수업일지</H>
                    {[...lessonLog].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4).map(l=>{
                      const s=stOf(l.studentId);
                      return <div key={l.id} style={{padding:"8px 11px",background:"#F8FAFC",borderRadius:8,marginBottom:6,fontSize:12}}>
                        <div style={{fontWeight:700}}>{s?.name} <span style={{color:C.muted,fontWeight:400}}>· {l.date}</span></div>
                        <div style={{color:C.muted,marginTop:2}}>{l.content.slice(0,45)}...</div>
                      </div>;
                    })}
                    {lessonLog.length===0&&<div style={{color:C.muted,fontSize:12,textAlign:"center",padding:"12px 0"}}>아직 수업일지가 없습니다</div>}
                  </Card>
                </div>
                {/* 학생 현황 카드 */}
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:13}}>
                  {students.filter(s=>!s.status||s.status==='active').map(s=>{
                    const recentLog=lessonLog.filter(l=>l.studentId===s.id).sort((a,b)=>b.date.localeCompare(a.date))[0];
                    const unpaid=tuition.filter(t=>t.studentId===s.id&&!t.paid).length;
                    return <Card key={s.id} style={{padding:16,borderTop:`3px solid ${T.primary}`}}>
                      <div style={{display:"flex",gap:9,alignItems:"center",marginBottom:10}}>
                        <Av char={s.avatar||s.name[0]} color={T.primary} size={32}/>
                        <div>
                          <div style={{fontWeight:800,fontSize:14}}>{s.name}</div>
                          <div style={{fontSize:11,color:C.muted}}>{s.grade}</div>
                        </div>
                      </div>
                      {recentLog&&<div style={{fontSize:11,color:C.muted,marginBottom:5}}>📓 최근: {recentLog.date} · {recentLog.content.slice(0,20)}...</div>}
                      {unpaid>0&&<Bdg text={`💰 미납 ${unpaid}건`} color={C.danger} bg="#FEF2F2"/>}
                    </Card>;
                  })}
                </div>
              </>
            ) : (
              /* ══ 학원 강사 기존 대시보드 ══ */
              <>
            {/* 인사 배너 */}
            <div style={{ background:"linear-gradient(135deg,#4C1D95,#7C3AED)",borderRadius:14,padding:"16px 20px",marginBottom:16,display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:10 }}>
              <div>
                <div style={{ color:"rgba(255,255,255,.7)",fontSize:12,marginBottom:3 }}>
                  {new Date().toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short'})}
                </div>
                <div style={{ color:"#fff",fontSize:17,fontWeight:900 }}>
                  안녕하세요, {profile.instructor||'선생님'} 👋
                </div>
                {profile.academy && <div style={{ color:"rgba(255,255,255,.65)",fontSize:12,marginTop:2 }}>{profile.academy}</div>}
              </div>
              <div style={{ display:"flex",gap:10,flexWrap:"wrap" }}>
                {noAttToday.length>0 && (
                  <div style={{ background:"rgba(239,68,68,.25)",border:"1px solid rgba(239,68,68,.4)",borderRadius:8,padding:"6px 12px",fontSize:12,color:"#FCA5A5",fontWeight:700 }}>
                    ⚠️ 출결 미입력 {noAttToday.length}반
                  </div>
                )}
                {pendingMakeup.length>0 && (
                  <div style={{ background:"rgba(245,158,11,.2)",border:"1px solid rgba(245,158,11,.4)",borderRadius:8,padding:"6px 12px",fontSize:12,color:"#FCD34D",fontWeight:700 }}>
                    🔁 보강 대기 {pendingMakeup.length}건
                  </div>
                )}
                {noAttToday.length===0 && pendingMakeup.length===0 && (
                  <div style={{ background:"rgba(16,185,129,.2)",border:"1px solid rgba(16,185,129,.4)",borderRadius:8,padding:"6px 12px",fontSize:12,color:"#6EE7B7",fontWeight:700 }}>
                    ✅ 오늘 이상 없음
                  </div>
                )}
              </div>
            </div>

            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:13,marginBottom:16 }}>
              <Stat icon="🏫" label="운영 반" value={classes.length+"반"} sub={`학생 ${students.length}명`}/>
              <Stat icon="✅" label="오늘 출결 미입력" value={noAttToday.length+"반"} color={noAttToday.length>0?C.danger:C.success} bg={noAttToday.length>0?"#FEF2F2":"#ECFDF5"} sub={noAttToday.length>0?noAttToday.map(c=>c.name).join(", "):"모두 완료"}/>
              <Stat icon="🔁" label="보강 미처리" value={pendingMakeup.length+"건"} color={pendingMakeup.length>0?C.warning:C.success} bg={pendingMakeup.length>0?"#FFFBEB":"#ECFDF5"}/>
              <Stat icon="🔍" label="고오답 단원" value={highWrong[0]?.topic||"-"} sub={highWrong[0]?`오답률 ${highWrong[0].errorRate}%`:""} color={C.danger} bg="#FEF2F2"/>
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:14,marginBottom:14 }}>
              <Card style={{ padding:20 }}>
                <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14 }}>
                  <H style={{ marginBottom:0 }}>📋 반별 진도 현황</H>
                  <button onClick={()=>setShowAddClass(true)}
                    style={{ padding:"5px 12px",background:T.primary,color:"#fff",border:"none",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                    ＋ 반 추가
                  </button>
                </div>
                {classes.length===0 && <div style={{ color:C.muted,fontSize:13,textAlign:"center",padding:"16px 0" }}>등록된 반이 없습니다</div>}
                {classes.map(cl=>{
                  const prog=Math.round(cl.currentWeek/cl.totalWeeks*100);
                  const stCnt=classStudents(cl.id).length;
                  return <div key={cl.id} style={{ marginBottom:14 }}>
                    <div style={{ display:"flex",justifyContent:"space-between",fontSize:13,marginBottom:5 }}>
                      <div style={{ display:"flex",gap:8,alignItems:"center" }}>
                        <div style={{ width:10,height:10,borderRadius:"50%",background:cl.color }}/>
                        <span style={{ fontWeight:700 }}>{cl.name}</span>
                        <span style={{ fontSize:11,color:C.muted }}>{cl.subject} · {stCnt}명</span>
                      </div>
                      <div style={{ display:"flex",gap:6,alignItems:"center" }}>
                        <span style={{ fontSize:11,color:C.muted }}>{cl.currentWeek}/{cl.totalWeeks}주</span>
                        <span style={{ fontWeight:700,color:cl.color }}>{prog}%</span>
                        <button onClick={()=>{ setEditClassData({...cl}); setShowEditClass(true); }}
                          style={{ padding:"2px 7px",background:"#EFF6FF",color:"#1D4ED8",border:"1px solid #BFDBFE",borderRadius:5,fontSize:10,fontWeight:700,cursor:"pointer" }}>✏️</button>
                        <button onClick={()=>{ if(window.confirm(`"${cl.name}" 반을 삭제하시겠습니까?`)) setClasses(p=>p.filter(x=>x.id!==cl.id)); }}
                          style={{ padding:"2px 7px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:5,fontSize:10,fontWeight:700,cursor:"pointer" }}>🗑️</button>
                      </div>
                    </div>
                    <Bar value={prog} color={cl.color}/>
                    <div style={{ fontSize:11,color:C.muted,marginTop:3 }}>현재: {cl.targetCh}</div>
                  </div>;
                })}
              </Card>
              <Card style={{ padding:20 }}>
                <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14 }}>
                  <H style={{ marginBottom:0 }}>🔔 오늘 할 일</H>
                  <button onClick={()=>setShowAddStudent(true)}
                    style={{ padding:"5px 12px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                    ＋ 학생 추가
                  </button>
                </div>
                <div style={{ display:"flex",flexDirection:"column",gap:7 }}>
                  {noAttToday.map(cl=>(
                    <div key={cl.id} style={{ padding:"8px 11px",background:"#FEF2F2",borderRadius:8,fontSize:12,display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                      <span>✅ <strong>{cl.name}</strong> 출결 미입력</span>
                      <button onClick={()=>{ setAttClass(cl.id); setTab("attendance"); }}
                        style={{ padding:"3px 8px",background:C.danger,color:"#fff",border:"none",borderRadius:5,fontSize:11,fontWeight:700,cursor:"pointer" }}>입력</button>
                    </div>
                  ))}
                  {pendingMakeup.map(m=>{
                    const s=stOf(m.studentId);
                    return<div key={m.id} style={{ padding:"8px 11px",background:"#FFFBEB",borderRadius:8,fontSize:12,display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                      <span>🔁 <strong>{s?.name}</strong> 보강 {m.approvedByDirector?"날짜 미지정":"원장 승인 대기"}</span>
                      <button onClick={()=>setTab("makeup")}
                        style={{ padding:"3px 8px",background:C.warning,color:"#fff",border:"none",borderRadius:5,fontSize:11,fontWeight:700,cursor:"pointer" }}>처리</button>
                    </div>;
                  })}
                  {highWrong.slice(0,2).map(w=>(
                    <div key={w.id} style={{ padding:"8px 11px",background:T.primaryLight,borderRadius:8,fontSize:12,display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                      <span>🔍 <strong>{w.topic}</strong> 오답률 {w.errorRate}%</span>
                      <button onClick={()=>setTab("wrong")}
                        style={{ padding:"3px 8px",background:T.primary,color:"#fff",border:"none",borderRadius:5,fontSize:11,fontWeight:700,cursor:"pointer" }}>보기</button>
                    </div>
                  ))}
                  {noAttToday.length===0&&pendingMakeup.length===0&&highWrong.length===0&&<div style={{ color:C.muted,fontSize:13 }}>✅ 오늘 할 일이 없습니다!</div>}
                </div>
              </Card>
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:13 }}>
              {classes.map(cl=>{
                const stList=classStudents(cl.id);
                const topSt=[...stList].sort((a,b)=>b.points-a.points)[0];
                const lastAtt=attendance.filter(a=>a.classId===cl.id).sort((a,b)=>b.date.localeCompare(a.date))[0];
                const absentCnt=lastAtt?Object.values(lastAtt.records).filter(v=>v==="결석").length:0;
                return <Card key={cl.id} style={{ padding:18,borderTop:`3px solid ${cl.color}` }}>
                  <div style={{ display:"flex",justifyContent:"space-between",marginBottom:10 }}>
                    <div><div style={{ fontSize:15,fontWeight:800 }}>{cl.name}</div><div style={{ fontSize:12,color:C.muted }}>{cl.day} {cl.time}</div></div>
                    <div style={{ display:"flex",gap:5,alignItems:"flex-start" }}>
                      <Bdg text={`${stList.length}명`} color={cl.color} bg={cl.color+"22"}/>
                    </div>
                  </div>
                  <div style={{ fontSize:12,marginBottom:8 }}>최근 결석: <strong style={{ color:absentCnt>0?C.danger:C.success }}>{absentCnt}명</strong></div>
                  {topSt&&<div style={{ display:"flex",alignItems:"center",gap:8,fontSize:12,marginBottom:8 }}>
                    <Av char={topSt.avatar} color={cl.color} size={26}/>
                    <div>1위 <strong>{topSt.name}</strong> {topSt.points}pts</div>
                  </div>}
                  <div style={{ display:"flex",gap:5,marginTop:4 }}>
                    <button onClick={()=>{ setEditClassData({...cl}); setShowEditClass(true); }}
                      style={{ flex:1,padding:"5px 0",background:"#EFF6FF",color:"#1D4ED8",border:"1px solid #BFDBFE",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>✏️ 수정</button>
                    <button onClick={()=>{ setTab("attendance"); }}
                      style={{ flex:1,padding:"5px 0",background:T.primaryLight,color:T.primary,border:"none",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>✅ 출결</button>
                    <button onClick={()=>{ if(window.confirm(`"${cl.name}" 반을 삭제하시겠습니까?`)) setClasses(p=>p.filter(x=>x.id!==cl.id)); }}
                      style={{ flex:1,padding:"5px 0",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>🗑️ 삭제</button>
                  </div>
                </Card>;
              })}
            </div>
            {/* 오늘 수업 스케줄 */}
            {(()=>{
              const todayClasses = classes.filter(cl=>cl.day && cl.day.split(',').map(d=>d.trim()).includes(['월','화','수','목','금','토','일'][new Date().getDay()===0?6:new Date().getDay()-1]));
              return todayClasses.length > 0 ? (
                <Card style={{ padding:20,marginTop:14 }}>
                  <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14 }}>
                    <H style={{ margin:0 }}>📅 오늘 수업 ({['월','화','수','목','금','토','일'][new Date().getDay()===0?6:new Date().getDay()-1]}요일)</H>
                    <span style={{ fontSize:12,color:C.muted }}>{todayClasses.length}반</span>
                  </div>
                  <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
                    {todayClasses.map(cl=>{
                      const stCnt=classStudents(cl.id).length;
                      const lastAtt=attendance.filter(a=>a.classId===cl.id).sort((a,b)=>b.date.localeCompare(a.date))[0];
                      const attDone=lastAtt?.date===new Date().toISOString().split('T')[0];
                      return (
                        <div key={cl.id} style={{ display:"flex",alignItems:"center",gap:12,padding:"10px 14px",background:T.bg,borderRadius:10,borderLeft:`3px solid ${cl.color}` }}>
                          <div style={{ flex:1,minWidth:0 }}>
                            <div style={{ fontWeight:800,fontSize:14,color:C.text }}>{cl.name}</div>
                            <div style={{ fontSize:11,color:C.muted,marginTop:2 }}>{cl.time} · {cl.room} · 학생 {stCnt}명</div>
                          </div>
                          <div style={{ display:"flex",gap:6,flexShrink:0,flexWrap:"wrap",justifyContent:"flex-end" }}>
                            <span style={{ fontSize:11,padding:"3px 8px",borderRadius:6,fontWeight:700,
                              background:attDone?"#ECFDF5":"#FEF2F2",color:attDone?C.success:C.danger }}>
                              {attDone?"✅ 출결 완료":"❗ 출결 미입력"}
                            </span>
                            <button onClick={()=>setTab('attendance')} style={{ fontSize:11,padding:"3px 8px",borderRadius:6,fontWeight:700,background:T.primaryLight,color:T.primary,border:"none",cursor:"pointer" }}>
                              입력 →
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              ) : null;
            })()}


            {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
                💡 추가 대시보드 섹션 (2행)
            ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:14,marginTop:14 }}>

              {/* 💰 이번 달 수납 현황 */}
              {(()=>{
                const curMonth=new Date().toISOString().slice(0,7);
                const paidStudents=students.filter(s=>s.monthlyFee>0&&s.payments?.[curMonth]?.status==="paid");
                const unpaidStudents=students.filter(s=>s.monthlyFee>0&&s.payments?.[curMonth]?.status!=="paid");
                const totalFee=students.filter(s=>s.monthlyFee>0).reduce((a,s)=>a+(s.monthlyFee||0),0);
                const paidFee=paidStudents.reduce((a,s)=>a+(s.monthlyFee||0),0);
                const pct=totalFee>0?Math.round(paidFee/totalFee*100):0;
                return (
                  <Card style={{ padding:20 }}>
                    <H>💰 이번 달 수납 현황</H>
                    <div style={{ display:"flex",alignItems:"center",gap:14,marginBottom:12 }}>
                      <div style={{ position:"relative",width:52,height:52,flexShrink:0 }}>
                        <svg width="52" height="52" viewBox="0 0 52 52" style={{ transform:"rotate(-90deg)" }}>
                          <circle cx="26" cy="26" r="20" fill="none" stroke="#E2E8F0" strokeWidth="6"/>
                          <circle cx="26" cy="26" r="20" fill="none" stroke={pct>=80?C.success:pct>=50?C.warning:C.danger}
                            strokeWidth="6" strokeDasharray={`${pct*1.257} 125.7`} strokeLinecap="round"/>
                        </svg>
                        <div style={{ position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:900,color:C.text }}>{pct}%</div>
                      </div>
                      <div>
                        <div style={{ fontSize:18,fontWeight:900,color:C.text }}>{paidFee.toLocaleString()}원</div>
                        <div style={{ fontSize:11,color:C.muted,marginTop:2 }}>납부 {paidStudents.length}명 / 미납 <span style={{ color:unpaidStudents.length>0?C.danger:C.muted,fontWeight:700 }}>{unpaidStudents.length}명</span></div>
                      </div>
                    </div>
                    {unpaidStudents.length>0 && (
                      <div style={{ background:"#FEF2F2",borderRadius:8,padding:"8px 11px" }}>
                        <div style={{ fontSize:11,color:C.danger,fontWeight:700,marginBottom:4 }}>미납 학생</div>
                        {unpaidStudents.slice(0,3).map(s=>(
                          <div key={s.id} style={{ display:"flex",justifyContent:"space-between",fontSize:12,padding:"2px 0" }}>
                            <span>{s.name}</span><span style={{ color:C.danger,fontWeight:700 }}>{(s.monthlyFee||0).toLocaleString()}원</span>
                          </div>
                        ))}
                        {unpaidStudents.length>3&&<div style={{ fontSize:11,color:C.muted,marginTop:3 }}>외 {unpaidStudents.length-3}명</div>}
                      </div>
                    )}
                    {unpaidStudents.length===0&&<div style={{ fontSize:12,color:C.success,fontWeight:700 }}>✅ 이번 달 전원 납부 완료!</div>}
                  </Card>
                );
              })()}

              {/* ⚠️ 출석 위험 학생 */}
              {(()=>{
                const WARN_ABSENT=3;
                const riskStudents=students.map(s=>{
                  const allAtt=attendance.flatMap(a=>Object.entries(a.records).map(([sid,v])=>({sid,v})));
                  const absCnt=allAtt.filter(x=>x.sid===String(s.id)&&x.v==="결석").length;
                  return {...s,absCnt};
                }).filter(s=>s.absCnt>=WARN_ABSENT).sort((a,b)=>b.absCnt-a.absCnt);
                return (
                  <Card style={{ padding:20 }}>
                    <H>⚠️ 출석 위험 학생</H>
                    <div style={{ fontSize:11,color:C.muted,marginBottom:10 }}>누적 결석 {WARN_ABSENT}회 이상</div>
                    {riskStudents.length===0
                      ? <div style={{ fontSize:13,color:C.success,fontWeight:700 }}>✅ 결석 위험 학생 없음</div>
                      : riskStudents.slice(0,5).map((s,i)=>{
                          const cl=classes.find(c=>c.id===s.classId);
                          return (
                            <div key={s.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"7px 0",borderBottom:i<riskStudents.length-1?`1px solid ${C.border}`:"none" }}>
                              <Av char={s.avatar} color={C.danger} size={28}/>
                              <div style={{ flex:1,minWidth:0 }}>
                                <div style={{ fontWeight:700,fontSize:13 }}>{s.name}</div>
                                <div style={{ fontSize:11,color:C.muted }}>{cl?.name||"-"}</div>
                              </div>
                              <div style={{ textAlign:"right",flexShrink:0 }}>
                                <div style={{ fontSize:15,fontWeight:900,color:s.absCnt>=5?C.danger:C.warning }}>{s.absCnt}회</div>
                                <div style={{ fontSize:10,color:C.muted }}>결석</div>
                              </div>
                            </div>
                          );
                        })
                    }
                  </Card>
                );
              })()}

              {/* 📅 D-Day 카운터 */}
              {(()=>{
                const today=new Date().toISOString().split('T')[0];
                const upcoming=exams.filter(ex=>ex.date>=today).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,4);
                return (
                  <Card style={{ padding:20 }}>
                    <H>📅 다가오는 시험 D-Day</H>
                    {upcoming.length===0
                      ? <div style={{ fontSize:13,color:C.muted }}>예정된 시험이 없습니다</div>
                      : upcoming.map((ex,i)=>{
                          const diff=Math.ceil((new Date(ex.date)-new Date(today))/(1000*60*60*24));
                          const cl=clOf(ex.classId);
                          const urgentColor=diff<=3?C.danger:diff<=7?C.warning:T.primary;
                          return (
                            <div key={ex.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:i<upcoming.length-1?`1px solid ${C.border}`:"none" }}>
                              <div style={{ width:44,height:44,borderRadius:10,background:urgentColor+"18",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",flexShrink:0,border:`1px solid ${urgentColor}33` }}>
                                <div style={{ fontSize:14,fontWeight:900,color:urgentColor,lineHeight:1 }}>{diff===0?"오늘":diff}</div>
                                {diff>0&&<div style={{ fontSize:9,color:urgentColor }}>일 전</div>}
                              </div>
                              <div style={{ flex:1,minWidth:0 }}>
                                <div style={{ fontWeight:700,fontSize:13,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{ex.name}</div>
                                <div style={{ fontSize:11,color:C.muted }}>{cl?.name||"-"} · {ex.date}</div>
                              </div>
                            </div>
                          );
                        })
                    }
                  </Card>
                );
              })()}

              {/* 📈 성적 트렌드 */}
              {(()=>{
                const sortedExams=[...exams].sort((a,b)=>a.date.localeCompare(b.date));
                const trendStudents=students.map(s=>{
                  const myScores=sortedExams.map(ex=>ex.scores?.[s.id]!=null?{date:ex.date,score:ex.scores[s.id],name:ex.name}:null).filter(Boolean);
                  if(myScores.length<2) return null;
                  const prev=myScores[myScores.length-2].score;
                  const curr=myScores[myScores.length-1].score;
                  return {...s,prev,curr,diff:curr-prev,examName:myScores[myScores.length-1].name};
                }).filter(Boolean).sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff)).slice(0,5);
                return (
                  <Card style={{ padding:20 }}>
                    <H>📈 성적 변화 TOP</H>
                    {trendStudents.length===0
                      ? <div style={{ fontSize:13,color:C.muted }}>시험 데이터가 부족합니다</div>
                      : trendStudents.map((s,i)=>(
                          <div key={s.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"7px 0",borderBottom:i<trendStudents.length-1?`1px solid ${C.border}`:"none" }}>
                            <Av char={s.avatar} color={s.diff>0?C.success:s.diff<0?C.danger:C.muted} size={28}/>
                            <div style={{ flex:1,minWidth:0 }}>
                              <div style={{ fontWeight:700,fontSize:13 }}>{s.name}</div>
                              <div style={{ fontSize:11,color:C.muted }}>{s.examName}</div>
                            </div>
                            <div style={{ textAlign:"right",flexShrink:0 }}>
                              <div style={{ fontSize:14,fontWeight:900,color:s.diff>0?C.success:s.diff<0?C.danger:C.muted }}>
                                {s.diff>0?"+":""}{s.diff}점
                              </div>
                              <div style={{ fontSize:10,color:C.muted }}>{s.prev}→{s.curr}</div>
                            </div>
                          </div>
                        ))
                    }
                  </Card>
                );
              })()}

              {/* 🏆 이번 주 포인트 TOP */}
              {(()=>{
                const ranked=[...students].sort((a,b)=>(b.points||0)-(a.points||0)).slice(0,5);
                const maxPts=ranked[0]?.points||1;
                return (
                  <Card style={{ padding:20 }}>
                    <H>🏆 포인트 랭킹</H>
                    {ranked.length===0
                      ? <div style={{ fontSize:13,color:C.muted }}>학생이 없습니다</div>
                      : ranked.map((s,i)=>{
                          const cl=classes.find(c=>c.id===s.classId);
                          const medals=["🥇","🥈","🥉"];
                          return (
                            <div key={s.id} style={{ display:"flex",alignItems:"center",gap:9,padding:"6px 0",borderBottom:i<ranked.length-1?`1px solid ${C.border}`:"none" }}>
                              <div style={{ fontSize:16,width:22,textAlign:"center",flexShrink:0 }}>{medals[i]||`${i+1}`}</div>
                              <Av char={s.avatar} color={i===0?"#F59E0B":i===1?"#6B7280":i===2?"#92400E":T.primary} size={26}/>
                              <div style={{ flex:1,minWidth:0 }}>
                                <div style={{ fontWeight:700,fontSize:13,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{s.name}</div>
                                <div style={{ height:4,background:"#E2E8F0",borderRadius:2,marginTop:3 }}>
                                  <div style={{ height:"100%",width:`${(s.points||0)/maxPts*100}%`,background:i===0?"#F59E0B":T.primary,borderRadius:2 }}/>
                                </div>
                              </div>
                              <div style={{ fontWeight:900,fontSize:13,color:i===0?"#F59E0B":T.primary,flexShrink:0 }}>{s.points||0}pts</div>
                            </div>
                          );
                        })
                    }
                  </Card>
                );
              })()}

              {/* 🗓️ 이번 주 수업 완료율 */}
              {(()=>{
                const todayIdx=new Date().getDay()===0?6:new Date().getDay()-1;
                const weekDays=["월","화","수","목","금","토","일"].slice(0,todayIdx+1);
                const scheduled=classes.filter(cl=>cl.day&&weekDays.some(d=>cl.day.split(",").map(x=>x.trim()).includes(d)));
                const completed=scheduled.filter(cl=>{
                  const lastDate=attendance.filter(a=>a.classId===cl.id).sort((a,b)=>b.date.localeCompare(a.date))[0]?.date;
                  const todayStr=new Date().toISOString().split('T')[0];
                  const weekStart=new Date(); weekStart.setDate(weekStart.getDate()-todayIdx);
                  return lastDate && new Date(lastDate) >= weekStart;
                });
                const pct=scheduled.length>0?Math.round(completed.length/scheduled.length*100):100;
                return (
                  <Card style={{ padding:20 }}>
                    <H>🗓️ 이번 주 수업 완료율</H>
                    <div style={{ display:"flex",alignItems:"center",gap:16,marginBottom:10 }}>
                      <div style={{ flex:1 }}>
                        <div style={{ display:"flex",justifyContent:"space-between",fontSize:12,marginBottom:5 }}>
                          <span style={{ color:C.muted }}>수업 입력 완료</span>
                          <span style={{ fontWeight:800,color:pct===100?C.success:pct>=70?C.warning:C.danger }}>{pct}%</span>
                        </div>
                        <Bar value={pct} color={pct===100?C.success:pct>=70?C.warning:C.danger} height={10}/>
                        <div style={{ fontSize:11,color:C.muted,marginTop:5 }}>{completed.length}반 완료 / {scheduled.length}반 예정</div>
                      </div>
                    </div>
                    {scheduled.filter(cl=>{
                      const lastDate=attendance.filter(a=>a.classId===cl.id).sort((a,b)=>b.date.localeCompare(a.date))[0]?.date;
                      const todayStr=new Date().toISOString().split('T')[0];
                      const weekStart=new Date(); weekStart.setDate(weekStart.getDate()-todayIdx);
                      return !(lastDate && new Date(lastDate) >= weekStart);
                    }).map(cl=>(
                      <div key={cl.id} style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"5px 8px",background:"#FEF2F2",borderRadius:7,marginBottom:4,fontSize:12 }}>
                        <span style={{ fontWeight:600 }}>{cl.name}</span>
                        <button onClick={()=>setTab("attendance")} style={{ fontSize:11,padding:"2px 8px",borderRadius:5,border:"none",background:C.danger,color:"#fff",cursor:"pointer",fontWeight:700 }}>입력 →</button>
                      </div>
                    ))}
                    {pct===100&&<div style={{ fontSize:12,color:C.success,fontWeight:700 }}>🎉 이번 주 모든 출결 완료!</div>}
                  </Card>
                );
              })()}

            </div>

            {/* 성적 / 미납 요약 */}
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:14,marginTop:14 }}>
              {/* 시험 성적 요약 */}
              <Card style={{ padding:20 }}>
                <H>📝 최근 시험 성적</H>
                {exams.length===0 ? <div style={{ color:C.muted,fontSize:13 }}>등록된 시험 없음</div> :
                  exams.slice(-3).reverse().map(ex=>{
                    const scores=Object.values(ex.scores||{});
                    const avg=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):null;
                    const cl=clOf(ex.classId);
                    return (
                      <div key={ex.id} style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${C.border}` }}>
                        <div>
                          <div style={{ fontWeight:700,fontSize:13 }}>{ex.name}</div>
                          <div style={{ fontSize:11,color:C.muted }}>{cl?.name} · {ex.date}</div>
                        </div>
                        <div style={{ textAlign:"right" }}>
                          {avg!==null ? <><div style={{ fontWeight:900,fontSize:16,color:avg>=ex.passLine?C.success:C.danger }}>{avg}점</div><div style={{ fontSize:10,color:C.muted }}>평균</div></> : <span style={{ fontSize:12,color:C.muted }}>채점전</span>}
                        </div>
                      </div>
                    );
                  })
                }
              </Card>

              {/* 오답률 TOP 단원 */}
              <Card style={{ padding:20 }}>
                <H>🔍 오답 취약 단원 TOP3</H>
                {wrong.length===0 ? <div style={{ color:C.muted,fontSize:13 }}>등록된 오답 없음</div> :
                  [...wrong].sort((a,b)=>b.errorRate-a.errorRate).slice(0,3).map((w,i)=>(
                    <div key={w.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"8px 0",borderBottom:i<2?`1px solid ${C.border}`:"none" }}>
                      <div style={{ width:22,height:22,borderRadius:"50%",background:i===0?"#FEF2F2":i===1?"#FFFBEB":"#F5F3FF",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:900,color:i===0?C.danger:i===1?C.warning:T.primary,flexShrink:0 }}>{i+1}</div>
                      <div style={{ flex:1,minWidth:0 }}>
                        <div style={{ fontWeight:700,fontSize:13,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{w.topic}</div>
                        <div style={{ fontSize:11,color:C.muted }}>{w.unit}</div>
                      </div>
                      <div style={{ fontWeight:900,fontSize:14,color:C.danger,flexShrink:0 }}>{w.errorRate}%</div>
                    </div>
                  ))
                }
              </Card>
            </div>
              </>
            )}
          </>}

          {/* ══ 반 관리 ══ */}
          {tab==="classes"&&<>
            {classes.length>=plan.classes&&<div style={{ background:"#FFFBEB",border:"1px solid #FDE68A",borderRadius:10,padding:"10px 16px",marginBottom:14,fontSize:13 }}>
              ⚠️ 반 개설 한도({plan.classes}개) 도달. <button onClick={()=>setShowSub(true)} style={{ background:"none",border:"none",color:T.primary,fontWeight:700,cursor:"pointer",fontSize:13 }}>업그레이드 →</button>
            </div>}
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:14 }}>
              {/* 반 추가 카드 — 항상 표시, 한도 초과 시 잠금 */}
              {(()=>{
                const atLimit = classes.length >= plan.classes;
                return (
                  <div onClick={()=>{ if(atLimit){ setShowSub(true); } else { setShowAddClass(true); } }}
                    style={{ border:`2px dashed ${atLimit?"#FDE68A":"#C4B5FD"}`,borderRadius:14,padding:22,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:10,cursor:"pointer",background:atLimit?"rgba(253,211,77,.06)":"rgba(124,58,237,.03)",minHeight:220,transition:"background .15s" }}
                    onMouseEnter={e=>e.currentTarget.style.background=atLimit?"rgba(253,211,77,.12)":"rgba(124,58,237,.08)"}
                    onMouseLeave={e=>e.currentTarget.style.background=atLimit?"rgba(253,211,77,.06)":"rgba(124,58,237,.03)"}>
                    <div style={{ width:52,height:52,borderRadius:14,background:atLimit?"#FFFBEB":T.primaryLight,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28 }}>
                      {atLimit?"🔒":"＋"}
                    </div>
                    <div style={{ fontSize:14,fontWeight:700,color:atLimit?"#92400E":T.primary }}>
                      {atLimit?"한도 초과 · 업그레이드":"새 반 개설"}
                    </div>
                    <div style={{ fontSize:11,color:C.muted }}>{classes.length}/{plan.classes===999?"무제한":plan.classes}반 사용 중</div>
                    {atLimit&&<div style={{ fontSize:11,color:"#92400E",background:"#FEF3C7",padding:"4px 10px",borderRadius:6 }}>더 많은 반을 원하시면 업그레이드</div>}
                  </div>
                );
              })()}
              {classes.map(cl=>{
                const stList=classStudents(cl.id);
                const prog=Math.round(cl.currentWeek/cl.totalWeeks*100);
                const lastProg=progress.filter(p=>p.classId===cl.id).sort((a,b)=>b.week-a.week)[0];
                return <Card key={cl.id} style={{ padding:22,borderTop:`4px solid ${cl.color}` }}>
                  <div style={{ display:"flex",justifyContent:"space-between",marginBottom:12 }}>
                    <div><div style={{ fontSize:17,fontWeight:800 }}>{cl.name}</div><div style={{ fontSize:12,color:C.muted,marginTop:2 }}>{cl.subject} · {cl.room}</div></div>
                    <div style={{ width:44,height:44,borderRadius:10,background:cl.color+"22",display:"flex",alignItems:"center",justifyContent:"center",fontSize:22 }}>🏫</div>
                  </div>
                  <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12 }}>
                    {[{l:"수업일",v:cl.day},{l:"시간",v:cl.time},{l:"교재",v:cl.textbook.slice(0,8)+"…"},{l:"학생",v:stList.length+"명"}].map((x,i)=>(
                      <div key={i} style={{ background:T.bg,borderRadius:7,padding:"7px 9px" }}>
                        <div style={{ fontSize:10,color:C.muted }}>{x.l}</div>
                        <div style={{ fontSize:12,fontWeight:600,marginTop:2 }}>{x.v}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ marginBottom:10 }}>
                    <div style={{ display:"flex",justifyContent:"space-between",fontSize:12,marginBottom:4 }}>
                      <span style={{ color:C.muted }}>진도율</span>
                      <span style={{ fontWeight:700,color:cl.color }}>{cl.currentWeek}/{cl.totalWeeks}주 ({prog}%)</span>
                    </div>
                    <Bar value={prog} color={cl.color}/>
                  </div>
                  {lastProg&&<div style={{ fontSize:12,color:C.muted,background:T.bg,padding:"7px 10px",borderRadius:7,marginBottom:10 }}>📋 최근: {lastProg.chapter} — {lastProg.actual?.slice(0,28)}</div>}
                  {/* 진도율 바 + 수동 설정 버튼 */}
                  <button onClick={()=>{ setProgressTarget(cl.id); setShowProgressModal(true); }}
                    style={{ width:"100%",padding:"8px 0",background:T.primaryLight,color:T.primary,border:`1px solid ${T.primary}33`,borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer",marginBottom:8 }}>
                    📐 진도 상세 설정
                  </button>
                  <div style={{ display:"flex",gap:6 }}>
                    <button onClick={()=>openReport(cl)} style={{ flex:1,padding:"7px 0",background:"#F8FAFC",color:C.text,border:`1px solid ${C.border}`,borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer" }}>📊 보고서</button>
                    <button onClick={()=>{ setEditClassData({...cl}); setShowEditClass(true); }}
                      style={{ flex:1,padding:"7px 0",background:"#F8FAFC",color:C.text,border:`1px solid ${C.border}`,borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer" }}>✏️ 수정</button>
                    <button onClick={()=>{
                      if(!window.confirm(`"${cl.name}" 반을 삭제하시겠습니까?
소속 학생의 반 정보도 초기화됩니다.`)) return;
                      setClasses(p=>p.filter(x=>x.id!==cl.id));
                      setStudents(p=>p.map(s=>s.classId===cl.id?{...s,classId:""}:s));
                    }} style={{ flex:1,padding:"7px 0",background:"#FEF2F2",color:C.danger,border:`1px solid #FECACA`,borderRadius:7,fontSize:12,fontWeight:800,cursor:"pointer" }}>🗑️ 반 삭제</button>
                  </div>
                </Card>;
              })}
            </div>
          </>}

          {/* ══ 학생 일괄 관리 ══ */}
          {tab==="students"&&(()=>{
            const activeStudents     = students.filter(s=>!s.status||s.status==='active');
            const transferredStudents= students.filter(s=>s.status==='transferred').sort((a,b)=>(b.transferredAt||"").localeCompare(a.transferredAt||""));
            const withdrawnStudents  = students.filter(s=>s.status==='withdrawn').sort((a,b)=>(b.withdrawnAt||"").localeCompare(a.withdrawnAt||""));
            const viewList = studentViewMode==='active'
              ? (selClass ? activeStudents.filter(s=>s.classId===selClass) : activeStudents)
              : studentViewMode==='transferred' ? transferredStudents
              : withdrawnStudents;
            return <>
              {/* 재원생 한도 경고 */}
              {activeStudents.length>=plan.students&&<div style={{ background:"#FFFBEB",border:"1px solid #FDE68A",borderRadius:10,padding:"10px 16px",marginBottom:14,fontSize:13 }}>
                ⚠️ 학생 등록 한도({plan.students}명) 도달. <button onClick={()=>setShowSub(true)} style={{ background:"none",border:"none",color:T.primary,fontWeight:700,cursor:"pointer",fontSize:13 }}>업그레이드 →</button>
              </div>}

              {/* 재원생 / 타 강사 이동 / 퇴원생 3탭 토글 */}
              <div style={{ display:"flex",gap:0,marginBottom:16,borderRadius:12,overflow:"hidden",border:`2px solid ${C.border}` }}>
                {[
                  ['active',   T.primary,  `👥 재원생 ${activeStudents.length}명`],
                  ['transferred','#0EA5E9', `🔀 타 강사 이동 ${transferredStudents.length}명`],
                  ['withdrawn','#64748B',   `📁 퇴원생 ${withdrawnStudents.length}명`],
                ].map(([mode,color,label],i)=>(
                  <button key={mode} onClick={()=>setStudentViewMode(mode)}
                    style={{ flex:1,padding:"11px 0",border:"none",borderLeft:i>0?`1px solid ${C.border}`:"none",
                      cursor:"pointer",fontWeight:800,fontSize:12,
                      background:studentViewMode===mode?color:"#F8FAFC",
                      color:studentViewMode===mode?"#fff":C.muted,transition:"background .15s",whiteSpace:"nowrap" }}>
                    {label}
                  </button>
                ))}
              </div>

              {/* ── 재원생 뷰 ── */}
              {studentViewMode==='active'&&<>
                <div style={{ padding:"10px 14px",background:T.primaryLight,borderRadius:8,marginBottom:14,fontSize:13,color:T.primary }}>
                  👥 반 단위 일괄 관리 — 수준별 그룹 분류, 신입생 빠른 등록, 반 이동이 가능합니다.
                </div>
                {/* 반별 필터 */}
                <div style={{ display:"flex",gap:8,marginBottom:16,flexWrap:"wrap" }}>
                  <button onClick={()=>setSelClass(null)} style={{ padding:"7px 16px",background:selClass===null?T.primary:"#F1F5F9",color:selClass===null?"#fff":C.muted,border:"none",borderRadius:20,fontSize:13,fontWeight:700,cursor:"pointer" }}>
                    전체 ({activeStudents.length}명)
                  </button>
                  {classes.map(cl=>(
                    <button key={cl.id} onClick={()=>setSelClass(cl.id)}
                      style={{ padding:"7px 16px",background:selClass===cl.id?cl.color:"#F1F5F9",color:selClass===cl.id?"#fff":C.muted,border:"none",borderRadius:20,fontSize:13,fontWeight:700,cursor:"pointer" }}>
                      {cl.name} ({classStudents(cl.id).length}명)
                    </button>
                  ))}
                </div>
                {/* 수준별 분포 */}
                <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10,marginBottom:16 }}>
                  {[["상",C.success,"#ECFDF5"],["중",C.warning,"#FFFBEB"],["하",C.danger,"#FEF2F2"]].map(([lv,c,bg])=>{
                    const cnt=viewList.filter(s=>s.level===lv).length;
                    return <div key={lv} style={{ padding:"12px 16px",background:bg,borderRadius:10,display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                      <div><div style={{ fontSize:11,color:C.muted }}>수준 {lv}</div><div style={{ fontSize:22,fontWeight:800,color:c }}>{cnt}명</div></div>
                      <div style={{ fontSize:26 }}>{lv==="상"?"🌟":lv==="중"?"📚":"💪"}</div>
                    </div>;
                  })}
                </div>
                {/* 재원생 테이블 */}
                <Card style={{ padding:0,overflow:"hidden" }}>
                  <div style={{ overflowX:"auto" }}>
                  <table style={{ width:"100%",borderCollapse:"collapse",minWidth:700 }}>
                    <thead><tr style={{ background:"#F8FAFC" }}>
                      {["학생","반","학년/과정","수준","출석","포인트","성적 관리","반 이동","이동/퇴원","삭제"].map(h=>(
                        <th key={h} style={{ padding:"10px 14px",fontSize:12,color:C.muted,fontWeight:600,textAlign:"left",borderBottom:`1px solid ${C.border}`,whiteSpace:"nowrap" }}>{h}</th>
                      ))}
                    </tr></thead>
                    <tbody>
                      {viewList.map(s=>{
                        const cl=clOf(s.classId);
                        return <tr key={s.id} style={{ borderBottom:`1px solid ${C.border}` }}>
                          <td style={{ padding:"10px 14px" }}>
                            <div style={{ display:"flex",gap:8,alignItems:"center" }}>
                              <Av char={s.avatar} color={cl?.color||T.primary} size={30}/>
                              <div>
                                <div style={{ fontWeight:700,fontSize:13 }}>{s.name}</div>
                                <div style={{ fontSize:11,color:C.muted }}>{s.school||s.memo||"-"}</div>
                              </div>
                            </div>
                          </td>
                          <td style={{ padding:"10px 14px" }}><Bdg text={cl?.name||"-"} color={cl?.color||T.primary} bg={(cl?.color||T.primary)+"22"}/></td>
                          <td style={{ padding:"10px 14px" }}>
                            <div style={{ fontSize:13,fontWeight:600 }}>{s.grade}</div>
                            <div style={{ fontSize:10,color:C.muted,marginTop:1 }}>{s.curriculum||"-"}</div>
                          </td>
                          <td style={{ padding:"10px 14px" }}>
                            <select value={s.level} onChange={e=>setStudents(p=>p.map(x=>x.id===s.id?{...x,level:e.target.value}:x))}
                              style={{ padding:"4px 8px",border:`1px solid ${C.border}`,borderRadius:6,fontSize:12,
                                background:s.level==="상"||s.level==="최상"?"#ECFDF5":s.level==="중"?"#FFFBEB":"#FEF2F2" }}>
                              {["최상","상","중","하","기초"].map(v=><option key={v}>{v}</option>)}
                            </select>
                          </td>
                          <td style={{ padding:"10px 14px" }}><Bdg text={`결석 ${s.absent}회`} color={s.absent>=2?C.danger:C.success} bg={s.absent>=2?"#FEF2F2":"#ECFDF5"}/></td>
                          <td style={{ padding:"10px 14px",fontWeight:700,color:T.primary }}>{s.points}pts</td>
                          <td style={{ padding:"10px 14px" }}>
                            <button onClick={()=>{ setScoreStudentId(s.id); setScoreTab('school'); setShowScoreModal(true); }}
                              style={{ padding:"5px 10px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                              📊 성적 관리
                            </button>
                            <div style={{ fontSize:10,color:C.muted,marginTop:3,textAlign:"center" }}>
                              학교 {(s.schoolScores||[]).length} / 모의 {(s.mockScores||[]).length}
                            </div>
                          </td>
                          <td style={{ padding:"10px 14px" }}>
                            <select value={s.classId} onChange={e=>setStudents(p=>p.map(x=>x.id===s.id?{...x,classId:+e.target.value}:x))}
                              style={{ padding:"4px 8px",border:`1px solid ${C.border}`,borderRadius:6,fontSize:12 }}>
                              {classes.map(cl=><option key={cl.id} value={cl.id}>{cl.name}</option>)}
                            </select>
                          </td>
                          <td style={{ padding:"10px 14px" }}>
                            <div style={{ display:"flex",flexDirection:"column",gap:5 }}>
                              <button onClick={()=>{
                                setTransferTarget(s.id);
                                setTransferForm({ date:new Date().toISOString().split('T')[0], toInstructor:'', toClass:'', reason:'', note:'' });
                                setShowTransferModal(true);
                              }} style={{ padding:"5px 10px",background:"#EFF6FF",color:"#1D4ED8",border:"1px solid #BFDBFE",borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                🔀 타 강사 이동
                              </button>
                              <button onClick={()=>{
                                setWithdrawTarget(s.id);
                                setWithdrawForm({ date:new Date().toISOString().split('T')[0], reason:'', note:'' });
                                setShowWithdrawModal(true);
                              }} style={{ padding:"5px 10px",background:"#FFF7ED",color:"#C2410C",border:"1px solid #FED7AA",borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                📤 퇴원 처리
                              </button>
                            </div>
                          </td>
                          <td style={{ padding:"10px 14px" }}>
                            <button onClick={()=>{
                              if(window.confirm(`${s.name} 학생을 완전히 삭제하시겠습니까?\n출결·성적 등 모든 데이터가 삭제됩니다.`)){
                                setStudents(p=>p.filter(x=>x.id!==s.id));
                              }
                            }} style={{ padding:"5px 10px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                              🗑️ 삭제
                            </button>
                          </td>
                        </tr>;
                      })}
                      {viewList.length===0&&(
                        <tr><td colSpan={9} style={{ padding:30,textAlign:"center",color:C.muted,fontSize:13 }}>등록된 재원생이 없습니다</td></tr>
                      )}
                    </tbody>
                  </table>
                  </div>
                </Card>
              </>}

              {/* ── 타 강사 이동 뷰 ── */}
              {studentViewMode==='transferred'&&<>
                <div style={{ padding:"10px 14px",background:"#EFF6FF",border:"1px solid #BFDBFE",borderRadius:8,marginBottom:14,fontSize:13,color:"#1D4ED8" }}>
                  🔀 타 강사 반으로 이동한 학생 목록입니다. 성적·출결 기록이 모두 보존되며, 다시 복귀시킬 수 있습니다.
                </div>
                {transferredStudents.length===0
                  ? <Card style={{ padding:40,textAlign:"center" }}>
                      <div style={{ fontSize:40,marginBottom:12 }}>🔀</div>
                      <div style={{ fontSize:15,fontWeight:700,color:C.muted }}>타 강사 반으로 이동한 학생이 없습니다</div>
                    </Card>
                  : <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
                      {transferredStudents.map(s=>{
                        const cl=clOf(s.classId);
                        const attCnt=attendance.filter(a=>Object.keys(a.records).includes(String(s.id))).length;
                        return (
                          <Card key={s.id} style={{ padding:20,borderLeft:"4px solid #0EA5E9" }}>
                            <div style={{ display:"flex",alignItems:"flex-start",gap:14,flexWrap:"wrap" }}>
                              {/* 아바타 + 이름 */}
                              <div style={{ display:"flex",alignItems:"center",gap:10,minWidth:160 }}>
                                <div style={{ width:44,height:44,borderRadius:12,background:"#E0F2FE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:900,color:"#0369A1",flexShrink:0 }}>
                                  {s.avatar||s.name[0]}
                                </div>
                                <div>
                                  <div style={{ fontSize:15,fontWeight:900,color:C.text }}>{s.name}</div>
                                  <div style={{ fontSize:11,color:C.muted }}>{s.school||"-"} · {s.grade}</div>
                                  <Bdg text="이동" color="#0EA5E9" bg="#E0F2FE"/>
                                </div>
                              </div>
                              {/* 이동 정보 */}
                              <div style={{ flex:1,minWidth:200 }}>
                                <div style={{ display:"flex",gap:16,flexWrap:"wrap",marginBottom:8 }}>
                                  <div>
                                    <div style={{ fontSize:10,color:C.muted }}>이동일</div>
                                    <div style={{ fontSize:13,fontWeight:700,color:C.text }}>{s.transferredAt||"-"}</div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize:10,color:C.muted }}>이동 전 반</div>
                                    <div style={{ fontSize:13,fontWeight:700,color:cl?.color||C.muted }}>{cl?.name||"-"}</div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize:10,color:C.muted }}>이동한 강사</div>
                                    <div style={{ fontSize:13,fontWeight:700,color:"#0369A1" }}>
                                      {s.transferredToTeacher||"-"}
                                    </div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize:10,color:C.muted }}>이동한 반</div>
                                    <div style={{ fontSize:13,fontWeight:700,color:"#0369A1" }}>
                                      {s.transferredToClass||"-"}
                                    </div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize:10,color:C.muted }}>보존된 기록</div>
                                    <div style={{ fontSize:12,fontWeight:700,color:C.text }}>
                                      학교 {(s.schoolScores||[]).length} / 모의 {(s.mockScores||[]).length} / 출결 {attCnt}회
                                    </div>
                                  </div>
                                </div>
                                {s.transferredReason&&(
                                  <div style={{ padding:"6px 10px",background:"#EFF6FF",borderRadius:7,fontSize:12,color:"#1D4ED8",marginBottom:4 }}>
                                    📝 이동 사유: {s.transferredReason}
                                  </div>
                                )}
                                {s.transferredNote&&(
                                  <div style={{ fontSize:11,color:C.muted }}>메모: {s.transferredNote}</div>
                                )}
                              </div>
                              {/* 버튼 */}
                              <div style={{ display:"flex",flexDirection:"column",gap:7,flexShrink:0 }}>
                                <button onClick={()=>{ setScoreStudentId(s.id); setScoreTab('school'); setShowScoreModal(true); }}
                                  style={{ padding:"6px 12px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                  📊 성적 조회
                                </button>
                                <button onClick={()=>{
                                  if(!window.confirm(`"${s.name}" 학생을 내 반으로 복귀시키겠습니까?`)) return;
                                  setStudents(p=>p.map(x=>x.id===s.id?{...x,status:'active',transferredAt:null,transferredToTeacher:null,transferredToClass:null,transferredReason:null,transferredNote:null}:x));
                                  setStudentViewMode('active');
                                }} style={{ padding:"6px 12px",background:"#F0FDF4",color:C.success,border:`1px solid ${C.success}44`,borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                  🔄 내 반 복귀
                                </button>
                                <button onClick={()=>{
                                  if(!window.confirm(`"${s.name}" 학생을 완전히 삭제하시겠습니까?
모든 데이터가 삭제됩니다.`)) return;
                                  setStudents(p=>p.filter(x=>x.id!==s.id));
                                }} style={{ padding:"6px 12px",background:"#FEF2F2",color:C.danger,border:`1px solid ${C.danger}33`,borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                  🗑️ 완전 삭제
                                </button>
                              </div>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                }
              </>}


              {/* ── 이관생 뷰 ── */}
              {studentViewMode==='transferred'&&(()=>{
                const transferredList = students.filter(s=>s.status==='transferred').sort((a,b)=>(b.transferredAt||"").localeCompare(a.transferredAt||""));
                return <>
                  <div style={{ padding:"10px 14px",background:"#EFF6FF",border:"1px solid #BFDBFE",borderRadius:8,marginBottom:14,fontSize:13,color:"#1D4ED8" }}>
                    🔄 다른 선생님 반으로 이관된 학생 목록입니다. 이관 후에도 모든 데이터가 보존되며, 원복도 가능합니다.
                  </div>
                  {/* 이관 현황 통계 */}
                  {transferredList.length>0&&(
                    <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10,marginBottom:16 }}>
                      {[...new Set(transferredList.map(s=>s.transferredTo||"미상"))].map(instr=>{
                        const cnt=transferredList.filter(s=>s.transferredTo===instr).length;
                        return (
                          <div key={instr} style={{ padding:"12px 14px",background:"#EFF6FF",borderRadius:10,border:"1px solid #BFDBFE" }}>
                            <div style={{ fontSize:11,color:"#6B7280" }}>→ {instr}</div>
                            <div style={{ fontSize:20,fontWeight:900,color:"#1D4ED8",marginTop:2 }}>{cnt}명</div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {transferredList.length===0
                    ? <Card style={{ padding:40,textAlign:"center" }}>
                        <div style={{ fontSize:40,marginBottom:12 }}>🔄</div>
                        <div style={{ fontSize:15,fontWeight:700,color:C.muted }}>이관된 학생이 없습니다</div>
                      </Card>
                    : <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
                        {transferredList.map(s=>{
                          const cl=clOf(s.classId);
                          const attCnt=attendance.filter(a=>Object.keys(a.records).includes(String(s.id))).length;
                          return (
                            <Card key={s.id} style={{ padding:20,borderLeft:"4px solid #0EA5E9" }}>
                              <div style={{ display:"flex",alignItems:"flex-start",gap:14,flexWrap:"wrap" }}>
                                {/* 아바타 + 이름 */}
                                <div style={{ display:"flex",alignItems:"center",gap:10,minWidth:160 }}>
                                  <div style={{ width:44,height:44,borderRadius:12,background:"#E0F2FE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:900,color:"#0284C7",flexShrink:0 }}>{s.avatar||s.name[0]}</div>
                                  <div>
                                    <div style={{ fontSize:15,fontWeight:900,color:C.text }}>{s.name}</div>
                                    <div style={{ fontSize:11,color:C.muted }}>{s.school||"-"} · {s.grade}</div>
                                    <Bdg text="이관됨" color="#0EA5E9" bg="#E0F2FE"/>
                                  </div>
                                </div>
                                {/* 이관 정보 */}
                                <div style={{ flex:1,minWidth:200 }}>
                                  <div style={{ display:"flex",gap:16,flexWrap:"wrap",marginBottom:8 }}>
                                    <div>
                                      <div style={{ fontSize:10,color:C.muted }}>이관일</div>
                                      <div style={{ fontSize:13,fontWeight:700 }}>{s.transferredAt||"-"}</div>
                                    </div>
                                    <div>
                                      <div style={{ fontSize:10,color:C.muted }}>이관된 강사</div>
                                      <div style={{ fontSize:13,fontWeight:800,color:"#0EA5E9" }}>→ {s.transferredTo||"-"}</div>
                                    </div>
                                    <div>
                                      <div style={{ fontSize:10,color:C.muted }}>이관된 반</div>
                                      <div style={{ fontSize:13,fontWeight:700 }}>{s.transferredToClass||"-"}</div>
                                    </div>
                                    <div>
                                      <div style={{ fontSize:10,color:C.muted }}>기존 반</div>
                                      <div style={{ fontSize:13,fontWeight:700,color:cl?.color||C.muted }}>{cl?.name||"-"}</div>
                                    </div>
                                    <div>
                                      <div style={{ fontSize:10,color:C.muted }}>수업 기록</div>
                                      <div style={{ fontSize:13,fontWeight:700 }}>{attCnt}회 · 성적 {(s.schoolScores||[]).length+( s.mockScores||[]).length}건</div>
                                    </div>
                                  </div>
                                  {s.transferReason&&(
                                    <div style={{ padding:"6px 10px",background:"#F0F9FF",borderRadius:7,fontSize:12,color:"#0369A1",marginBottom:4 }}>
                                      📝 이관 사유: {s.transferReason}
                                    </div>
                                  )}
                                  {s.transferNote&&(
                                    <div style={{ fontSize:11,color:C.muted }}>메모: {s.transferNote}</div>
                                  )}
                                </div>
                                {/* 버튼 */}
                                <div style={{ display:"flex",flexDirection:"column",gap:7,flexShrink:0 }}>
                                  <button onClick={()=>{ setScoreStudentId(s.id); setScoreTab('school'); setShowScoreModal(true); }}
                                    style={{ padding:"6px 12px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                    📊 성적 조회
                                  </button>
                                  <button onClick={()=>{
                                    if(!window.confirm(`"${s.name}" 학생을 재원 복귀 처리하시겠습니까?`)) return;
                                    setStudents(p=>p.map(x=>x.id===s.id?{...x,status:'active',transferredAt:null,transferredTo:null,transferredToClass:null,transferReason:null,transferNote:null}:x));
                                  }} style={{ padding:"6px 12px",background:"#F0FDF4",color:C.success,border:`1px solid ${C.success}44`,borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                    🔄 재원 복귀
                                  </button>
                                  <button onClick={()=>{
                                    if(!window.confirm(`"${s.name}" 학생을 완전 삭제하시겠습니까?`)) return;
                                    setStudents(p=>p.filter(x=>x.id!==s.id));
                                  }} style={{ padding:"6px 12px",background:"#FEF2F2",color:C.danger,border:`1px solid ${C.danger}33`,borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                    🗑️ 완전 삭제
                                  </button>
                                </div>
                              </div>
                            </Card>
                          );
                        })}
                      </div>
                  }
                </>;
              })()}

              {/* ── 퇴원생 뷰 ── */}
              {studentViewMode==='withdrawn'&&<>
                <div style={{ padding:"10px 14px",background:"#F8FAFC",border:`1px solid ${C.border}`,borderRadius:8,marginBottom:14,fontSize:13,color:C.muted }}>
                  📁 퇴원 처리된 학생 목록입니다. 모든 출결·성적 데이터가 보존됩니다. 재원 복귀도 가능합니다.
                </div>
                {withdrawnStudents.length===0
                  ? <Card style={{ padding:40,textAlign:"center" }}>
                      <div style={{ fontSize:40,marginBottom:12 }}>📭</div>
                      <div style={{ fontSize:15,fontWeight:700,color:C.muted }}>퇴원 처리된 학생이 없습니다</div>
                    </Card>
                  : <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
                      {withdrawnStudents.map(s=>{
                        const cl=clOf(s.classId);
                        const attCnt=attendance.filter(a=>Object.keys(a.records).includes(String(s.id))).length;
                        return (
                          <Card key={s.id} style={{ padding:20,borderLeft:"4px solid #94A3B8",opacity:.95 }}>
                            <div style={{ display:"flex",alignItems:"flex-start",gap:14,flexWrap:"wrap" }}>
                              {/* 아바타 + 이름 */}
                              <div style={{ display:"flex",alignItems:"center",gap:10,minWidth:160 }}>
                                <div style={{ width:44,height:44,borderRadius:12,background:"#E2E8F0",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:900,color:"#64748B",flexShrink:0 }}>{s.avatar||s.name[0]}</div>
                                <div>
                                  <div style={{ fontSize:15,fontWeight:900,color:C.text }}>{s.name}</div>
                                  <div style={{ fontSize:11,color:C.muted }}>{s.school||"-"} · {s.grade}</div>
                                  <Bdg text="퇴원" color="#64748B" bg="#F1F5F9"/>
                                </div>
                              </div>
                              {/* 퇴원 정보 */}
                              <div style={{ flex:1,minWidth:200 }}>
                                <div style={{ display:"flex",gap:16,flexWrap:"wrap",marginBottom:8 }}>
                                  <div>
                                    <div style={{ fontSize:10,color:C.muted }}>퇴원일</div>
                                    <div style={{ fontSize:13,fontWeight:700,color:C.text }}>{s.withdrawnAt||"-"}</div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize:10,color:C.muted }}>원래 반</div>
                                    <div style={{ fontSize:13,fontWeight:700,color:cl?.color||C.muted }}>{cl?.name||"-"}</div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize:10,color:C.muted }}>수강 기간 성적</div>
                                    <div style={{ fontSize:13,fontWeight:700,color:C.text }}>학교 {(s.schoolScores||[]).length}건 / 모의 {(s.mockScores||[]).length}건</div>
                                  </div>
                                  <div>
                                    <div style={{ fontSize:10,color:C.muted }}>출결 기록</div>
                                    <div style={{ fontSize:13,fontWeight:700,color:C.text }}>{attCnt}회 수업</div>
                                  </div>
                                </div>
                                {s.withdrawnReason&&(
                                  <div style={{ padding:"6px 10px",background:"#F8FAFC",borderRadius:7,fontSize:12,color:C.muted,marginBottom:6 }}>
                                    📝 퇴원 사유: {s.withdrawnReason}
                                  </div>
                                )}
                                {s.withdrawnNote&&(
                                  <div style={{ fontSize:11,color:C.muted }}>메모: {s.withdrawnNote}</div>
                                )}
                              </div>
                              {/* 버튼 영역 */}
                              <div style={{ display:"flex",flexDirection:"column",gap:7,flexShrink:0 }}>
                                <button onClick={()=>{ setScoreStudentId(s.id); setScoreTab('school'); setShowScoreModal(true); }}
                                  style={{ padding:"6px 12px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                  📊 성적 조회
                                </button>
                                <button onClick={()=>{
                                  if(!window.confirm(`"${s.name}" 학생을 재원 복귀 처리하시겠습니까?`)) return;
                                  setStudents(p=>p.map(x=>x.id===s.id?{...x,status:'active',withdrawnAt:null,withdrawnReason:null,withdrawnNote:null}:x));
                                }} style={{ padding:"6px 12px",background:"#F0FDF4",color:C.success,border:`1px solid ${C.success}44`,borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                  🔄 재원 복귀
                                </button>
                                <button onClick={()=>{
                                  if(!window.confirm(`"${s.name}" 학생을 완전히 삭제하시겠습니까?
모든 데이터가 삭제됩니다.`)) return;
                                  setStudents(p=>p.filter(x=>x.id!==s.id));
                                }} style={{ padding:"6px 12px",background:"#FEF2F2",color:C.danger,border:`1px solid ${C.danger}33`,borderRadius:7,fontSize:11,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap" }}>
                                  🗑️ 완전 삭제
                                </button>
                              </div>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                }
              </>}
            </>;
          })()}

          {/* ══ 출결 관리 ══ */}
          {tab==="attendance"&&<>
            <div style={{ display:"flex",gap:12,marginBottom:16,flexWrap:"wrap" }}>
              <div><Lbl>반 선택</Lbl>
                <select value={attClass} onChange={e=>setAttClass(+e.target.value)} style={{ ...sel,width:160 }}>
                  {classes.map(cl=><option key={cl.id} value={cl.id}>{cl.name}</option>)}
                </select>
              </div>
              <div><Lbl>날짜</Lbl><input type="date" value={attDate} onChange={e=>setAttDate(e.target.value)} style={{ ...inp,width:160 }}/></div>
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))",gap:14 }}>
              <Card style={{ padding:20 }}>
                <H>✅ 오늘 출결 입력</H>
                {classStudents(attClass).map(s=>(
                  <div key={s.id} style={{ display:"flex",alignItems:"center",justifyContent:"space-between",padding:"11px 0",borderBottom:`1px solid ${C.border}`,gap:8 }}>
                    <div style={{ display:"flex",gap:9,alignItems:"center",minWidth:0,flex:1 }}>
                      <Av char={s.avatar} color={clOf(attClass)?.color||T.primary} size={32}/>
                      <div style={{ fontWeight:700,fontSize:14,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis" }}>{s.name}</div>
                    </div>
                    <div style={{ display:"flex",gap:4,flexShrink:0 }}>
                      {["출석","지각","결석","조퇴"].map(v=>(
                        <button key={v} onClick={()=>setAttRec(p=>({...p,[s.id]:v}))} style={{ padding:"6px 8px",background:attRec[s.id]===v?v==="출석"?C.success:v==="결석"?C.danger:C.warning:C.border,color:attRec[s.id]===v?"#fff":C.muted,border:"none",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer",minWidth:36,textAlign:"center" }}>{v}</button>
                      ))}
                    </div>
                  </div>
                ))}
                <Btn onClick={()=>{setAttendance(p=>[...p,{id:Date.now(),classId:attClass,date:attDate,records:{...attRec}}]);setAttRec({});}} style={{ width:"100%",marginTop:14 }}>💾 출결 저장</Btn>
              </Card>
              <Card style={{ padding:20 }}>
                <H>📊 출결 이력</H>
                {attendance.filter(a=>a.classId===attClass).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8).map(a=>{
                  const absent=Object.values(a.records).filter(v=>v==="결석").length;
                  const late=Object.values(a.records).filter(v=>v==="지각").length;
                  const total=Object.values(a.records).length;
                  return <div key={a.id} style={{ borderBottom:`1px solid ${C.border}` }}>
                    <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",padding:"9px 0",flexWrap:"wrap",gap:4 }}>
                      <span style={{ fontSize:13,color:C.muted }}>{a.date}</span>
                      <div style={{ display:"flex",gap:8,alignItems:"center" }}>
                        <Bdg text={`출석 ${total-absent-late}명`} color={C.success} bg="#ECFDF5"/>
                        {late>0&&<Bdg text={`지각 ${late}명`} color={C.warning} bg="#FFFBEB"/>}
                        {absent>0&&<Bdg text={`결석 ${absent}명`} color={C.danger} bg="#FEF2F2"/>}
                        <button onClick={()=>{ if(window.confirm(`${a.date} 출결 기록을 삭제하시겠습니까?`)) setAttendance(p=>p.filter(x=>x.id!==a.id)); }}
                          style={{ padding:"3px 8px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>
                          🗑️
                        </button>
                      </div>
                    </div>
                    {/* 학생별 출결 상세 + 개별 삭제 */}
                    <div style={{ paddingBottom:6 }}>
                      {classStudents(a.classId).map(s=>{
                        const status=a.records[s.id];
                        if(!status) return null;
                        return (
                          <div key={s.id} style={{ display:"flex",alignItems:"center",justifyContent:"space-between",padding:"4px 8px",background:"#F8FAFC",borderRadius:6,marginBottom:3 }}>
                            <div style={{ display:"flex",alignItems:"center",gap:7 }}>
                              <Av char={s.avatar} color={clOf(a.classId)?.color||T.primary} size={22}/>
                              <span style={{ fontSize:12,fontWeight:600 }}>{s.name}</span>
                            </div>
                            <div style={{ display:"flex",alignItems:"center",gap:6 }}>
                              <Bdg text={status}
                                color={status==="출석"?C.success:status==="결석"?C.danger:C.warning}
                                bg={status==="출석"?"#ECFDF5":status==="결석"?"#FEF2F2":"#FFFBEB"}/>
                              <button onClick={()=>{
                                const updated={...a.records};
                                delete updated[s.id];
                                setAttendance(p=>p.map(x=>x.id===a.id?{...x,records:updated}:x));
                              }} style={{ padding:"2px 6px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:5,fontSize:10,fontWeight:700,cursor:"pointer" }}>
                                ✕
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>;
                })}
              </Card>
            </div>
          </>}

          {/* ══ 스케줄 ══ */}
          {tab==="schedule"&&<>
            {isTutorMode ? (
              /* 과외: 학생별 1:1 수업 일정 */
              <Card style={{padding:22}}>
                <H>📅 학생별 수업 일정</H>
                <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12}}>
                  {students.filter(s=>!s.status||s.status==="active").map(s=>(
                    <div key={s.id} style={{background:T.bg,borderRadius:10,padding:"14px 16px",border:`1px solid ${T.primary}33`}}>
                      <div style={{display:"flex",gap:9,alignItems:"center",marginBottom:8}}>
                        <Av char={s.avatar||s.name[0]} color={T.primary} size={30}/>
                        <div><div style={{fontWeight:700,fontSize:13}}>{s.name}</div><div style={{fontSize:11,color:C.muted}}>{s.grade}</div></div>
                      </div>
                      <div style={{fontSize:12,color:C.muted}}>{s.memo||"수업 일정을 학생 정보에서 메모로 입력하세요"}</div>
                    </div>
                  ))}
                  {students.filter(s=>!s.status||s.status==="active").length===0&&<div style={{color:C.muted,fontSize:13}}>등록된 학생이 없습니다</div>}
                </div>
              </Card>
            ) : (
              /* 강사: 반별 주간 스케줄 */
              <>
            <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16 }}>
              <span style={{ fontWeight:800,fontSize:16 }}>📅 주간 수업 스케줄</span>
              <button onClick={()=>setShowAddClass(true)}
                style={{ padding:"8px 16px",background:T.primary,color:"#fff",border:"none",borderRadius:9,fontSize:13,fontWeight:700,cursor:"pointer" }}>
                ＋ 반 추가
              </button>
            </div>
            <Card style={{ padding:22 }}>
            <div style={{ overflowX:"auto",WebkitOverflowScrolling:"touch",marginRight:-22,paddingRight:22 }}>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(5,minmax(130px,1fr))",gap:12,minWidth:650 }}>
              {["월","화","수","목","금"].map(day=>(
                <div key={day}>
                  <div style={{ fontSize:13,fontWeight:700,textAlign:"center",padding:"7px",background:T.primaryLight,borderRadius:8,marginBottom:8,color:T.primary }}>{day}요일</div>
                  {classes.filter(cl=>cl.day.includes(day)).map(cl=>(
                    <div key={cl.id} style={{ background:cl.color+"15",border:`1px solid ${cl.color}44`,borderRadius:8,padding:"10px 12px",marginBottom:6,position:"relative" }}>
                      <div style={{ fontSize:12,fontWeight:700,color:cl.color }}>{cl.name}</div>
                      <div style={{ fontSize:11,color:C.muted }}>{cl.time} · {cl.room}</div>
                      <div style={{ fontSize:11,color:C.muted,marginTop:2 }}>{classStudents(cl.id).length}명</div>
                      <button onClick={()=>{
                        if(window.confirm(`"${cl.name}" 반을 스케줄에서 삭제하시겠습니까?`))
                          setClasses(p=>p.filter(x=>x.id!==cl.id));
                      }} style={{ position:"absolute",top:6,right:6,background:"rgba(220,38,38,0.12)",border:"none",borderRadius:5,color:"#DC2626",fontSize:11,fontWeight:700,cursor:"pointer",padding:"2px 6px",lineHeight:1.4 }}>
                        🗑️
                      </button>
                    </div>
                  ))}
                  {classes.filter(cl=>cl.day.includes(day)).length===0&&(
                    <div style={{ fontSize:11,color:C.muted,textAlign:"center",padding:"12px 0" }}>수업 없음</div>
                  )}
                </div>
              ))}
            </div>
            </div>
            </Card>
              </>
            )}
          </>}

          {/* ══ 1. 반별 진도 관리 ══ */}
          {tab==="progress"&&<PlanGate feature="progress" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{ padding:"10px 14px",background:T.primaryLight,borderRadius:8,marginBottom:16,fontSize:13,color:T.primary }}>
              📋 반별 주차 진도를 기록하고, 반 간 편차를 관리합니다. 계획 대비 이행률을 자동으로 분석합니다.
            </div>
            {/* 진도 편차 경고 */}
            {(() => {
              const rates=classes.map(cl=>cl.currentWeek/cl.totalWeeks*100);
              const max=Math.max(...rates), min=Math.min(...rates);
              if(max-min>15) return <div style={{ padding:"11px 15px",background:"#FFFBEB",border:"1px solid #FDE68A",borderRadius:10,marginBottom:14,fontSize:13 }}>
                ⚠️ 반 간 진도 편차 <strong>{Math.round(max-min)}%</strong> 발생 — {classes.find(c=>c.currentWeek/c.totalWeeks*100===min)?.name} 반이 가장 뒤처져 있습니다.
              </div>;
              return null;
            })()}
            <div style={{ display:"grid",gridTemplateColumns:"1fr",gap:14 }}>
              {classes.map(cl=>{
                const clProg=progress.filter(p=>p.classId===cl.id).sort((a,b)=>b.week-a.week);
                const prog=Math.round(cl.currentWeek/cl.totalWeeks*100);
                const avgComp=clProg.length?Math.round(clProg.reduce((a,p)=>a+(p.completionRate||100),0)/clProg.length):100;
                return <Card key={cl.id} style={{ padding:22 }}>
                  <div style={{ display:"flex",gap:16,marginBottom:16 }}>
                    <div style={{ flex:1 }}>
                      <div style={{ display:"flex",justifyContent:"space-between",marginBottom:6 }}>
                        <div style={{ fontSize:16,fontWeight:800 }}>{cl.name} <span style={{ fontSize:13,color:C.muted,fontWeight:400 }}>— {cl.subject}</span></div>
                        <div style={{ display:"flex",gap:8,alignItems:"center" }}>
                          <Bdg text={`${cl.currentWeek}/${cl.totalWeeks}주`} color={T.primary} bg={T.primaryLight}/>
                          <Bdg text={`평균 이행률 ${avgComp}%`} color={avgComp>=90?C.success:C.warning} bg={avgComp>=90?"#ECFDF5":"#FFFBEB"}/>
                        </div>
                      </div>
                      <div style={{ marginBottom:8 }}>
                        <div style={{ display:"flex",justifyContent:"space-between",fontSize:12,marginBottom:4 }}><span style={{ color:C.muted }}>전체 진도율</span><span style={{ fontWeight:700,color:cl.color }}>{prog}%</span></div>
                        <Bar value={prog} color={cl.color} height={10}/>
                      </div>
                      <div style={{ fontSize:12,color:C.muted }}>교재: {cl.textbook} · 현재: {cl.targetCh}</div>
                    </div>
                  </div>
                  {/* 주차별 이력 */}
                  <div style={{ display:"flex",flexDirection:"column",gap:6 }}>
                    {clProg.slice(0,4).map(p=>(
                      <div key={p.id} style={{ display:"flex",flexWrap:"wrap",gap:6,padding:"9px 12px",background:T.bg,borderRadius:8,fontSize:12,alignItems:"flex-start" }}>
                        <div style={{ fontWeight:700,color:T.primary }}>{p.week}주차</div>
                        <div><div style={{ color:C.muted,fontSize:10 }}>계획</div><div>{p.planned}</div></div>
                        <div><div style={{ color:C.muted,fontSize:10 }}>실행</div><div>{p.actual}</div></div>
                        <div style={{ textAlign:"center" }}>
                          <div style={{ fontSize:10,color:C.muted }}>이행률</div>
                          <div style={{ fontWeight:700,color:p.completionRate>=100?C.success:C.warning }}>{p.completionRate}%</div>
                        </div>
                        <div style={{ marginLeft:"auto" }}>
                          <button onClick={()=>{ if(window.confirm(`${p.week}주차 진도 기록을 삭제하시겠습니까?`)) setProgress(prev=>prev.filter(x=>x.id!==p.id)); }}
                            style={{ padding:"3px 8px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>
                            🗑️ 삭제
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ display:"flex",justifyContent:"space-between",marginTop:10 }}>
                    <button onClick={()=>setShowAddProgress(true)} style={{ padding:"7px 14px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer" }}>+ 진도 기록</button>
                    <button onClick={()=>setClasses(p=>p.map(x=>x.id===cl.id?{...x,currentWeek:Math.min(x.currentWeek+1,x.totalWeeks)}:x))} style={{ padding:"7px 14px",background:"#F1F5F9",color:C.muted,border:"none",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer" }}>진도 +1주</button>
                  </div>
                </Card>;
              })}
            </div>
          </PlanGate>}

          {/* ══ 3. 원장님 보고 자동화 ══ */}
          {tab==="report"&&<PlanGate feature="report" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{ padding:"10px 14px",background:T.primaryLight,borderRadius:8,marginBottom:16,fontSize:13,color:T.primary }}>
              📊 반별 진도·출결·시험 결과를 자동으로 취합해 원장님 보고서를 원클릭으로 생성합니다.
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:14,marginBottom:16 }}>
              {classes.map(cl=>{
                const stList=classStudents(cl.id);
                const prog=Math.round(cl.currentWeek/cl.totalWeeks*100);
                const lastAtt=attendance.filter(a=>a.classId===cl.id).sort((a,b)=>b.date.localeCompare(a.date))[0];
                const absRate=lastAtt?Math.round(Object.values(lastAtt.records).filter(v=>v==="결석").length/Math.max(stList.length,1)*100):0;
                const examList=exams.filter(e=>e.classId===cl.id);
                return <Card key={cl.id} style={{ padding:20,borderTop:`3px solid ${cl.color}` }}>
                  <div style={{ fontSize:15,fontWeight:800,marginBottom:14 }}>{cl.name}</div>
                  <div style={{ display:"flex",flexDirection:"column",gap:8,marginBottom:14 }}>
                    {[{l:"진도율",v:`${cl.currentWeek}주차 (${prog}%)`,c:T.primary},{l:"학생 수",v:`${stList.length}명`,c:C.text},{l:"최근 결석률",v:`${absRate}%`,c:absRate>20?C.danger:C.success},{l:"시험 수",v:`${examList.length}건`,c:C.text}].map((x,i)=>(
                      <div key={i} style={{ display:"flex",justifyContent:"space-between",fontSize:13,borderBottom:`1px solid ${C.border}`,paddingBottom:6 }}>
                        <span style={{ color:C.muted }}>{x.l}</span><span style={{ fontWeight:700,color:x.c }}>{x.v}</span>
                      </div>
                    ))}
                  </div>
                  <Btn onClick={()=>openReport(cl)} style={{ width:"100%",padding:9,fontSize:12 }}>📊 보고서 생성</Btn>
                </Card>;
              })}
            </div>
            {/* 월간 성과 요약 */}
            <Card style={{ padding:22 }}>
              <H>📈 월간 강사 성과 요약</H>
              <div style={{ overflowX:"auto" }}>
                <table style={{ width:"100%",borderCollapse:"collapse",minWidth:600 }}>
                  <thead><tr style={{ background:"#F8FAFC" }}>
                    {["월","평균 성적","출석률","학부모 만족도","신규","퇴원"].map(h=><th key={h} style={{ padding:"9px 14px",fontSize:12,color:C.muted,fontWeight:600,textAlign:"center",borderBottom:`1px solid ${C.border}` }}>{h}</th>)}
                  </tr></thead>
                  <tbody>{performance.map((p,i)=>(
                    <tr key={i} style={{ borderBottom:`1px solid ${C.border}`,background:i%2===0?"#fff":"#FAFAFA" }}>
                      <td style={{ padding:"10px 14px",fontWeight:700,textAlign:"center" }}>{p.month}</td>
                      <td style={{ padding:"10px 14px",textAlign:"center",fontWeight:700,color:p.avgScore>=80?C.success:C.warning }}>{p.avgScore}점</td>
                      <td style={{ padding:"10px 14px",textAlign:"center" }}>{p.attendance}%</td>
                      <td style={{ padding:"10px 14px",textAlign:"center" }}><Stars v={Math.round(p.parentSatisfaction)} /></td>
                      <td style={{ padding:"10px 14px",textAlign:"center",color:C.success,fontWeight:700 }}>+{p.newStudents}</td>
                      <td style={{ padding:"10px 14px",textAlign:"center",color:p.withdrawn>0?C.danger:C.muted,fontWeight:700 }}>{p.withdrawn>0?`-${p.withdrawn}`:"—"}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </Card>
          </PlanGate>}

          {/* ══ 6. 학부모 알림 ══ */}
          {tab==="notify"&&<PlanGate feature="notify" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:13,marginBottom:16 }}>
              <Stat icon="📣" label="전체 발송" value={notices.length+"건"}/>
              <Stat icon="📢" label="공지" value={notices.filter(n=>n.type==="공지").length+"건"} color={T.primary} bg={T.primaryLight}/>
              <Stat icon="💌" label="개별 알림" value={notices.filter(n=>n.type==="개별").length+"건"} color={C.info} bg="#EFF6FF"/>
            </div>
            {/* 빠른 템플릿 */}
            <Card style={{ padding:20,marginBottom:16 }}>
              <H>⚡ 빠른 발송 템플릿</H>
              <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:10 }}>
                {[
                  { icon:"📅",title:"시험 일정 안내", content:"이번 주 {반이름} 원내 테스트가 있습니다. {날짜} {범위} 대비 바랍니다.", tag:"시험" },
                  { icon:"🚫",title:"휴강 안내",      content:"{날짜} 공휴일로 인해 수업이 없습니다. 보강 일정은 별도 안내드립니다.", tag:"휴강" },
                  { icon:"📊",title:"성적표 발송",    content:"{학생이름} 학생의 이번 테스트 결과를 안내드립니다. 점수: {점수}점", tag:"성적" },
                  { icon:"⚠️",title:"결석 알림",      content:"{학생이름} 학생이 오늘 수업에 결석했습니다. 연락 부탁드립니다.", tag:"출결" },
                ].map((tpl,i)=>(
                  <div key={i} style={{ border:`1px solid ${C.border}`,borderRadius:10,padding:14,cursor:"pointer" }} onClick={()=>{setNForm({...nForm,title:tpl.title,content:tpl.content});setShowAddNotice(true);}}>
                    <div style={{ fontSize:24,marginBottom:6 }}>{tpl.icon}</div>
                    <div style={{ fontSize:13,fontWeight:700,marginBottom:4 }}>{tpl.title}</div>
                    <Bdg text={tpl.tag} color={T.primary} bg={T.primaryLight}/>
                  </div>
                ))}
              </div>
            </Card>
            <Card style={{ padding:20 }}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14 }}>
                <H style={{ marginBottom:0 }}>📋 발송 이력</H>
                {notices.length>0&&<button onClick={()=>{ if(window.confirm("전체 발송 이력을 삭제하시겠습니까?")) setNotices([]); }}
                  style={{ padding:"5px 12px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                  전체 삭제
                </button>}
              </div>
              {notices.length===0&&<div style={{ textAlign:"center",color:C.muted,padding:"20px 0",fontSize:13 }}>발송 이력이 없습니다</div>}
              {notices.map(n=>(
                <div key={n.id} style={{ padding:"12px 14px",background:"#F8FAFC",borderRadius:9,marginBottom:8,border:`1px solid ${C.border}` }}>
                  <div style={{ display:"flex",justifyContent:"space-between",marginBottom:5 }}>
                    <div style={{ fontWeight:700,fontSize:13 }}>{n.title}</div>
                    <div style={{ display:"flex",gap:6,flexWrap:"wrap",alignItems:"center" }}>
                      <Bdg text={n.target} color={T.primary} bg={T.primaryLight}/>
                      <Bdg text={n.type} color={n.type==="공지"?C.info:C.warning} bg={n.type==="공지"?"#EFF6FF":"#FFFBEB"}/>
                      {n.sent&&<Bdg text="✓ 발송완료" color={C.success} bg="#ECFDF5"/>}
                      <button onClick={()=>setNotices(p=>p.filter(x=>x.id!==n.id))}
                        style={{ padding:"3px 8px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>
                        🗑️
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize:12,color:C.muted,marginBottom:4 }}>{n.content.slice(0,60)}...</div>
                  <div style={{ fontSize:11,color:C.muted }}>{n.date}</div>
                </div>
              ))}
            </Card>
          </PlanGate>}

          {/* ══ 9. 보강·결보강 관리 ══ */}
          {tab==="makeup"&&<PlanGate feature="makeup" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:13,marginBottom:16 }}>
              <Stat icon="🔁" label="전체 보강" value={makeup.length+"건"}/>
              <Stat icon="⏳" label="미처리" value={makeup.filter(m=>m.status==="미정"||!m.approvedByDirector).length+"건"} color={C.warning} bg="#FFFBEB"/>
              <Stat icon="✅" label="완료" value={makeup.filter(m=>m.status==="완료").length+"건"} color={C.success} bg="#ECFDF5"/>
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14 }}>
              <Card style={{ padding:20 }}>
                <H>🔁 보강 목록</H>
                {makeup.map(m=>{
                  const s=stOf(m.studentId); const cl=clOf(m.classId);
                  return <div key={m.id} style={{ padding:"13px 14px",borderRadius:10,marginBottom:8,border:`2px solid ${m.approvedByDirector?C.border:"#FDE68A"}`,background:m.approvedByDirector?"#F8FAFC":"#FFFBEB" }}>
                    <div style={{ display:"flex",justifyContent:"space-between",marginBottom:6 }}>
                      <div style={{ display:"flex",gap:8,alignItems:"center" }}>
                        <Av char={s?.avatar||"?"} color={cl?.color||T.primary} size={30}/>
                        <div><div style={{ fontWeight:700,fontSize:13 }}>{s?.name}</div><div style={{ fontSize:11,color:C.muted }}>{cl?.name}</div></div>
                      </div>
                      <div style={{ display:"flex",gap:5,flexDirection:"column",alignItems:"flex-end" }}>
                        <Bdg text={m.status} color={m.status==="완료"?C.success:m.status==="예정"?C.info:C.warning} bg={m.status==="완료"?"#ECFDF5":m.status==="예정"?"#EFF6FF":"#FFFBEB"}/>
                        {!m.approvedByDirector&&<Bdg text="원장 승인 대기" color={C.warning} bg="#FFFBEB"/>}
                      </div>
                    </div>
                    <div style={{ fontSize:12,color:C.muted,marginBottom:6 }}>
                      원래: {m.originalDate} → 보강: {m.makeupDate||"미정"}<br/>사유: {m.reason}
                    </div>
                    <div style={{ display:"flex",gap:6,flexWrap:"wrap" }}>
                      {!m.approvedByDirector&&<button onClick={()=>setMakeup(p=>p.map(x=>x.id===m.id?{...x,approvedByDirector:true}:x))} style={{ padding:"5px 10px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>원장 승인</button>}
                      {m.status!=="완료"&&<button onClick={()=>setMakeup(p=>p.map(x=>x.id===m.id?{...x,status:"완료"}:x))} style={{ padding:"5px 10px",background:"#ECFDF5",color:C.success,border:"none",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>완료 처리</button>}
                      <button onClick={()=>{ if(window.confirm(`${stOf(m.studentId)?.name||""}의 보강 기록을 삭제하시겠습니까?`)) setMakeup(p=>p.filter(x=>x.id!==m.id)); }}
                        style={{ padding:"5px 10px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>
                        🗑️ 삭제
                      </button>
                    </div>
                  </div>;
                })}
              </Card>
              <MakeupMsgCard makeup={makeup} stOf={stOf} clOf={clOf}/>
            </div>
          </PlanGate>}

          {/* ══ 4. 시험·레벨테스트 관리 ══ */}
          {tab==="exam"&&<PlanGate feature="exam" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{ padding:"10px 14px",background:T.primaryLight,borderRadius:8,marginBottom:16,fontSize:13,color:T.primary }}>
              📝 원내 시험과 레벨테스트 결과를 관리합니다. 성적 분포, 합격선, 반 배정 추천을 자동으로 분석합니다.
            </div>
            {exams.map(e=>{
              const cl=clOf(e.classId);
              const scores=Object.values(e.scores);
              const avg=scores.length?Math.round(scores.reduce((a,b)=>a+b,0)/scores.length):0;
              const pass=scores.filter(s=>s>=e.passLine).length;
              const fail=scores.filter(s=>s<e.passLine).length;
              const max=scores.length?Math.max(...scores):0;
              const min=scores.length?Math.min(...scores):0;
              const dist={ "90~100":scores.filter(s=>s>=90).length,"80~89":scores.filter(s=>s>=80&&s<90).length,"70~79":scores.filter(s=>s>=70&&s<80).length,"60~69":scores.filter(s=>s>=60&&s<70).length,"~59":scores.filter(s=>s<60).length };
              return <Card key={e.id} style={{ padding:24,marginBottom:14 }}>
                <div style={{ display:"flex",justifyContent:"space-between",marginBottom:16 }}>
                  <div>
                    <div style={{ fontSize:16,fontWeight:800 }}>{e.name}</div>
                    <div style={{ fontSize:12,color:C.muted,marginTop:3 }}>{cl?.name} · {e.subject||cl?.subject} · {e.date}</div>
                    <div style={{ display:"flex",gap:5,marginTop:7,flexWrap:"wrap" }}>
                      <Bdg text={e.type} color={e.type==="레벨테스트"?"#8B5CF6":T.primary} bg={e.type==="레벨테스트"?"#F5F3FF":T.primaryLight}/>
                      <Bdg text={`범위: ${e.range}`} color={C.muted} bg="#F1F5F9"/>
                      <Bdg text={`합격선 ${e.passLine}점`} color={C.warning} bg="#FFFBEB"/>
                    </div>
                  </div>
                  <div style={{ display:"flex",flexDirection:"column",gap:10,alignItems:"flex-end" }}>
                    <div style={{ display:"flex",gap:6 }}>
                      <button onClick={()=>{
                        setEForm({ classId:e.classId, name:e.name, date:e.date, range:e.range, type:e.type, passLine:e.passLine });
                        setEditExam(e);
                      }} style={{ padding:"5px 12px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                        ✏️ 수정
                      </button>
                      <button onClick={()=>{
                        if(window.confirm(`"${e.name}"을(를) 삭제하시겠습니까?\n입력된 점수 데이터도 모두 삭제됩니다.`))
                          setExams(p=>p.filter(x=>x.id!==e.id));
                      }} style={{ padding:"5px 12px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                        🗑️ 삭제
                      </button>
                    </div>
                    <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,width:220 }}>
                      {[{l:"평균",v:avg+"점",c:avg>=80?C.success:C.warning},{l:"합격",v:pass+"명",c:C.success},{l:"불합격",v:fail+"명",c:fail>0?C.danger:C.muted},{l:"최고/최저",v:`${max}/${min}`,c:C.text}].map((x,i)=>(
                        <div key={i} style={{ textAlign:"center",background:T.bg,borderRadius:8,padding:"8px" }}>
                          <div style={{ fontSize:10,color:C.muted }}>{x.l}</div>
                          <div style={{ fontSize:15,fontWeight:800,color:x.c,marginTop:2 }}>{x.v}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
                {/* 점수 분포 */}
                <div style={{ marginBottom:16 }}>
                  <div style={{ fontSize:12,fontWeight:700,color:C.muted,marginBottom:8 }}>점수 분포</div>
                  <div style={{ display:"flex",gap:6,height:80,alignItems:"flex-end" }}>
                    {Object.entries(dist).map(([range,cnt])=>(
                      <div key={range} style={{ flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4 }}>
                        <div style={{ fontSize:11,fontWeight:700,color:T.primary }}>{cnt}</div>
                        <div style={{ width:"100%",height:Math.max(cnt*18,4),background:range==="90~100"?C.success:range==="80~89"?T.primary:range==="70~79"?C.warning:range==="60~69"?"#FB923C":C.danger,borderRadius:"3px 3px 0 0",opacity:.85 }}/>
                        <div style={{ fontSize:9,color:C.muted,textAlign:"center" }}>{range}</div>
                      </div>
                    ))}
                  </div>
                </div>
                {/* 학생별 점수 요약 + 입력 패널 토글 */}
                <div style={{ marginBottom:8 }}>
                  <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10 }}>
                    <div style={{ fontSize:12,fontWeight:700,color:C.muted }}>학생별 점수</div>
                    <button onClick={()=>{
                      if(scoreExamId===e.id){ setScoreExamId(null); setScoreInput({}); }
                      else {
                        const init={};
                        classStudents(e.classId).forEach(s=>{ if(e.scores[s.id]!==undefined) init[s.id]=e.scores[s.id]; });
                        setScoreInput(init);
                        setScoreExamId(e.id);
                      }
                    }} style={{ padding:"6px 14px",background:scoreExamId===e.id?"#7C3AED":T.primaryLight,color:scoreExamId===e.id?"#fff":T.primary,border:"none",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                      {scoreExamId===e.id?"✕ 닫기":"📝 점수 입력"}
                    </button>
                  </div>

                  {/* 점수 입력 패널 */}
                  {scoreExamId===e.id&&(
                    <div style={{ background:"#F8FAFC",border:`1.5px solid ${T.primary}44`,borderRadius:12,padding:16,marginBottom:12 }}>
                      <div style={{ fontSize:12,color:C.muted,marginBottom:12 }}>
                        💡 점수를 입력하고 <strong>저장</strong> 버튼을 눌러 주세요. 합격선: <strong style={{color:T.primary}}>{e.passLine}점</strong>
                      </div>
                      <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))",gap:10,marginBottom:14 }}>
                        {classStudents(e.classId).map(s=>{
                          const val = scoreInput[s.id] !== undefined ? scoreInput[s.id] : "";
                          const numVal = val !== "" ? Number(val) : null;
                          const isPass = numVal !== null && numVal >= e.passLine;
                          const isFail = numVal !== null && numVal < e.passLine;
                          return (
                            <div key={s.id} style={{
                              background: numVal===null?"#fff":isPass?"#ECFDF5":"#FEF2F2",
                              border:`1.5px solid ${numVal===null?C.border:isPass?"#86EFAC":"#FCA5A5"}`,
                              borderRadius:10, padding:"10px 12px",
                              display:"flex",alignItems:"center",gap:10
                            }}>
                              <Av char={s.avatar} color={cl?.color||T.primary} size={32}/>
                              <div style={{flex:1,minWidth:0}}>
                                <div style={{fontSize:12,fontWeight:700,marginBottom:5,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{s.name}</div>
                                <div style={{display:"flex",alignItems:"center",gap:6}}>
                                  <input
                                    type="number" min="0" max="100"
                                    value={val}
                                    placeholder="점수"
                                    onChange={v=>setScoreInput(p=>({...p,[s.id]:v.target.value}))}
                                    style={{
                                      width:"100%",padding:"5px 8px",
                                      border:`1.5px solid ${numVal===null?C.border:isPass?"#86EFAC":"#FCA5A5"}`,
                                      borderRadius:7,fontSize:14,fontWeight:700,
                                      color:numVal===null?C.text:isPass?C.success:C.danger,
                                      background:"transparent",outline:"none",
                                      textAlign:"center",fontFamily:"inherit"
                                    }}
                                  />
                                  <span style={{fontSize:12,color:C.muted,flexShrink:0}}>점</span>
                                </div>
                                {numVal!==null&&(
                                  <div style={{fontSize:10,fontWeight:700,color:isPass?C.success:C.danger,marginTop:3}}>
                                    {isPass?"✅ 합격":"❌ 불합격"}
                                  </div>
                                )}
                              </div>
                              {val!==""&&(
                                <button onClick={()=>setScoreInput(p=>{const n={...p};delete n[s.id];return n;})}
                                  style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:14,padding:"0 2px",flexShrink:0}}>✕</button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      <div style={{display:"flex",gap:8}}>
                        <button onClick={()=>{setScoreInput({});}}
                          style={{padding:"8px 16px",background:"#F1F5F9",color:C.muted,border:"none",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer"}}>
                          초기화
                        </button>
                        <button onClick={()=>{
                          const newScores={};
                          Object.entries(scoreInput).forEach(([k,v])=>{ if(v!=="") newScores[Number(k)]=Number(v); });
                          setExams(p=>p.map(x=>x.id===e.id?{...x,scores:newScores}:x));
                          setScoreExamId(null); setScoreInput({});
                        }} style={{flex:1,padding:"8px 0",background:T.primary,color:"#fff",border:"none",borderRadius:8,fontSize:13,fontWeight:800,cursor:"pointer"}}>
                          💾 점수 저장
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 점수 요약 카드 (항상 표시) */}
                  <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                    {classStudents(e.classId).map(s=>{
                      const score=e.scores[s.id]??null;
                      return (
                        <div key={s.id} style={{
                          display:"flex",gap:8,alignItems:"center",padding:"8px 12px",
                          background:score===null?"#F8FAFC":score>=e.passLine?"#ECFDF5":"#FEF2F2",
                          borderRadius:9,border:`1px solid ${score===null?C.border:score>=e.passLine?"#BBF7D0":"#FECACA"}`
                        }}>
                          <Av char={s.avatar} color={cl?.color||T.primary} size={26}/>
                          <div>
                            <div style={{fontSize:12,fontWeight:600}}>{s.name}</div>
                            {score!==null
                              ? <div style={{fontSize:14,fontWeight:800,color:score>=e.passLine?C.success:C.danger}}>{score}점</div>
                              : <div style={{fontSize:11,color:C.muted}}>미입력</div>
                            }
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                {e.type==="레벨테스트"&&<div style={{ marginTop:12,padding:"11px 14px",background:"#F5F3FF",borderRadius:9 }}>
                  <div style={{ fontSize:12,fontWeight:700,color:"#8B5CF6",marginBottom:6 }}>🎯 레벨 배정 추천</div>
                  <div style={{ display:"flex",gap:10 }}>
                    {classStudents(e.classId).filter(s=>e.scores[s.id]!==undefined).map(s=>{
                      const sc=e.scores[s.id];
                      const rec=sc>=85?"상급반 이동 추천":sc>=65?"현재 반 유지":"기초반 이동 추천";
                      return <Bdg key={s.id} text={`${s.name}: ${rec}`} color={sc>=85?C.success:sc>=65?T.primary:C.danger} bg={sc>=85?"#ECFDF5":sc>=65?T.primaryLight:"#FEF2F2"}/>;
                    })}
                  </div>
                </div>}
              </Card>;
            })}
          </PlanGate>}

          {/* ══ 5. 오답·취약단원 분석 ══ */}
          {tab==="wrong"&&<PlanGate feature="wrong" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16 }}>
              <div style={{ padding:"10px 14px",background:"#FFFBEB",borderRadius:8,fontSize:13,color:C.warning,flex:1,marginRight:12 }}>
                🔍 반 전체 오답 패턴을 자동 집계합니다. 반복 실수 유형을 감지하고 집중 수업 스케줄을 추천합니다.
              </div>
              <button onClick={()=>{ setEditWrong(null); setWForm({ classId:'', unit:'', topic:'', errorRate:50, type:'개념오류', students:[], count:1 }); setShowWrongModal(true); }}
                style={{ padding:"9px 18px",background:C.danger,color:"#fff",border:"none",borderRadius:9,fontSize:13,fontWeight:700,cursor:"pointer",whiteSpace:"nowrap",flexShrink:0 }}>
                ＋ 오답 단원 추가
              </button>
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:13,marginBottom:16 }}>
              <Stat icon="📊" label="분석된 오답 단원" value={wrong.length+"개"} color={C.danger} bg="#FEF2F2"/>
              <Stat icon="⚠️" label="70% 이상 고오답" value={wrong.filter(w=>w.errorRate>=70).length+"개"} color={C.danger} bg="#FEF2F2"/>
              <Stat icon="🔄" label="반복 실수" value={wrong.filter(w=>w.type==="계산실수").length+"건"} color={C.warning} bg="#FFFBEB"/>
            </div>
            {classes.map(cl=>{
              const clWrong=wrong.filter(w=>w.classId===cl.id).sort((a,b)=>b.errorRate-a.errorRate);
              if(!clWrong.length) return null;
              return <Card key={cl.id} style={{ padding:22,marginBottom:14 }}>
                <div style={{ display:"flex",justifyContent:"space-between",marginBottom:14 }}>
                  <div style={{ fontSize:15,fontWeight:800 }}>{cl.name} — 오답 분석</div>
                  <Bdg text={`${clWrong.length}개 단원 요주의`} color={C.danger} bg="#FEF2F2"/>
                </div>
                {clWrong.map(w=>{
                  const flagStudents=w.students.map(id=>stOf(id)).filter(Boolean);
                  return <div key={w.id} style={{ marginBottom:12,padding:"13px 16px",background:w.errorRate>=70?"#FEF2F2":"#FFFBEB",borderRadius:10,border:`1px solid ${w.errorRate>=70?"#FECACA":"#FDE68A"}` }}>
                    <div style={{ display:"flex",justifyContent:"space-between",marginBottom:8 }}>
                      <div>
                        <span style={{ fontWeight:700,fontSize:14 }}>{w.unit}</span>
                        <span style={{ color:C.muted,fontSize:13,marginLeft:8 }}>&gt; {w.topic}</span>
                      </div>
                      <div style={{ display:"flex",gap:6,alignItems:"center" }}>
                        <Bdg text={w.type} color={w.type==="개념오류"?C.danger:C.warning} bg={w.type==="개념오류"?"#FEF2F2":"#FFFBEB"}/>
                        <span style={{ fontSize:18,fontWeight:900,color:w.errorRate>=70?C.danger:C.warning }}>{w.errorRate}%</span>
                        <button onClick={()=>{
                          setEditWrong(w);
                          setWForm({ classId:w.classId, unit:w.unit, topic:w.topic, errorRate:w.errorRate, type:w.type, students:w.students||[], count:w.count||1 });
                          setShowWrongModal(true);
                        }} style={{ padding:"4px 10px",background:"#EFF6FF",color:"#1D4ED8",border:"1px solid #BFDBFE",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>
                          ✏️ 수정
                        </button>
                        <button onClick={()=>{ if(window.confirm(`"${w.unit} > ${w.topic}" 항목을 삭제하시겠습니까?`)) setWrong(p=>p.filter(x=>x.id!==w.id)); }}
                          style={{ padding:"4px 10px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>
                          🗑️ 삭제
                        </button>
                      </div>
                    </div>
                    <div style={{ marginBottom:8 }}>
                      <Bar value={w.errorRate} color={w.errorRate>=70?C.danger:C.warning}/>
                    </div>
                    <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                      <div style={{ display:"flex",gap:5,flexWrap:"wrap" }}>
                        {flagStudents.map(s=><Bdg key={s.id} text={s.name} color={C.danger} bg="#FEF2F2"/>)}
                      </div>
                      <div style={{ padding:"7px 12px",background:w.errorRate>=70?"#EF444420":"#F59E0B20",borderRadius:7,fontSize:12,fontWeight:600,color:w.errorRate>=70?C.danger:C.warning }}>
                        {w.errorRate>=70?"🚨 긴급 재수업 필요":"⚠️ 추가 연습 권장"}
                      </div>
                    </div>
                    <div style={{ marginTop:8,padding:"8px 11px",background:"#fff",borderRadius:7,fontSize:12 }}>
                      💡 추천: {w.type==="개념오류"?`${w.topic} 개념 재설명 + 기본문제 5개 추가`:`${w.topic} 계산 속도 훈련 + 오답노트 작성`}
                    </div>
                  </div>;
                })}
              </Card>;
            })}
          </PlanGate>}

          {/* ══ 7. 포인트·랭킹 시스템 ══ */}
          {tab==="points"&&<PlanGate feature="points" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{ padding:"10px 14px",background:T.primaryLight,borderRadius:8,marginBottom:16,fontSize:13,color:T.primary }}>
              🏆 출석·숙제·성적 향상으로 포인트를 적립합니다. 반별 랭킹보드와 배지로 학생 동기를 부여하세요.
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14,marginBottom:14 }}>
              {/* 반별 포인트 탭 */}
              {classes.map(cl=>{
                const stList=[...classStudents(cl.id)].sort((a,b)=>b.points-a.points);
                const topThree=stList.slice(0,3);
                return <Card key={cl.id} style={{ padding:22 }}>
                  <div style={{ display:"flex",justifyContent:"space-between",marginBottom:16 }}>
                    <div style={{ fontSize:15,fontWeight:800 }}>{cl.name} 랭킹보드 🏆</div>
                    <Bdg text={`총 ${stList.reduce((a,s)=>a+s.points,0)}pts`} color={T.primary} bg={T.primaryLight}/>
                  </div>
                  {/* 포디움 */}
                  {topThree.length>=3&&<div style={{ display:"flex",justifyContent:"center",alignItems:"flex-end",gap:12,marginBottom:18,height:100 }}>
                    {[topThree[1],topThree[0],topThree[2]].map((s,i)=>{
                      const ranks=[2,1,3]; const h=[60,90,50]; const medals=["🥈","🥇","🥉"]; const bg=["#94A3B8","#F59E0B","#92400E"];
                      return s?<div key={s.id} style={{ textAlign:"center" }}>
                        <div style={{ fontSize:20 }}>{medals[i]}</div>
                        <Av char={s.avatar} color={cl.color} size={32}/>
                        <div style={{ fontSize:11,fontWeight:700,marginTop:3 }}>{s.name}</div>
                        <div style={{ fontSize:11,color:C.muted }}>{s.points}pts</div>
                        <div style={{ width:44,height:h[i],background:bg[i],borderRadius:"4px 4px 0 0",marginTop:4 }}/>
                      </div>:null;
                    })}
                  </div>}
                  {/* 전체 순위 */}
                  {stList.map((s,i)=>(
                    <div key={s.id} style={{ display:"flex",alignItems:"center",gap:10,padding:"9px 0",borderBottom:`1px solid ${C.border}` }}>
                      <div style={{ width:22,fontWeight:800,fontSize:14,color:i===0?"#F59E0B":i===1?"#94A3B8":i===2?"#92400E":C.muted }}>{i+1}</div>
                      <Av char={s.avatar} color={cl.color} size={30}/>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:13,fontWeight:600 }}>{s.name}</div>
                        <div style={{ display:"flex",gap:3,marginTop:2,flexWrap:"wrap" }}>{(s.badge||[]).map(b=><Bdg key={b} text={b} color="#8B5CF6" bg="#F5F3FF"/>)}</div>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontSize:16,fontWeight:800,color:T.primary }}>{s.points}</div>
                        <div style={{ fontSize:10,color:C.muted }}>pts</div>
                      </div>
                      <button onClick={()=>{setPointTarget(s);setShowPointModal(true);}} style={{ padding:"4px 10px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>+포인트</button>
                    </div>
                  ))}
                </Card>;
              })}
            </div>
            {/* 배지 현황 */}
            <Card style={{ padding:22 }}>
              <H>🏅 배지 현황</H>
              <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12 }}>
                {[["개근왕","🏃",students.filter(s=>s.badge?.includes("개근왕")).length],["숙제왕","📝",students.filter(s=>s.badge?.includes("숙제왕")).length],["성적왕","🌟",students.filter(s=>s.badge?.includes("성적왕")).length]].map(([b,e,cnt])=>(
                  <div key={b} style={{ padding:"16px",background:T.bg,borderRadius:10,textAlign:"center" }}>
                    <div style={{ fontSize:32,marginBottom:6 }}>{e}</div>
                    <div style={{ fontSize:14,fontWeight:800 }}>{b}</div>
                    <div style={{ fontSize:22,fontWeight:900,color:T.primary,marginTop:4 }}>{cnt}명</div>
                    <div style={{ display:"flex",gap:6,marginTop:8,flexWrap:"wrap",justifyContent:"center" }}>
                      {students.filter(s=>s.badge?.includes(b)).map(s=><Bdg key={s.id} text={s.name} color={T.primary} bg={T.primaryLight}/>)}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop:14,padding:"11px 14px",background:T.bg,borderRadius:9,fontSize:12,color:C.muted }}>
                💡 배지 자동 부여 조건: 개근왕 (결석 0회) · 숙제왕 (포인트 누적) · 성적왕 (포인트 400점 이상)
              </div>
            </Card>
          </PlanGate>}

          {/* ══ 8. 강사 성과 & 자기계발 ══ */}
          {tab==="performance"&&<PlanGate feature="performance" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{ padding:"10px 14px",background:T.primaryLight,borderRadius:8,marginBottom:16,fontSize:13,color:T.primary }}>
              💼 나의 강사 실적을 수치로 확인하고, 목표를 설정하여 원장님께 가치를 증명하세요.
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:13,marginBottom:16 }}>
              <Stat icon="📈" label="이번달 평균 성적" value="82점" sub="전달 대비 +4점" color={C.success} bg="#ECFDF5"/>
              <Stat icon="✅" label="출석률" value="94%" sub="목표 95% 진행중" color={T.primary} bg={T.primaryLight}/>
              <Stat icon="⭐" label="학부모 만족도" value="4.5점" color={C.warning} bg="#FFFBEB"/>
              <Stat icon="👥" label="담당 학생 수" value={students.length+"명"} sub={`${classes.length}개 반`}/>
            </div>
            {/* 성과 추이 차트 */}
            <Card style={{ padding:22,marginBottom:14 }}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14 }}>
                <H style={{ marginBottom:0 }}>📊 월별 성과 추이</H>
                <button onClick={()=>setPerformance(p=>[...p,{id:Date.now(),month:new Date().toLocaleDateString('ko-KR',{month:'long'}).replace('월','월'),avgScore:0,attendance:0,parentSatisfaction:0,newStudents:0,withdrawn:0}])}
                  style={{ padding:"6px 14px",background:T.primary,color:"#fff",border:"none",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                  ＋ 월 추가
                </button>
              </div>
              <div style={{ display:"flex",gap:16,alignItems:"flex-end",height:120,marginBottom:8 }}>
                {performance.map((p,i)=>(
                  <div key={p.id||i} style={{ flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4,position:"relative" }}>
                    <button onClick={()=>{ if(window.confirm(`${p.month} 성과 데이터를 삭제하시겠습니까?`)) setPerformance(prev=>prev.filter((_,j)=>j!==i)); }}
                      style={{ position:"absolute",top:-16,right:-4,background:"#FEF2F2",border:"none",color:"#DC2626",fontSize:10,fontWeight:700,cursor:"pointer",borderRadius:4,padding:"1px 5px" }}>✕</button>
                    <div style={{ fontSize:11,fontWeight:700,color:T.primary }}>{p.avgScore}</div>
                    <div style={{ width:"100%",height:Math.max(p.avgScore/1.2,4),background:`linear-gradient(180deg,${T.primary},${T.primaryLight})`,borderRadius:"4px 4px 0 0",position:"relative" }}>
                      <div style={{ position:"absolute",bottom:0,left:0,right:0,height:`${p.attendance}%`,background:"rgba(255,255,255,.2)",borderRadius:"4px 4px 0 0" }}/>
                    </div>
                    <div style={{ fontSize:12,color:C.muted }}>{p.month}</div>
                    <Stars v={Math.round(p.parentSatisfaction)}/>
                  </div>
                ))}
              </div>
              <div style={{ display:"flex",gap:14,fontSize:11,color:C.muted,marginBottom:14 }}>
                <span>■ 막대: 평균 성적점</span><span>★: 학부모 만족도</span>
              </div>
              {/* 수동 입력 테이블 */}
              <div style={{ overflowX:"auto" }}>
                <table style={{ width:"100%",borderCollapse:"collapse",minWidth:500,fontSize:12 }}>
                  <thead><tr style={{ background:"#F8FAFC" }}>
                    {["월","평균성적","출석률(%)","학부모만족도","신입생","퇴원생"].map(h=>(
                      <th key={h} style={{ padding:"8px 10px",fontWeight:700,color:C.muted,textAlign:"center",borderBottom:`1px solid ${C.border}` }}>{h}</th>
                    ))}
                  </tr></thead>
                  <tbody>
                    {performance.map((p,i)=>(
                      <tr key={p.id||i} style={{ borderBottom:`1px solid ${C.border}` }}>
                        <td style={{ padding:"6px 8px",textAlign:"center",fontWeight:700 }}>
                          <input value={p.month} onChange={e=>setPerformance(prev=>prev.map((x,j)=>j===i?{...x,month:e.target.value}:x))}
                            style={{ width:60,padding:"3px 6px",border:`1px solid ${C.border}`,borderRadius:5,fontSize:11,textAlign:"center",fontFamily:"inherit" }}/>
                        </td>
                        {[["avgScore","점",100],["attendance","%",100],["parentSatisfaction","점",5],["newStudents","명",999],["withdrawn","명",999]].map(([k,unit,max])=>(
                          <td key={k} style={{ padding:"6px 8px",textAlign:"center" }}>
                            <div style={{ display:"flex",alignItems:"center",justifyContent:"center",gap:3 }}>
                              <input type="number" min="0" max={max} value={p[k]} onChange={e=>setPerformance(prev=>prev.map((x,j)=>j===i?{...x,[k]:+e.target.value}:x))}
                                style={{ width:50,padding:"3px 6px",border:`1px solid ${C.border}`,borderRadius:5,fontSize:12,textAlign:"center",fontFamily:"inherit" }}/>
                              <span style={{ color:C.muted }}>{unit}</span>
                            </div>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            {/* 자기계발 목표 */}
            <Card style={{ padding:22 }}>
              <H>🎯 자기계발 목표 설정</H>
              {goals.map(g=>{
                const pct=Math.min(Math.round(g.current/g.target*100),100);
                return <div key={g.id} style={{ padding:"14px 16px",background:g.achieved?"#ECFDF5":T.bg,borderRadius:10,marginBottom:10,border:`1px solid ${g.achieved?"#BBF7D0":C.border}` }}>
                  <div style={{ display:"flex",justifyContent:"space-between",marginBottom:8,gap:8 }}>
                    <input value={g.title} onChange={e=>setGoals(p=>p.map(x=>x.id===g.id?{...x,title:e.target.value}:x))}
                      style={{ flex:1,fontWeight:700,fontSize:13,border:"none",background:"transparent",outline:"none",fontFamily:"inherit",padding:0 }}/>
                    <div style={{ display:"flex",gap:5,flexWrap:"wrap",alignItems:"center" }}>
                      <Bdg text={`마감 ${g.due}`} color={C.muted} bg="#F1F5F9"/>
                      {g.achieved?<Bdg text="🎉 달성!" color={C.success} bg="#ECFDF5"/>:<Bdg text={`${pct}%`} color={T.primary} bg={T.primaryLight}/>}
                      <button onClick={()=>{ if(window.confirm(`"${g.title}" 목표를 삭제하시겠습니까?`)) setGoals(p=>p.filter(x=>x.id!==g.id)); }}
                        style={{ padding:"2px 7px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:5,fontSize:11,fontWeight:700,cursor:"pointer" }}>🗑️</button>
                    </div>
                  </div>
                  <div style={{ marginBottom:8 }}>
                    <Bar value={pct} color={g.achieved?C.success:T.primary}/>
                  </div>
                  <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(100px,1fr))",gap:8,fontSize:12,marginBottom:8 }}>
                    <div><label style={{ fontSize:10,color:C.muted,display:"block",marginBottom:2 }}>현재값</label>
                      <div style={{ display:"flex",gap:3,alignItems:"center" }}>
                        <input type="number" value={g.current} onChange={e=>setGoals(p=>p.map(x=>x.id===g.id?{...x,current:Math.min(+e.target.value,x.target)}:x))}
                          style={{ width:64,padding:"4px 6px",border:`1px solid ${C.border}`,borderRadius:5,fontSize:12,fontFamily:"inherit" }}/>
                        <span style={{ color:C.muted }}>{g.unit}</span>
                      </div>
                    </div>
                    <div><label style={{ fontSize:10,color:C.muted,display:"block",marginBottom:2 }}>목표값</label>
                      <div style={{ display:"flex",gap:3,alignItems:"center" }}>
                        <input type="number" value={g.target} onChange={e=>setGoals(p=>p.map(x=>x.id===g.id?{...x,target:+e.target.value}:x))}
                          style={{ width:64,padding:"4px 6px",border:`1px solid ${C.border}`,borderRadius:5,fontSize:12,fontFamily:"inherit" }}/>
                        <input value={g.unit} onChange={e=>setGoals(p=>p.map(x=>x.id===g.id?{...x,unit:e.target.value}:x))}
                          style={{ width:32,padding:"4px 5px",border:`1px solid ${C.border}`,borderRadius:5,fontSize:12,fontFamily:"inherit" }} placeholder="단위"/>
                      </div>
                    </div>
                    <div><label style={{ fontSize:10,color:C.muted,display:"block",marginBottom:2 }}>마감일</label>
                      <input type="date" value={g.due} onChange={e=>setGoals(p=>p.map(x=>x.id===g.id?{...x,due:e.target.value}:x))}
                        style={{ width:"100%",padding:"4px 6px",border:`1px solid ${C.border}`,borderRadius:5,fontSize:11,fontFamily:"inherit" }}/>
                    </div>
                  </div>
                  {!g.achieved&&<button onClick={()=>setGoals(p=>p.map(x=>x.id===g.id?{...x,achieved:true}:x))} style={{ padding:"5px 12px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer" }}>✅ 달성 완료</button>}
                  {g.achieved&&<button onClick={()=>setGoals(p=>p.map(x=>x.id===g.id?{...x,achieved:false}:x))} style={{ padding:"5px 12px",background:"#F1F5F9",color:C.muted,border:"none",borderRadius:6,fontSize:11,cursor:"pointer" }}>↩ 달성 취소</button>}
                </div>;
              })}
              <Btn style={{ width:"100%",marginTop:4 }} onClick={()=>setGoals(p=>[...p,{id:Date.now(),title:"새 목표를 입력하세요",current:0,target:100,unit:"%",due:"2026-12-31",achieved:false}])}>+ 목표 추가</Btn>
            </Card>
          </PlanGate>}

          {/* ══ 10. 동료 강사 협업 ══ */}
          {tab==="collab"&&<PlanGate feature="collab" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{ padding:"10px 14px",background:T.primaryLight,borderRadius:8,marginBottom:16,fontSize:13,color:T.primary }}>
              🤝 같은 학생을 담당하는 강사 간 인수인계·공동 대응·수업 참관 피드백을 공유합니다.
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:13,marginBottom:16 }}>
              <Stat icon="📋" label="전체 협업 노트" value={collab.length+"건"}/>
              <Stat icon="🚨" label="긴급 공동 대응" value={collab.filter(c=>c.urgent).length+"건"} color={C.danger} bg="#FEF2F2"/>
              <Stat icon="🔄" label="인수인계" value={collab.filter(c=>c.type==="인수인계").length+"건"} color={C.warning} bg="#FFFBEB"/>
            </div>
            {collab.filter(c=>c.urgent).length>0&&<div style={{ padding:"11px 15px",background:"#FEF2F2",border:"2px solid #FECACA",borderRadius:10,marginBottom:14 }}>
              <div style={{ fontWeight:700,color:C.danger,marginBottom:6 }}>🚨 긴급 공동 대응 필요</div>
              {collab.filter(c=>c.urgent).map(c=>{const s=stOf(c.studentId);return<div key={c.id} style={{ fontSize:13 }}>• <strong>{s?.name}</strong>: {c.content.slice(0,50)}...</div>;})}
            </div>}
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14 }}>
              <Card style={{ padding:20 }}>
                <H>📋 협업 노트 목록</H>
                {collab.map(c=>{
                  const s=stOf(c.studentId);
                  return <div key={c.id} style={{ padding:"13px 14px",borderRadius:10,marginBottom:8,border:`2px solid ${c.urgent?"#FECACA":C.border}`,background:c.urgent?"#FEF2F2":"#F8FAFC" }}>
                    <div style={{ display:"flex",justifyContent:"space-between",marginBottom:6 }}>
                      <div style={{ display:"flex",gap:8,alignItems:"center" }}>
                        <Av char={s?.avatar||"?"} color={T.primary} size={28}/>
                        <div><div style={{ fontWeight:700,fontSize:13 }}>{s?.name}</div><div style={{ fontSize:11,color:C.muted }}>{c.fromInstructor} → {c.toInstructor}</div></div>
                      </div>
                      <div style={{ display:"flex",gap:5,flexDirection:"column",alignItems:"flex-end" }}>
                        <Bdg text={c.type} color={c.type==="인수인계"?C.warning:"#8B5CF6"} bg={c.type==="인수인계"?"#FFFBEB":"#F5F3FF"}/>
                        {c.urgent&&<Bdg text="🚨 긴급" color={C.danger} bg="#FEF2F2"/>}
                      </div>
                    </div>
                    <div style={{ fontSize:13,color:C.text,lineHeight:1.6,marginBottom:6 }}>{c.content}</div>
                    <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                      <div style={{ fontSize:11,color:C.muted }}>{c.date}</div>
                      <div style={{ display:"flex",gap:5 }}>
                        <button onClick={()=>{ const nc=window.prompt("내용 수정",c.content); if(nc!==null&&nc.trim()) setCollab(p=>p.map(x=>x.id===c.id?{...x,content:nc.trim()}:x)); }}
                          style={{ padding:"3px 8px",background:"#EFF6FF",color:"#1D4ED8",border:"1px solid #BFDBFE",borderRadius:5,fontSize:11,fontWeight:700,cursor:"pointer" }}>✏️ 수정</button>
                        <button onClick={()=>{ if(window.confirm("이 협업 노트를 삭제하시겠습니까?")) setCollab(p=>p.filter(x=>x.id!==c.id)); }}
                          style={{ padding:"3px 8px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:5,fontSize:11,fontWeight:700,cursor:"pointer" }}>🗑️ 삭제</button>
                      </div>
                    </div>
                  </div>;
                })}
              </Card>
              <Card style={{ padding:20 }}>
                <H>👀 요주의 학생 공동 관리</H>
                <div style={{ padding:"10px 13px",background:"#FFFBEB",borderRadius:8,marginBottom:12,fontSize:13 }}>
                  💡 여러 강사가 주목하는 학생을 함께 관리합니다.
                </div>
                {[...new Set(collab.map(c=>c.studentId))].map(sid=>{
                  const s=stOf(sid);
                  const sCollab=collab.filter(c=>c.studentId===sid);
                  if(!s) return null;
                  return <div key={sid} style={{ padding:"13px 14px",background:T.bg,borderRadius:9,marginBottom:8 }}>
                    <div style={{ display:"flex",gap:9,alignItems:"center",marginBottom:8 }}>
                      <Av char={s.avatar} color={T.primary} size={34}/>
                      <div>
                        <div style={{ fontWeight:700 }}>{s.name}</div>
                        <div style={{ fontSize:11,color:C.muted }}>{clOf(s.classId)?.name} · {s.level}수준</div>
                      </div>
                      <div style={{ marginLeft:"auto" }}><Bdg text={`${sCollab.length}건 기록`} color={T.primary} bg={T.primaryLight}/></div>
                    </div>
                    {sCollab.map(c=><div key={c.id} style={{ fontSize:12,padding:"6px 9px",background:"#fff",borderRadius:6,marginBottom:4,borderLeft:`3px solid ${c.urgent?C.danger:T.primary}` }}>
                      <strong style={{ color:c.urgent?C.danger:T.primary }}>[{c.type}]</strong> {c.content.slice(0,50)}
                    </div>)}
                  </div>;
                })}
              </Card>
            </div>
          </PlanGate>}
          {/* ══ 프로 전용: 전담 CS 매니저 ══ */}
          {tab==="cs_manager"&&<PlanGate feature="cs_manager" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <Card style={{ padding:28,maxWidth:600,margin:'0 auto' }}>
              <div style={{ textAlign:'center',marginBottom:24 }}>
                <div style={{ fontSize:48,marginBottom:12 }}>📞</div>
                <div style={{ fontSize:20,fontWeight:900,marginBottom:8 }}>전담 CS 매니저</div>
                <div style={{ fontSize:13,color:C.muted,lineHeight:1.8 }}>
                  프로 플랜 전용 서비스입니다.<br/>전담 매니저가 1:1로 지원합니다.
                </div>
              </div>
              <div style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:12,marginBottom:20 }}>
                {[
                  {icon:'🕐',title:'빠른 응답',desc:'평일 09:00~18:00 평균 응답 30분 이내'},
                  {icon:'💬',title:'카카오 1:1 채팅',desc:'카카오 채널로 실시간 문의'},
                  {icon:'📧',title:'이메일 지원',desc:'24시간 이메일 접수 다음 영업일 처리'},
                  {icon:'📱',title:'전화 상담',desc:'긴급 사항 발생 시 전화 우선 처리'},
                ].map((item,i)=>(
                  <div key={i} style={{ padding:14,background:T.bg,borderRadius:10,border:`1px solid ${C.border}` }}>
                    <div style={{ fontSize:26,marginBottom:6 }}>{item.icon}</div>
                    <div style={{ fontWeight:700,fontSize:13,marginBottom:3 }}>{item.title}</div>
                    <div style={{ fontSize:11,color:C.muted,lineHeight:1.6 }}>{item.desc}</div>
                  </div>
                ))}
              </div>
              <div style={{ background:T.primaryLight,border:`1px solid ${T.primary}44`,borderRadius:12,padding:16 }}>
                <div style={{ fontWeight:700,fontSize:13,color:T.primary,marginBottom:10 }}>📋 CS 매니저 연락처</div>
                {[
                  ['📞 전화',BANK_INFO.csPhone||'070-0000-0000'],
                  ['📧 이메일',BANK_INFO.csEmail||'support@smartbuild.kr'],
                  ['⏰ 운영시간','평일 09:00 ~ 18:00'],
                ].map(([label,val],i)=>(
                  <div key={i} style={{ display:'flex',gap:10,alignItems:'center',padding:'8px 0',borderBottom:i<2?`1px solid ${C.border}`:'none' }}>
                    <span style={{ fontSize:12,color:C.muted,minWidth:80 }}>{label}</span>
                    <span style={{ fontSize:13,fontWeight:600 }}>{val}</span>
                  </div>
                ))}
              </div>
            </Card>
          </PlanGate>}

          {/* ══ 프로 전용: API 연동 설정 ══ */}
          {tab==="api_connect"&&<PlanGate feature="api_connect" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <Card style={{ padding:28,maxWidth:640,margin:'0 auto' }}>
              <div style={{ textAlign:'center',marginBottom:24 }}>
                <div style={{ fontSize:48,marginBottom:12 }}>🔗</div>
                <div style={{ fontSize:20,fontWeight:900,marginBottom:8 }}>API 연동 설정</div>
                <div style={{ fontSize:13,color:C.muted,lineHeight:1.8 }}>프로 플랜 전용 서비스입니다.<br/>외부 서비스와 연동해 운영 효율을 극대화하세요.</div>
              </div>
              <div style={{ display:'flex',flexDirection:'column',gap:10 }}>
                {[
                  {icon:'📊',title:'구글 스프레드시트 연동',desc:'학생 데이터·성적·출결을 구글 시트와 자동 동기화',status:'준비중',color:'#0ea5e9'},
                  {icon:'🔔',title:'카카오알림톡 API',desc:'학부모 알림을 카카오알림톡으로 자동 발송 (별도 신청 필요)',status:'신청가능',color:'#f59e0b'},
                  {icon:'📱',title:'문자 발송 API',desc:'대량 SMS 발송 서비스 연동 (NHN Cloud, 솔라피 등)',status:'준비중',color:'#8b5cf6'},
                  {icon:'💳',title:'수납 PG 연동',desc:'온라인 카드 결제 연동으로 수납 자동화',status:'준비중',color:'#10b981'},
                ].map((item,i)=>(
                  <div key={i} style={{ display:'flex',gap:14,alignItems:'center',padding:14,background:T.bg,borderRadius:10,border:`1px solid ${C.border}` }}>
                    <div style={{ fontSize:26,flexShrink:0 }}>{item.icon}</div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:700,fontSize:13,marginBottom:2 }}>{item.title}</div>
                      <div style={{ fontSize:12,color:C.muted }}>{item.desc}</div>
                    </div>
                    <span style={{ fontSize:11,padding:'3px 10px',borderRadius:20,background:item.status==='신청가능'?'#ECFDF5':'#F8FAFC',color:item.status==='신청가능'?C.success:C.muted,fontWeight:700,whiteSpace:'nowrap',flexShrink:0 }}>
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
              <div style={{ marginTop:14,padding:'12px 16px',background:'#FFFBEB',border:'1px solid #FDE68A',borderRadius:10,fontSize:12,color:'#92400E' }}>
                💡 API 연동 신청은 <strong>전담 CS 매니저</strong>에게 연락해 주세요. ({BANK_INFO.csPhone||'070-0000-0000'})
              </div>
            </Card>
          </PlanGate>}

          {/* ══ 11. 전담 CS 매니저 (프로 전용) ══ */}
          {tab==="cs_manager"&&<PlanGate feature="cs_manager" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <Card style={{ padding:28, maxWidth:560 }}>
              <div style={{ textAlign:"center", marginBottom:24 }}>
                <div style={{ fontSize:52, marginBottom:10 }}>📞</div>
                <div style={{ fontSize:20, fontWeight:900, marginBottom:8 }}>전담 CS 매니저</div>
                <div style={{ fontSize:14, color:C.muted, lineHeight:1.8 }}>
                  프로 플랜 전용 서비스입니다.<br/>
                  전담 CS 매니저가 운영 전반을 직접 지원합니다.
                </div>
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                {[
                  { icon:"💬", title:"카카오 1:1 채팅 상담", desc:"평일 09:00~18:00, 응답 시간 2시간 이내", action:"카카오 채널 열기", url:"https://pf.kakao.com" },
                  { icon:"📧", title:"이메일 전용 지원", desc:"support@smartbuild.kr — 24시간 접수, 1영업일 내 답변", action:"이메일 보내기", url:"mailto:support@smartbuild.kr" },
                  { icon:"📱", title:"전화 직통 연결", desc:BANK_INFO.csPhone+" · 평일 10:00~17:00", action:"전화 걸기", url:`tel:${BANK_INFO.csPhone}` },
                ].map((item,i)=>(
                  <div key={i} style={{ display:"flex", alignItems:"center", gap:14, padding:"16px 18px", background:T.bg, borderRadius:12, border:`1px solid ${C.border}` }}>
                    <div style={{ fontSize:28, flexShrink:0 }}>{item.icon}</div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:700, fontSize:14, marginBottom:3 }}>{item.title}</div>
                      <div style={{ fontSize:12, color:C.muted }}>{item.desc}</div>
                    </div>
                    <a href={item.url} target="_blank" rel="noreferrer"
                      style={{ padding:"7px 14px", background:T.primary, color:"#fff", border:"none", borderRadius:8, fontSize:12, fontWeight:700, cursor:"pointer", textDecoration:"none", whiteSpace:"nowrap" }}>
                      {item.action}
                    </a>
                  </div>
                ))}
              </div>
              <div style={{ marginTop:20, padding:"12px 16px", background:"#FFFBEB", border:"1px solid #FDE68A", borderRadius:10, fontSize:12, color:"#92400E" }}>
                💡 CS 매니저는 시스템 설정 도움, 학원 운영 컨설팅, 기술 오류 우선 처리를 지원합니다.
              </div>
            </Card>
          </PlanGate>}

          {/* ══ 12. API 연동 설정 (프로 전용) ══ */}
          {tab==="api_connect"&&<PlanGate feature="api_connect" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <Card style={{ padding:28, maxWidth:600 }}>
              <div style={{ textAlign:"center", marginBottom:24 }}>
                <div style={{ fontSize:52, marginBottom:10 }}>🔗</div>
                <div style={{ fontSize:20, fontWeight:900, marginBottom:8 }}>API 연동 설정</div>
                <div style={{ fontSize:14, color:C.muted, lineHeight:1.8 }}>
                  외부 서비스와 SmartBuild를 연결하세요.<br/>
                  학원 ERP, 문자 발송, 결제 시스템과 연동할 수 있습니다.
                </div>
              </div>
              <div style={{ display:"flex", flexDirection:"column", gap:10, marginBottom:20 }}>
                {[
                  { icon:"📱", name:"카카오 비즈메시지", desc:"카카오톡 알림톡 자동 발송", status:"연동 가능" },
                  { icon:"💬", name:"네이버 클라우드 SMS", desc:"문자 자동 발송 서비스", status:"연동 가능" },
                  { icon:"💳", name:"아임포트 결제", desc:"수강료 온라인 결제 연동", status:"연동 가능" },
                  { icon:"📊", name:"학원 ERP 연동", desc:"기존 학원 관리 소프트웨어와 데이터 연동", status:"준비 중" },
                ].map((item,i)=>(
                  <div key={i} style={{ display:"flex", alignItems:"center", gap:12, padding:"14px 16px", background:T.bg, borderRadius:10, border:`1px solid ${C.border}` }}>
                    <div style={{ fontSize:24, flexShrink:0 }}>{item.icon}</div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:700, fontSize:13 }}>{item.name}</div>
                      <div style={{ fontSize:11, color:C.muted, marginTop:2 }}>{item.desc}</div>
                    </div>
                    <span style={{ fontSize:11, padding:"3px 10px", borderRadius:20, fontWeight:700,
                      background: item.status==="연동 가능"?"#ECFDF5":"#F1F5F9",
                      color: item.status==="연동 가능"?C.success:C.muted }}>
                      {item.status}
                    </span>
                  </div>
                ))}
              </div>
              <div style={{ padding:"14px 16px", background:T.primaryLight, borderRadius:10, fontSize:13, color:T.primary }}>
                🔧 API 연동 설정은 전담 CS 매니저를 통해 신청하실 수 있습니다.<br/>
                <span style={{ fontSize:12, color:C.muted }}>연동 키 발급 및 테스트는 평균 1~2 영업일 소요됩니다.</span>
              </div>
            </Card>
          </PlanGate>}

          {/* ══════════════════════════════════════════ */}
          {/* ══ 과외 전용 탭 컨텐츠 ══ */}
          {/* ══════════════════════════════════════════ */}

          {/* ── 수업일지 ── */}
          {tab==="lesson-log"&&<PlanGate feature="progress" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <div style={{padding:"10px 14px",background:T.primaryLight,borderRadius:8,fontSize:13,color:T.primary,flex:1,marginRight:12}}>
                📓 수업마다 진도·숙제·이해도를 기록합니다. 학부모 리포트 작성 시 자동으로 활용됩니다.
              </div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>
              <Card style={{padding:20}}>
                <H>📓 수업일지 목록</H>
                {lessonLog.length===0&&<div style={{textAlign:"center",color:C.muted,padding:"20px 0",fontSize:13}}>아직 작성된 수업일지가 없습니다</div>}
                {[...lessonLog].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10).map(l=>{
                  const s=stOf(l.studentId);
                  return <div key={l.id} style={{padding:"12px 14px",background:"#F8FAFC",borderRadius:9,marginBottom:8,border:`1px solid ${C.border}`}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                      <div style={{fontWeight:700,fontSize:13}}>{s?.name} · {l.subject}</div>
                      <div style={{display:"flex",gap:5,alignItems:"center"}}>
                        <Bdg text={`이해도 ${"⭐".repeat(l.understanding)}`} color={l.understanding>=4?C.success:C.warning} bg={l.understanding>=4?"#ECFDF5":"#FFFBEB"}/>
                        <button onClick={()=>{ if(window.confirm("이 수업일지를 삭제하시겠습니까?")) saveLessonLog(lessonLog.filter(x=>x.id!==l.id)); }}
                          style={{padding:"2px 7px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:5,fontSize:11,cursor:"pointer"}}>🗑️</button>
                      </div>
                    </div>
                    <div style={{fontSize:12,color:C.muted,marginBottom:3}}>{l.date} · {l.content.slice(0,60)}</div>
                    {l.homework&&<div style={{fontSize:11,color:T.primary}}>📝 숙제: {l.homework}</div>}
                  </div>;
                })}
              </Card>
              <Card style={{padding:20}}>
                <H>✏️ 수업일지 작성</H>
                <div style={{display:"flex",flexDirection:"column",gap:10}}>
                  <div><Lbl>학생 *</Lbl>
                    <select value={lForm.studentId} onChange={e=>setLForm(p=>({...p,studentId:+e.target.value}))} style={sel}>
                      <option value="">-- 선택 --</option>
                      {students.filter(s=>!s.status||s.status==="active").map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    <div><Lbl>날짜</Lbl><input type="date" value={lForm.date} onChange={e=>setLForm(p=>({...p,date:e.target.value}))} style={inp}/></div>
                    <div><Lbl>과목</Lbl><input value={lForm.subject} onChange={e=>setLForm(p=>({...p,subject:e.target.value}))} style={inp} placeholder="수학"/></div>
                  </div>
                  <div><Lbl>수업 내용 *</Lbl>
                    <textarea value={lForm.content} onChange={e=>setLForm(p=>({...p,content:e.target.value}))}
                      rows={3} style={{...inp,resize:"vertical"}} placeholder="오늘 수업한 내용을 입력하세요"/>
                  </div>
                  <div><Lbl>숙제</Lbl><input value={lForm.homework} onChange={e=>setLForm(p=>({...p,homework:e.target.value}))} style={inp} placeholder="다음 수업까지 p.45~50 풀기"/></div>
                  <div><Lbl>다음 수업 계획</Lbl><input value={lForm.nextPlan} onChange={e=>setLForm(p=>({...p,nextPlan:e.target.value}))} style={inp} placeholder="다음 단원: 인수분해"/></div>
                  <div><Lbl>이해도 (1~5점)</Lbl>
                    <div style={{display:"flex",gap:6}}>
                      {[1,2,3,4,5].map(v=>(
                        <button key={v} onClick={()=>setLForm(p=>({...p,understanding:v}))}
                          style={{flex:1,padding:"8px 0",background:lForm.understanding>=v?"#F59E0B":"#F1F5F9",color:lForm.understanding>=v?"#fff":C.muted,border:"none",borderRadius:7,fontSize:14,cursor:"pointer"}}>
                          ⭐
                        </button>
                      ))}
                    </div>
                  </div>
                  <Btn onClick={()=>{
                    if(!lForm.studentId||!lForm.content)return alert("학생과 수업 내용을 입력해 주세요.");
                    saveLessonLog([...lessonLog,{...lForm,id:Date.now()}]);
                    setLForm({studentId:"",date:today,subject:"수학",content:"",homework:"",nextPlan:"",understanding:3});
                  }} style={{width:"100%"}}>💾 수업일지 저장</Btn>
                </div>
              </Card>
            </div>
          </PlanGate>}

          {/* ── 수납 관리 ── */}
          {tab==="tuition"&&<PlanGate feature="report" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:13,marginBottom:16}}>
              <Stat icon="💰" label="이번달 청구" value={tuition.filter(t=>t.month===today.slice(0,7)).length+"건"}/>
              <Stat icon="✅" label="납부 완료" value={tuition.filter(t=>t.paid).length+"건"} color={C.success} bg="#ECFDF5"/>
              <Stat icon="⏳" label="미납" value={tuition.filter(t=>!t.paid).length+"건"} color={C.danger} bg="#FEF2F2"/>
              <Stat icon="💵" label="이번달 수입" value={(tuition.filter(t=>t.paid&&t.month===today.slice(0,7)).reduce((a,t)=>a+t.amount,0)).toLocaleString()+"원"} color={T.primary} bg={T.primaryLight}/>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>
              <Card style={{padding:20}}>
                <H>💳 수납 목록</H>
                {tuition.length===0&&<div style={{textAlign:"center",color:C.muted,padding:"20px 0",fontSize:13}}>등록된 수납 내역이 없습니다</div>}
                {[...tuition].sort((a,b)=>b.month.localeCompare(a.month)).map(t=>{
                  const s=stOf(t.studentId);
                  return <div key={t.id} style={{padding:"12px 14px",background:t.paid?"#F0FDF4":"#FEF2F2",borderRadius:9,marginBottom:8,border:`1px solid ${t.paid?"#BBF7D0":"#FECACA"}`}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                      <div style={{fontWeight:700,fontSize:13}}>{s?.name} · {t.month}</div>
                      <div style={{display:"flex",gap:5,alignItems:"center"}}>
                        <Bdg text={t.paid?"✓ 납부":"미납"} color={t.paid?C.success:C.danger} bg={t.paid?"#ECFDF5":"#FEF2F2"}/>
                        <button onClick={()=>saveTuition(tuition.filter(x=>x.id!==t.id))}
                          style={{padding:"2px 7px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:5,fontSize:11,cursor:"pointer"}}>🗑️</button>
                      </div>
                    </div>
                    <div style={{fontSize:13,fontWeight:700,color:T.primary,marginBottom:4}}>{t.amount.toLocaleString()}원</div>
                    {t.memo&&<div style={{fontSize:11,color:C.muted}}>{t.memo}</div>}
                    {!t.paid&&<button onClick={()=>saveTuition(tuition.map(x=>x.id===t.id?{...x,paid:true,paidDate:today}:x))}
                      style={{marginTop:6,padding:"5px 12px",background:C.success,color:"#fff",border:"none",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer"}}>✅ 납부 확인</button>}
                  </div>;
                })}
              </Card>
              <Card style={{padding:20}}>
                <H>➕ 수납 등록</H>
                <div style={{display:"flex",flexDirection:"column",gap:10}}>
                  <div><Lbl>학생 *</Lbl>
                    <select value={tForm.studentId} onChange={e=>setTForm(p=>({...p,studentId:+e.target.value}))} style={sel}>
                      <option value="">-- 선택 --</option>
                      {students.filter(s=>!s.status||s.status==="active").map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                    <div><Lbl>청구 월</Lbl><input type="month" value={tForm.month} onChange={e=>setTForm(p=>({...p,month:e.target.value}))} style={inp}/></div>
                    <div><Lbl>금액 (원)</Lbl><input type="number" value={tForm.amount||""} onChange={e=>setTForm(p=>({...p,amount:+e.target.value}))} style={inp} placeholder="300000"/></div>
                  </div>
                  <div style={{display:"flex",gap:8,alignItems:"center"}}>
                    <input type="checkbox" checked={tForm.paid} onChange={e=>setTForm(p=>({...p,paid:e.target.checked}))} id="paid_check"/>
                    <label htmlFor="paid_check" style={{fontSize:13,cursor:"pointer"}}>납부 완료</label>
                  </div>
                  <div><Lbl>메모</Lbl><input value={tForm.memo} onChange={e=>setTForm(p=>({...p,memo:e.target.value}))} style={inp} placeholder="계좌이체 / 현금 등"/></div>
                  <Btn onClick={()=>{
                    if(!tForm.studentId||!tForm.month||!tForm.amount)return alert("학생, 월, 금액을 입력해 주세요.");
                    saveTuition([...tuition,{...tForm,id:Date.now()}]);
                    setTForm({studentId:"",month:"",amount:0,paid:false,paidDate:"",memo:""});
                  }} style={{width:"100%"}}>💰 등록</Btn>
                </div>
              </Card>
            </div>
          </PlanGate>}

          {/* ── 학부모 리포트 ── */}
          {tab==="parent-report"&&<PlanGate feature="exam" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{padding:"10px 14px",background:T.primaryLight,borderRadius:8,marginBottom:16,fontSize:13,color:T.primary,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span>📈 학생별 수업일지를 바탕으로 학부모에게 보낼 월간 성장 리포트를 생성·저장합니다.</span>
            </div>
            {/* 저장된 리포트 목록 */}
            {savedReports.length>0&&<Card style={{padding:20,marginBottom:14}}>
              <H>📂 저장된 리포트 목록</H>
              {savedReports.sort((a,b)=>b.createdAt-a.createdAt).map(r=>{
                const s=stOf(r.studentId);
                return <div key={r.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 12px",background:"#F8FAFC",borderRadius:8,marginBottom:6,border:`1px solid ${C.border}`}}>
                  <div>
                    <div style={{fontWeight:700,fontSize:13}}>{s?.name||"알 수 없음"} · {r.month}</div>
                    <div style={{fontSize:11,color:C.muted,marginTop:2}}>{new Date(r.createdAt).toLocaleDateString('ko-KR')} 작성</div>
                  </div>
                  <div style={{display:"flex",gap:6}}>
                    <button onClick={()=>setReportModal({studentId:r.studentId,text:r.text,id:r.id,month:r.month})}
                      style={{padding:"4px 10px",background:"#EFF6FF",color:"#1D4ED8",border:"1px solid #BFDBFE",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer"}}>✏️ 수정</button>
                    <button onClick={()=>{ navigator.clipboard?.writeText(r.text); alert("복사되었습니다!"); }}
                      style={{padding:"4px 10px",background:T.primaryLight,color:T.primary,border:"none",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer"}}>📋 복사</button>
                    <button onClick={()=>{ if(window.confirm("이 리포트를 삭제하시겠습니까?")) saveReports(savedReports.filter(x=>x.id!==r.id)); }}
                      style={{padding:"4px 10px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer"}}>🗑️</button>
                  </div>
                </div>;
              })}
            </Card>}
            {/* 학생별 리포트 생성 카드 */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>
              {students.filter(s=>!s.status||s.status==="active").map(s=>{
                const logs = lessonLog.filter(l=>l.studentId===s.id).sort((a,b)=>b.date.localeCompare(a.date));
                const recentLogs = logs.slice(0,4);
                const avgUnder = recentLogs.length ? Math.round(recentLogs.reduce((a,l)=>a+l.understanding,0)/recentLogs.length*10)/10 : 0;
                const genText = ()=>`[${s.name} 학부모님께]\n\n안녕하세요! ${s.name} 학생의 수업 현황을 안내드립니다.\n\n📚 최근 수업 내용\n${recentLogs.map(l=>`• ${l.date}: ${l.content}`).join("\n")}\n\n✏️ 숙제 현황\n${recentLogs.filter(l=>l.homework).map(l=>`• ${l.homework}`).join("\n")||"특이사항 없음"}\n\n📊 평균 이해도: ${avgUnder}/5점\n${avgUnder>=4?"학습 의욕이 높고 이해도가 우수합니다 👏":avgUnder>=3?"꾸준히 성장하고 있습니다 😊":"추가 복습이 필요한 부분이 있습니다. 함께 노력하겠습니다."}\n\n항상 최선을 다하겠습니다 🙏`;
                return <Card key={s.id} style={{padding:20}}>
                  <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:12}}>
                    <Av char={s.avatar||s.name[0]} color={T.primary} size={36}/>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:800,fontSize:15}}>{s.name}</div>
                      <div style={{fontSize:11,color:C.muted}}>{s.grade} · {logs.length}회 수업 기록</div>
                    </div>
                    <Bdg text={`${savedReports.filter(r=>r.studentId===s.id).length}개 저장`} color={T.primary} bg={T.primaryLight}/>
                  </div>
                  {recentLogs.length===0
                    ? <div style={{fontSize:12,color:C.muted,textAlign:"center",padding:"12px 0"}}>
                        수업일지를 먼저 작성해 주세요<br/>
                        <button onClick={()=>setTab("lesson-log")} style={{marginTop:8,padding:"5px 12px",background:T.primary,color:"#fff",border:"none",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer"}}>수업일지 작성 →</button>
                      </div>
                    : <>
                      <div style={{marginBottom:10}}>
                        <div style={{fontSize:11,color:C.muted,marginBottom:4}}>평균 이해도</div>
                        <div style={{display:"flex",gap:3}}>
                          {[1,2,3,4,5].map(v=><span key={v} style={{fontSize:14,opacity:avgUnder>=v?1:0.25}}>⭐</span>)}
                          <span style={{fontSize:12,color:T.primary,fontWeight:700,marginLeft:4}}>{avgUnder}점</span>
                        </div>
                      </div>
                      <div style={{marginBottom:12}}>
                        {recentLogs.map(l=><div key={l.id} style={{fontSize:11,padding:"4px 0",borderBottom:`1px solid ${C.border}`,color:C.muted}}>
                          {l.date} · {l.content.slice(0,30)}
                        </div>)}
                      </div>
                      <div style={{display:"flex",gap:6}}>
                        <button onClick={()=>setReportModal({studentId:s.id,text:genText(),month:today.slice(0,7)})}
                          style={{flex:2,padding:"9px",background:T.primary,color:"#fff",border:"none",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer"}}>
                          📋 리포트 작성·저장
                        </button>
                      </div>
                    </>
                  }
                </Card>;
              })}
            </div>
          </PlanGate>}

          {/* ── 수강확인증 발급 ── */}
          {tab==="receipt"&&<PlanGate feature="performance" current={currentPlan} onUpgrade={()=>setShowSub(true)} isTutor={isTutorMode}>
            <div style={{padding:"10px 14px",background:T.primaryLight,borderRadius:8,marginBottom:16,fontSize:13,color:T.primary}}>
              🧾 학생별 수강확인증을 발급합니다. 과목·기간 등을 수정해서 저장할 수 있습니다.
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:14}}>
              {students.filter(s=>!s.status||s.status==="active").map(s=>{
                const certData = certs[s.id] || {};
                const startDate = certData.startDate || s.startDate || today.slice(0,7)+"-01";
                const endDate = certData.endDate || today;
                const subject = certData.subject || "수학 과외";
                const note = certData.note || "";
                const isEditing = certEditId===s.id;
                const genCert = ()=>`수 강 확 인 증\n\n수강생: ${s.name}\n학년: ${s.grade}\n과목: ${subject}\n수강 기간: ${startDate} ~ ${endDate}\n담당 강사: ${BANK_INFO.holder||"담당 강사"}\n연락처: ${BANK_INFO.csPhone||"-"}${note?`\n비고: ${note}`:""}\n\n위 학생이 위 기간 동안 성실히 수강하였음을 확인합니다.\n\n발급일: ${today}\n담당자: ${BANK_INFO.holder||"담당 강사"} (인)`;
                return <Card key={s.id} style={{padding:20,border:isEditing?`2px solid ${T.primary}`:undefined}}>
                  <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:12}}>
                    <Av char={s.avatar||s.name[0]} color={T.primary} size={34}/>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:800,fontSize:14}}>{s.name}</div>
                      <div style={{fontSize:11,color:C.muted}}>{s.grade}</div>
                    </div>
                    <button onClick={()=>setCertEditId(isEditing?null:s.id)}
                      style={{padding:"4px 10px",background:isEditing?T.primary:"#EFF6FF",color:isEditing?"#fff":"#1D4ED8",border:"1px solid #BFDBFE",borderRadius:6,fontSize:11,fontWeight:700,cursor:"pointer"}}>
                      {isEditing?"✅ 완료":"✏️ 수정"}
                    </button>
                  </div>
                  {isEditing ? (
                    <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:12}}>
                      <div><Lbl>과목</Lbl>
                        <input value={certData.subject||subject} onChange={e=>saveCerts({...certs,[s.id]:{...certData,subject:e.target.value}})} style={inp} placeholder="수학 과외"/>
                      </div>
                      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                        <div><Lbl>수강 시작일</Lbl>
                          <input type="date" value={startDate} onChange={e=>saveCerts({...certs,[s.id]:{...certData,startDate:e.target.value}})} style={inp}/>
                        </div>
                        <div><Lbl>수강 종료일</Lbl>
                          <input type="date" value={endDate} onChange={e=>saveCerts({...certs,[s.id]:{...certData,endDate:e.target.value}})} style={inp}/>
                        </div>
                      </div>
                      <div><Lbl>비고 (선택)</Lbl>
                        <input value={note} onChange={e=>saveCerts({...certs,[s.id]:{...certData,note:e.target.value}})} style={inp} placeholder="특이사항 없음"/>
                      </div>
                    </div>
                  ) : (
                    <div style={{background:"#F8FAFC",borderRadius:10,padding:12,marginBottom:12,fontSize:12,lineHeight:1.9}}>
                      <div><strong>수강생:</strong> {s.name} ({s.grade})</div>
                      <div><strong>과목:</strong> {subject}</div>
                      <div><strong>수강 기간:</strong> {startDate} ~ {endDate}</div>
                      <div><strong>담당 강사:</strong> {BANK_INFO.holder||"담당 강사"}</div>
                      {note&&<div><strong>비고:</strong> {note}</div>}
                    </div>
                  )}
                  <div style={{display:"flex",gap:6}}>
                    <button onClick={()=>{ navigator.clipboard?.writeText(genCert()); alert("수강확인증이 복사되었습니다!"); }}
                      style={{flex:2,padding:"9px",background:T.primary,color:"#fff",border:"none",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer"}}>
                      🧾 수강확인증 복사
                    </button>
                    <button onClick={()=>{ if(window.confirm(`${s.name} 학생의 수강확인증 설정을 초기화하시겠습니까?`)){ const c={...certs}; delete c[s.id]; saveCerts(c); }}}
                      style={{padding:"9px 12px",background:"#FEF2F2",color:"#DC2626",border:"1px solid #FECACA",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer"}}>
                      🗑️
                    </button>
                  </div>
                </Card>;
              })}
            </div>
          </PlanGate>}

        </div>
      </div>

      {/* ── MODALS ── */}

      {/* ══ 학부모 리포트 작성·수정 모달 ══ */}
      {reportModal&&<Modal title={reportModal.id?"✏️ 리포트 수정":"📋 학부모 리포트 작성"} onClose={()=>setReportModal(null)} width={540}>
        <div style={{display:"flex",flexDirection:"column",gap:12}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            <div><Lbl>학생</Lbl>
              <select value={reportModal.studentId} onChange={e=>setReportModal(p=>({...p,studentId:+e.target.value}))} style={sel}>
                {students.filter(s=>!s.status||s.status==="active").map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div><Lbl>월</Lbl>
              <input type="month" value={reportModal.month||today.slice(0,7)} onChange={e=>setReportModal(p=>({...p,month:e.target.value}))} style={inp}/>
            </div>
          </div>
          <div><Lbl>리포트 내용 (직접 편집 가능)</Lbl>
            <textarea value={reportModal.text} onChange={e=>setReportModal(p=>({...p,text:e.target.value}))}
              rows={12} style={{...inp,resize:"vertical",fontFamily:"inherit",fontSize:12,lineHeight:1.7}}/>
          </div>
          <div style={{display:"flex",gap:8}}>
            <Btn style={{flex:2}} onClick={()=>{
              const updated = reportModal.id
                ? savedReports.map(r=>r.id===reportModal.id?{...r,text:reportModal.text,month:reportModal.month,updatedAt:Date.now()}:r)
                : [...savedReports,{id:Date.now(),studentId:reportModal.studentId,month:reportModal.month||today.slice(0,7),text:reportModal.text,createdAt:Date.now()}];
              saveReports(updated);
              setReportModal(null);
            }}>💾 저장</Btn>
            <Btn style={{flex:1}} onClick={()=>{ navigator.clipboard?.writeText(reportModal.text); alert("복사되었습니다!"); }}>📋 복사</Btn>
            <Btn bg="#F1F5F9" color={C.text} style={{flex:1,border:`1px solid ${C.border}`}} onClick={()=>setReportModal(null)}>취소</Btn>
          </div>
        </div>
      </Modal>}

      {/* ══ 반 수정 모달 ══ */}}
      {showEditClass&&editClassData&&<Modal title="✏️ 반 정보 수정" onClose={()=>setShowEditClass(false)}>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12 }}>
          <div style={{ gridColumn:"span 2" }}><Lbl>반 이름 *</Lbl>
            <input value={editClassData.name} onChange={e=>setEditClassData(p=>({...p,name:e.target.value}))} placeholder="중3-A" style={inp}/>
          </div>
          <div><Lbl>과목</Lbl>
            <input value={editClassData.subject} onChange={e=>setEditClassData(p=>({...p,subject:e.target.value}))} placeholder="수학" style={inp}/>
          </div>
          <div><Lbl>수업 요일</Lbl>
            <input value={editClassData.day} onChange={e=>setEditClassData(p=>({...p,day:e.target.value}))} placeholder="월·수·금" style={inp}/>
          </div>
          <div><Lbl>수업 시간</Lbl>
            <input value={editClassData.time} onChange={e=>setEditClassData(p=>({...p,time:e.target.value}))} placeholder="17:00" style={inp}/>
          </div>
          <div><Lbl>강의실</Lbl>
            <input value={editClassData.room} onChange={e=>setEditClassData(p=>({...p,room:e.target.value}))} placeholder="3강의실" style={inp}/>
          </div>
          <div style={{ gridColumn:"span 2" }}><Lbl>교재명</Lbl>
            <input value={editClassData.textbook} onChange={e=>setEditClassData(p=>({...p,textbook:e.target.value}))} placeholder="RPM 수학③" style={inp}/>
          </div>
          <div><Lbl>총 수업 주수</Lbl>
            <input type="number" min="1" max="52" value={editClassData.totalWeeks} onChange={e=>setEditClassData(p=>({...p,totalWeeks:+e.target.value}))} style={inp}/>
          </div>
          <div><Lbl>반 색상</Lbl>
            <input type="color" value={editClassData.color} onChange={e=>setEditClassData(p=>({...p,color:e.target.value}))} style={{ ...inp,height:42,padding:4 }}/>
          </div>
        </div>
        <div style={{ display:"flex",gap:8,marginTop:18 }}>
          <Btn onClick={()=>setShowEditClass(false)} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
          <Btn onClick={()=>{
            if(!editClassData.name.trim()) return;
            setClasses(p=>p.map(x=>x.id===editClassData.id?{...editClassData}:x));
            setShowEditClass(false);
          }} style={{ flex:2 }}>저장</Btn>
        </div>
      </Modal>}

      {/* ══ 진도 상세 설정 모달 ══ */}
      {showProgressModal&&progressTarget&&(()=>{
        const cl=clOf(progressTarget);
        if(!cl) return null;
        const pct=Math.round((cl.currentWeek/cl.totalWeeks)*100);
        return (
          <Modal title={`📐 ${cl.name} — 진도 상세 설정`} onClose={()=>setShowProgressModal(false)} width={480}>
            {/* 현재 진도율 시각화 */}
            <div style={{ background:T.bg,borderRadius:12,padding:16,marginBottom:16 }}>
              <div style={{ display:"flex",justifyContent:"space-between",fontSize:13,marginBottom:6 }}>
                <span style={{ fontWeight:700,color:C.text }}>현재 진도율</span>
                <span style={{ fontWeight:900,fontSize:18,color:cl.color }}>{pct}%</span>
              </div>
              <Bar value={pct} color={cl.color} height={12}/>
              <div style={{ display:"flex",justifyContent:"space-between",fontSize:11,color:C.muted,marginTop:5 }}>
                <span>0주</span><span style={{ fontWeight:700,color:cl.color }}>{cl.currentWeek}주 / {cl.totalWeeks}주</span><span>{cl.totalWeeks}주</span>
              </div>
            </div>

            {/* 주차 슬라이더 */}
            <div style={{ marginBottom:14 }}>
              <Lbl>현재 진행 주차</Lbl>
              <div style={{ display:"flex",alignItems:"center",gap:10 }}>
                <input type="range" min="0" max={cl.totalWeeks} value={cl.currentWeek}
                  onChange={e=>setClasses(p=>p.map(x=>x.id===cl.id?{...x,currentWeek:+e.target.value}:x))}
                  style={{ flex:1,accentColor:cl.color }}/>
                <input type="number" min="0" max={cl.totalWeeks} value={cl.currentWeek}
                  onChange={e=>setClasses(p=>p.map(x=>x.id===cl.id?{...x,currentWeek:Math.min(+e.target.value,x.totalWeeks)}:x))}
                  style={{ ...inp,width:70,textAlign:"center",fontWeight:900,fontSize:16,color:cl.color }}/>
                <span style={{ fontSize:12,color:C.muted,whiteSpace:"nowrap" }}>/ {cl.totalWeeks}주</span>
              </div>
            </div>

            {/* 빠른 설정 버튼 */}
            <div style={{ marginBottom:14 }}>
              <Lbl>빠른 설정</Lbl>
              <div style={{ display:"flex",gap:6,flexWrap:"wrap" }}>
                {[0,25,50,75,100].map(pv=>{
                  const wk=Math.round(cl.totalWeeks*pv/100);
                  return (
                    <button key={pv} onClick={()=>setClasses(p=>p.map(x=>x.id===cl.id?{...x,currentWeek:wk}:x))}
                      style={{ padding:"6px 12px",background:pct===pv?cl.color:T.primaryLight,color:pct===pv?"#fff":T.primary,border:"none",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                      {pv}% ({wk}주)
                    </button>
                  );
                })}
                <button onClick={()=>setClasses(p=>p.map(x=>x.id===cl.id?{...x,currentWeek:Math.min(x.currentWeek+1,x.totalWeeks)}:x))}
                  style={{ padding:"6px 12px",background:"#F1F5F9",color:C.text,border:"none",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                  +1주 ▶
                </button>
                <button onClick={()=>setClasses(p=>p.map(x=>x.id===cl.id?{...x,currentWeek:Math.max(x.currentWeek-1,0)}:x))}
                  style={{ padding:"6px 12px",background:"#F1F5F9",color:C.text,border:"none",borderRadius:7,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                  ◀ -1주
                </button>
              </div>
            </div>

            {/* 현재 학습 단원 */}
            <div style={{ marginBottom:14 }}>
              <Lbl>현재 학습 단원/챕터</Lbl>
              <input value={cl.targetCh||""} onChange={e=>setClasses(p=>p.map(x=>x.id===cl.id?{...x,targetCh:e.target.value}:x))}
                placeholder="예: 3단원 이차함수 (p.120~145)" style={inp}/>
            </div>

            {/* 총 주수 변경 */}
            <div style={{ marginBottom:14 }}>
              <Lbl>총 수업 주수 (변경 시 진도율 자동 재계산)</Lbl>
              <div style={{ display:"flex",alignItems:"center",gap:8 }}>
                <input type="number" min="1" max="60" value={cl.totalWeeks}
                  onChange={e=>setClasses(p=>p.map(x=>x.id===cl.id?{...x,totalWeeks:Math.max(1,+e.target.value)}:x))}
                  style={{ ...inp,width:90 }}/>
                <span style={{ fontSize:12,color:C.muted }}>주 (현재 {cl.currentWeek}주 진행 = {Math.round(cl.currentWeek/Math.max(cl.totalWeeks,1)*100)}%)</span>
              </div>
            </div>

            {/* 진도 기록 남기기 */}
            <div style={{ background:"#F8FAFC",borderRadius:10,padding:12,marginBottom:14 }}>
              <div style={{ fontSize:12,fontWeight:700,color:C.text,marginBottom:8 }}>📋 이번 주 진도 기록 (선택)</div>
              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8 }}>
                <div><Lbl>계획 내용</Lbl>
                  <input id="prog_planned" placeholder="§3 이차함수 개념" style={inp}/>
                </div>
                <div><Lbl>실제 진행 내용</Lbl>
                  <input id="prog_actual" placeholder="계획대로 진행" style={inp}/>
                </div>
              </div>
              <div style={{ display:"flex",gap:8,alignItems:"center" }}>
                <div style={{ flex:1 }}><Lbl>이행률 (%)</Lbl>
                  <input id="prog_rate" type="number" min="0" max="100" defaultValue="100" style={{ ...inp,width:80 }}/>
                </div>
                <button onClick={()=>{
                  const planned=document.getElementById('prog_planned')?.value||"";
                  const actual=document.getElementById('prog_actual')?.value||"";
                  const rate=+(document.getElementById('prog_rate')?.value||100);
                  if(!planned) return;
                  const entry={id:Date.now(),classId:cl.id,week:cl.currentWeek,chapter:cl.targetCh||"",planned,actual,completionRate:rate,date:new Date().toISOString().split('T')[0],note:""};
                  setProgress(p=>[...p,entry]);
                  document.getElementById('prog_planned').value="";
                  document.getElementById('prog_actual').value="";
                  document.getElementById('prog_rate').value="100";
                }} style={{ marginTop:16,padding:"9px 16px",background:T.primary,color:"#fff",border:"none",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer" }}>
                  💾 기록 저장
                </button>
              </div>
            </div>

            {/* 최근 진도 기록 */}
            {progress.filter(p=>p.classId===cl.id).sort((a,b)=>b.week-a.week).slice(0,3).map((p,i)=>(
              <div key={p.id} style={{ display:"flex",gap:10,padding:"8px 0",borderBottom:i<2?`1px solid ${C.border}`:"none",fontSize:12 }}>
                <div style={{ width:36,height:36,borderRadius:8,background:cl.color+"22",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:900,color:cl.color,flexShrink:0 }}>{p.week}주</div>
                <div style={{ flex:1,minWidth:0 }}>
                  <div style={{ fontWeight:700,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{p.chapter||p.planned||"-"}</div>
                  <div style={{ color:C.muted,fontSize:11 }}>{p.date} · 이행률 {p.completionRate}%</div>
                </div>
                <button onClick={()=>setProgress(prev=>prev.filter(x=>x.id!==p.id))}
                  style={{ background:"none",border:"none",color:C.danger,cursor:"pointer",fontSize:13,padding:"0 4px",flexShrink:0 }}>✕</button>
              </div>
            ))}

            <div style={{ display:"flex",gap:8,marginTop:20 }}>
              <Btn onClick={()=>setShowProgressModal(false)} style={{ flex:1 }}>닫기</Btn>
            </div>
          </Modal>
        );
      })()}
      {showAddClass&&<Modal title="🏫 반 개설" onClose={()=>setShowAddClass(false)}>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:12 }}>
          <div style={{ gridColumn:"span 2" }}><Lbl>반 이름 *</Lbl><input value={cForm.name} onChange={e=>setCForm({...cForm,name:e.target.value})} placeholder="중3-A" style={inp}/></div>
          <div><Lbl>과목</Lbl><input value={cForm.subject} onChange={e=>setCForm({...cForm,subject:e.target.value})} placeholder="수학" style={inp}/></div>
          <div><Lbl>수업 요일</Lbl><input value={cForm.day} onChange={e=>setCForm({...cForm,day:e.target.value})} placeholder="월·수·금" style={inp}/></div>
          <div><Lbl>시간</Lbl><input value={cForm.time} onChange={e=>setCForm({...cForm,time:e.target.value})} placeholder="17:00" style={inp}/></div>
          <div><Lbl>강의실</Lbl><input value={cForm.room} onChange={e=>setCForm({...cForm,room:e.target.value})} placeholder="3강의실" style={inp}/></div>
          <div style={{ gridColumn:"span 2" }}><Lbl>교재</Lbl><input value={cForm.textbook} onChange={e=>setCForm({...cForm,textbook:e.target.value})} placeholder="RPM 수학③" style={inp}/></div>
          <div><Lbl>총 수업 주수</Lbl><input type="number" value={cForm.totalWeeks} onChange={e=>setCForm({...cForm,totalWeeks:+e.target.value})} style={inp}/></div>
          <div><Lbl>반 색상</Lbl><input type="color" value={cForm.color} onChange={e=>setCForm({...cForm,color:e.target.value})} style={{ ...inp,height:40,padding:4 }}/></div>
        </div>
        <div style={{ display:"flex",gap:8,marginTop:18 }}>
          <Btn onClick={()=>setShowAddClass(false)} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
          <Btn onClick={()=>{if(!cForm.name.trim())return;setClasses(p=>[...p,{...cForm,id:Date.now(),currentWeek:0,targetCh:""}]);setShowAddClass(false);setCForm({name:"",subject:"수학",day:"",time:"",room:"",textbook:"",totalWeeks:20,color:"#7C3AED"});}} style={{ flex:2 }}>개설</Btn>
        </div>
      </Modal>}

      {showAddStudent&&<Modal title="👤 학생 등록" onClose={()=>setShowAddStudent(false)} width={520}>
        {/* ── 구분선 헤더 ── */}
        <div style={{ fontSize:11,fontWeight:800,color:T.primary,letterSpacing:.5,marginBottom:8,paddingBottom:4,borderBottom:`2px solid ${T.primaryLight}` }}>기본 정보</div>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:11,marginBottom:14 }}>
          <div style={{ gridColumn:"span 2" }}>
            <Lbl>이름 *</Lbl>
            <input value={sForm.name} onChange={e=>setSForm({...sForm,name:e.target.value,avatar:e.target.value[0]||""})} placeholder="홍길동" style={inp}/>
          </div>
          <div>
            <Lbl>학교명</Lbl>
            <input value={sForm.school||""} onChange={e=>setSForm({...sForm,school:e.target.value})} placeholder="한빛중학교" style={inp}/>
          </div>
          <div>
            <Lbl>학습 과정</Lbl>
            <select value={sForm.curriculum||"중등과정"} onChange={e=>setSForm({...sForm,curriculum:e.target.value})} style={sel}>
              {["초등과정","중등과정","고등과정 (문과)","고등과정 (이과)","고등과정 (공통)","N수생","검정고시","기타"].map(v=><option key={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <Lbl>학년</Lbl>
            <select value={sForm.grade} onChange={e=>setSForm({...sForm,grade:e.target.value})} style={sel}>
              {["초4","초5","초6","중1","중2","중3","고1","고2","고3","N수"].map(v=><option key={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <Lbl>수준</Lbl>
            <select value={sForm.level} onChange={e=>setSForm({...sForm,level:e.target.value})} style={sel}>
              {["최상","상","중","하","기초"].map(v=><option key={v}>{v}</option>)}
            </select>
          </div>
        </div>

        <div style={{ fontSize:11,fontWeight:800,color:T.primary,letterSpacing:.5,marginBottom:8,paddingBottom:4,borderBottom:`2px solid ${T.primaryLight}` }}>반 배정 & 연락처</div>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:11,marginBottom:14 }}>
          <div>
            <Lbl>반 배정</Lbl>
            <select value={sForm.classId} onChange={e=>setSForm({...sForm,classId:+e.target.value})} style={sel}>
              <option value="">-- 반 선택 --</option>
              {classes.map(cl=><option key={cl.id} value={cl.id}>{cl.name} ({cl.subject})</option>)}
            </select>
            {classes.length===0&&<div style={{ fontSize:11,color:C.danger,marginTop:3 }}>⚠ 반을 먼저 개설해 주세요</div>}
          </div>
          <div>
            <Lbl>학생 연락처</Lbl>
            <input value={sForm.phone} onChange={e=>setSForm({...sForm,phone:e.target.value})} placeholder="010-0000-0000" style={inp}/>
          </div>
          <div>
            <Lbl>학부모 연락처</Lbl>
            <input value={sForm.parentPhone} onChange={e=>setSForm({...sForm,parentPhone:e.target.value})} placeholder="010-0000-0000" style={inp}/>
          </div>
          <div style={{ gridColumn:"span 2" }}>
            <Lbl>메모 (특이사항)</Lbl>
            <input value={sForm.memo} onChange={e=>setSForm({...sForm,memo:e.target.value})} placeholder="수능 목표 / 서술형 취약 / 기초 보충 필요 등" style={inp}/>
          </div>
        </div>

        <div style={{ background:"#F0F9FF",border:"1px solid #BAE6FD",borderRadius:9,padding:"10px 13px",marginBottom:14,fontSize:12,color:"#0369A1" }}>
          💡 학교 성적 및 모의고사는 등록 후 학생 카드의 <strong>📊 성적 관리</strong> 버튼에서 입력할 수 있습니다.
        </div>

        <div style={{ display:"flex",gap:8,marginTop:4 }}>
          <Btn onClick={()=>setShowAddStudent(false)} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
          <Btn onClick={()=>{
            if(!sForm.name.trim()) return alert("이름을 입력해 주세요");
            if(!sForm.classId) return alert("반을 선택해 주세요");
            setStudents(p=>[...p,{...sForm,id:Date.now(),absent:0,points:0,badge:[],schoolScores:[],mockScores:[]}]);
            setShowAddStudent(false);
            setSForm({classId:"",name:"",grade:"중3",avatar:"",level:"중",phone:"",parentPhone:"",memo:"",school:"",curriculum:"중등과정"});
          }} style={{ flex:2 }}>✅ 등록 완료</Btn>
        </div>
      </Modal>}

      {/* ══════════════════════════════════════════════════════════
           📊 학교 성적 / 모의고사 관리 모달
      ══════════════════════════════════════════════════════════ */}
      {showScoreModal&&scoreStudentId&&(()=>{
        const st=students.find(s=>s.id===scoreStudentId);
        if(!st) return null;
        const schScores=st.schoolScores||[];
        const mockScores=st.mockScores||[];
        const updateSt=(patch)=>setStudents(p=>p.map(s=>s.id===scoreStudentId?{...s,...patch}:s));

        const SUBJECTS=["수학","국어","영어","과학","사회","한국사","물리","화학","생명과학","지구과학","기타"];
        const GRADES_SCH=["A+","A","B+","B","C+","C","D+","D","E","수","우","미","양","가"];
        const MOCK_GRADES=[1,2,3,4,5,6,7,8,9];

        return (
          <Modal title={`📊 ${st.name} — 성적 관리`} onClose={()=>setShowScoreModal(false)} width={560}>
            {/* 학생 요약 */}
            <div style={{ display:"flex",alignItems:"center",gap:12,padding:"10px 14px",background:T.bg,borderRadius:10,marginBottom:16 }}>
              <div style={{ width:40,height:40,borderRadius:10,background:T.primaryLight,display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:900,color:T.primary,flexShrink:0 }}>{st.avatar||st.name[0]}</div>
              <div>
                <div style={{ fontSize:15,fontWeight:900,color:C.text }}>{st.name}</div>
                <div style={{ fontSize:12,color:C.muted }}>{st.school||"학교 미입력"} · {st.grade} · {st.curriculum||"과정 미입력"}</div>
              </div>
              <div style={{ marginLeft:"auto",display:"flex",gap:8 }}>
                <div style={{ textAlign:"center" }}>
                  <div style={{ fontSize:16,fontWeight:900,color:T.primary }}>{schScores.length}</div>
                  <div style={{ fontSize:10,color:C.muted }}>학교성적</div>
                </div>
                <div style={{ textAlign:"center" }}>
                  <div style={{ fontSize:16,fontWeight:900,color:"#7C3AED" }}>{mockScores.length}</div>
                  <div style={{ fontSize:10,color:C.muted }}>모의고사</div>
                </div>
              </div>
            </div>

            {/* 탭 */}
            <div style={{ display:"flex",gap:0,marginBottom:16,borderRadius:10,overflow:"hidden",border:`1px solid ${C.border}` }}>
              {[["school","🏫 학교 성적"],["mock","📋 모의고사"]].map(([key,label])=>(
                <button key={key} onClick={()=>setScoreTab(key)}
                  style={{ flex:1,padding:"10px 0",border:"none",cursor:"pointer",fontWeight:700,fontSize:13,
                    background:scoreTab===key?T.primary:"#F8FAFC",
                    color:scoreTab===key?"#fff":C.muted }}>
                  {label}
                </button>
              ))}
            </div>

            {/* ── 탭 1: 학교 성적 ── */}
            {scoreTab==="school"&&<>
              <div style={{ fontSize:11,fontWeight:800,color:T.primary,marginBottom:10,letterSpacing:.4 }}>학교 성적 추가</div>
              <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:9,marginBottom:10 }}>
                <div>
                  <Lbl>학년도</Lbl>
                  <input value={schForm.year} onChange={e=>setSchForm({...schForm,year:e.target.value})} placeholder="2026" style={inp}/>
                </div>
                <div>
                  <Lbl>학기</Lbl>
                  <select value={schForm.semester} onChange={e=>setSchForm({...schForm,semester:e.target.value})} style={sel}>
                    {["1학기","2학기","1학기 중간","1학기 기말","2학기 중간","2학기 기말"].map(v=><option key={v}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <Lbl>과목</Lbl>
                  <select value={schForm.subject} onChange={e=>setSchForm({...schForm,subject:e.target.value})} style={sel}>
                    {SUBJECTS.map(v=><option key={v}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <Lbl>점수 (원점수)</Lbl>
                  <input type="number" min="0" max="100" value={schForm.score} onChange={e=>setSchForm({...schForm,score:e.target.value})} placeholder="85" style={inp}/>
                </div>
                <div>
                  <Lbl>등급</Lbl>
                  <select value={schForm.grade} onChange={e=>setSchForm({...schForm,grade:e.target.value})} style={sel}>
                    <option value="">-</option>
                    {GRADES_SCH.map(v=><option key={v}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <Lbl>석차 (예: 5/32)</Lbl>
                  <input value={schForm.rank} onChange={e=>setSchForm({...schForm,rank:e.target.value})} placeholder="5/32" style={inp}/>
                </div>
                <div style={{ gridColumn:"span 2" }}>
                  <Lbl>메모</Lbl>
                  <input value={schForm.note} onChange={e=>setSchForm({...schForm,note:e.target.value})} placeholder="서술형 만점 등" style={inp}/>
                </div>
              </div>
              <button onClick={()=>{
                if(!schForm.score&&!schForm.grade) return alert("점수 또는 등급을 입력해 주세요");
                const entry={id:Date.now(),...schForm};
                updateSt({schoolScores:[...schScores,entry]});
                setSchForm({year:new Date().getFullYear()+'',semester:'1학기',subject:'수학',score:'',grade:'',rank:'',note:''});
              }} style={{ width:"100%",padding:"9px 0",background:T.primary,color:"#fff",border:"none",borderRadius:9,fontSize:13,fontWeight:700,cursor:"pointer",marginBottom:16 }}>
                ＋ 학교 성적 추가
              </button>

              {/* 기존 성적 목록 */}
              {schScores.length===0
                ? <div style={{ textAlign:"center",padding:20,color:C.muted,fontSize:13 }}>등록된 학교 성적이 없습니다</div>
                : <div style={{ maxHeight:280,overflowY:"auto" }}>
                    <table style={{ width:"100%",borderCollapse:"collapse",fontSize:12 }}>
                      <thead><tr style={{ background:"#F8FAFC" }}>
                        {["학년도","학기","과목","점수","등급","석차","메모",""].map(h=>(
                          <th key={h} style={{ padding:"7px 9px",textAlign:"left",fontWeight:700,color:C.muted,borderBottom:`1px solid ${C.border}` }}>{h}</th>
                        ))}
                      </tr></thead>
                      <tbody>
                        {[...schScores].sort((a,b)=>(b.year+b.semester).localeCompare(a.year+a.semester)).map(sc=>(
                          <tr key={sc.id} style={{ borderBottom:`1px solid ${C.border}` }}>
                            <td style={{ padding:"7px 9px" }}>{sc.year}</td>
                            <td style={{ padding:"7px 9px" }}>{sc.semester}</td>
                            <td style={{ padding:"7px 9px",fontWeight:700 }}>{sc.subject}</td>
                            <td style={{ padding:"7px 9px" }}>
                              <span style={{ fontWeight:900,color:+sc.score>=90?C.success:+sc.score>=70?C.warning:C.danger }}>{sc.score||"-"}</span>
                            </td>
                            <td style={{ padding:"7px 9px" }}>
                              <span style={{ padding:"2px 7px",background:["A+","A","수"].includes(sc.grade)?"#ECFDF5":"#F8FAFC",color:["A+","A","수"].includes(sc.grade)?C.success:C.text,borderRadius:5,fontWeight:700 }}>{sc.grade||"-"}</span>
                            </td>
                            <td style={{ padding:"7px 9px",color:C.muted }}>{sc.rank||"-"}</td>
                            <td style={{ padding:"7px 9px",color:C.muted,maxWidth:80,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{sc.note||"-"}</td>
                            <td style={{ padding:"7px 9px" }}>
                              <button onClick={()=>updateSt({schoolScores:schScores.filter(x=>x.id!==sc.id)})}
                                style={{ background:"none",border:"none",color:C.danger,cursor:"pointer",fontSize:13 }}>✕</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
              }
            </>}

            {/* ── 탭 2: 모의고사 ── */}
            {scoreTab==="mock"&&<>
              <div style={{ fontSize:11,fontWeight:800,color:"#7C3AED",marginBottom:10,letterSpacing:.4 }}>모의고사 성적 추가</div>
              <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:9,marginBottom:10 }}>
                <div>
                  <Lbl>시험명</Lbl>
                  <input value={mockForm.name} onChange={e=>setMockForm({...mockForm,name:e.target.value})} placeholder="3월 모의고사" style={inp}/>
                </div>
                <div>
                  <Lbl>시험 날짜</Lbl>
                  <input type="month" value={mockForm.date} onChange={e=>setMockForm({...mockForm,date:e.target.value})} style={inp}/>
                </div>
              </div>
              {/* 과목별 점수·등급 */}
              <div style={{ background:"#F8FAFC",borderRadius:10,padding:12,marginBottom:10 }}>
                <div style={{ fontSize:11,fontWeight:700,color:C.muted,marginBottom:8 }}>과목별 원점수 / 등급 입력</div>
                <div style={{ display:"grid",gridTemplateColumns:"auto 1fr 1fr",gap:7,alignItems:"center" }}>
                  {[
                    ["국어",  "korean",  "koreanGrade"],
                    ["수학",  "math",    "mathGrade"],
                    ["영어",  "english", "englishGrade"],
                    ["탐구①", "sci1",    "sci1Grade"],
                    ["탐구②", "sci2",    "sci2Grade"],
                  ].map(([label,scoreKey,gradeKey])=>(
                    [
                      <div key={label} style={{ fontSize:12,fontWeight:700,color:C.text,minWidth:50 }}>{label}</div>,
                      <input key={scoreKey} type="number" min="0" max="100" value={mockForm[scoreKey]||""} onChange={e=>setMockForm({...mockForm,[scoreKey]:e.target.value})} placeholder="원점수" style={{ ...inp,margin:0 }}/>,
                      <select key={gradeKey} value={mockForm[gradeKey]||""} onChange={e=>setMockForm({...mockForm,[gradeKey]:e.target.value})} style={{ ...sel,margin:0 }}>
                        <option value="">등급</option>
                        {MOCK_GRADES.map(v=><option key={v} value={v}>{v}등급</option>)}
                      </select>
                    ]
                  ))}
                </div>
              </div>
              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:9,marginBottom:10 }}>
                <div>
                  <Lbl>백분위</Lbl>
                  <input type="number" min="0" max="100" value={mockForm.percentile||""} onChange={e=>setMockForm({...mockForm,percentile:e.target.value})} placeholder="상위 %" style={inp}/>
                </div>
                <div>
                  <Lbl>메모</Lbl>
                  <input value={mockForm.note||""} onChange={e=>setMockForm({...mockForm,note:e.target.value})} placeholder="전반적 향상" style={inp}/>
                </div>
              </div>
              <button onClick={()=>{
                if(!mockForm.name&&!mockForm.date) return alert("시험명 또는 날짜를 입력해 주세요");
                const entry={id:Date.now(),...mockForm};
                updateSt({mockScores:[...mockScores,entry]});
                setMockForm({date:'',name:'',korean:'',math:'',english:'',sci1:'',sci2:'',koreanGrade:'',mathGrade:'',englishGrade:'',sci1Grade:'',sci2Grade:'',percentile:'',note:''});
              }} style={{ width:"100%",padding:"9px 0",background:"#7C3AED",color:"#fff",border:"none",borderRadius:9,fontSize:13,fontWeight:700,cursor:"pointer",marginBottom:16 }}>
                ＋ 모의고사 성적 추가
              </button>

              {/* 기존 모의고사 목록 */}
              {mockScores.length===0
                ? <div style={{ textAlign:"center",padding:20,color:C.muted,fontSize:13 }}>등록된 모의고사 성적이 없습니다</div>
                : <div style={{ display:"flex",flexDirection:"column",gap:10,maxHeight:300,overflowY:"auto" }}>
                    {[...mockScores].sort((a,b)=>(b.date||"").localeCompare(a.date||"")).map(mc=>(
                      <div key={mc.id} style={{ background:"#F8FAFC",borderRadius:10,padding:"11px 14px",border:`1px solid ${C.border}` }}>
                        <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8 }}>
                          <div>
                            <span style={{ fontWeight:800,fontSize:13,color:C.text }}>{mc.name||mc.date}</span>
                            {mc.date&&<span style={{ fontSize:11,color:C.muted,marginLeft:8 }}>{mc.date}</span>}
                            {mc.percentile&&<span style={{ fontSize:11,color:"#7C3AED",fontWeight:700,marginLeft:8 }}>상위 {mc.percentile}%</span>}
                          </div>
                          <button onClick={()=>updateSt({mockScores:mockScores.filter(x=>x.id!==mc.id)})}
                            style={{ background:"none",border:"none",color:C.danger,cursor:"pointer",fontSize:13 }}>✕</button>
                        </div>
                        <div style={{ display:"flex",gap:6,flexWrap:"wrap" }}>
                          {[["국어",mc.korean,mc.koreanGrade],["수학",mc.math,mc.mathGrade],["영어",mc.english,mc.englishGrade],["탐구①",mc.sci1,mc.sci1Grade],["탐구②",mc.sci2,mc.sci2Grade]].filter(([,s,g])=>s||g).map(([label,score,grade])=>(
                            <div key={label} style={{ padding:"5px 10px",background:"#fff",borderRadius:7,border:`1px solid ${C.border}`,textAlign:"center" }}>
                              <div style={{ fontSize:10,color:C.muted }}>{label}</div>
                              {score&&<div style={{ fontSize:14,fontWeight:900,color:+score>=90?C.success:+score>=70?C.warning:C.danger }}>{score}점</div>}
                              {grade&&<div style={{ fontSize:11,color:"#7C3AED",fontWeight:700 }}>{grade}등급</div>}
                            </div>
                          ))}
                        </div>
                        {mc.note&&<div style={{ fontSize:11,color:C.muted,marginTop:6 }}>📝 {mc.note}</div>}
                      </div>
                    ))}
                  </div>
              }
            </>}

            <div style={{ display:"flex",gap:8,marginTop:20 }}>
              <Btn onClick={()=>setShowScoreModal(false)} style={{ flex:1 }}>닫기</Btn>
            </div>
          </Modal>
        );
      })()}

      {/* ══ 타 강사 반 이동 모달 ══ */}
      {showTransferModal&&transferTarget&&(()=>{
        const st=students.find(s=>s.id===transferTarget);
        if(!st) return null;
        const cl=clOf(st.classId);
        return (
          <Modal title="🔀 타 강사 반 이동 처리" onClose={()=>setShowTransferModal(false)}>
            {/* 학생 요약 카드 */}
            <div style={{ display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:"#EFF6FF",border:"1px solid #BFDBFE",borderRadius:10,marginBottom:18 }}>
              <div style={{ width:42,height:42,borderRadius:10,background:"#DBEAFE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:900,color:"#1D4ED8",flexShrink:0 }}>
                {st.avatar||st.name[0]}
              </div>
              <div>
                <div style={{ fontSize:15,fontWeight:900,color:C.text }}>{st.name}</div>
                <div style={{ fontSize:12,color:C.muted }}>
                  {st.school||"학교 미입력"} · {st.grade} · 현재 반: <strong style={{ color:cl?.color||C.muted }}>{cl?.name||"미배정"}</strong>
                </div>
              </div>
            </div>

            {/* 이동 정보 입력 */}
            <div style={{ fontSize:11,fontWeight:800,color:"#1D4ED8",letterSpacing:.5,marginBottom:8,paddingBottom:4,borderBottom:"2px solid #DBEAFE" }}>이동할 강사 정보</div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:11,marginBottom:14 }}>
              <div>
                <Lbl>이동할 강사명 *</Lbl>
                <input value={transferForm.toInstructor}
                  onChange={e=>setTransferForm({...transferForm,toInstructor:e.target.value})}
                  placeholder="김철수 선생님" style={inp}/>
              </div>
              <div>
                <Lbl>이동할 반 이름 *</Lbl>
                <input value={transferForm.toClass}
                  onChange={e=>setTransferForm({...transferForm,toClass:e.target.value})}
                  placeholder="고2-B반" style={inp}/>
              </div>
              <div>
                <Lbl>이동일 *</Lbl>
                <input type="date" value={transferForm.date}
                  onChange={e=>setTransferForm({...transferForm,date:e.target.value})} style={inp}/>
              </div>
              <div>
                <Lbl>이동 사유</Lbl>
                <select value={transferForm.reason}
                  onChange={e=>setTransferForm({...transferForm,reason:e.target.value})} style={sel}>
                  <option value="">-- 선택 --</option>
                  {["시간표 조정","수준별 반 조정","학생 요청","학부모 요청","강사 변경","전공·과목 변경","기타"].map(v=>(
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div style={{ gridColumn:"span 2" }}>
                <Lbl>추가 메모</Lbl>
                <input value={transferForm.note}
                  onChange={e=>setTransferForm({...transferForm,note:e.target.value})}
                  placeholder="인수인계 내용 / 특이사항 등" style={inp}/>
              </div>
            </div>

            {/* 보존되는 데이터 안내 */}
            <div style={{ background:"#F0FDF4",border:"1px solid #BBF7D0",borderRadius:9,padding:"11px 14px",marginBottom:16 }}>
              <div style={{ fontSize:12,fontWeight:800,color:C.success,marginBottom:6 }}>✅ 이동 후에도 보존되는 데이터</div>
              <div style={{ display:"flex",gap:8,flexWrap:"wrap" }}>
                {["출결 기록","학교 성적","모의고사 성적","포인트","수준 정보","연락처","메모"].map(item=>(
                  <span key={item} style={{ padding:"3px 9px",background:"#DCFCE7",color:C.success,borderRadius:6,fontSize:11,fontWeight:600 }}>{item}</span>
                ))}
              </div>
            </div>

            <div style={{ display:"flex",gap:8 }}>
              <Btn onClick={()=>setShowTransferModal(false)} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
              <Btn onClick={()=>{
                if(!transferForm.toInstructor.trim()) return alert("이동할 강사명을 입력해 주세요");
                if(!transferForm.toClass.trim())   return alert("이동할 반 이름을 입력해 주세요");
                if(!transferForm.date)             return alert("이동일을 선택해 주세요");
                setStudents(p=>p.map(x=>x.id===transferTarget?{
                  ...x,
                  status:'transferred',
                  transferredAt:transferForm.date,
                  transferredToTeacher:transferForm.toInstructor,
                  transferredToClass:transferForm.toClass,
                  transferredReason:transferForm.reason,
                  transferredNote:transferForm.note,
                }:x));
                setShowTransferModal(false);
                setStudentViewMode('transferred');
              }} bg="#1D4ED8" style={{ flex:2 }}>🔀 이동 처리 확정</Btn>
            </div>
          </Modal>
        );
      })()}


      {/* ══ 반 이관 모달 ══ */}
      {showTransferModal&&transferTarget&&(()=>{
        const st=students.find(s=>s.id===transferTarget);
        if(!st) return null;
        const cl=clOf(st.classId);
        return (
          <Modal title="🔄 다른 선생님 반으로 이관" onClose={()=>setShowTransferModal(false)} width={480}>
            {/* 학생 요약 */}
            <div style={{ display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:"#EFF6FF",border:"1px solid #BFDBFE",borderRadius:10,marginBottom:16 }}>
              <div style={{ width:42,height:42,borderRadius:10,background:"#DBEAFE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:900,color:"#1D4ED8",flexShrink:0 }}>{st.avatar||st.name[0]}</div>
              <div>
                <div style={{ fontSize:15,fontWeight:900,color:C.text }}>{st.name}</div>
                <div style={{ fontSize:12,color:C.muted }}>{st.school||"-"} · {st.grade} · {cl?.name||"반 미배정"}</div>
              </div>
            </div>

            <div style={{ marginBottom:12 }}>
              <Lbl>이관일 *</Lbl>
              <input type="date" value={transferForm.date}
                onChange={e=>setTransferForm({...transferForm,date:e.target.value})} style={inp}/>
            </div>

            <div style={{ marginBottom:12 }}>
              <Lbl>이관할 선생님 *</Lbl>
              {instructorList.length>0
                ? <select value={transferForm.toInstructor}
                    onChange={e=>setTransferForm({...transferForm,toInstructor:e.target.value})} style={sel}>
                    <option value="">-- 선생님 선택 --</option>
                    {instructorList.map(ins=>(
                      <option key={ins.id} value={ins.name}>{ins.name} ({ins.subject||""})</option>
                    ))}
                    <option value="__custom__">직접 입력...</option>
                  </select>
                : <div style={{ fontSize:12,color:C.danger,marginBottom:6 }}>⚠ 등록된 강사가 없습니다. 강사 명부를 먼저 등록하거나 직접 입력하세요.</div>
              }
              {(transferForm.toInstructor==="__custom__"||instructorList.length===0)&&(
                <input value={transferForm.toInstructor==="__custom__"?"":transferForm.toInstructor}
                  onChange={e=>setTransferForm({...transferForm,toInstructor:e.target.value})}
                  placeholder="선생님 이름 직접 입력" style={{ ...inp,marginTop:6 }}/>
              )}
              <div style={{ marginTop:6 }}>
                <button onClick={()=>setShowInstructorMgr(true)}
                  style={{ fontSize:11,color:T.primary,background:"none",border:"none",cursor:"pointer",textDecoration:"underline",padding:0 }}>
                  + 강사 명부 관리
                </button>
              </div>
            </div>

            <div style={{ marginBottom:12 }}>
              <Lbl>이관될 반 이름</Lbl>
              <input value={transferForm.toClass}
                onChange={e=>setTransferForm({...transferForm,toClass:e.target.value})}
                placeholder="예: 고2-이과반 / 수학심화A" style={inp}/>
            </div>

            <div style={{ marginBottom:12 }}>
              <Lbl>이관 사유</Lbl>
              <select value={transferForm.reason}
                onChange={e=>setTransferForm({...transferForm,reason:e.target.value})} style={sel}>
                <option value="">-- 선택 --</option>
                {["심화반 진급","기초반 이동","수준별 재배정","선생님 요청","학부모 요청","시간대 변경","과목 변경","기타"].map(v=>(
                  <option key={v}>{v}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom:16 }}>
              <Lbl>인수인계 메모</Lbl>
              <textarea value={transferForm.note}
                onChange={e=>setTransferForm({...transferForm,note:e.target.value})}
                rows={3} placeholder="학습 상태, 주의사항, 이전 선생님 코멘트 등 다음 선생님에게 전달할 내용"
                style={{ ...inp,resize:"vertical" }}/>
            </div>

            <div style={{ padding:"10px 13px",background:"#F0F9FF",border:"1px solid #BAE6FD",borderRadius:8,fontSize:12,color:"#0369A1",marginBottom:16 }}>
              💡 이관 처리 후 출결·성적·포인트 등 모든 데이터가 보존됩니다. 이관생 탭에서 확인하며 재원 복귀도 가능합니다.
            </div>

            <div style={{ display:"flex",gap:8 }}>
              <Btn onClick={()=>setShowTransferModal(false)} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
              <Btn onClick={()=>{
                if(!transferForm.date) return alert("이관일을 입력해 주세요");
                if(!transferForm.toInstructor||transferForm.toInstructor==="__custom__") return alert("이관할 선생님을 선택하거나 입력해 주세요");
                setStudents(p=>p.map(x=>x.id===transferTarget
                  ?{...x,status:'transferred',transferredAt:transferForm.date,transferredTo:transferForm.toInstructor,transferredToClass:transferForm.toClass,transferReason:transferForm.reason,transferNote:transferForm.note}
                  :x));
                // 협업 노트에도 자동 기록
                setCollab(p=>[...p,{id:Date.now(),studentId:transferTarget,fromInstructor:profile.instructor||"나",toInstructor:transferForm.toInstructor,type:"인수인계",content:`[반 이관] ${st.name} 학생 이관
반: ${cl?.name||"-"} → ${transferForm.toClass||"-"}
사유: ${transferForm.reason||"-"}
${transferForm.note||""}`.trim(),date:transferForm.date,urgent:false}]);
                setShowTransferModal(false);
                setStudentViewMode('transferred');
              }} bg="#1D4ED8" style={{ flex:2 }}>🔄 이관 처리 확정</Btn>
            </div>
          </Modal>
        );
      })()}

      {/* ══ 강사 명부 관리 모달 ══ */}
      {showInstructorMgr&&(
        <Modal title="👨‍🏫 강사 명부 관리" onClose={()=>setShowInstructorMgr(false)} width={460}>
          <div style={{ fontSize:12,color:C.muted,marginBottom:14 }}>
            같은 학원 내 다른 강사를 등록해 두면 반 이관 시 빠르게 선택할 수 있습니다.
          </div>
          {/* 강사 추가 폼 */}
          <div style={{ background:"#F8FAFC",border:`1px solid ${C.border}`,borderRadius:10,padding:14,marginBottom:16 }}>
            <div style={{ fontSize:12,fontWeight:800,color:C.text,marginBottom:10 }}>새 강사 추가</div>
            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:9,marginBottom:10 }}>
              <div>
                <Lbl>강사명 *</Lbl>
                <input value={instrForm.name} onChange={e=>setInstrForm({...instrForm,name:e.target.value})}
                  placeholder="김수학" style={inp}/>
              </div>
              <div>
                <Lbl>담당 과목</Lbl>
                <input value={instrForm.subject} onChange={e=>setInstrForm({...instrForm,subject:e.target.value})}
                  placeholder="수학·영어" style={inp}/>
              </div>
              <div style={{ gridColumn:"span 2" }}>
                <Lbl>연락처 (선택)</Lbl>
                <input value={instrForm.phone} onChange={e=>setInstrForm({...instrForm,phone:e.target.value})}
                  placeholder="010-0000-0000" style={inp}/>
              </div>
            </div>
            <button onClick={()=>{
              if(!instrForm.name.trim()) return alert("강사명을 입력해 주세요");
              if(instructorList.find(i=>i.name===instrForm.name.trim())) return alert("이미 등록된 강사명입니다");
              const newList=[...instructorList,{id:Date.now(),...instrForm,name:instrForm.name.trim()}];
              saveInstructorList(newList);
              setInstrForm({name:'',subject:'',phone:''});
            }} style={{ width:"100%",padding:"9px 0",background:T.primary,color:"#fff",border:"none",borderRadius:8,fontSize:13,fontWeight:700,cursor:"pointer" }}>
              ＋ 강사 추가
            </button>
          </div>
          {/* 등록된 강사 목록 */}
          {instructorList.length===0
            ? <div style={{ textAlign:"center",padding:20,color:C.muted,fontSize:13 }}>등록된 강사가 없습니다</div>
            : <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
                {instructorList.map(ins=>(
                  <div key={ins.id} style={{ display:"flex",alignItems:"center",gap:12,padding:"11px 14px",background:"#fff",border:`1px solid ${C.border}`,borderRadius:10 }}>
                    <div style={{ width:36,height:36,borderRadius:9,background:T.primaryLight,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,flexShrink:0 }}>👨‍🏫</div>
                    <div style={{ flex:1,minWidth:0 }}>
                      <div style={{ fontWeight:800,fontSize:13,color:C.text }}>{ins.name}</div>
                      <div style={{ fontSize:11,color:C.muted }}>
                        {ins.subject&&<span>{ins.subject}</span>}
                        {ins.phone&&<span style={{ marginLeft:8 }}>{ins.phone}</span>}
                      </div>
                      <div style={{ fontSize:10,color:C.muted,marginTop:2 }}>
                        이관 {students.filter(s=>s.transferredTo===ins.name).length}명
                      </div>
                    </div>
                    <button onClick={()=>{
                      if(!window.confirm(`"${ins.name}" 강사를 명부에서 삭제하시겠습니까?`)) return;
                      saveInstructorList(instructorList.filter(x=>x.id!==ins.id));
                    }} style={{ background:"none",border:"none",color:C.danger,cursor:"pointer",fontSize:16,padding:"4px 6px" }}>✕</button>
                  </div>
                ))}
              </div>
          }
          <div style={{ display:"flex",gap:8,marginTop:18 }}>
            <Btn onClick={()=>setShowInstructorMgr(false)} style={{ flex:1 }}>닫기</Btn>
          </div>
        </Modal>
      )}

      {/* ══ 퇴원 처리 모달 ══ */}
      {showWithdrawModal&&withdrawTarget&&(()=>{
        const st=students.find(s=>s.id===withdrawTarget);
        if(!st) return null;
        const cl=clOf(st.classId);
        return (
          <Modal title="📤 퇴원 처리" onClose={()=>setShowWithdrawModal(false)}>
            {/* 학생 요약 */}
            <div style={{ display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:"#FFF7ED",border:"1px solid #FED7AA",borderRadius:10,marginBottom:16 }}>
              <div style={{ width:42,height:42,borderRadius:10,background:"#FEE2E2",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,fontWeight:900,color:"#C2410C",flexShrink:0 }}>{st.avatar||st.name[0]}</div>
              <div>
                <div style={{ fontSize:15,fontWeight:900,color:C.text }}>{st.name}</div>
                <div style={{ fontSize:12,color:C.muted }}>{st.school||"-"} · {st.grade} · {cl?.name||"반 미배정"}</div>
              </div>
            </div>

            <div style={{ marginBottom:12 }}>
              <Lbl>퇴원일 *</Lbl>
              <input type="date" value={withdrawForm.date}
                onChange={e=>setWithdrawForm({...withdrawForm,date:e.target.value})} style={inp}/>
            </div>

            <div style={{ marginBottom:12 }}>
              <Lbl>퇴원 사유</Lbl>
              <select value={withdrawForm.reason}
                onChange={e=>setWithdrawForm({...withdrawForm,reason:e.target.value})} style={sel}>
                <option value="">-- 선택 --</option>
                {["학교 내신 집중","이사/전학","타 학원 등록","학습 부담","비용 문제","개인 사정","수능 종료","목표 달성","기타"].map(v=>(
                  <option key={v}>{v}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom:16 }}>
              <Lbl>추가 메모</Lbl>
              <input value={withdrawForm.note}
                onChange={e=>setWithdrawForm({...withdrawForm,note:e.target.value})}
                placeholder="재원 의향 있음 / 추후 연락 등" style={inp}/>
            </div>

            <div style={{ padding:"10px 13px",background:"#F0F9FF",border:"1px solid #BAE6FD",borderRadius:8,fontSize:12,color:"#0369A1",marginBottom:16 }}>
              💡 퇴원 처리 후에도 출결·성적·포인트 등 모든 데이터가 보존됩니다. 재원 복귀도 가능합니다.
            </div>

            <div style={{ display:"flex",gap:8 }}>
              <Btn onClick={()=>setShowWithdrawModal(false)} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
              <Btn onClick={()=>{
                if(!withdrawForm.date) return alert("퇴원일을 입력해 주세요");
                setStudents(p=>p.map(x=>x.id===withdrawTarget
                  ?{...x,status:'withdrawn',withdrawnAt:withdrawForm.date,withdrawnReason:withdrawForm.reason,withdrawnNote:withdrawForm.note}
                  :x));
                setShowWithdrawModal(false);
                setStudentViewMode('withdrawn');
              }} bg="#C2410C" style={{ flex:2 }}>📤 퇴원 처리 확정</Btn>
            </div>
          </Modal>
        );
      })()}

      {showAddProgress&&<Modal title="📋 진도 기록" onClose={()=>setShowAddProgress(false)}>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:12 }}>
          <div style={{ gridColumn:"span 2" }}><Lbl>반 *</Lbl><select value={pForm.classId} onChange={e=>setPForm({...pForm,classId:+e.target.value})} style={sel}><option value="">-- 선택 --</option>{classes.map(cl=><option key={cl.id} value={cl.id}>{cl.name}</option>)}</select></div>
          <div><Lbl>단원 / 챕터</Lbl><input value={pForm.chapter} onChange={e=>setPForm({...pForm,chapter:e.target.value})} placeholder="§3 이차함수" style={inp}/></div>
          <div><Lbl>계획 이행률 (%)</Lbl><input type="number" value={pForm.completionRate} onChange={e=>setPForm({...pForm,completionRate:+e.target.value})} style={inp}/></div>
          <div style={{ gridColumn:"span 2" }}><Lbl>수업 전 계획</Lbl><input value={pForm.planned} onChange={e=>setPForm({...pForm,planned:e.target.value})} placeholder="이차함수 최대최소 개념 + 응용" style={inp}/></div>
          <div style={{ gridColumn:"span 2" }}><Lbl>실제 진행 내용</Lbl><input value={pForm.actual} onChange={e=>setPForm({...pForm,actual:e.target.value})} placeholder="계획대로 진행, 응용 추가" style={inp}/></div>
          <div style={{ gridColumn:"span 2" }}><Lbl>특이사항</Lbl><input value={pForm.note} onChange={e=>setPForm({...pForm,note:e.target.value})} placeholder="전체 이해도 높음" style={inp}/></div>
        </div>
        <div style={{ display:"flex",gap:8,marginTop:18 }}>
          <Btn onClick={()=>setShowAddProgress(false)} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
          <Btn onClick={()=>{if(!pForm.classId||!pForm.chapter)return;const cl=clOf(pForm.classId);setProgress(p=>[...p,{...pForm,id:Date.now(),week:cl?.currentWeek||1,date:today}]);setShowAddProgress(false);setPForm({classId:"",chapter:"",planned:"",actual:"",completionRate:100,note:""});}} style={{ flex:2 }}>저장</Btn>
        </div>
      </Modal>}

      {(showAddExam||editExam)&&<Modal title={editExam?"✏️ 시험 수정":"📝 시험 등록"} onClose={()=>{setShowAddExam(false);setEditExam(null);setEForm({classId:"",name:"",date:"",range:"",type:"원내시험",passLine:70});}} width={500}>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:12 }}>
          <div style={{ gridColumn:"span 2" }}><Lbl>반 *</Lbl><select value={eForm.classId} onChange={e=>setEForm({...eForm,classId:+e.target.value})} style={sel}><option value="">-- 선택 --</option>{classes.map(cl=><option key={cl.id} value={cl.id}>{cl.name}</option>)}</select></div>
          <div><Lbl>시험명</Lbl><input value={eForm.name} onChange={e=>setEForm({...eForm,name:e.target.value})} placeholder="3월 원내 테스트" style={inp}/></div>
          <div><Lbl>날짜</Lbl><input type="date" value={eForm.date} onChange={e=>setEForm({...eForm,date:e.target.value})} style={inp}/></div>
          <div><Lbl>유형</Lbl><select value={eForm.type} onChange={e=>setEForm({...eForm,type:e.target.value})} style={sel}>{["원내시험","레벨테스트","모의고사","기타"].map(v=><option key={v}>{v}</option>)}</select></div>
          <div><Lbl>합격선</Lbl><input type="number" value={eForm.passLine} onChange={e=>setEForm({...eForm,passLine:+e.target.value})} style={inp}/></div>
          <div style={{ gridColumn:"span 2" }}><Lbl>시험 범위</Lbl><input value={eForm.range} onChange={e=>setEForm({...eForm,range:e.target.value})} placeholder="이차함수 전체" style={inp}/></div>
        </div>
        <div style={{ display:"flex",gap:8,marginTop:18 }}>
          <Btn onClick={()=>{setShowAddExam(false);setEditExam(null);setEForm({classId:"",name:"",date:"",range:"",type:"원내시험",passLine:70});}} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
          {editExam
            ? <Btn onClick={()=>{
                if(!eForm.classId||!eForm.date)return;
                setExams(p=>p.map(x=>x.id===editExam.id?{...x,...eForm}:x));
                setEditExam(null);
                setEForm({classId:"",name:"",date:"",range:"",type:"원내시험",passLine:70});
              }} style={{ flex:2,background:"#7C3AED" }}>💾 수정 완료</Btn>
            : <Btn onClick={()=>{if(!eForm.classId||!eForm.date)return;setExams(p=>[...p,{...eForm,id:Date.now(),scores:{}}]);setShowAddExam(false);setEForm({classId:"",name:"",date:"",range:"",type:"원내시험",passLine:70});}} style={{ flex:2 }}>등록</Btn>
          }
        </div>
      </Modal>}

      {showAddNotice&&<NoticeModal
        classes={classes}
        students={students}
        nForm={nForm}
        setNForm={setNForm}
        onClose={()=>setShowAddNotice(false)}
        onSave={(n)=>{setNotices(p=>[...p,{...n,id:Date.now(),date:today}]);setShowAddNotice(false);setNForm({classId:"",target:"전체",type:"공지",title:"",content:"",sendMethod:"copy"});}}
      />}

      {/* ── 오답 단원 추가/수정 모달 ── */}
      {showWrongModal&&<Modal title={editWrong?"✏️ 오답 단원 수정":"🔍 오답 단원 추가"} onClose={()=>{setShowWrongModal(false);setEditWrong(null);}} width={520}>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12 }}>
          <div style={{ gridColumn:"span 2" }}>
            <Lbl>반 *</Lbl>
            <select value={wForm.classId} onChange={e=>setWForm({...wForm,classId:+e.target.value})} style={sel}>
              <option value="">-- 선택 --</option>
              {classes.map(cl=><option key={cl.id} value={cl.id}>{cl.name}</option>)}
            </select>
          </div>
          <div><Lbl>단원명 *</Lbl><input value={wForm.unit} onChange={e=>setWForm({...wForm,unit:e.target.value})} placeholder="예) 이차함수" style={inp}/></div>
          <div><Lbl>세부 토픽 *</Lbl><input value={wForm.topic} onChange={e=>setWForm({...wForm,topic:e.target.value})} placeholder="예) 최대최소 응용" style={inp}/></div>
          <div>
            <Lbl>오답률 (%) *</Lbl>
            <div style={{ display:"flex",alignItems:"center",gap:8 }}>
              <input type="number" min="0" max="100" value={wForm.errorRate} onChange={e=>setWForm({...wForm,errorRate:Math.min(100,Math.max(0,+e.target.value))})} style={{ ...inp,width:"80px" }}/>
              <div style={{ flex:1,height:8,background:C.border,borderRadius:4,overflow:"hidden" }}>
                <div style={{ height:"100%",width:`${wForm.errorRate}%`,background:wForm.errorRate>=70?C.danger:wForm.errorRate>=50?C.warning:C.success,borderRadius:4,transition:"width .2s" }}/>
              </div>
              <span style={{ fontSize:13,fontWeight:700,color:wForm.errorRate>=70?C.danger:wForm.errorRate>=50?C.warning:C.success,minWidth:36 }}>{wForm.errorRate}%</span>
            </div>
          </div>
          <div>
            <Lbl>유형</Lbl>
            <select value={wForm.type} onChange={e=>setWForm({...wForm,type:e.target.value})} style={sel}>
              {["개념오류","계산실수","응용부족","풀이과정 오류","문제 해석 오류"].map(v=><option key={v}>{v}</option>)}
            </select>
          </div>
          <div>
            <Lbl>오답 횟수</Lbl>
            <input type="number" min="1" value={wForm.count} onChange={e=>setWForm({...wForm,count:Math.max(1,+e.target.value)})} style={inp}/>
          </div>
          <div style={{ gridColumn:"span 2" }}>
            <Lbl>해당 학생 (복수 선택)</Lbl>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(100px,1fr))",gap:6,padding:"10px",border:`1px solid ${C.border}`,borderRadius:8,maxHeight:120,overflowY:"auto" }}>
              {(wForm.classId ? classStudents(wForm.classId) : students).map(s=>{
                const checked=(wForm.students||[]).includes(s.id);
                return (
                  <label key={s.id} style={{ display:"flex",alignItems:"center",gap:5,cursor:"pointer",padding:"4px 6px",borderRadius:6,background:checked?T.primaryLight:"transparent" }}>
                    <input type="checkbox" checked={checked}
                      onChange={()=>setWForm(p=>({...p,students:checked?p.students.filter(id=>id!==s.id):[...p.students,s.id]}))}
                      style={{ accentColor:T.primary }}/>
                    <span style={{ fontSize:12,fontWeight:checked?700:400 }}>{s.name}</span>
                  </label>
                );
              })}
            </div>
            {!wForm.classId&&<div style={{ fontSize:11,color:C.muted,marginTop:4 }}>반을 먼저 선택하면 해당 반 학생만 표시됩니다</div>}
          </div>
        </div>
        <div style={{ display:"flex",gap:8,marginTop:18 }}>
          <Btn onClick={()=>{setShowWrongModal(false);setEditWrong(null);}} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
          {editWrong
            ? <Btn onClick={()=>{
                if(!wForm.classId||!wForm.unit||!wForm.topic)return alert("반, 단원명, 세부 토픽을 입력해 주세요.");
                setWrong(p=>p.map(x=>x.id===editWrong.id?{...x,...wForm}:x));
                setShowWrongModal(false); setEditWrong(null);
              }} style={{ flex:2,background:"#7C3AED" }}>💾 수정 완료</Btn>
            : <Btn onClick={()=>{
                if(!wForm.classId||!wForm.unit||!wForm.topic)return alert("반, 단원명, 세부 토픽을 입력해 주세요.");
                setWrong(p=>[...p,{...wForm,id:Date.now()}]);
                setShowWrongModal(false); setWForm({classId:'',unit:'',topic:'',errorRate:50,type:'개념오류',students:[],count:1});
              }} style={{ flex:2,background:C.danger }}>🔍 추가</Btn>
          }
        </div>
      </Modal>}

      {showAddMakeup&&<Modal title="🔁 보강 등록" onClose={()=>setShowAddMakeup(false)}>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12 }}>
          <div><Lbl>반</Lbl><select value={mForm.classId} onChange={e=>setMForm({...mForm,classId:+e.target.value})} style={sel}><option value="">-- 선택 --</option>{classes.map(cl=><option key={cl.id} value={cl.id}>{cl.name}</option>)}</select></div>
          <div><Lbl>학생</Lbl><select value={mForm.studentId} onChange={e=>setMForm({...mForm,studentId:+e.target.value})} style={sel}><option value="">-- 선택 --</option>{(mForm.classId?students.filter(s=>s.classId===mForm.classId):students).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
          <div><Lbl>원래 수업일</Lbl><input type="date" value={mForm.originalDate} onChange={e=>setMForm({...mForm,originalDate:e.target.value})} style={inp}/></div>
          <div><Lbl>보강 예정일</Lbl><input type="date" value={mForm.makeupDate} onChange={e=>setMForm({...mForm,makeupDate:e.target.value})} style={inp}/></div>
          <div style={{ gridColumn:"span 2" }}><Lbl>사유</Lbl><input value={mForm.reason} onChange={e=>setMForm({...mForm,reason:e.target.value})} placeholder="개인 사정 결석" style={inp}/></div>
          <div style={{ gridColumn:"span 2" }}><Lbl>메모</Lbl><input value={mForm.note} onChange={e=>setMForm({...mForm,note:e.target.value})} placeholder="원장님 승인 필요" style={inp}/></div>
        </div>
        <div style={{ display:"flex",gap:8,marginTop:18 }}>
          <Btn onClick={()=>setShowAddMakeup(false)} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
          <Btn onClick={()=>{if(!mForm.studentId||!mForm.originalDate)return;setMakeup(p=>[...p,{...mForm,id:Date.now(),status:"예정",approvedByDirector:false}]);setShowAddMakeup(false);setMForm({classId:"",studentId:"",originalDate:"",makeupDate:"",reason:"",note:""});}} style={{ flex:2 }}>등록</Btn>
        </div>
      </Modal>}

      {showAddCollab&&<Modal title="🤝 협업 노트 작성" onClose={()=>setShowAddCollab(false)}>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:12 }}>
          <div style={{ gridColumn:"span 2" }}><Lbl>대상 학생</Lbl><select value={coForm.studentId} onChange={e=>setCoForm({...coForm,studentId:+e.target.value})} style={sel}><option value="">-- 선택 --</option>{students.map(s=><option key={s.id} value={s.id}>{s.name} ({clOf(s.classId)?.name})</option>)}</select></div>
          <div><Lbl>수신 강사</Lbl><input value={coForm.toInstructor} onChange={e=>setCoForm({...coForm,toInstructor:e.target.value})} placeholder="박수학 / 전체" style={inp}/></div>
          <div><Lbl>유형</Lbl><select value={coForm.type} onChange={e=>setCoForm({...coForm,type:e.target.value})} style={sel}>{["인수인계","공동대응","참관피드백"].map(v=><option key={v}>{v}</option>)}</select></div>
          <div style={{ gridColumn:"span 2" }}><Lbl>내용</Lbl><textarea value={coForm.content} onChange={e=>setCoForm({...coForm,content:e.target.value})} rows={4} style={{ ...inp,resize:"vertical" }} placeholder="인수인계 내용, 공동 대응 사항"/></div>
          <div style={{ display:"flex",alignItems:"center",gap:8 }}>
            <input type="checkbox" checked={coForm.urgent} onChange={e=>setCoForm({...coForm,urgent:e.target.checked})} id="urg"/>
            <label htmlFor="urg" style={{ fontSize:13,cursor:"pointer" }}>🚨 긴급 처리 필요</label>
          </div>
        </div>
        <div style={{ display:"flex",gap:8,marginTop:18 }}>
          <Btn onClick={()=>setShowAddCollab(false)} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
          <Btn onClick={()=>{if(!coForm.studentId||!coForm.content)return;setCollab(p=>[...p,{...coForm,id:Date.now(),fromInstructor:"김수학",date:today}]);setShowAddCollab(false);setCoForm({studentId:"",toInstructor:"",type:"인수인계",content:"",urgent:false});}} style={{ flex:2 }}>공유</Btn>
        </div>
      </Modal>}

      {/* 포인트 지급 모달 */}
      {showPointModal&&pointTarget&&<Modal title={`🏆 ${pointTarget.name} 포인트 관리`} onClose={()=>setShowPointModal(false)}>
        {/* 현재 포인트 */}
        <div style={{ textAlign:"center",padding:"14px 0 18px",borderBottom:`1px solid ${C.border}`,marginBottom:18 }}>
          <div style={{ fontSize:11,color:C.muted,marginBottom:4 }}>현재 포인트</div>
          <div style={{ fontSize:36,fontWeight:900,color:T.primary }}>{pointTarget.points}<span style={{ fontSize:16,fontWeight:600,color:C.muted,marginLeft:4 }}>pts</span></div>
        </div>

        {/* 빠른 지급 버튼 */}
        <div style={{ fontSize:12,fontWeight:700,color:C.muted,marginBottom:10 }}>⚡ 빠른 지급</div>
        <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:8,marginBottom:18 }}>
          {[["출석",10,"✅"],["숙제 완료",20,"📝"],["성적 향상",50,"📈"],["발표 참여",15,"🙋"],["오답노트 제출",30,"📔"],["대회 수상",100,"🏅"]].map(([reason,pts,icon])=>(
            <button key={reason} onClick={()=>{
              const newPts = pointTarget.points + pts;
              givePoints(pointTarget.id, pts, reason);
              setStudents(p=>p.map(s=>s.id===pointTarget.id?{...s,points:newPts,badge:checkBadges({...s,points:newPts})}:s));
              setPointTarget(prev=>({...prev,points:newPts}));
            }} style={{ padding:"12px 8px",border:`1px solid ${C.border}`,borderRadius:10,cursor:"pointer",background:T.bg,textAlign:"center",transition:"background .15s" }}>
              <div style={{ fontSize:20,marginBottom:3 }}>{icon}</div>
              <div style={{ fontSize:12,fontWeight:700,marginBottom:2 }}>{reason}</div>
              <div style={{ fontSize:15,fontWeight:900,color:C.success }}>+{pts}pts</div>
            </button>
          ))}
        </div>

        {/* 직접 입력 */}
        <div style={{ fontSize:12,fontWeight:700,color:C.muted,marginBottom:10 }}>✏️ 직접 입력</div>
        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:18 }}>
          {/* 지급 */}
          <div style={{ background:"#F0FDF4",border:"1px solid #BBF7D0",borderRadius:10,padding:14 }}>
            <div style={{ fontSize:12,fontWeight:700,color:C.success,marginBottom:8 }}>➕ 포인트 지급</div>
            <input id="giveAmt" type="number" min="1" placeholder="점수 입력"
              style={{ width:"100%",padding:"8px 10px",border:`1px solid #86EFAC`,borderRadius:7,fontSize:14,fontWeight:700,textAlign:"center",fontFamily:"inherit",boxSizing:"border-box",marginBottom:6,color:C.success,outline:"none" }}/>
            <input id="giveReason" type="text" placeholder="사유 (선택)"
              style={{ width:"100%",padding:"7px 10px",border:`1px solid ${C.border}`,borderRadius:7,fontSize:12,fontFamily:"inherit",boxSizing:"border-box",marginBottom:8,outline:"none" }}/>
            <button onClick={()=>{
              const amt=+document.getElementById("giveAmt").value;
              const rsn=document.getElementById("giveReason").value||"직접 지급";
              if(!amt||amt<=0) return;
              const newPts = pointTarget.points + amt;
              givePoints(pointTarget.id, amt, rsn);
              setStudents(p=>p.map(s=>s.id===pointTarget.id?{...s,points:newPts,badge:checkBadges({...s,points:newPts})}:s));
              setPointTarget(prev=>({...prev,points:newPts}));
              document.getElementById("giveAmt").value="";
              document.getElementById("giveReason").value="";
            }} style={{ width:"100%",padding:"8px",background:C.success,color:"#fff",border:"none",borderRadius:7,fontSize:13,fontWeight:700,cursor:"pointer" }}>
              ➕ 지급
            </button>
          </div>
          {/* 차감 */}
          <div style={{ background:"#FEF2F2",border:"1px solid #FECACA",borderRadius:10,padding:14 }}>
            <div style={{ fontSize:12,fontWeight:700,color:C.danger,marginBottom:8 }}>➖ 포인트 차감</div>
            <input id="deductAmt" type="number" min="1" placeholder="점수 입력"
              style={{ width:"100%",padding:"8px 10px",border:`1px solid #FCA5A5`,borderRadius:7,fontSize:14,fontWeight:700,textAlign:"center",fontFamily:"inherit",boxSizing:"border-box",marginBottom:6,color:C.danger,outline:"none" }}/>
            <input id="deductReason" type="text" placeholder="사유 (선택)"
              style={{ width:"100%",padding:"7px 10px",border:`1px solid ${C.border}`,borderRadius:7,fontSize:12,fontFamily:"inherit",boxSizing:"border-box",marginBottom:8,outline:"none" }}/>
            <button onClick={()=>{
              const amt=+document.getElementById("deductAmt").value;
              if(!amt||amt<=0) return;
              const newPts = Math.max(0, pointTarget.points - amt);
              givePoints(pointTarget.id, -(pointTarget.points - newPts), "차감");
              setStudents(p=>p.map(s=>s.id===pointTarget.id?{...s,points:newPts}:s));
              setPointTarget(prev=>({...prev,points:newPts}));
              document.getElementById("deductAmt").value="";
              document.getElementById("deductReason").value="";
            }} style={{ width:"100%",padding:"8px",background:C.danger,color:"#fff",border:"none",borderRadius:7,fontSize:13,fontWeight:700,cursor:"pointer" }}>
              ➖ 차감
            </button>
          </div>
        </div>

        <Btn onClick={()=>setShowPointModal(false)} bg="#F8FAFC" color={C.text} style={{ width:"100%",border:`1px solid ${C.border}` }}>닫기</Btn>
      </Modal>}

      {/* 보고서 모달 */}
      {showReport&&<Modal title={`📊 ${reportClass?.name} 원장님 보고서`} onClose={()=>!generating&&setShowReport(false)} width={520}>
        <div style={{ background:"#F8FAFC",borderRadius:10,padding:16,minHeight:240,fontSize:13,lineHeight:1.9,whiteSpace:"pre-line",fontFamily:"monospace",marginBottom:16 }}>
          {reportText||<span style={{ color:C.muted }}>보고서를 생성 중입니다...</span>}{generating&&<span style={{ animation:"blink 1s infinite" }}>▌</span>}
        </div>
        {!generating&&<div style={{ display:"flex",gap:8 }}>
          <Btn onClick={()=>navigator.clipboard?.writeText(reportText)} bg={T.primaryLight} color={T.primary} style={{ flex:1 }}>📋 복사</Btn>
          <Btn onClick={()=>setShowReport(false)} style={{ flex:1 }}>완료</Btn>
        </div>}
      </Modal>}

      {showSub&&<SubscriptionPage current={currentPlan} onSelect={setCurrentPlan} onClose={()=>setShowSub(false)} mode={mode}/>}

      {/* ── 프로필 편집 모달 ── */}
      {showProfileEdit&&<Modal title="🏫 학원 프로필 설정" onClose={()=>setShowProfileEdit(false)}>
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:12,fontWeight:700,color:C.muted,marginBottom:8 }}>로고 이모지 선택</div>
          <div style={{ display:"flex",gap:8,flexWrap:"wrap" }}>
            {['🏫','📚','✏️','🎓','📖','🔬','🧮','💡','⭐','🌟','🏆','🎯'].map(e=>(
              <button key={e} onClick={()=>setProfileDraft(p=>({...p,logoEmoji:e}))}
                style={{ width:40,height:40,border:profileDraft.logoEmoji===e?`2px solid ${T.primary}`:"1px solid #e2e8f0",borderRadius:8,fontSize:20,cursor:"pointer",background:profileDraft.logoEmoji===e?T.primaryLight:"#fff" }}>{e}</button>
            ))}
          </div>
        </div>
        <div style={{ marginBottom:14 }}>
          <Lbl>학원명 (또는 과외 채널명)</Lbl>
          <input value={profileDraft.academy||''} onChange={e=>setProfileDraft(p=>({...p,academy:e.target.value}))}
            placeholder={mode==='tutor'?'예: 홍길동 수학과외':'예: 스마트수학학원'}
            style={{ ...inp }}/>
        </div>
        <div style={{ marginBottom:20 }}>
          <Lbl>강사명</Lbl>
          <input value={profileDraft.instructor||''} onChange={e=>setProfileDraft(p=>({...p,instructor:e.target.value}))}
            placeholder="예: 홍길동"
            style={{ ...inp }}/>
        </div>

        {/* 미리보기 */}
        <div style={{ background:"#1A0A2E",borderRadius:12,padding:"14px 16px",marginBottom:20 }}>
          <div style={{ fontSize:10,color:"#64748B",marginBottom:8 }}>미리보기</div>
          <div style={{ display:"flex",alignItems:"center",gap:10 }}>
            <div style={{ width:40,height:40,borderRadius:10,background:"rgba(124,58,237,.3)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,border:"1px solid rgba(124,58,237,.5)" }}>
              {profileDraft.logoEmoji||'🏫'}
            </div>
            <div>
              <div style={{ fontSize:14,fontWeight:900,color:"#fff" }}>{profileDraft.academy||'학원명'}</div>
              <div style={{ fontSize:11,color:"#94A3B8",marginTop:1 }}>{profileDraft.instructor?`👤 ${profileDraft.instructor}`:'강사명'}</div>
            </div>
          </div>
        </div>

        <div style={{ display:"flex",gap:8 }}>
          <Btn onClick={()=>setShowProfileEdit(false)} bg="#F8FAFC" color={C.text} style={{ flex:1,border:`1px solid ${C.border}` }}>취소</Btn>
          <Btn onClick={()=>{ saveProfile(profileDraft); setShowProfileEdit(false); }} style={{ flex:2 }}>저장</Btn>
        </div>
      </Modal>}

      {/* ── 모바일 하단 탭바 ── */}
      {window.innerWidth < 768 && (() => {
        const bottomTabs = [
          { id:"dashboard", icon:"⊞", label:"홈" },
          { id:"classes",   icon:"🏫", label:"반관리" },
          { id:"students",  icon:"👥", label:"학생" },
          { id:"attendance",icon:"✅", label:"출결" },
          { id:"_more",     icon:"☰",  label:"더보기" },
        ];
        return (
          <div style={{ position:"fixed",bottom:0,left:0,right:0,zIndex:300,background:"#fff",
            borderTop:"1px solid #e2e8f0",display:"flex",height:58,paddingBottom:"env(safe-area-inset-bottom,0px)" }}>
            {bottomTabs.map(t => {
              const isActive = t.id === "_more" ? sideOpen : tab === t.id;
              return (
                <button key={t.id}
                  onClick={() => {
                    if (t.id === "_more") { setSideOpen(v => !v); }
                    else { setTab(t.id); setSideOpen(false); }
                  }}
                  style={{ flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
                    border:"none",background:"none",cursor:"pointer",gap:2,
                    color: isActive ? T.primary : C.muted }}>
                  <span style={{ fontSize:18,lineHeight:1 }}>{t.icon}</span>
                  <span style={{ fontSize:10,fontWeight: isActive ? 700 : 500 }}>{t.label}</span>
                  {isActive && <span style={{ position:"absolute",bottom:0,width:32,height:2,background:T.primary,borderRadius:2 }}/>}
                </button>
              );
            })}
          </div>
        );
      })()}
    </div>
  );
}
export { InstructorApp };

// ═══════════════════════════════════════════════════════════════
// 📣 학부모 알림 발송 Modal (문자 / 카카오톡 / 복사)
// ═══════════════════════════════════════════════════════════════
function NoticeModal({ classes, students, nForm, setNForm, onClose, onSave }) {
  const [step, setStep] = useState('compose');
  const [settings, setSettings] = useState(() => loadNotifySettings());
  const [showSettings, setShowSettings] = useState(false);
  const [sentList, setSentList] = useState([]);
  const [copied, setCopied] = useState(false);
  const [kakaoLoading, setKakaoLoading] = useState(false);
  const [kakaoError, setKakaoError] = useState('');

  const sel = { width:'100%', padding:'9px 12px', border:`1px solid ${C.border}`, borderRadius:8, fontSize:13, boxSizing:'border-box', fontFamily:'inherit' };

  const targetStudents = nForm.classId
    ? students.filter(s => s.classId === +nForm.classId && s.parentPhone)
    : students.filter(s => s.parentPhone);

  const msgBody = `[${nForm.type}] ${nForm.title}\n\n${nForm.content}\n\n파란수학학원 드림`;

  const markSent = (phone) => setSentList(p => [...new Set([...p, phone])]);

  const sendSMS = (phone) => {
    const clean = phone.replace(/\s/g, '');
    const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const sep = isIOS ? '&' : '?';
    window.open(`sms:${clean}${sep}body=${encodeURIComponent(msgBody)}`, '_blank');
    markSent(phone);
  };

  const sendKakao = async (phone) => {
    if (!settings.kakaoAppKey) {
      setKakaoError('카카오 앱키를 ⚙️ 설정에서 입력해 주세요.');
      return;
    }
    setKakaoLoading(true); setKakaoError('');
    try {
      await loadKakaoSDK(settings.kakaoAppKey);
      window.Kakao.Share.sendDefault({
        objectType: 'text',
        text: msgBody,
        link: { mobileWebUrl: window.location.href, webUrl: window.location.href },
      });
      markSent(phone);
    } catch(e) {
      setKakaoError('카카오 공유 실패. 앱키를 확인하거나 카카오톡 앱이 설치됐는지 확인해 주세요.');
    } finally { setKakaoLoading(false); }
  };

  const copyMsg = () => {
    navigator.clipboard?.writeText(msgBody);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  };

  const allSent = targetStudents.length > 0 && targetStudents.every(s => sentList.includes(s.parentPhone));

  const bStyle = (color, bg) => ({
    padding:'9px 13px', background:bg, color, border:`1.5px solid ${color}`,
    borderRadius:9, fontSize:12, fontWeight:700, cursor:'pointer',
    display:'flex', alignItems:'center', gap:5, whiteSpace:'nowrap',
  });

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:300, padding:16 }}
         onClick={onClose}>
      <div style={{ background:'#fff', borderRadius:18, width:'100%', maxWidth:580, maxHeight:'94vh', overflowY:'auto' }}
           onClick={e => e.stopPropagation()}>

        {/* 헤더 */}
        <div style={{ padding:'22px 24px 0', display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
          <div style={{ fontSize:17, fontWeight:900 }}>
            {step === 'compose' ? '📣 알림 작성' : '📤 발송 방법 선택'}
          </div>
          <div style={{ display:'flex', gap:8, alignItems:'center' }}>
            <button onClick={() => setShowSettings(s => !s)}
              style={{ background:'none', border:'none', fontSize:20, cursor:'pointer', color:C.muted }} title="카카오 앱키 설정">⚙️</button>
            <button onClick={onClose}
              style={{ background:'none', border:'none', fontSize:22, cursor:'pointer', color:C.muted }}>×</button>
          </div>
        </div>

        {/* 카카오 앱키 설정 패널 */}
        {showSettings && (
          <div style={{ margin:'0 24px 16px', padding:16, background:'#FFFBEB', borderRadius:12, border:'1px solid #FDE68A' }}>
            <div style={{ fontSize:13, fontWeight:700, marginBottom:8, color:'#92400E' }}>⚙️ 카카오톡 앱키 설정</div>
            <div style={{ fontSize:12, color:'#92400E', marginBottom:10, lineHeight:1.7 }}>
              <strong>developers.kakao.com</strong> → 내 애플리케이션 → 앱 키 → <strong>JavaScript 키</strong>를 입력하세요.<br/>
              앱키 없이도 <strong>💬 문자</strong>와 <strong>📋 복사</strong> 기능은 바로 사용 가능합니다.
            </div>
            <input
              value={settings.kakaoAppKey || ''}
              onChange={e => setSettings(s => ({ ...s, kakaoAppKey: e.target.value }))}
              placeholder="JavaScript 앱키 (예: abc1234def5678...)"
              style={{ ...sel, marginBottom:10 }}
            />
            <div style={{ display:'flex', gap:8 }}>
              <button onClick={() => { saveNotifySettings(settings); setShowSettings(false); }}
                style={{ padding:'8px 18px', background:T.primary, color:'#fff', border:'none', borderRadius:8, fontSize:13, fontWeight:700, cursor:'pointer' }}>
                저장
              </button>
              <button onClick={() => setShowSettings(false)}
                style={{ padding:'8px 18px', background:'#F8FAFC', color:C.text, border:`1px solid ${C.border}`, borderRadius:8, fontSize:13, cursor:'pointer' }}>
                취소
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 1: 알림 작성 ── */}
        {step === 'compose' && (
          <div style={{ padding:'0 24px 24px' }}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:12 }}>
              <div>
                <Lbl>수신 대상</Lbl>
                <select value={nForm.classId || ''} onChange={e => {
                  const cl = classes.find(c => c.id === +e.target.value);
                  setNForm({ ...nForm, classId: +e.target.value, target: cl?.name || '전체' });
                }} style={sel}>
                  <option value=''>전체 학부모</option>
                  {classes.map(cl => <option key={cl.id} value={cl.id}>{cl.name}</option>)}
                </select>
              </div>
              <div>
                <Lbl>유형</Lbl>
                <select value={nForm.type} onChange={e => setNForm({ ...nForm, type: e.target.value })} style={sel}>
                  {['공지', '개별', '긴급'].map(v => <option key={v}>{v}</option>)}
                </select>
              </div>
            </div>
            <div style={{ marginBottom:12 }}>
              <Lbl>제목</Lbl>
              <input value={nForm.title} onChange={e => setNForm({ ...nForm, title: e.target.value })}
                placeholder="3월 시험 일정 안내" style={sel} />
            </div>
            <div style={{ marginBottom:16 }}>
              <Lbl>내용</Lbl>
              <textarea value={nForm.content} onChange={e => setNForm({ ...nForm, content: e.target.value })}
                rows={5} style={{ ...sel, resize:'vertical' }} placeholder="안내 내용을 입력하세요" />
            </div>

            {/* 미리보기 */}
            <div style={{ background:'#F0FDF4', border:'1px solid #BBF7D0', borderRadius:10, padding:14, marginBottom:14 }}>
              <div style={{ fontSize:11, fontWeight:700, color:'#166534', marginBottom:8 }}>📱 발송 메시지 미리보기</div>
              <div style={{ fontSize:13, lineHeight:1.85, whiteSpace:'pre-line', color:C.text }}>
                {msgBody || '제목과 내용을 입력하면 미리보기가 표시됩니다.'}
              </div>
            </div>

            <div style={{ fontSize:12, color:C.muted, marginBottom:16 }}>
              📋 대상 학부모:{' '}
              <strong style={{ color:T.primary }}>{targetStudents.length}명</strong>
              {targetStudents.length === 0 && (
                <span style={{ color:C.danger }}> — 학생 등록 시 학부모 전화번호를 입력하면 개별 발송이 가능합니다.</span>
              )}
            </div>

            <div style={{ display:'flex', gap:8 }}>
              <Btn onClick={onClose} bg='#F8FAFC' color={C.text} style={{ flex:1, border:`1px solid ${C.border}` }}>취소</Btn>
              <Btn onClick={() => { if (!nForm.title || !nForm.content) return; setStep('send'); }}
                style={{ flex:2 }} disabled={!nForm.title || !nForm.content}>
                다음: 발송 방법 선택 →
              </Btn>
            </div>
          </div>
        )}

        {/* ── STEP 2: 발송 방법 선택 ── */}
        {step === 'send' && (
          <div style={{ padding:'0 24px 24px' }}>

            {/* 메시지 요약 박스 */}
            <div style={{ background:'#F8FAFC', border:`1px solid ${C.border}`, borderRadius:10, padding:14, marginBottom:16 }}>
              <div style={{ fontWeight:700, fontSize:14, marginBottom:5 }}>{nForm.title}</div>
              <div style={{ fontSize:12, color:C.muted, whiteSpace:'pre-line', lineHeight:1.7 }}>
                {nForm.content.slice(0, 80)}{nForm.content.length > 80 ? '...' : ''}
              </div>
              <div style={{ marginTop:8, display:'flex', gap:6 }}>
                <Bdg text={`${targetStudents.length}명 대상`} color={T.primary} bg={T.primaryLight} />
                <Bdg text={nForm.type} color={C.warning} bg='#FFFBEB' />
              </div>
            </div>

            {/* 오류 */}
            {kakaoError && (
              <div style={{ background:'#FEF2F2', border:'1px solid #FECACA', borderRadius:8, padding:'10px 14px', marginBottom:12, fontSize:13, color:C.danger }}>
                ⚠️ {kakaoError}
              </div>
            )}

            {/* 방법 1: 전체 메시지 복사 */}
            <div style={{ background:'#EFF6FF', border:'1px solid #BFDBFE', borderRadius:12, padding:16, marginBottom:14 }}>
              <div style={{ fontSize:13, fontWeight:700, color:'#1D4ED8', marginBottom:6 }}>📋 방법 1 — 메시지 복사 후 직접 전송</div>
              <div style={{ fontSize:12, color:'#1E40AF', marginBottom:12, lineHeight:1.7 }}>
                메시지를 복사한 뒤 카카오톡·문자 앱을 직접 열어 붙여넣어 발송합니다. 가장 간편한 방법입니다.
              </div>
              <button onClick={copyMsg}
                style={{ ...bStyle('#1D4ED8', '#DBEAFE'), width:'100%', justifyContent:'center', padding:'11px' }}>
                {copied ? '✅ 복사 완료!' : '📋 메시지 전체 복사'}
              </button>
            </div>

            {/* 방법 2: 학부모별 개별 발송 */}
            <div style={{ border:`1px solid ${C.border}`, borderRadius:12, overflow:'hidden', marginBottom:14 }}>
              <div style={{ background:T.primaryLight, padding:'12px 16px', fontSize:13, fontWeight:700, color:T.primary }}>
                📞 방법 2 — 학부모별 개별 발송
                <span style={{ fontWeight:400, color:C.muted, marginLeft:8, fontSize:12 }}>
                  {targetStudents.length > 0 ? `총 ${targetStudents.length}명` : '전화번호 미등록'}
                </span>
              </div>

              {targetStudents.length === 0 ? (
                <div style={{ padding:20, fontSize:13, color:C.muted, textAlign:'center' }}>
                  학생 등록 시 <strong>학부모 전화번호</strong>를 입력하면 개별 발송 버튼이 나타납니다.
                </div>
              ) : (
                <div style={{ maxHeight:300, overflowY:'auto' }}>
                  {targetStudents.map((s, i) => {
                    const isSent = sentList.includes(s.parentPhone);
                    return (
                      <div key={s.id} style={{
                        padding:'11px 16px', display:'flex', alignItems:'center', gap:12,
                        borderBottom: i < targetStudents.length - 1 ? `1px solid ${C.border}` : 'none',
                        background: isSent ? '#F0FDF4' : '#fff',
                        transition:'background .3s',
                      }}>
                        <Av char={s.avatar || s.name[0]} size={34} />
                        <div style={{ flex:1, minWidth:0 }}>
                          <div style={{ fontWeight:700, fontSize:13 }}>{s.name} 학부모님</div>
                          <div style={{ fontSize:12, color:C.muted }}>{s.parentPhone}</div>
                        </div>
                        {isSent ? (
                          <Bdg text="✓ 발송됨" color={C.success} bg='#ECFDF5' />
                        ) : (
                          <div style={{ display:'flex', gap:6, flexShrink:0 }}>
                            <button onClick={() => sendSMS(s.parentPhone)} style={bStyle('#065F46', '#ECFDF5')} title="기기 문자앱으로 발송">
                              💬 문자
                            </button>
                            <button onClick={() => sendKakao(s.parentPhone)} disabled={kakaoLoading}
                              style={bStyle('#92400E', '#FEF3C7')} title="카카오톡 공유하기">
                              {kakaoLoading ? '⏳' : '🟡'} 카카오
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 발송 진행 현황 */}
            {targetStudents.length > 0 && (
              <div style={{ marginBottom:16, padding:'10px 14px', background:'#F8FAFC', borderRadius:8, fontSize:12, color:C.muted }}>
                발송 완료:{' '}
                <strong style={{ color:C.success }}>{sentList.length}</strong> / {targetStudents.length}명
                <span style={{ marginLeft:8, fontSize:11 }}>💬 문자 버튼 클릭 시 기기의 문자앱이 열립니다</span>
              </div>
            )}

            <div style={{ display:'flex', gap:8 }}>
              <Btn onClick={() => setStep('compose')} bg='#F8FAFC' color={C.text} style={{ flex:1, border:`1px solid ${C.border}` }}>
                ← 내용 수정
              </Btn>
              <Btn onClick={() => onSave({ ...nForm, sent: sentList.length > 0, sendCount: sentList.length })}
                style={{ flex:2, background: allSent ? C.success : T.primary }}>
                {allSent ? '✅ 발송 완료 저장' : '📥 발송 이력 저장'}
              </Btn>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// 📢 보강 자동 안내 메시지 — 편집 가능 카드
// ═══════════════════════════════════════════════════════════════
function MakeupMsgCard({ makeup, stOf, clOf }) {
  const [editId, setEditId] = useState(null);
  const [editText, setEditText] = useState('');
  const [overrides, setOverrides] = useState({});
  const [copied, setCopied] = useState(null);

  const getMsg = (m) => {
    if (overrides[m.id] !== undefined) return overrides[m.id];
    const s = stOf(m.studentId); const cl = clOf(m.classId);
    return `안녕하세요, ${s?.name} 학부모님!\n\n${m.originalDate} 결석으로 인한 보강 수업이 ${m.makeupDate}에 진행됩니다.\n\n반: ${cl?.name}\n시간: ${cl?.time}\n\n참석 부탁드립니다 🙏`;
  };

  const startEdit = (m) => { setEditId(m.id); setEditText(getMsg(m)); };
  const saveEdit = (id) => { setOverrides(p => ({ ...p, [id]: editText })); setEditId(null); };
  const resetMsg = (m) => { const next = { ...overrides }; delete next[m.id]; setOverrides(next); };

  const copyMsg = (id, text) => {
    navigator.clipboard?.writeText(text);
    setCopied(id); setTimeout(() => setCopied(null), 2000);
  };

  const targets = makeup.filter(m => m.makeupDate);

  return (
    <Card style={{ padding: 20 }}>
      <H>📢 보강 자동 안내 메시지</H>
      {targets.length === 0 && (
        <div style={{ textAlign: 'center', color: '#9ca3af', padding: '16px 0', fontSize: 13 }}>
          보강 예정일이 등록된 보강이 없습니다
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {targets.map(m => {
          const s = stOf(m.studentId);
          const msg = getMsg(m);
          const isEditing = editId === m.id;
          const isModified = overrides[m.id] !== undefined;
          return (
            <div key={m.id} style={{ border: `1px solid ${isModified ? '#c4b5fd' : '#e2e8f0'}`, borderRadius: 10, padding: 14, background: isModified ? '#faf5ff' : '#fff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>
                  {s?.name} 보강 안내
                  {isModified && <span style={{ marginLeft: 6, fontSize: 11, color: '#7c3aed', fontWeight: 600 }}>✏️ 수정됨</span>}
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  {isModified && (
                    <button onClick={() => resetMsg(m)}
                      style={{ padding: '3px 8px', background: '#f1f5f9', color: '#64748b', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                      초기화
                    </button>
                  )}
                  <button onClick={() => isEditing ? saveEdit(m.id) : startEdit(m)}
                    style={{ padding: '3px 8px', background: isEditing ? '#7c3aed' : '#ede9fe', color: isEditing ? '#fff' : '#7c3aed', border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                    {isEditing ? '💾 저장' : '✏️ 편집'}
                  </button>
                  {isEditing && (
                    <button onClick={() => setEditId(null)}
                      style={{ padding: '3px 8px', background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: 6, fontSize: 11, cursor: 'pointer' }}>
                      취소
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <textarea
                  value={editText}
                  onChange={e => setEditText(e.target.value)}
                  rows={7}
                  style={{ width: '100%', padding: '9px 11px', border: '1.5px solid #7c3aed', borderRadius: 7, fontSize: 12, lineHeight: 1.8, fontFamily: 'inherit', resize: 'vertical', boxSizing: 'border-box', outline: 'none' }}
                  autoFocus
                />
              ) : (
                <div style={{ background: '#f8fafc', borderRadius: 7, padding: '9px 11px', fontSize: 12, lineHeight: 1.8, whiteSpace: 'pre-line', color: '#0f172a', marginBottom: 8 }}>
                  {msg}
                </div>
              )}

              {!isEditing && (
                <button onClick={() => copyMsg(m.id, msg)}
                  style={{ padding: '5px 12px', background: copied === m.id ? '#dcfce7' : '#ede9fe', color: copied === m.id ? '#166534' : '#7c3aed', border: 'none', borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>
                  {copied === m.id ? '✅ 복사됨' : '📋 복사'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
