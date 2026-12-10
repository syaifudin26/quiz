import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { BookOpen, Trophy, Users, Plus, Play, ArrowLeft, CheckCircle2, Clock3, Sparkles, Copy, Home, BarChart3 } from "lucide-react";

const env = import.meta.env;
const supabase = env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY
  ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY) : null;

const starter = [
  { id: 1, question: "Apa kepanjangan dari BPS?", options: ["Badan Pusat Statistik", "Badan Pengelola Survei", "Biro Pembangunan Statistik", "Balai Pusat Sosial"], answer: 0, seconds: 20 },
  { id: 2, question: "Berapa hasil 12 × 8?", options: ["86", "92", "96", "108"], answer: 2, seconds: 20 },
  { id: 3, question: "Ibu kota Provinsi Jawa Tengah adalah ...", options: ["Purwodadi", "Surakarta", "Magelang", "Semarang"], answer: 3, seconds: 20 },
  { id: 4, question: "Data yang dikumpulkan langsung dari sumber pertama disebut ...", options: ["Data sekunder", "Data primer", "Data panel", "Data historis"], answer: 1, seconds: 20 }
];
const makeCode = () => String(Math.floor(100000 + Math.random() * 900000));
const load = () => { try { return JSON.parse(localStorage.getItem("quiz_sets") || "null") || [{id:"demo", title:"Kuis Pemanasan", questions:starter}]; } catch { return [{id:"demo",title:"Kuis Pemanasan",questions:starter}]; } };

