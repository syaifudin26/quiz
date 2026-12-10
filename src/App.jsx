import React, { useEffect, useState } from "react";
import { supabase, ensureAnonymousSession } from "./supabase";
import { BookOpen, Plus, Save, Trash2, RefreshCw, Cloud, AlertCircle, CheckCircle2 } from "lucide-react";

const blankQuestion = () => ({ question: "", options: ["", "", "", ""], answer: 0, seconds: 20, points: 1000 });

export default function App() {
  const [user, setUser] = useState(null);
  const [quizzes, setQuizzes] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState([blankQuestion()]);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadQuizzes(ownerId) {
    const { data, error } = await supabase.from("quizzes")
      .select("id,title,description,created_at,quiz_questions(id,position,question_text,options,correct_option,time_limit_seconds,points)")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    setQuizzes((data || []).map(q => ({
      ...q,
      questions: (q.quiz_questions || []).sort((a,b) => a.position-b.position).map(x => ({
        id:x.id, question:x.question_text, options:x.options,
        answer:x.correct_option, seconds:x.time_limit_seconds, points:x.points
      }))
    })));
  }

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setBusy(true); setError("");
        const currentUser = await ensureAnonymousSession();
        if (!alive) return;
        setUser(currentUser);
        await loadQuizzes(currentUser.id);
      } catch (e) {
        if (alive) setError(e.message || "Tidak dapat terhubung ke Supabase.");
      } finally { if (alive) setBusy(false); }
    })();
    return () => { alive = false; };
  }, []);

  function updateQuestion(index, patch) {
    setQuestions(prev => prev.map((q,i) => i === index ? {...q,...patch} : q));
  }
  function updateOption(qi, oi, value) {
    setQuestions(prev => prev.map((q,i) => i === qi ? {...q,options:q.options.map((v,j)=>j===oi?value:v)} : q));
  }

  async function saveQuiz(e) {
    e.preventDefault();
    if (!user) return;
    const clean = questions.map(q => ({...q, question:q.question.trim(), options:q.options.map(x=>x.trim()).filter(Boolean)}));
    const bad = clean.findIndex(q => !q.question || q.options.length < 2 || q.answer < 0 || q.answer >= q.options.length);
    if (bad !== -1) { setError(`Periksa soal ${bad+1}: pertanyaan, minimal dua opsi, dan kunci jawaban harus valid.`); return; }
    try {
      setSaving(true); setError(""); setNotice("");
      const { data: quiz, error: quizError } = await supabase.from("quizzes").insert({
        owner_id:user.id, title:title.trim() || "Kuis Tanpa Judul",
        description:description.trim(), is_published:false
      }).select("id").single();
      if (quizError) throw quizError;
      const rows = clean.map((q,i) => ({
        quiz_id:quiz.id, position:i+1, question_text:q.question,
        options:q.options, correct_option:q.answer,
        time_limit_seconds:Math.min(300,Math.max(5,Number(q.seconds)||20)),
        points:Math.max(0,Number(q.points)||1000)
      }));
      const { error: questionError } = await supabase.from("quiz_questions").insert(rows);
      if (questionError) {
        await supabase.from("quizzes").delete().eq("id",quiz.id);
        throw questionError;
      }
      setTitle(""); setDescription(""); setQuestions([blankQuestion()]);
      await loadQuizzes(user.id);
      setNotice("Kuis dan soal berhasil disimpan ke Supabase.");
    } catch (e) { setError(e.message || "Gagal menyimpan kuis."); }
    finally { setSaving(false); }
  }

  async function deleteQuiz(id) {
    if (!confirm("Hapus kuis ini beserta soal-soalnya?")) return;
    try {
      const { error } = await supabase.from("quizzes").delete().eq("id",id);
      if (error) throw error;
      await loadQuizzes(user.id);
      setNotice("Kuis berhasil dihapus dari Supabase.");
    } catch(e) { setError(e.message); }
  }

  return <div style={{maxWidth:1050,margin:"0 auto",padding:"28px 18px",fontFamily:"Inter,system-ui,sans-serif",color:"#252640"}}>
    <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:24}}>
      <div><div style={{fontSize:12,color:"#7168ef",fontWeight:800,letterSpacing:2}}>QUIZ · HOST WORKSPACE</div><h1 style={{margin:"6px 0"}}>Bank Kuis</h1><p style={{margin:0,color:"#85889b"}}>Kuis tersimpan di database Supabase, bukan hanya di browser.</p></div>
      <div style={{display:"flex",alignItems:"center",gap:8,fontSize:12,color:user?"#16875c":"#a66b20"}}><Cloud size={17}/>{busy?"Menghubungkan…":user?"Terhubung ke Supabase":"Belum terhubung"}</div>
    </header>
    {error && <div style={{padding:13,background:"#fff0f0",color:"#a33",borderRadius:9,marginBottom:14,display:"flex",gap:8}}><AlertCircle size={18}/>{error}</div>}
    {notice && <div style={{padding:13,background:"#eaf8f0",color:"#18764d",borderRadius:9,marginBottom:14,display:"flex",gap:8}}><CheckCircle2 size={18}/>{notice}</div>}
    <section style={{background:"white",border:"1px solid #e9eaf2",borderRadius:14,padding:20,marginBottom:22}}>
      <h2 style={{marginTop:0}}>Buat kuis baru</h2>
      <form onSubmit={saveQuiz}>
        <label style={labelStyle}>Judul kuis<input style={inputStyle} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Contoh: Pengetahuan Umum" required/></label>
        <label style={labelStyle}>Deskripsi<textarea style={inputStyle} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Deskripsi singkat"/></label>
        {questions.map((q,qi)=><div key={qi} style={{border:"1px solid #eceef5",borderRadius:10,padding:14,margin:"14px 0"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><b>Soal {qi+1}</b><button type="button" style={smallButton} onClick={()=>setQuestions(v=>v.length>1?v.filter((_,i)=>i!==qi):v)}><Trash2 size={14}/></button></div>
          <textarea style={inputStyle} value={q.question} onChange={e=>updateQuestion(qi,{question:e.target.value})} placeholder="Tulis pertanyaan…" required/>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:8,marginTop:10}}>
            {q.options.map((o,oi)=><div key={oi} style={{display:"flex",gap:7,alignItems:"center"}}><input type="radio" name={`correct-${qi}`} checked={q.answer===oi} onChange={()=>updateQuestion(qi,{answer:oi})}/><input style={{...inputStyle,margin:0}} value={o} onChange={e=>updateOption(qi,oi,e.target.value)} placeholder={`Pilihan ${"ABCD"[oi]}`}/></div>)}
          </div>
          <div style={{display:"flex",gap:14,marginTop:10,flexWrap:"wrap",fontSize:12,color:"#777"}}><label>Durasi (detik) <input type="number" min="5" max="300" value={q.seconds} onChange={e=>updateQuestion(qi,{seconds:Number(e.target.value)})} style={{width:65,padding:6}}/></label><label>Poin <input type="number" min="0" value={q.points} onChange={e=>updateQuestion(qi,{points:Number(e.target.value)})} style={{width:75,padding:6}}/></label></div>
        </div>)}
        <div style={{display:"flex",gap:9,flexWrap:"wrap"}}><button type="button" style={secondaryButton} onClick={()=>setQuestions(v=>[...v,blankQuestion()])}><Plus size={16}/> Tambah soal</button><button disabled={saving||busy||!user} style={primaryButton}><Save size={16}/>{saving?"Menyimpan…":"Simpan ke Supabase"}</button></div>
      </form>
    </section>
    <section style={{background:"white",border:"1px solid #e9eaf2",borderRadius:14,padding:20}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10}}><h2 style={{marginTop:0}}>Kuis tersimpan ({quizzes.length})</h2><button style={secondaryButton} onClick={()=>user&&loadQuizzes(user.id)}><RefreshCw size={15}/> Muat ulang</button></div>
      {busy?<p>Memuat bank kuis…</p>:quizzes.length===0?<p style={{color:"#888"}}>Belum ada kuis di akun Host ini. Buat kuis pertama di atas.</p>:quizzes.map(q=><article key={q.id} style={{padding:"13px 0",borderTop:"1px solid #eee",display:"flex",justifyContent:"space-between",alignItems:"center",gap:12}}><div><b>{q.title}</b><div style={{fontSize:12,color:"#888",marginTop:4}}>{q.questions.length} soal · {q.description||"Tanpa deskripsi"}</div></div><button style={smallButton} onClick={()=>deleteQuiz(q.id)} title="Hapus kuis"><Trash2 size={16}/></button></article>)}
    </section>
    <p style={{fontSize:11,color:"#999",marginTop:18}}>Tahap integrasi ini mencakup autentikasi Host anonim dan CRUD bank kuis. Sesi PIN, join peserta, pengiriman jawaban aman, dan leaderboard realtime menyusul pada tahap multiplayer.</p>
  </div>;
}
const labelStyle={display:"grid",gap:6,fontSize:13,fontWeight:700,margin:"12px 0"};
const inputStyle={width:"100%",padding:"11px 12px",border:"1px solid #e3e5ef",borderRadius:8,font:"inherit",fontSize:13,boxSizing:"border-box",marginTop:5};
const primaryButton={display:"inline-flex",alignItems:"center",gap:7,padding:"11px 15px",border:0,borderRadius:8,background:"#635bff",color:"white",fontWeight:700,cursor:"pointer"};
const secondaryButton={display:"inline-flex",alignItems:"center",gap:7,padding:"10px 13px",border:0,borderRadius:8,background:"#f0efff",color:"#6259ed",fontWeight:700,cursor:"pointer"};
const smallButton={display:"inline-flex",alignItems:"center",justifyContent:"center",padding:8,border:"1px solid #eee",borderRadius:7,background:"white",color:"#b44",cursor:"pointer"};