export default function App() {
  const [sets, setSets] = useState(load);
  const [page, setPage] = useState("home");
  const [selected, setSelected] = useState("demo");
  const [mode, setMode] = useState("solo");
  const [name, setName] = useState("");
  const [room, setRoom] = useState("");
  const [game, setGame] = useState(null);
  const [qIndex, setQIndex] = useState(0);
  const [choice, setChoice] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [seconds, setSeconds] = useState(20);
  const [finished, setFinished] = useState(false);
  const [notice, setNotice] = useState("");
  const [newTitle, setNewTitle] = useState("Kuis Baru");
  const [draft, setDraft] = useState(starter);

  useEffect(() => localStorage.setItem("quiz_sets", JSON.stringify(sets)), [sets]);
  const currentSet = sets.find(s => s.id === selected) || sets[0];
  const question = game?.questions?.[qIndex];
  const score = useMemo(() => answers.reduce((n,a,i) => n + (a === game?.questions?.[i]?.answer ? 1 : 0), 0), [answers, game]);

  useEffect(() => {
    if (page !== "play" || finished || choice !== null || !question) return;
    if (seconds <= 0) { submitAnswer(-1); return; }
    const timer = setTimeout(() => setSeconds(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [page, finished, choice, seconds, question]);

  function start(set, selectedMode = "solo", participant = "Pemain") {
    if (!set?.questions?.length) return;
    setGame(set); setMode(selectedMode); setName(participant); setQIndex(0); setAnswers([]);
    setChoice(null); setSeconds(set.questions[0].seconds || 20); setFinished(false); setPage("play");
  }
  function submitAnswer(value) {
    if (choice !== null || finished) return;
    setChoice(value);
    const next = [...answers, value]; setAnswers(next);
    setTimeout(() => {
      if (qIndex + 1 >= game.questions.length) { setFinished(true); setPage("result"); }
      else { setQIndex(i => i + 1); setChoice(null); setSeconds(game.questions[qIndex + 1].seconds || 20); }
    }, 850);
  }
  function createRoom() {
    const code = makeCode(); setRoom(code); setMode("live-host");
    setNotice(supabase ? "Room dibuat. Hubungkan tabel Supabase untuk sinkronisasi lintas perangkat." : "Mode demo: room tampil di perangkat ini. Untuk peserta dari HP lain, aktifkan Supabase.");
    setPage("room");
  }
  function addQuestion() {
    setDraft(d => [...d, {id:Date.now(), question:"Pertanyaan baru", options:["Pilihan A","Pilihan B","Pilihan C","Pilihan D"], answer:0, seconds:20}]);
  }
  function saveSet() {
    const s = {id: crypto.randomUUID(), title:newTitle.trim() || "Kuis Tanpa Judul", questions:draft};
    setSets(prev => [...prev,s]); setSelected(s.id); setPage("home"); setNotice("Kuis berhasil disimpan di perangkat ini.");
  }

  if (page === "play" && game && question) return <main className="game-shell">
    <header className="game-top"><button className="icon-btn" onClick={()=>setPage("home")}><ArrowLeft/></button><b>QUIZ</b><span className="pill"><Clock3 size={15}/> {seconds}s</span></header>
    <div className="progress"><i style={{width:`${((qIndex+1)/game.questions.length)*100}%`}} /></div>
    <section className="question-area">
      <div className="eyebrow">PERTANYAAN {qIndex+1} DARI {game.questions.length}</div>
      <h1>{question.question}</h1>
      <div className="answers">{question.options.map((opt,i)=><button key={i} disabled={choice!==null} onClick={()=>submitAnswer(i)} className={`answer answer-${i} ${choice===i?"picked":""} ${choice!==null&&i===question.answer?"correct":""}`}>{String.fromCharCode(65+i)} <span>{opt}</span>{choice!==null&&i===question.answer&&<CheckCircle2/>}</button>)}</div>
    </section>
    <footer className="game-foot">Jawab dengan cepat dan tepat ✨</footer>
  </main>;

  if (page === "result") return <main className="center-page"><div className="result-card"><div className="trophy"><Trophy size={42}/></div><div className="eyebrow">SELESAI, {name.toUpperCase()}!</div><h1>Hasil permainanmu</h1><div className="score">{score}<small>/{game.questions.length}</small></div><p>{Math.round(score/game.questions.length*100)}% jawaban benar</p><button className="primary" onClick={()=>setPage("home")}>Kembali ke beranda</button></div></main>;

  return <div className="app">
    <aside className="sidebar"><div className="brand"><div className="brand-mark">Q</div><span>Quiz</span></div><nav>
      <button className={page==="home"?"active":""} onClick={()=>setPage("home")}><Home/> Beranda</button>
      <button className={page==="library"?"active":""} onClick={()=>setPage("library")}><BookOpen/> Bank kuis</button>
      <button className={page==="create"?"active":""} onClick={()=>{setDraft(starter);setPage("create")}}><Plus/> Buat kuis</button>
      <button className={page==="reports"?"active":""} onClick={()=>setPage("reports")}><BarChart3/> Laporan</button>
    </nav><div className="side-note"><Sparkles/><b>Belajar lebih seru</b><span>Buat kuis, ajak teman, dan raih skor tertinggi.</span></div><div className="profile"><div className="avatar">Q</div><div><b>Quiz Admin</b><small>Workspace</small></div></div></aside>
    <main className="main">
      <header className="topbar"><div><span className="muted">Workspace /</span> <b>{page==="home"?"Beranda":page==="create"?"Buat kuis":page==="library"?"Bank kuis":page==="reports"?"Laporan":"Room"}</b></div><div className="top-actions"><span className="status-dot"/> Mode demo</div></header>
      {notice && <div className="notice" onClick={()=>setNotice("")}>{notice} <b>×</b></div>}
      {page==="home" && <>
        <section className="hero"><div className="hero-copy"><div className="hero-tag"><Sparkles size={14}/> PLATFORM KUIS INTERAKTIF</div><h1>Ubah belajar jadi<br/><em>pengalaman seru.</em></h1><p>Buat kuis, tantang teman, dan lihat siapa yang jadi juara.</p><div className="hero-actions"><button className="white-btn" onClick={()=>setPage("create")}><Plus size={17}/> Buat kuis</button><button className="ghost-btn" onClick={()=>{setPage("join")}}>Gabung dengan PIN <ArrowLeft className="flip" size={16}/></button></div></div><div className="hero-art"><div className="float-card f1">⚡ <b>+950</b><small>POIN</small></div><div className="quiz-illustration"><div className="ill-top">QUIZ TIME</div><div className="ill-question">2 + 2 = ?</div><div className="ill-options"><i>3</i><i>4</i><i>5</i><i>6</i></div><div className="ill-star">✦</div></div><div className="float-card f2">🏆 <b>Top Player</b></div></div></section>
        <div className="section-head"><div><div className="eyebrow">MULAI BERMAIN</div><h2>Pilih cara bermain</h2></div></div>
        <div className="mode-grid"><button className="mode-card" onClick={()=>{setMode("solo");setPage("solo")}}><div className="mode-icon purple"><Play/></div><div><b>Belajar mandiri</b><p>Kerjakan kuis dengan ritme sendiri.</p></div><span>→</span></button><button className="mode-card" onClick={createRoom}><div className="mode-icon orange"><Users/></div><div><b>Live Quiz</b><p>Buat room dan tantang peserta.</p></div><span>→</span></button></div>
        <div className="section-head"><div><div className="eyebrow">PILIHAN UNTUKMU</div><h2>Kuis terbaru</h2></div><button className="text-btn" onClick={()=>setPage("library")}>Lihat semua →</button></div>
        <div className="quiz-grid">{sets.slice(0,3).map((s,i)=><article className="quiz-card" key={s.id}><div className={`quiz-cover cover-${i%3}`}><BookOpen size={28}/><span>{s.questions.length} PERTANYAAN</span></div><div className="quiz-info"><b>{s.title}</b><p><span>◉</span> {s.questions.length} soal · Pilihan ganda</p><button onClick={()=>{setSelected(s.id);start(s,"solo","Pemain")}}>Mulai kuis <span>→</span></button></div></article>)}</div>
      </>}
      {page==="library" && <><div className="page-heading"><div className="eyebrow">KOLEKSI MATERI</div><h1>Bank kuis</h1><p>Kelola dan mainkan semua kuis yang tersedia.</p></div><div className="quiz-grid">{sets.map((s,i)=><article className="quiz-card" key={s.id}><div className={`quiz-cover cover-${i%3}`}><BookOpen size={28}/><span>{s.questions.length} PERTANYAAN</span></div><div className="quiz-info"><b>{s.title}</b><p>{s.questions.length} soal · Pilihan ganda</p><button onClick={()=>{setSelected(s.id);start(s,"solo","Pemain")}}>Mainkan →</button></div></article>)}</div></>}
      {page==="solo" && <div className="panel narrow"><div className="eyebrow">BELAJAR MANDIRI</div><h1>Siap menguji kemampuan?</h1><p>Pilih kuis yang ingin kamu kerjakan.</p><select value={selected} onChange={e=>setSelected(e.target.value)}>{sets.map(s=><option value={s.id} key={s.id}>{s.title}</option>)}</select><input value={name} onChange={e=>setName(e.target.value)} placeholder="Nama peserta"/><button className="primary" onClick={()=>start(currentSet,"solo",name||"Pemain")}>Mulai sekarang <Play size={17}/></button></div>}
      {page==="join" && <div className="panel narrow"><div className="eyebrow">GABUNG PERMAINAN</div><h1>Masukkan PIN game</h1><p>Minta PIN dari host untuk bergabung ke permainan.</p><input value={room} onChange={e=>setRoom(e.target.value)} placeholder="Contoh: 482915" maxLength={6}/><input value={name} onChange={e=>setName(e.target.value)} placeholder="Nama peserta"/><button className="primary" onClick={()=>setNotice("Fitur gabung lintas perangkat memerlukan konfigurasi Supabase. Untuk demo, jalankan kuis dari menu Belajar Mandiri.")}>Gabung game <Users size={17}/></button></div>}
      {page==="room" && <div className="panel narrow center"><div className="mode-icon orange"><Users/></div><div className="eyebrow">ROOM LIVE QUIZ</div><h1>Bagikan PIN ini</h1><div className="room-code">{room}</div><button className="secondary" onClick={()=>navigator.clipboard?.writeText(room)}><Copy size={16}/> Salin PIN</button><p>{notice}</p><button className="primary" onClick={()=>start(currentSet,"live-host","Host")}>Mulai demo sebagai host <Play size={17}/></button></div>}
      {page==="create" && <div className="editor"><div className="page-heading"><div className="eyebrow">EDITOR KUIS</div><h1>Buat kuis baru</h1><p>Tulis pertanyaan dan tentukan jawaban yang benar.</p></div><div className="panel"><label>Nama kuis</label><input value={newTitle} onChange={e=>setNewTitle(e.target.value)}/>{draft.map((q,qi)=><div className="question-editor" key={q.id}><div className="q-editor-head"><b>Pertanyaan {qi+1}</b>{draft.length>1&&<button className="remove" onClick={()=>setDraft(d=>d.filter(x=>x.id!==q.id))}>Hapus</button>}</div><textarea value={q.question} onChange={e=>setDraft(d=>d.map(x=>x.id===q.id?{...x,question:e.target.value}:x))}/><div className="option-editor">{q.options.map((o,oi)=><div className="option-row" key={oi}><input type="radio" name={`correct-${q.id}`} checked={q.answer===oi} onChange={()=>setDraft(d=>d.map(x=>x.id===q.id?{...x,answer:oi}:x))}/><input value={o} onChange={e=>setDraft(d=>d.map(x=>x.id===q.id?{...x,options:x.options.map((v,j)=>j===oi?e.target.value:v)}:x))}/></div>)}</div><small>Pilih radio di samping jawaban yang benar.</small></div>)}<button className="secondary add-question" onClick={addQuestion}><Plus size={16}/> Tambah pertanyaan</button><button className="primary save-btn" onClick={saveSet}>Simpan kuis <CheckCircle2 size={17}/></button></div></div>}
      {page==="reports" && <div className="panel narrow"><div className="eyebrow">ANALITIK</div><h1>Laporan permainan</h1><p>Ringkasan hasil akan muncul setelah peserta menyelesaikan kuis.</p><div className="report-stat"><Trophy/><div><b>{sets.length}</b><small>Total kuis tersimpan di perangkat</small></div></div><p className="muted">MVP ini belum menyimpan riwayat nilai ke database.</p></div>}
    </main>
  </div>;
}